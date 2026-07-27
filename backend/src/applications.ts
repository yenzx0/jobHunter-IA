import { Router } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from './middleware/auth.middleware.js'
import type { ApplicationRepository } from './repositories/application.repository.js'

const preparationTasks = [
  'RESEARCH_COMPANY',
  'REVIEW_JOB',
  'PREPARE_INTRO',
  'PREPARE_QUESTIONS',
  'CHECK_EQUIPMENT',
] as const

const interviewAtSchema = z
  .union([z.string().datetime({ offset: true }), z.null()])
  .optional()
  .transform((value): Date | null | undefined => {
    if (typeof value === 'string') return new Date(value)
    return value
  })

const applicationSchema = z.object({
  company: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(160),
  location: z.string().trim().min(2).max(160),
  mode: z.enum(['Remoto', 'Híbrido', 'Presencial']),
  status: z.enum(['Salva', 'Candidatado', 'Entrevista']),
  jobUrl: z.union([z.string().url(), z.literal('')]).optional(),
  notes: z.string().trim().max(2000).optional(),
  interviewAt: interviewAtSchema,
  preparation: z.array(z.enum(preparationTasks)).max(preparationTasks.length).optional(),
})

const applicationUpdateSchema = applicationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

export function createApplicationsRouter(
  repository: ApplicationRepository,
  jwtSecret?: string,
) {
  const router = Router()

  if (jwtSecret) {
    router.use(createAuthMiddleware(jwtSecret))
  }

  router.get('/', async (request, response) => {
    try {
      const applications = await repository.listByUser(request.userId ?? 'test-user')
      response.json({ data: applications })
    } catch (error) {
      console.error('[applications:list]', error)
      response.status(500).json({ error: 'Não foi possível carregar as candidaturas.' })
    }
  })

  router.post('/', async (request, response) => {
    const result = applicationSchema.safeParse(request.body)

    if (!result.success) {
      response.status(400).json({
        error: 'Dados da candidatura inválidos.',
        fields: result.error.flatten().fieldErrors,
      })
      return
    }

    try {
      const application = await repository.create(request.userId ?? 'test-user', result.data)
      response.status(201).json({ data: application })
    } catch (error) {
      console.error('[applications:create]', error)
      response.status(500).json({ error: 'Não foi possível salvar a candidatura.' })
    }
  })

  router.patch('/:id', async (request, response) => {
    const result = applicationUpdateSchema.safeParse(request.body)

    if (!result.success) {
      response.status(400).json({
        error: 'Dados da candidatura inválidos.',
        fields: result.error.flatten().fieldErrors,
      })
      return
    }

    try {
      const application = await repository.update(
        request.userId ?? 'test-user',
        request.params.id,
        result.data,
      )

      if (!application) {
        response.status(404).json({ error: 'Candidatura não encontrada.' })
        return
      }

      response.json({ data: application })
    } catch (error) {
      console.error('[applications:update]', error)
      response.status(500).json({ error: 'Não foi possível atualizar a candidatura.' })
    }
  })

  router.delete('/:id', async (request, response) => {
    try {
      const deleted = await repository.delete(
        request.userId ?? 'test-user',
        request.params.id,
      )

      if (!deleted) {
        response.status(404).json({ error: 'Candidatura não encontrada.' })
        return
      }

      response.status(204).send()
    } catch (error) {
      console.error('[applications:delete]', error)
      response.status(500).json({ error: 'Não foi possível excluir a candidatura.' })
    }
  })

  return router
}
