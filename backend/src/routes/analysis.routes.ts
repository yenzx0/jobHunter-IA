import { Router, type Response } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import {
  AnalysisProcessingError,
  type AnalysisService,
} from '../services/analysis.service.js'

const analysisSchema = z.object({
  role: z.string().trim().min(2).max(160),
  company: z.string().trim().min(2).max(120),
  platform: z.string().trim().max(80).optional().transform((value) => value || null),
  location: z.string().trim().max(160).optional().transform((value) => value || null),
  workModel: z.string().trim().max(30).optional().transform((value) => value || null),
  jobUrl: z
    .string()
    .trim()
    .max(2048)
    .refine((value) => !value || URL.canParse(value), 'Informe uma URL válida.')
    .optional()
    .transform((value) => value || null),
  publishedAt: z.coerce.date().nullable().optional().default(null),
  description: z.string().trim().min(80).max(15000),
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
})

const retrySchema = z.object({
  language: z.enum(['pt-BR', 'en']).default('pt-BR'),
})

export function analysisErrorResponse(error: unknown) {
  if (!(error instanceof AnalysisProcessingError)) return null

  return {
    status: error.status,
    body: {
      error: error.message,
      code: error.code,
      data: error.analysis,
    },
  }
}

function sendAnalysisError(response: Response, error: unknown) {
  const controlledResponse = analysisErrorResponse(error)
  if (!controlledResponse) return false

  response.status(controlledResponse.status).json(controlledResponse.body)
  return true
}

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

    try {
      const analysis = await service.create(request.userId ?? '', result.data)
      response.status(201).json({ data: analysis })
    } catch (error) {
      if (sendAnalysisError(response, error)) return
      throw error
    }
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

    let analysis
    try {
      analysis = await service.retry(
        request.userId ?? '',
        request.params.id ?? '',
        result.data.language,
      )
    } catch (error) {
      if (sendAnalysisError(response, error)) return
      throw error
    }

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
