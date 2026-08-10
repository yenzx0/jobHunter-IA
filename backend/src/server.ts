import { createApp } from './app.js'
import { GeminiService } from './ai/gemini-service.js'
import { env } from './config/env.js'
import { prisma } from './config/prisma.js'
import { PrismaApplicationRepository } from './repositories/prisma-application.repository.js'
import { PrismaAuthRepository } from './repositories/prisma-auth.repository.js'
import { AnalysisService } from './services/analysis.service.js'
import { AuditService } from './services/audit.service.js'
import { AuthService } from './services/auth.service.js'
import { ResumeService } from './services/resume.service.js'
import { VacancyService } from './services/vacancy.service.js'
import { KnowledgeRepository } from './modules/knowledge/knowledge.repository.js'
import { KnowledgeService } from './modules/knowledge/knowledge.service.js'
import { RagRetriever } from './modules/rag/rag-retriever.js'
import { RagService } from './modules/rag/rag.service.js'
import { ApplicationAnswerService } from './modules/application-answers/application-answer.service.js'
import { AutomationSettingsService } from './modules/automation-settings/automation-settings.service.js'
import { ResumeVersionService } from './modules/resume-versions/resume-version.service.js'
import { AutomationService } from './automation/automation.service.js'
import { LocalTestJobAdapter } from './automation/platforms/generic/local-test-adapter.js'
import { PlatformSessionService } from './automation/platform-sessions/platform-session.service.js'
import { TavilyService } from './automation/tavily/tavily.service.js'
import { JobDiscoveryService } from './automation/job-discovery.service.js'
import { PlaywrightApplicationRunner } from './automation/playwright-application-runner.js'

const authRepository = new PrismaAuthRepository(prisma)
const authService = new AuthService(authRepository, env.JWT_SECRET)
const singleUserCandidates = await prisma.user.findMany({
  select: {
    id: true,
    _count: { select: { knowledgeDocuments: true, applications: true } },
    resume: { select: { id: true } },
  },
})
const selectedSingleUser = singleUserCandidates.sort((left, right) => {
  const leftScore = left._count.knowledgeDocuments * 100 + (left.resume ? 50 : 0) + left._count.applications
  const rightScore = right._count.knowledgeDocuments * 100 + (right.resume ? 50 : 0) + right._count.applications
  return rightScore - leftScore
})[0]
const singleUser = selectedSingleUser
  ?? await prisma.user.create({
    data: {
      name: 'Meu perfil',
      email: 'local@jobhunter.ai',
      passwordHash: 'LOGIN_DISABLED',
    },
  })
const applicationRepository = new PrismaApplicationRepository(prisma)
const geminiService = new GeminiService({
  apiKey: env.GEMINI_API_KEY,
  model: env.GEMINI_MODEL,
  embeddingModel: env.GEMINI_EMBEDDING_MODEL,
  timeoutMs: env.GEMINI_TIMEOUT_MS,
})
const auditService = new AuditService(prisma)
const ragRetriever = new RagRetriever(prisma, geminiService, env.RAG_MAX_CHUNKS)
const analysisService = new AnalysisService(
  prisma,
  geminiService,
  auditService,
  env.MIN_COMPATIBILITY_SCORE,
  ragRetriever,
)
const knowledgeService = new KnowledgeService(
  new KnowledgeRepository(prisma),
  geminiService,
  auditService,
)
const ragService = new RagService(
  ragRetriever,
  geminiService,
  auditService,
  env.RAG_MAX_CONTEXT_CHARACTERS,
)
const applicationAnswerService = new ApplicationAnswerService(prisma, auditService)
const automationSettingsService = new AutomationSettingsService(
  prisma,
  auditService,
  geminiService,
)
const resumeVersionService = new ResumeVersionService(prisma)
const resumeService = new ResumeService(prisma)
const vacancyService = new VacancyService(
  prisma,
  env.MIN_COMPATIBILITY_SCORE,
  auditService,
)
const platformSessionService = new PlatformSessionService(
  prisma,
  auditService,
  env.PLATFORM_SESSION_ENCRYPTION_KEY,
  env.PLATFORM_CONNECTION_TIMEOUT_MS,
  env.INTERACTIVE_PLATFORM_LOGIN_ENABLED,
)
const automationService = new AutomationService(
  prisma,
  auditService,
  new LocalTestJobAdapter(),
  platformSessionService,
  new PlaywrightApplicationRunner(),
  ragService,
)
const tavilyService = new TavilyService(env.TAVILY_API_KEY, env.TAVILY_TIMEOUT_MS)
const jobDiscoveryService = new JobDiscoveryService(
  prisma,
  tavilyService,
  analysisService,
  auditService,
  geminiService,
  automationService,
)
const app = createApp({
  singleUserId: singleUser.id,
  authService,
  jwtSecret: env.JWT_SECRET,
  applicationRepository,
  analysisService,
  resumeService,
  auditService,
  vacancyService,
  knowledgeService,
  ragService,
  applicationAnswerService,
  automationSettingsService,
  resumeVersionService,
  automationService,
  platformSessionService,
  jobDiscoveryService,
})

app.listen(env.PORT, () => {
  console.log(`JobHunter AI backend disponível em http://localhost:${env.PORT}`)
})
