import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { GenerateContentParameters } from '@google/genai'
import { GeminiError } from './ai-errors.js'
import {
  GeminiService,
  parseGeminiConfig,
  type GeminiGenerateContent,
} from './gemini-service.js'
import type { GeminiVacancyAssessment, VacancyAnalysisInput } from './ai-types.js'

const validResult: GeminiVacancyAssessment = {
  summary: 'O perfil corresponde aos principais requisitos.',
  matchedSkills: ['Vue 3'],
  missingRequirements: ['Testes automatizados não comprovados'],
  strengths: ['Vue 3'],
  risks: ['Tempo de experiência não informado'],
  resumeSuggestions: ['Destacar resultados mensuráveis'],
  applicationMessage: 'Olá! Tenho interesse na oportunidade.',
  scoreBreakdown: {
    technicalSkills: 90,
    experience: 60,
    education: 70,
    locationAndWorkModel: 100,
    additionalRequirements: 80,
  },
  hasMissingMandatoryRequirement: false,
}

const validInput: VacancyAnalysisInput = {
  role: 'Desenvolvedor Frontend',
  company: 'Nuvem Labs',
  description:
    'Buscamos uma pessoa com experiência em Vue 3, TypeScript, testes e integração com APIs REST.',
  profile: {
    desiredRole: 'Desenvolvedor Frontend',
    city: 'São Paulo, SP',
    bio: 'Pessoa desenvolvedora frontend.',
    skills: 'Vue 3, TypeScript',
    experienceSummary: 'Projetos pessoais em desenvolvimento web.',
    workPreference: 'Remoto',
  },
  resume: null,
}

function createService(
  generateContent: GeminiGenerateContent,
  config: { model?: string; embeddingModel?: string; timeoutMs?: number } = {},
) {
  return new GeminiService(
    {
      apiKey: 'test-key',
      model: config.model,
      embeddingModel: config.embeddingModel,
      timeoutMs: config.timeoutMs ?? 1000,
    },
    { generateContent },
  )
}

async function expectGeminiError(
  operation: Promise<unknown>,
  expected: { code: GeminiError['code']; status: number; message: string },
) {
  await assert.rejects(operation, (error: unknown) => {
    assert.ok(error instanceof GeminiError)
    assert.equal(error.code, expected.code)
    assert.equal(error.status, expected.status)
    assert.equal(error.message, expected.message)
    return true
  })
}

test('aceita uma configuração válida', () => {
  assert.deepEqual(
    parseGeminiConfig({
      apiKey: 'test-key',
      model: 'gemini-test',
      embeddingModel: 'embedding-test',
      timeoutMs: '1500',
    }),
    {
      apiKey: 'test-key',
      model: 'gemini-test',
      embeddingModel: 'embedding-test',
      timeoutMs: 1500,
    },
  )
})

test('gera embeddings com o modelo configurado sem chamada real', async () => {
  let receivedModel = ''
  const service = new GeminiService(
    {
      apiKey: 'test-key',
      embeddingModel: 'embedding-from-env',
      timeoutMs: 1000,
    },
    {
      generateContent: async () => ({ text: JSON.stringify(validResult) }),
      embedContent: async (parameters) => {
        receivedModel = parameters.model
        return { embeddings: [{ values: [0.1, 0.2, 0.3] }] }
      },
    },
  )

  assert.deepEqual(
    await service.embedTexts(['Vue e TypeScript'], 'RETRIEVAL_DOCUMENT'),
    [[0.1, 0.2, 0.3]],
  )
  assert.equal(receivedModel, 'embedding-from-env')
})

test('rejeita GEMINI_API_KEY ausente', () => {
  assert.throws(
    () => parseGeminiConfig({ apiKey: '' }),
    (error: unknown) =>
      error instanceof GeminiError
      && error.code === 'GEMINI_CONFIGURATION_ERROR'
      && error.status === 500,
  )
})

test('usa o modelo recebido do ambiente', async () => {
  const previousModel = process.env.GEMINI_MODEL
  process.env.GEMINI_MODEL = 'gemini-from-env'
  let parameters: GenerateContentParameters | undefined

  try {
    const service = createService(async (received) => {
      parameters = received
      return { text: JSON.stringify(validResult) }
    }, { model: process.env.GEMINI_MODEL })

    await service.analyze(validInput)
    assert.equal(parameters?.model, 'gemini-from-env')
  } finally {
    if (previousModel === undefined) delete process.env.GEMINI_MODEL
    else process.env.GEMINI_MODEL = previousModel
  }
})

