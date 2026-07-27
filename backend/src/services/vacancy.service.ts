import type { PrismaClient } from '../generated/prisma/client.js'
import { normalizeStoredAnalysisResult } from '../analysis/analysis-result.js'
import type { AuditService } from './audit.service.js'

export type VacancyListFilters = {
  status?: string
  minimumScore?: number
}

export class VacancyService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly minimumCompatibilityScore: number,
    private readonly auditService: AuditService,
  ) {}

  async list(userId: string, filters: VacancyListFilters = {}) {
    const vacancies = await this.prisma.jobVacancy.findMany({
      where: {
        userId,
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.minimumScore !== undefined
          ? { compatibilityScore: { gte: filters.minimumScore } }
          : {}),
      },
      include: {
        analyses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            status: true,
            result: true,
            error: true,
            createdAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    })

    return vacancies.map(({ analyses, ...vacancy }) => ({
      ...vacancy,
      latestAnalysis: analyses[0]
        ? {
            ...analyses[0],
            result: normalizeStoredAnalysisResult(
              analyses[0].result,
              this.minimumCompatibilityScore,
            ),
          }
        : null,
    }))
  }

  async remove(userId: string, id: string) {
    const vacancy = await this.prisma.jobVacancy.findFirst({
      where: { id, userId },
    })
    if (!vacancy) return false

    await this.prisma.jobVacancy.delete({ where: { id } })
    await this.auditService.record({
      userId,
      actionType: 'VACANCY_DELETED',
      entityType: 'JOB_VACANCY',
      entityId: id,
      platform: vacancy.platform,
      status: 'SUCCESS',
      summary: `Vaga ${vacancy.title} removida do painel.`,
    })
    return true
  }
}
