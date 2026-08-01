import { Router } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import type { VacancyService } from '../services/vacancy.service.js'

const vacancyFiltersSchema = z.object({
  status: z.string().trim().max(40).optional(),
  minimumScore: z.coerce.number().int().min(0).max(100).optional(),
})

const vacancyActionSchema = z.object({
  action: z.enum([
    'SAVE',
    'UNSAVE',
    'MANUAL_IN_PROGRESS',
    'SUBMITTED_MANUALLY',
    'DISMISS',
    'RETRY',
  ]),
})

export function createVacancyRouter(service: VacancyService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    const result = vacancyFiltersSchema.safeParse(request.query)
    if (!result.success) {
      response.status(400).json({
        error: 'Os filtros de vagas são inválidos.',
        code: 'INVALID_VACANCY_FILTERS',
      })
      return
    }

    const vacancies = await service.list(request.userId ?? '', result.data)
    response.json({ data: vacancies })
  })

  router.delete('/:id', async (request, response) => {
    const removed = await service.remove(
      request.userId ?? '',
      request.params.id ?? '',
    )
    if (!removed) {
      response.status(404).json({
        error: 'Vaga não encontrada.',
        code: 'VACANCY_NOT_FOUND',
      })
      return
    }
    response.status(204).send()
  })

  router.post('/:id/actions', async (request, response) => {
    const input = vacancyActionSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({ error: 'Ação de vaga inválida.', code: 'INVALID_VACANCY_ACTION' })
      return
    }
    const result = await service.performAction(
      request.userId ?? '',
      request.params.id ?? '',
      input.data.action,
    )
    if (!result) {
      response.status(404).json({ error: 'Vaga não encontrada.', code: 'VACANCY_NOT_FOUND' })
      return
    }
    response.json({ data: result })
  })

  return router
}