test('usa gemini-3.5-flash-lite como modelo padrão', async () => {
  let parameters: GenerateContentParameters | undefined
  const service = createService(async (received) => {
    parameters = received
    return { text: JSON.stringify(validResult) }
  })

  await service.analyze(validInput)
  assert.equal(parameters?.model, 'gemini-3.5-flash-lite')
})

test('retorna uma análise válida e envia configuração estruturada', async () => {
  let parameters: GenerateContentParameters | undefined
  const service = createService(async (received) => {
    parameters = received
    return { text: JSON.stringify(validResult) }
  })

  assert.deepEqual(await service.analyze(validInput), validResult)
  assert.equal(parameters?.config?.responseMimeType, 'application/json')
  assert.ok(parameters?.config?.responseJsonSchema)
})

test('valida um link de vaga com saída estruturada', async () => {
  let parameters: GenerateContentParameters | undefined
  const service = createService(async (received) => {
    parameters = received
    return { text: JSON.stringify({
      isIndividualJob: true,
      isOpen: true,
      title: 'Analista de TI Júnior',
      company: 'Empresa Exemplo',
      reason: 'Página individual com descrição e candidatura disponível.',
    }) }
  })

  const result = await service.validateJobListing({
    url: 'https://example.test/vaga/123',
    title: 'Analista de TI Júnior',
    company: 'Empresa Exemplo',
    platform: 'INFOJOBS',
    description: 'Descrição da vaga e requisitos.',
  })

  assert.equal(result.isOpen, true)
  assert.equal(parameters?.config?.responseMimeType, 'application/json')
  assert.ok(parameters?.config?.responseJsonSchema)
})

test('rejeita resposta vazia', async () => {
  const service = createService(async () => ({ text: '  ' }))
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_EMPTY_RESPONSE',
    status: 502,
    message: 'O Gemini não retornou conteúdo para a análise.',
  })
})

test('rejeita JSON inválido', async () => {
  const service = createService(async () => ({ text: 'não é JSON' }))
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_INVALID_RESPONSE',
    status: 502,
    message: 'O Gemini retornou uma resposta inválida.',
  })
})

test('rejeita resposta incompatível com o schema', async () => {
  const service = createService(async () => ({
    text: JSON.stringify({ matchScore: 120 }),
  }))
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_INVALID_RESPONSE',
    status: 502,
    message: 'O Gemini retornou uma resposta inválida.',
  })
})

test('controla timeout e aborta a operação', async () => {
  let receivedSignal: AbortSignal | undefined
  const service = createService(
    async (parameters) => {
      receivedSignal = parameters.config?.abortSignal
      return new Promise(() => undefined)
    },
    { timeoutMs: 5 },
  )

  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_TIMEOUT',
    status: 504,
    message: 'A análise demorou mais que o esperado.',
  })
  assert.equal(receivedSignal?.aborted, true)
})

test('mapeia autenticação inválida', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('unauthorized'), { status: 401 })
  })
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_AUTHENTICATION_ERROR',
    status: 503,
    message: 'Não foi possível conectar ao Gemini. Revise a chave configurada.',
  })
})

test('mapeia rate limit', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('too many requests'), { status: 429 })
  })
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_RATE_LIMIT',
    status: 429,
    message: 'O limite de requisições do Gemini foi atingido.',
  })
})

test('mapeia quota excedida', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('RESOURCE_EXHAUSTED: quota exceeded'), { status: 429 })
  })
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_QUOTA_EXCEEDED',
    status: 429,
    message: 'A cota da API do Gemini foi atingida.',
  })
})

test('mapeia modelo não encontrado', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('not found'), { status: 404 })
  })
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_MODEL_NOT_FOUND',
    status: 503,
    message: 'O modelo Gemini configurado não foi encontrado.',
  })
})

test('mapeia indisponibilidade da API', async () => {
  const service = createService(async () => {
    throw Object.assign(new Error('service unavailable'), { status: 503 })
  })
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_UNAVAILABLE',
    status: 503,
    message: 'Não foi possível concluir a análise neste momento.',
  })
})

test('mapeia resposta bloqueada por segurança', async () => {
  const service = createService(async () => ({
    candidates: [{ finishReason: 'SAFETY' }],
  }))
  await expectGeminiError(service.analyze(validInput), {
    code: 'GEMINI_SAFETY_BLOCKED',
    status: 422,
    message: 'A resposta foi bloqueada pelos filtros de segurança.',
  })
})
