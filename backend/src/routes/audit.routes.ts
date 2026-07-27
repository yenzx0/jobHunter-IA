import { Router } from 'express'
import { z } from 'zod'
import { createAuthMiddleware } from '../middleware/auth.middleware.js'
import type { AuditService } from '../services/audit.service.js'

const auditFiltersSchema = z.object({
  actionType: z.string().trim().max(80).optional(),
  entityType: z.string().trim().max(50).optional(),
  entityId: z.string().trim().max(191).optional(),
  platform: z.string().trim().max(80).optional(),
  status: z.string().trim().max(30).optional(),
  dateFrom: z.coerce.date().optional(),
  dateTo: z.coerce.date().optional(),
  limit: z.coerce.number().int().min(1).max(200).default(100),
})

export function createAuditRouter(service: AuditService, jwtSecret: string) {
  const router = Router()
  router.use(createAuthMiddleware(jwtSecret))

  router.get('/', async (request, response) => {
    const result = auditFiltersSchema.safeParse(request.query)
    if (!result.success) {
      response.status(400).json({
        error: 'Os filtros de auditoria são inválidos.',
        code: 'INVALID_AUDIT_FILTERS',
      })
      return
    }

    const entries = await service.list(request.userId ?? '', result.data)
    response.json({ data: entries })
  })

  return router
}
