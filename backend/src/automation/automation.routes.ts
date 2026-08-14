import { Router } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import { AutomationError, type AutomationService } from './automation.service.js'
import { AutomationOperationError } from './automation-errors.js'

const searchSchema = z.object({
  query: z.string().trim().max(120).optional(),
  roles: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  locations: z.array(z.string().trim().min(1).max(120)).max(20).optional(),
  workModels: z.array(z.string().trim().min(1).max(40)).max(10).optional(),
  limit: z.number().int().min(1).max(50).optional(),
})

function sendError(response: import('express').Response, error: unknown) {
  if (error instanceof AutomationError) {
    response.status(error.status).json({ error: error.message, code: error.code })
    return
  }
  if (error instanceof AutomationOperationError) {
    response.status(error.status).json({
      error: error.message,
      code: error.code,
      data: error.actionRequired ? { actionRequired: error.actionRequired } : undefined,
    })
    return
  }
  console.error('Falha controlada na automação local.', {
    errorName: error instanceof Error ? error.name : 'UnknownError',
  })
  response.status(500).json({
    error: 'Não foi possível concluir a operação de demonstração.',
    code: 'AUTOMATION_INTERNAL_ERROR',
  })
}

export function createAutomationRouter(
  service: AutomationService,
  jwtSecret: string,
) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.post('/test/search', async (request, response) => {
    const input = searchSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({
        error: 'Os filtros da busca são inválidos.',
        code: 'AUTOMATION_INVALID_FILTERS',
      })
      return
    }
    try {
      const result = await service.searchLocalJobs(request.userId ?? '', input.data)
      response.json({ data: result })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.get('/reviews', async (request, response) => {
    try {
      response.json({ data: await service.listReviews(request.userId ?? '') })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.get('/central', async (request, response) => {
    try {
      response.json({ data: await service.getCentralOverview(request.userId ?? '') })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/vacancies/:id/retry', async (request, response) => {
    try {
      response.json({ data: await service.retryVacancy(request.userId ?? '', request.params.id) })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/vacancies/:id/prepare', async (request, response) => {
    try {
      const application = await service.prepareApplication(
        request.userId ?? '',
        request.params.id,
      )
      response.status(201).json({ data: application })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/applications/:id/approve', async (request, response) => {
    try {
      const application = await service.approveApplication(
        request.userId ?? '',
        request.params.id,
      )
      response.json({ data: application })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/applications/:id/inspect-form', async (request, response) => {
    try {
      response.json({ data: await service.inspectApplicationForm(request.userId ?? '', request.params.id) })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/applications/:id/simulate-submit', async (request, response) => {
    try {
      const application = await service.simulateSubmission(
        request.userId ?? '',
        request.params.id,
      )
      response.json({ data: application })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/applications/:id/submit', async (request, response) => {
    try {
      const application = await service.submitApprovedApplication(
        request.userId ?? '',
        request.params.id,
      )
      response.json({ data: application })
    } catch (error) {
      sendError(response, error)
    }
  })

  return router
}
