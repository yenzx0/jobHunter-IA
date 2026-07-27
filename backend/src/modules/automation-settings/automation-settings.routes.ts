import { Router, type Request, type Response } from 'express'
import { createAuthMiddleware } from '../../middleware/auth.middleware.js'
import { automationSettingsSchema } from './automation-settings.schemas.js'
import type { AutomationSettingsService } from './automation-settings.service.js'
import { GeminiError } from '../../ai/ai-errors.js'

export function createAutomationSettingsRouter(
  service: AutomationSettingsService,
  jwtSecret: string,
) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))
  router.get('/', async (request, response) => {
    response.json({ data: await service.get(request.userId ?? '') })
  })
  router.post('/autofill', async (request, response) => {
    try {
      response.json({ data: await service.autofill(request.userId ?? '') })
    } catch (error) {
      if (error instanceof GeminiError) {
        response.status(error.status).json({ error: error.message, code: error.code })
        return
      }
      response.status(500).json({
        error: 'Não foi possível preencher as preferências automaticamente.',
        code: 'AUTOMATION_SETTINGS_AUTOFILL_ERROR',
      })
    }
  })
  const update = async (request: Request, response: Response) => {
    const input = automationSettingsSchema.safeParse(request.body)
    if (!input.success) {
      response.status(400).json({ error: 'Revise as preferências.', code: 'INVALID_AUTOMATION_SETTINGS' })
      return
    }
    response.json({ data: await service.update(request.userId ?? '', input.data) })
  }
  router.patch('/', update)
  router.put('/', update)
  return router
}
