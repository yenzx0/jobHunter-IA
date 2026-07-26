import { Router } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import type { AnalysisService } from '../services/analysis.service.js'

const analysisSchema = z.object({
  role: z.string().trim().min(2).max(160),
  company: z.string().trim().min(2).max(120),
  jobUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((value) => !value || URL.canParse(value), 'Informe uma URL válida.')
    .optional()
    .transform((value) => value || null),
  description: z.string().trim().min(80).max(15000),
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
})

const retrySchema = z.object({
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
})

export function createAnalysisRouter(service: AnalysisService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    const analyses = await service.list(request.userId ?? '')
    response.json({ data: analyses })
  })

  router.post('/', async (request, response) => {
    const result = analysisSchema.safeParse(request.body)

    if (!result.success) {
      response.status(400).json({
        error: 'Preencha os dados da vaga corretamente.',
        code: 'INVALID_ANALYSIS_INPUT',
        fields: result.error.flatten().fieldErrors,
      })
      return
    }

    const analysis = await service.create(request.userId ?? '', result.data)
    response.status(201).json({ data: analysis })
  })

  router.post('/:id/retry', async (request, response) => {
    const result = retrySchema.safeParse(request.body)
    if (!result.success) {
      response.status(400).json({
        error: 'Idioma inválido.',
        code: 'INVALID_ANALYSIS_LANGUAGE',
      })
      return
    }

    const analysis = await service.retry(
      request.userId ?? '',
      request.params.id ?? '',
      result.data.language,
    )

    if (!analysis) {
      response.status(404).json({
        error: 'Análise não encontrada.',
        code: 'ANALYSIS_NOT_FOUND',
      })
      return
    }

    response.json({ data: analysis })
  })

  router.delete('/:id', async (request, response) => {
    const removed = await service.remove(request.userId ?? '', request.params.id ?? '')

    if (!removed) {
      response.status(404).json({
        error: 'Análise não encontrada.',
        code: 'ANALYSIS_NOT_FOUND',
      })
      return
    }

    response.status(204).send()
  })

  return router
}
