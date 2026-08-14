import { chromium } from 'playwright'
import { GeminiService } from '../ai/gemini-service.js'
import { PlaywrightApplicationRunner } from '../automation/playwright-application-runner.js'
import { localTestApplicationHtml } from '../automation/platforms/generic/local-test-page.js'
import type { AutomationApplicationDraft } from '../automation/types.js'
import { env } from '../config/env.js'
import { prisma } from '../config/prisma.js'
import { RagRetriever } from '../modules/rag/rag-retriever.js'
import { RagService } from '../modules/rag/rag.service.js'
import { AuditService } from '../services/audit.service.js'

function normalize(value: string) {
  return value.normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

const gemini = new GeminiService({
  apiKey: env.GEMINI_API_KEY,
  model: env.GEMINI_MODEL,
  embeddingModel: env.GEMINI_EMBEDDING_MODEL,
  timeoutMs: env.GEMINI_TIMEOUT_MS,
})
const rag = new RagService(
  new RagRetriever(prisma, gemini, env.RAG_MAX_CHUNKS),
  gemini,
  new AuditService(prisma),
  env.RAG_MAX_CONTEXT_CHARACTERS,
)

const user = (await prisma.user.findMany({
  select: {
    id: true,
    name: true,
    email: true,
    phone: true,
    state: true,
    country: true,
    resume: true,
    applicationAnswers: {
      where: {
        active: true,
        confidence: 'CONFIRMED',
        allowedAutoSubmit: true,
        sensitive: false,
      },
      select: { originalQuestion: true, answerValue: true },
    },
    _count: { select: { knowledgeDocuments: true, knowledgeChunks: true } },
  },
})).sort((left, right) => right._count.knowledgeChunks - left._count.knowledgeChunks)[0]

if (!user || !user.resume || user._count.knowledgeChunks === 0) {
  throw new Error('É necessário ter um usuário com currículo e conteúdo processado no RAG.')
}

console.log('Teste local Gemini + RAG iniciado.', {
  model: gemini.getModelName(),
  knowledgeDocuments: user._count.knowledgeDocuments,
  knowledgeChunks: user._count.knowledgeChunks,
  reusableAnswers: user.applicationAnswers.length,
})

if (process.argv.includes('--inspect-answers')) {
  console.log('Respostas reutilizáveis relacionadas à modalidade:', user.applicationAnswers.filter((answer) =>
    /modalidade|prefer/i.test(answer.originalQuestion),
  ))
  await prisma.$disconnect()
  process.exit(0)
}

const draft: AutomationApplicationDraft = {
  platform: 'LOCAL_TEST',
  vacancyExternalId: 'gemini-rag-local-form',
  jobUrl: `data:text/html;charset=utf-8,${encodeURIComponent(localTestApplicationHtml)}`,
  role: 'Desenvolvedor Front-end Júnior',
  company: 'Aurora Tecnologia',
  candidateName: user.name,
  candidateEmail: user.email,
  candidatePhone: user.phone,
  candidateState: user.state,
  candidateCountry: user.country,
  resumeId: user.resume.id,
  resumeName: user.resume.originalName,
  applicationMessage: 'Tenho interesse na oportunidade e gostaria de participar do processo seletivo.',
  questions: [...user.applicationAnswers.map((answer) => ({
    id: answer.originalQuestion,
    label: answer.originalQuestion,
    answer: answer.answerValue,
    source: 'APPROVED_ANSWER' as const,
    requiresManualReview: false,
    sensitive: false,
  })), {
    id: 'confirmation',
    label: 'Confirmo que as informações profissionais são verdadeiras',
    answer: 'Sim',
    source: 'APPROVED_ANSWER',
    requiresManualReview: false,
    sensitive: false,
  }],
  requiresCaptcha: false,
  requiresAuthentication: false,
  manualActionReasons: [],
}

const browser = await chromium.launch({ headless: true })
try {
  const page = await browser.newPage()
  const result = await new PlaywrightApplicationRunner().run({
    page,
    draft,
    resume: { originalName: user.resume.originalName, data: user.resume.data },
    onStage: async (stage) => console.log(`Etapa: ${stage}`),
    resolveQuestion: async (question, options) => {
      console.log('Pergunta identificada:', question)
      if (options.length) console.log('Alternativas identificadas:', options)
      const normalizedQuestion = normalize(question)
      const saved = draft.questions.find((candidate) => {
        const normalizedSaved = normalize(candidate.label)
        return candidate.answer && !candidate.sensitive && !candidate.requiresManualReview
          && (normalizedSaved === normalizedQuestion
            || normalizedSaved.includes(normalizedQuestion)
            || normalizedQuestion.includes(normalizedSaved))
      })
      if (saved?.answer) {
        const savedOption = options.length
          ? options.find((option) => normalize(option) === normalize(saved.answer ?? '')) ?? null
          : saved.answer
        if (savedOption) {
          console.log('Resposta aprovada reutilizada:', savedOption)
          return savedOption
        }
      }
      const response = await rag.query(user.id, {
        query: `Responda usando somente informações profissionais confirmadas do usuário. Se a resposta não estiver comprovada, responda exatamente NÃO ENCONTRADO. ${options.length ? `Escolha somente uma destas opções e responda exatamente com o texto dela: ${options.join(' | ')}. ` : ''}Pergunta: ${question}`,
        jobDescription: 'Vaga local de teste para Desenvolvedor Front-end Júnior.',
        purpose: 'APPLICATION_FORM',
        language: 'pt-BR',
      })
      if (!response.sources.some((source) => source.confidence === 'CONFIRMED')) return null
      const answer = response.answer.trim()
      if (/não encontrado|nao encontrado|informação insuficiente|sem evidência/i.test(answer)) return null
      if (!options.length) {
        console.log('Resposta confirmada pelo RAG:', answer)
        return answer
      }
      const normalizedAnswer = normalize(answer)
      const option = options.find((candidate) => {
        const normalizedOption = normalize(candidate)
        return normalizedAnswer === normalizedOption || normalizedAnswer.startsWith(`${normalizedOption} `)
      }) ?? null
      console.log('Alternativa confirmada pelo RAG:', option ?? 'NENHUMA')
      return option
    },
  })
  console.log('Resultado do formulário local:', {
    confirmed: result.confirmed,
    evidence: result.evidence,
  })
} finally {
  await browser.close()
  await prisma.$disconnect()
}
