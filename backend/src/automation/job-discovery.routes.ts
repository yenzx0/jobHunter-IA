import { Router, type Response } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import { AutomationOperationError } from './automation-errors.js'
import type { JobDiscoveryService } from './job-discovery.service.js'

const searchSchema = z.object({
  query: z.string().trim().min(2).max(200),
  locations: z.array(z.string().trim().min(1).max(120)).max(10).optional(),
  platforms: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  limit: z.number().int().min(1).max(20).optional(),
})

function sendError(response: Response, error: unknown) {
  if (error instanceof AutomationOperationError) {
    response.status(error.status).json({ error: error.message, code: error.code })
    return
  }
  response.status(500).json({
    error: 'Não foi possível pesquisar e analisar as vagas.',
    code: 'JOB_DISCOVERY_ERROR',
  })
}

export function createJobDiscoveryRouter(service: JobDiscoveryService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))
  router.post('/search', async (request, response) => {
    const input = searchSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({ error: 'Filtros de busca inválidos.', code: 'INVALID_SEARCH_FILTERS' })
      return
    }
    try {
      response.json({ data: await service.searchAnalyzeAndSave(request.userId ?? '', input.data) })
    } catch (error) {
      sendError(response, error)
    }
  })
  return router
}
