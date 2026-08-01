import { Router, type Response } from 'express'
import { createAuthMiddleware } from '../../middleware/auth.middleware.js'
import { AutomationOperationError } from '../automation-errors.js'
import { normalizePlatform } from './platform-config.js'
import type { PlatformSessionService } from './platform-session.service.js'

function sendError(response: Response, error: unknown) {
  if (error instanceof AutomationOperationError) {
    response.status(error.status).json({
      error: error.message,
      code: error.code,
      data: error.actionRequired ? { actionRequired: error.actionRequired } : undefined,
    })
    return
  }
  response.status(500).json({
    error: 'Não foi possível concluir a operação de sessão.',
    code: 'PLATFORM_SESSION_INTERNAL_ERROR',
  })
}

export function createPlatformSessionRouter(
  service: PlatformSessionService,
  jwtSecret: string,
) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    try {
      response.json({ data: await service.list(request.userId ?? '') })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.get('/connections/:connectionId', (request, response) => {
    const connection = service.getConnectionStatus(request.userId ?? '', request.params.connectionId)
    if (!connection) {
      response.status(404).json({
        error: 'Conexão não encontrada.',
        code: 'PLATFORM_CONNECTION_NOT_FOUND',
      })
      return
    }
    response.json({ data: connection })
  })

  router.post('/:platform/connect', (request, response) => {
    const platform = normalizePlatform(request.params.platform)
    if (!platform) {
      response.status(400).json({ error: 'Plataforma inválida.', code: 'PLATFORM_UNSUPPORTED' })
      return
    }
    try {
      const connection = service.startConnection(request.userId ?? '', platform)
      response.status(202).json({ data: connection })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.post('/:platform/validate', async (request, response) => {
    const platform = normalizePlatform(request.params.platform)
    if (!platform) {
      response.status(400).json({ error: 'Plataforma inválida.', code: 'PLATFORM_UNSUPPORTED' })
      return
    }
    try {
      response.json({ data: await service.validateSession(request.userId ?? '', platform) })
    } catch (error) {
      sendError(response, error)
    }
  })

  router.delete('/:platform', async (request, response) => {
    const platform = normalizePlatform(request.params.platform)
    if (!platform) {
      response.status(400).json({ error: 'Plataforma inválida.', code: 'PLATFORM_UNSUPPORTED' })
      return
    }
    try {
      const disconnected = await service.disconnect(request.userId ?? '', platform)
      response.status(disconnected ? 204 : 404).send()
    } catch (error) {
      sendError(response, error)
    }
  })

  return router
}
