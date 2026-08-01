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
        ...(!filters.status ? { dismissedAt: null } : {}),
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

  async performAction(
    userId: string,
    id: string,
    action: 'SAVE' | 'UNSAVE' | 'MANUAL_IN_PROGRESS' | 'SUBMITTED_MANUALLY' | 'DISMISS' | 'RETRY',
  ) {
    const vacancy = await this.prisma.jobVacancy.findFirst({ where: { id, userId } })
    if (!vacancy) return null

    if (action === 'SUBMITTED_MANUALLY') {
      const resume = await this.prisma.resume.findUnique({ where: { userId } })
      const existing = await this.prisma.application.findFirst({
        where: { userId, vacancyId: vacancy.id },
      })
      const application = existing
        ? await this.prisma.application.update({
            where: { id: existing.id },
            data: {
              status: 'SUBMITTED_MANUALLY',
              submissionMethod: 'MANUAL',
              submittedAt: new Date(),
              platform: vacancy.platform,
              scoreSnapshot: vacancy.compatibilityScore,
              selectedResumeName: resume?.originalName ?? null,
            },
          })
        : await this.prisma.application.create({
            data: {
              userId,
              vacancyId: vacancy.id,
              company: vacancy.company,
              role: vacancy.title,
              location: vacancy.location || 'Não informada',
              mode: vacancy.workModel || 'Presencial',
              status: 'SUBMITTED_MANUALLY',
              jobUrl: vacancy.jobUrl,
              platform: vacancy.platform,
              submissionMethod: 'MANUAL',
              submittedAt: new Date(),
              scoreSnapshot: vacancy.compatibilityScore,
              selectedResumeName: resume?.originalName ?? null,
            },
          })
      await this.prisma.jobVacancy.update({
        where: { id: vacancy.id },
        data: { status: 'SUBMITTED_MANUALLY', savedAt: null },
      })
      await this.auditService.record({
        userId,
        actionType: 'APPLICATION_MARKED_SUBMITTED_MANUALLY',
        entityType: 'APPLICATION',
        entityId: application.id,
        platform: vacancy.platform,
        status: 'SUCCESS',
        summary: `Candidatura manual confirmada para ${vacancy.title}.`,
        metadata: { vacancyId: vacancy.id, humanConfirmation: true },
      })
      return { vacancy: { ...vacancy, status: 'SUBMITTED_MANUALLY', savedAt: null }, application }
    }

    const data = action === 'SAVE'
      ? { status: 'SAVED', savedAt: new Date(), dismissedAt: null }
      : action === 'UNSAVE'
        ? { status: 'FOUND', savedAt: null }
        : action === 'MANUAL_IN_PROGRESS'
          ? { status: 'MANUAL_IN_PROGRESS', savedAt: new Date() }
          : action === 'DISMISS'
            ? { status: 'DISMISSED', savedAt: null, dismissedAt: new Date() }
            : { status: 'FOUND', dismissedAt: null }
    const updated = await this.prisma.jobVacancy.update({ where: { id }, data })
    await this.auditService.record({
      userId,
      actionType: `VACANCY_${action}`,
      entityType: 'JOB_VACANCY',
      entityId: vacancy.id,
      platform: vacancy.platform,
      status: 'SUCCESS',
      summary: `${action.replaceAll('_', ' ').toLowerCase()} para ${vacancy.title}.`,
      metadata: { jobUrlPresent: Boolean(vacancy.jobUrl) },
    })
    return { vacancy: updated, application: null }
  }
}
