import cors from 'cors'
import express from 'express'
import { createApplicationsRouter } from './applications.js'
import { createAnalysisRouter } from './routes/analysis.routes.js'
import { InMemoryApplicationRepository } from './repositories/in-memory-application.repository.js'
import { createAuthRouter } from './routes/auth.routes.js'
import { createResumeRouter } from './routes/resume.routes.js'
import type { ApplicationRepository } from './repositories/application.repository.js'
import type { AnalysisService } from './services/analysis.service.js'
import type { AuthService } from './services/auth.service.js'
import type { ResumeService } from './services/resume.service.js'

type AppOptions = {
  authService?: AuthService
  jwtSecret?: string
  applicationRepository?: ApplicationRepository
  analysisService?: AnalysisService
  resumeService?: ResumeService
}

export function createApp(options: AppOptions = {}) {
  const app = express()

  app.disable('x-powered-by')
  app.use(
    cors({
      origin: ['http://localhost:5173', 'http://127.0.0.1:5173'],
    }),
  )
  app.use(express.json({ limit: '1mb' }))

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
    app.use('/api/auth', createAuthRouter(options.authService, options.jwtSecret))
  }
  if (options.analysisService && options.jwtSecret) {
    app.use('/api/analyses', createAnalysisRouter(options.analysisService, options.jwtSecret))
  }
  if (options.resumeService && options.jwtSecret) {
    app.use('/api/resume', createResumeRouter(options.resumeService, options.jwtSecret))
  }

  app.use((_request, response) => {
    response.status(404).json({
      error: 'Rota não encontrada.',
    })
  })

  return app
}
