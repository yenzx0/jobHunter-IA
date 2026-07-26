import cors from 'cors'
import express from 'express'
import { createApplicationsRouter } from './applications.js'

export function createApp() {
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

  app.use('/api/applications', createApplicationsRouter())

  app.use((_request, response) => {
    response.status(404).json({
      error: 'Rota não encontrada.',
    })
  })

  return app
}
