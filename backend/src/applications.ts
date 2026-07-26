import { randomUUID } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'

const applicationSchema = z.object({
  company: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(160),
  location: z.string().trim().min(2).max(160),
  mode: z.enum(['Remoto', 'Híbrido', 'Presencial']),
  status: z.enum(['Salva', 'Candidatado', 'Entrevista']),
  jobUrl: z.union([z.string().url(), z.literal('')]).optional(),
  notes: z.string().trim().max(2000).optional(),
})

const applicationUpdateSchema = applicationSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

type ApplicationInput = z.infer<typeof applicationSchema>

type ApplicationRecord = ApplicationInput & {
  id: string
  createdAt: string
  updatedAt: string
}

export function createApplicationsRouter() {
  const router = Router()
  const applications = new Map<string, ApplicationRecord>()

  router.get('/', (_request, response) => {
    response.json({
      data: Array.from(applications.values()),
    })
  })

  router.post('/', (request, response) => {
    const result = applicationSchema.safeParse(request.body)

    if (!result.success) {
      response.status(400).json({
        error: 'Dados da candidatura inválidos.',
        fields: result.error.flatten().fieldErrors,
      })
      return
    }

    const now = new Date().toISOString()
    const application: ApplicationRecord = {
      ...result.data,
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
    }

    applications.set(application.id, application)
    response.status(201).json({ data: application })
  })

  router.patch('/:id', (request, response) => {
    const application = applications.get(request.params.id)

    if (!application) {
      response.status(404).json({ error: 'Candidatura não encontrada.' })
      return
    }

    const result = applicationUpdateSchema.safeParse(request.body)

    if (!result.success) {
      response.status(400).json({
        error: 'Dados da candidatura inválidos.',
        fields: result.error.flatten().fieldErrors,
      })
      return
    }

    const updatedApplication: ApplicationRecord = {
      ...application,
      ...result.data,
      updatedAt: new Date().toISOString(),
    }

    applications.set(application.id, updatedApplication)
    response.json({ data: updatedApplication })
  })

  router.delete('/:id', (request, response) => {
    if (!applications.delete(request.params.id)) {
      response.status(404).json({ error: 'Candidatura não encontrada.' })
      return
    }

    response.status(204).send()
  })

  return router
}
