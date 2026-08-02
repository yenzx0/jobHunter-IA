import type { PrismaClient } from '../generated/prisma/client.js'
import type { AnalysisService } from '../services/analysis.service.js'
import type { AuditService } from '../services/audit.service.js'
import type { TavilyJobSearchInput, TavilyService } from './tavily/tavily.service.js'
import type { AutomationService } from './automation.service.js'

export class JobDiscoveryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly tavily: TavilyService,
    private readonly analysisService: AnalysisService,
    private readonly auditService: AuditService,
    private readonly automationService?: AutomationService,
  ) {}

  async searchAnalyzeAndSave(userId: string, input: TavilyJobSearchInput) {
    await this.auditService.record({
      userId,
      actionType: 'JOB_SEARCH_STARTED',
      entityType: 'JOB_DISCOVERY',
      platform: 'TAVILY',
      status: 'STARTED',
      summary: 'Pesquisa pública de vagas iniciada.',
      metadata: {
        locationCount: input.locations?.length ?? 0,
        platformCount: input.platforms?.length ?? 0,
        requestedLimit: input.limit ?? 10,
      },
    })
    const results = await this.tavily.searchJobs(input)
    const vacancies = []
    let skippedDismissed = 0

    for (const result of results) {
      const existing = await this.prisma.jobVacancy.findUnique({
        where: { userId_dedupeKey: { userId, dedupeKey: result.dedupeKey } },
      })
      if (existing?.dismissedAt || existing?.status === 'DISMISSED') {
        skippedDismissed += 1
        continue
      }
      const vacancy = existing
        ? await this.prisma.jobVacancy.update({
            where: { id: existing.id },
            data: {
              title: result.title,
              company: result.company,
              platform: result.platform,
              externalId: result.externalId,
              location: result.location,
              jobUrl: result.url,
              description: result.description,
              publishedAt: result.publishedAt,
            },
          })
        : await this.prisma.jobVacancy.create({
            data: {
              userId,
              title: result.title,
              company: result.company,
              platform: result.platform,
              externalId: result.externalId,
              dedupeKey: result.dedupeKey,
              location: result.location,
              jobUrl: result.url,
              description: result.description,
              publishedAt: result.publishedAt,
              status: 'FOUND',
            },
          })

      await this.auditService.record({
        userId,
        actionType: existing ? 'JOB_UPDATED' : 'JOB_FOUND',
        entityType: 'JOB_VACANCY',
        entityId: vacancy.id,
        platform: result.platform,
        status: 'SUCCESS',
        summary: `${result.title} encontrada em fonte pública.`,
        metadata: { source: 'TAVILY', deduplicated: Boolean(existing) },
      })

      let analyzed = vacancy
      if (vacancy.compatibilityScore === null) {
        try {
          await this.prisma.jobVacancy.update({
            where: { id: vacancy.id },
            data: { status: 'ANALYZING' },
          })
          await this.analysisService.analyzeExistingVacancy(userId, vacancy.id, 'pt-BR')
          analyzed = await this.prisma.jobVacancy.findUniqueOrThrow({ where: { id: vacancy.id } })
        } catch {
          analyzed = await this.prisma.jobVacancy.update({
            where: { id: vacancy.id },
            data: { status: 'ERROR' },
          })
        }
      }
      const automationOutcome = this.automationService
        ? await this.automationService.processVacancyAutomatically(userId, analyzed.id)
        : null
      vacancies.push({ ...analyzed, automationOutcome })
    }

    return {
      source: 'TAVILY' as const,
      vacancies,
      skippedDismissed,
      summary: {
        found: vacancies.length,
        analyzed: vacancies.filter(({ compatibilityScore }) => compatibilityScore !== null).length,
        submitted: vacancies.filter(({ automationOutcome }) =>
          automationOutcome?.status === 'SUBMITTED_AUTOMATICALLY').length,
        pending: vacancies.filter(({ automationOutcome }) =>
          automationOutcome?.status === 'PENDING_ACTION').length,
        skippedDismissed,
      },
    }
  }
}
