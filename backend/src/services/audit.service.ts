import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import { sanitizeAuditMetadata } from '../audit/audit-sanitizer.js'

export type AuditEventInput = {
  userId: string
  actionType: string
  entityType: string
  entityId?: string | null
  platform?: string | null
  status: string
  summary: string
  metadata?: Record<string, unknown> | null
}

export type AuditListFilters = {
  actionType?: string
  entityType?: string
  entityId?: string
  platform?: string
  status?: string
  dateFrom?: Date
  dateTo?: Date
  limit?: number
}

export class AuditService {
  constructor(private readonly prisma: PrismaClient) {}

  record(input: AuditEventInput) {
    const metadata = sanitizeAuditMetadata(input.metadata)

    return this.prisma.auditLog.create({
      data: {
        userId: input.userId,
        actionType: input.actionType,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        platform: input.platform ?? null,
        status: input.status,
        summary: input.summary.trim().slice(0, 500),
        metadata: metadata
          ? metadata as Prisma.InputJsonValue
          : Prisma.DbNull,
      },
    })
  }

  list(userId: string, filters: AuditListFilters = {}) {
    const limit = Math.max(1, Math.min(filters.limit ?? 100, 200))

    return this.prisma.auditLog.findMany({
      where: {
        userId,
        ...(filters.actionType ? { actionType: filters.actionType } : {}),
        ...(filters.entityType ? { entityType: filters.entityType } : {}),
        ...(filters.entityId ? { entityId: filters.entityId } : {}),
        ...(filters.platform ? { platform: filters.platform } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.dateFrom || filters.dateTo
          ? {
              createdAt: {
                ...(filters.dateFrom ? { gte: filters.dateFrom } : {}),
                ...(filters.dateTo ? { lte: filters.dateTo } : {}),
              },
            }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: limit,
    })
  }
}
