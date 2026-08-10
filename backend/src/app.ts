import cors from 'cors'
import express, { type NextFunction, type Request, type Response } from 'express'
import { createApplicationsRouter } from './applications.js'
import { createAnalysisRouter } from './routes/analysis.routes.js'
import { createAuditRouter } from './routes/audit.routes.js'
import { InMemoryApplicationRepository } from './repositories/in-memory-application.repository.js'
import { createAuthRouter } from './routes/auth.routes.js'
import { createResumeRouter } from './routes/resume.routes.js'
import { createVacancyRouter } from './routes/vacancy.routes.js'
import type { ApplicationRepository } from './repositories/application.repository.js'
import type { AnalysisService } from './services/analysis.service.js'
import type { AuthService } from './services/auth.service.js'
import type { ResumeService } from './services/resume.service.js'
import type { AuditService } from './services/audit.service.js'
import type { VacancyService } from './services/vacancy.service.js'
import { createKnowledgeRouter } from './modules/knowledge/knowledge.routes.js'
import type { KnowledgeService } from './modules/knowledge/knowledge.service.js'
import { createRagRouter } from './modules/rag/rag.routes.js'
import type { RagService } from './modules/rag/rag.service.js'
import { createApplicationAnswerRouter } from './modules/application-answers/application-answer.routes.js'
import type { ApplicationAnswerService } from './modules/application-answers/application-answer.service.js'
import { createAutomationSettingsRouter } from './modules/automation-settings/automation-settings.routes.js'
import type { AutomationSettingsService } from './modules/automation-settings/automation-settings.service.js'
import { createResumeVersionRouter } from './modules/resume-versions/resume-version.routes.js'
import type { ResumeVersionService } from './modules/resume-versions/resume-version.service.js'
import { createAutomationRouter } from './automation/automation.routes.js'
import type { AutomationService } from './automation/automation.service.js'
import { createPlatformSessionRouter } from './automation/platform-sessions/platform-session.routes.js'
import type { PlatformSessionService } from './automation/platform-sessions/platform-session.service.js'
import { createJobDiscoveryRouter } from './automation/job-discovery.routes.js'
import type { JobDiscoveryService } from './automation/job-discovery.service.js'

type AppOptions = {
  singleUserId?: string
  authService?: AuthService
  jwtSecret?: string
  applicationRepository?: ApplicationRepository
  analysisService?: AnalysisService
  resumeService?: ResumeService
  auditService?: AuditService
  vacancyService?: VacancyService
  knowledgeService?: KnowledgeService
  ragService?: RagService
  applicationAnswerService?: ApplicationAnswerService
  automationSettingsService?: AutomationSettingsService
  resumeVersionService?: ResumeVersionService
  automationService?: AutomationService
  platformSessionService?: PlatformSessionService
  jobDiscoveryService?: JobDiscoveryService
}

export function createApp(options: AppOptions = {}) {
  const app = express()

  app.disable('x-powered-by')
  app.use(
    cors({
      origin: /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
    }),
  )
  app.use(express.json({ limit: '1mb' }))

  if (options.singleUserId) {
    app.use((request, _response, next) => {
      request.userId = options.singleUserId
      next()
    })
  }

  app.get('/api/health', (_request, response) => {
    response.status(200).json({
      status: 'ok',
      service: 'jobhunter-ai-backend',
      timestamp: new Date().toISOString(),
    })
  })

  const applicationRepository =
    options.applicationRepository ?? new InMemoryApplicationRepository()
  app.use(
    '/api/applications',
    createApplicationsRouter(
      applicationRepository,
      options.applicationRepository ? options.jwtSecret : undefined,
    ),
  )
  if (options.authService && options.jwtSecret) {
    app.use(
      '/api/auth',
      createAuthRouter(options.authService, options.jwtSecret, Boolean(options.singleUserId)),
    )
  }
  if (options.analysisService && options.jwtSecret) {
    app.use('/api/analyses', createAnalysisRouter(options.analysisService, options.jwtSecret))
  }
  if (options.resumeService && options.jwtSecret) {
    app.use('/api/resume', createResumeRouter(options.resumeService, options.jwtSecret))
  }
  if (options.vacancyService && options.jwtSecret) {
    app.use('/api/vacancies', createVacancyRouter(options.vacancyService, options.jwtSecret))
  }
  if (options.auditService && options.jwtSecret) {
    app.use('/api/audit', createAuditRouter(options.auditService, options.jwtSecret))
  }
  if (options.knowledgeService && options.jwtSecret) {
    app.use('/api/knowledge', createKnowledgeRouter(options.knowledgeService, options.jwtSecret))
  }
  if (options.ragService && options.jwtSecret) {
    app.use('/api/rag', createRagRouter(options.ragService, options.jwtSecret))
  }
  if (options.applicationAnswerService && options.jwtSecret) {
    app.use(
      '/api/application-answers',
      createApplicationAnswerRouter(options.applicationAnswerService, options.jwtSecret),
    )
  }
  if (options.automationSettingsService && options.jwtSecret) {
    app.use(
      '/api/automation/settings',
      createAutomationSettingsRouter(options.automationSettingsService, options.jwtSecret),
    )
  }
  if (options.resumeVersionService && options.jwtSecret) {
    app.use(
      '/api/resumes',
      createResumeVersionRouter(options.resumeVersionService, options.jwtSecret),
    )
  }
  if (options.automationService && options.jwtSecret) {
    app.use(
      '/api/automation',
      createAutomationRouter(options.automationService, options.jwtSecret),
    )
  }
  if (options.platformSessionService && options.jwtSecret) {
    app.use(
      '/api/platform-sessions',
      createPlatformSessionRouter(options.platformSessionService, options.jwtSecret),
    )
  }
  if (options.jobDiscoveryService && options.jwtSecret) {
    app.use(
      '/api/automation',
      createJobDiscoveryRouter(options.jobDiscoveryService, options.jwtSecret),
    )
  }

  app.use((_request, response) => {
    response.status(404).json({
      error: 'Rota não encontrada.',
    })
  })

  app.use((
    error: unknown,
    request: Request,
    response: Response,
    _next: NextFunction,
  ) => {
    console.error('Falha interna controlada na API.', {
      method: request.method,
      path: request.path,
      error,
    })
    response.status(500).json({
      error: 'Erro interno do servidor.',
      code: 'INTERNAL_ERROR',
    })
  })

  return app
}
