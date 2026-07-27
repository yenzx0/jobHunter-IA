import { Router, type Response } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../../middleware/auth.middleware.js'
import {
  applicationAnswerSchema,
  updateApplicationAnswerSchema,
} from './application-answer.schemas.js'
import {
  ApplicationAnswerError,
  type ApplicationAnswerService,
} from './application-answer.service.js'

const idSchema = z.string().uuid()

function handleError(response: Response, error: unknown) {
  if (!(error instanceof ApplicationAnswerError)) return false
  response.status(error.status).json({ error: error.message, code: error.code })
  return true
}

export function createApplicationAnswerRouter(
  service: ApplicationAnswerService,
  jwtSecret: string,
) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    response.json({ data: await service.list(request.userId ?? '') })
  })
  router.post('/', async (request, response) => {
    const input = applicationAnswerSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({ error: 'Revise a pergunta e a resposta.', code: 'INVALID_APPLICATION_ANSWER' })
      return
    }
    try {
      response.status(201).json({ data: await service.create(request.userId ?? '', input.data) })
    } catch (error) {
      if (!handleError(response, error)) throw error
    }
  })
  router.patch('/:id', async (request, response) => {
    const id = idSchema.safeParse(request.params.id)
    const input = updateApplicationAnswerSchema.safeParse(request.body)
    if (!id.success || !input.success) {
      response.status(400).json({ error: 'Dados inválidos.', code: 'INVALID_APPLICATION_ANSWER' })
      return
    }
    try {
      response.json({ data: await service.update(request.userId ?? '', id.data, input.data) })
    } catch (error) {
      if (!handleError(response, error)) throw error
    }
  })
  router.delete('/:id', async (request, response) => {
    const id = idSchema.safeParse(request.params.id)
    if (!id.success) {
      response.status(400).json({ error: 'Identificador inválido.', code: 'INVALID_ID' })
      return
    }
    try {
      await service.remove(request.userId ?? '', id.data)
      response.status(204).send()
    } catch (error) {
      if (!handleError(response, error)) throw error
    }
  })
  return router
}
