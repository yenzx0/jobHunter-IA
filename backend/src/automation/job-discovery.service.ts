import type { JobVacancy, PrismaClient } from '../generated/prisma/client.js'
import type { AnalysisService } from '../services/analysis.service.js'
import type { AuditService } from '../services/audit.service.js'
import type { GeminiService } from '../ai/gemini-service.js'
import type { TavilyJobResult, TavilyJobSearchInput, TavilyService } from './tavily/tavily.service.js'
import type { AutomationService } from './automation.service.js'
import { AutomationOperationError } from './automation-errors.js'

export class JobDiscoveryService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly tavily: TavilyService,
    private readonly analysisService: AnalysisService,
    private readonly auditService: AuditService,
    private readonly geminiService: GeminiService,
    private readonly automationService?: AutomationService,
  ) {}

  async searchAnalyzeAndSave(userId: string, input: TavilyJobSearchInput) {
    const connectedSessions = await this.prisma.platformSession.findMany({
      where: { userId, status: 'CONNECTED' },
      select: { platform: true },
    })
    const connectedPlatforms = connectedSessions.map(({ platform }) => platform)
    const requestedPlatforms = input.platforms?.length
      ? connectedPlatforms.filter((platform) => input.platforms?.includes(platform))
      : connectedPlatforms
    if (!requestedPlatforms.length) {
      throw new AutomationOperationError(
        'PLATFORM_NOT_CONNECTED',
        'Conecte pelo menos uma plataforma no Perfil antes de buscar vagas.',
        409,
        'Abra Plataformas conectadas e conclua o login em uma plataforma.',
      )
    }
    const connectedInput = { ...input, platforms: requestedPlatforms }
    await this.auditService.record({
      userId,
      actionType: 'JOB_SEARCH_STARTED',
      entityType: 'JOB_DISCOVERY',
      platform: 'TAVILY',
      status: 'STARTED',
      summary: 'Pesquisa pública de vagas iniciada.',
      metadata: {
        locationCount: input.locations?.length ?? 0,
        platformCount: requestedPlatforms.length,
        requestedLimit: input.limit ?? 10,
      },
    })
    const results: TavilyJobResult[] = []
    const perPlatformLimit = Math.max(1, Math.ceil((input.limit ?? 30) / requestedPlatforms.length))
    let lastSearchError: unknown = null
    for (const platform of requestedPlatforms) {
      try {
        const platformResults = await this.tavily.searchJobs({
          ...connectedInput,
          platforms: [platform],
          limit: perPlatformLimit,
        })
        results.push(...platformResults)
      } catch (error) {
        lastSearchError = error
      }
    }
    const uniqueResults = [...new Map(results.map((result) => [result.dedupeKey, result])).values()]
      .slice(0, input.limit ?? 30)
    if (!uniqueResults.length && lastSearchError) throw lastSearchError
    const vacancies = []
    const candidates: JobVacancy[] = []
    let skippedDismissed = 0
    let skippedInvalid = 0

    for (const result of uniqueResults) {
      try {
          const validation = await this.geminiService.validateJobListing({
            url: result.url,
            title: result.title,
            company: result.company,
            platform: result.platform,
            description: result.description,
          })
          if (!validation.isIndividualJob || !validation.isOpen) {
            skippedInvalid += 1
            await this.auditService.record({
              userId,
              actionType: 'JOB_REJECTED_BY_GEMINI',
              entityType: 'JOB_DISCOVERY',
              platform: result.platform,
              status: 'SUCCESS',
              summary: `Link descartado antes da candidatura: ${validation.reason}`,
              metadata: { source: 'TAVILY', isIndividualJob: validation.isIndividualJob, isOpen: validation.isOpen },
            })
            continue
          }
          result.title = validation.title
          result.company = validation.company
          await this.auditService.record({
            userId,
            actionType: 'JOB_VALIDATED_BY_GEMINI',
            entityType: 'JOB_DISCOVERY',
            platform: result.platform,
            status: 'SUCCESS',
            summary: `Link validado pelo Gemini: ${validation.reason}`,
            metadata: { source: 'TAVILY', isIndividualJob: true, isOpen: true },
          })
      } catch {
          // Sem validação estruturada, não há segurança suficiente para usar
          // o link retornado pela busca como base de uma candidatura.
          skippedInvalid += 1
          await this.auditService.record({
            userId,
            actionType: 'JOB_REJECTED_BY_GEMINI',
            entityType: 'JOB_DISCOVERY',
            platform: result.platform,
            status: 'FAILED',
            summary: 'Link descartado porque o Gemini não conseguiu validar a vaga.',
            metadata: { source: 'TAVILY' },
          })
          continue
      }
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
      candidates.push(analyzed)
    }

    const applicationBatchSize = 5
    for (let offset = 0; offset < candidates.length; offset += applicationBatchSize) {
      const batch = candidates.slice(offset, offset + applicationBatchSize)
      for (const analyzed of batch) {
        const automationOutcome = this.automationService
          ? await this.automationService.processVacancyAutomatically(userId, analyzed.id)
          : null
        vacancies.push({ ...analyzed, automationOutcome })
      }
    }

    return {
      source: 'TAVILY' as const,
      vacancies,
      skippedDismissed,
      skippedInvalid,
      summary: {
        found: vacancies.length,
        analyzed: vacancies.filter(({ compatibilityScore }) => compatibilityScore !== null).length,
        submitted: vacancies.filter(({ automationOutcome }) =>
          automationOutcome?.status === 'SUBMITTED_AUTOMATICALLY').length,
        pending: vacancies.filter(({ automationOutcome }) =>
          automationOutcome?.status === 'PENDING_ACTION').length,
        applicationBatchSize,
        batches: Math.ceil(vacancies.length / applicationBatchSize),
        skippedDismissed,
        skippedInvalid,
      },
    }
  }
}
