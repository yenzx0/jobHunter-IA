import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import type { AuditService } from '../services/audit.service.js'
import type { JobPlatformAdapter } from './job-platform-adapter.js'
import type {
  AutomationApplicationDraft,
  AutomationJobSearchFilters,
} from './types.js'
import { AutomationOperationError } from './automation-errors.js'
import { normalizePlatform } from './platform-sessions/platform-config.js'
import type { PlatformSessionService } from './platform-sessions/platform-session.service.js'
import type {
  AutomationStage,
  PlaywrightApplicationRunner,
} from './playwright-application-runner.js'

type AutomationErrorCode =
  | 'AUTOMATION_PLATFORM_UNSUPPORTED'
  | 'AUTOMATION_VACANCY_NOT_FOUND'
  | 'AUTOMATION_VACANCY_NOT_ANALYZED'
  | 'AUTOMATION_SCORE_TOO_LOW'
  | 'AUTOMATION_RESUME_REQUIRED'
  | 'AUTOMATION_APPLICATION_NOT_FOUND'
  | 'AUTOMATION_REVIEW_REQUIRED'
  | 'AUTOMATION_DAILY_LIMIT'
  | 'AUTOMATION_INVALID_DRAFT'

export class AutomationError extends Error {
  constructor(
    readonly code: AutomationErrorCode,
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

type StoredPreparation = {
  draft: AutomationApplicationDraft
  approval: {
    required: true
    approved: boolean
    approvedAt: string | null
    approvedBy: string | null
  }
  submission?: {
    status: string
    submittedAt: string | null
    message: string
    manualActionReasons: string[]
  }
}

function stringList(value: Prisma.JsonValue | undefined): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : []
}

function asInputJson(value: unknown) {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue
}

function parsePreparation(value: Prisma.JsonValue | null): StoredPreparation {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new AutomationError(
      'AUTOMATION_INVALID_DRAFT',
      'O rascunho da candidatura é inválido.',
      422,
    )
  }
  const preparation = value as Record<string, unknown>
  const draft = preparation.draft
  const approval = preparation.approval
  if (
    !draft
    || typeof draft !== 'object'
    || Array.isArray(draft)
    || !approval
    || typeof approval !== 'object'
    || Array.isArray(approval)
  ) {
    throw new AutomationError(
      'AUTOMATION_INVALID_DRAFT',
      'O rascunho da candidatura está incompleto.',
      422,
    )
  }
  return preparation as StoredPreparation
}

export class AutomationService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly auditService: AuditService,
    private readonly adapter: JobPlatformAdapter,
    private readonly platformSessionService?: PlatformSessionService,
    private readonly applicationRunner?: PlaywrightApplicationRunner,
  ) {}

  async searchLocalJobs(userId: string, filters: AutomationJobSearchFilters) {
    const settings = await this.prisma.automationSettings.findUnique({ where: { userId } })
    const effectiveFilters: AutomationJobSearchFilters = {
      ...filters,
      roles: filters.roles?.length
        ? filters.roles
        : stringList(settings?.allowedRoles),
      locations: filters.locations?.length
        ? filters.locations
        : stringList(settings?.allowedLocations),
      workModels: filters.workModels?.length
        ? filters.workModels
        : stringList(settings?.allowedWorkModes),
    }

    await this.auditService.record({
      userId,
      actionType: 'JOB_SEARCH_STARTED',
      entityType: 'AUTOMATION',
      platform: this.adapter.platformName,
      status: 'STARTED',
      summary: 'Busca local de demonstração iniciada.',
      metadata: {
        queryProvided: Boolean(effectiveFilters.query),
        roleFilterCount: effectiveFilters.roles?.length ?? 0,
        locationFilterCount: effectiveFilters.locations?.length ?? 0,
        workModelFilterCount: effectiveFilters.workModels?.length ?? 0,
      },
    })

    const listings = await this.adapter.searchJobs(effectiveFilters)
    const vacancies = []
    for (const listing of listings) {
      const existing = await this.prisma.jobVacancy.findFirst({
        where: { userId, jobUrl: listing.jobUrl },
      })
      const data = {
        title: listing.title,
        company: listing.company,
        platform: listing.platform,
        location: listing.location,
        workModel: listing.workModel,
        jobUrl: listing.jobUrl,
        description: listing.description,
        publishedAt: listing.publishedAt,
        status: 'FOUND',
      }
      const vacancy = existing
        ? await this.prisma.jobVacancy.update({ where: { id: existing.id }, data })
        : await this.prisma.jobVacancy.create({ data: { ...data, userId } })
      vacancies.push(vacancy)

      await this.auditService.record({
        userId,
        actionType: 'JOB_FOUND',
        entityType: 'JOB_VACANCY',
        entityId: vacancy.id,
        platform: listing.platform,
        status: 'SUCCESS',
        summary: `Vaga de demonstração encontrada: ${listing.title}.`,
        metadata: {
          workModel: listing.workModel,
          requiresCaptcha: listing.requiresCaptcha,
          requiresAuthentication: listing.requiresAuthentication,
        },
      })
    }

    return {
      simulated: true,
      platform: this.adapter.platformName,
      vacancies,
    }
  }

  async prepareApplication(userId: string, vacancyId: string) {
    const [vacancy, user, settings, resume, approvedAnswers] = await Promise.all([
      this.prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId } }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          city: true,
          desiredRole: true,
          bio: true,
          skills: true,
        },
      }),
      this.prisma.automationSettings.findUnique({ where: { userId } }),
      this.prisma.resume.findUnique({ where: { userId } }),
      this.prisma.applicationAnswer.findMany({
        where: { userId, active: true },
        select: {
          originalQuestion: true,
          answerValue: true,
          category: true,
          sensitive: true,
        },
      }),
    ])

    if (!vacancy || !user) {
      throw new AutomationError(
        'AUTOMATION_VACANCY_NOT_FOUND',
        'A vaga não foi encontrada.',
        404,
      )
    }
    if (!vacancy.jobUrl) {
      throw new AutomationError(
        'AUTOMATION_PLATFORM_UNSUPPORTED',
        'A vaga não possui um endereço válido para candidatura.',
        422,
      )
    }
    if (vacancy.compatibilityScore === null) {
      throw new AutomationError(
        'AUTOMATION_VACANCY_NOT_ANALYZED',
        'Analise a vaga com o Gemini antes de preparar a candidatura.',
        409,
      )
    }
    const minimumScore = settings?.minimumCompatibility ?? 60
    if (vacancy.compatibilityScore < minimumScore) {
      throw new AutomationError(
        'AUTOMATION_SCORE_TOO_LOW',
        `A vaga está abaixo do score mínimo de ${minimumScore}%.`,
        422,
      )
    }
    if (!resume) {
      throw new AutomationError(
        'AUTOMATION_RESUME_REQUIRED',
        'Anexe um currículo antes de preparar a candidatura.',
        422,
      )
    }

    const candidate = {
      userId,
      name: user.name,
      email: user.email,
      city: user.city,
      desiredRole: user.desiredRole,
      professionalSummary: user.bio,
      skills: user.skills,
      resume: {
        id: resume.id,
        originalName: resume.originalName,
        mimeType: resume.mimeType,
        size: resume.size,
      },
      approvedAnswers: approvedAnswers.map((answer) => ({
        question: answer.originalQuestion,
        answer: answer.answerValue,
        category: answer.category,
        sensitive: answer.sensitive,
      })),
    }
    let draft: AutomationApplicationDraft
    if (vacancy.platform === this.adapter.platformName) {
      const job = await this.adapter.readJobDetails(vacancy.jobUrl)
      draft = await this.adapter.prepareApplication(job, candidate)
    } else {
      const platform = normalizePlatform(vacancy.platform ?? '')
      if (!platform) {
        throw new AutomationError(
          'AUTOMATION_PLATFORM_UNSUPPORTED',
          'Esta plataforma ainda não possui conexão assistida.',
          422,
        )
      }
      const latestAnalysis = await this.prisma.vacancyAnalysis.findFirst({
        where: { userId, vacancyId: vacancy.id, status: 'COMPLETED' },
        orderBy: { createdAt: 'desc' },
      })
      const result = latestAnalysis?.result && typeof latestAnalysis.result === 'object'
        && !Array.isArray(latestAnalysis.result)
        ? latestAnalysis.result as Record<string, unknown>
        : null
      draft = {
        platform,
        vacancyExternalId: vacancy.externalId ?? vacancy.id,
        jobUrl: vacancy.jobUrl,
        role: vacancy.title,
        company: vacancy.company,
        candidateName: user.name,
        candidateEmail: user.email,
        resumeId: resume.id,
        resumeName: resume.originalName,
        applicationMessage: typeof result?.applicationMessage === 'string'
          ? result.applicationMessage
          : `Olá, gostaria de me candidatar à vaga de ${vacancy.title}.`,
        questions: approvedAnswers.map((answer) => ({
          id: answer.originalQuestion,
          label: answer.originalQuestion,
          answer: answer.answerValue,
          source: 'APPROVED_ANSWER' as const,
          requiresManualReview: answer.sensitive,
          sensitive: answer.sensitive,
        })),
        requiresCaptcha: false,
        requiresAuthentication: true,
        manualActionReasons: [],
      }
    }
    const preparation: StoredPreparation = {
      draft,
      approval: {
        required: true,
        approved: false,
        approvedAt: null,
        approvedBy: null,
      },
    }

    const application = await this.prisma.application.create({
      data: {
        userId,
        vacancyId: vacancy.id,
        company: vacancy.company,
        role: vacancy.title,
        location: vacancy.location || 'Não informada',
        mode: vacancy.workModel || 'Presencial',
        status: 'Aguardando revisão',
        jobUrl: vacancy.jobUrl,
        notes: 'Candidatura de demonstração preparada. Nenhum site real foi acessado.',
        preparation: asInputJson(preparation),
        platform: vacancy.platform,
        scoreSnapshot: vacancy.compatibilityScore,
        selectedResumeName: resume.originalName,
      },
    })
    await this.prisma.jobVacancy.update({
      where: { id: vacancy.id },
      data: { status: 'AWAITING_REVIEW' },
    })
    await this.auditService.record({
      userId,
      actionType: 'APPLICATION_PREPARED',
      entityType: 'APPLICATION',
      entityId: application.id,
      platform: this.adapter.platformName,
      status: 'AWAITING_REVIEW',
      summary: `Candidatura de demonstração preparada para ${vacancy.title}.`,
      metadata: {
        vacancyId: vacancy.id,
        resumeSelected: true,
        questionCount: draft.questions.length,
        manualActionRequired: draft.manualActionReasons.length > 0,
        humanReviewRequired: true,
      },
    })
    return application
  }

  listReviews(userId: string) {
    return this.prisma.application.findMany({
      where: {
        userId,
        status: {
          in: [
            'Aguardando revisão',
            'Aprovada',
            'Envio simulado',
            'Exige ação manual',
          ],
        },
      },
      orderBy: { updatedAt: 'desc' },
    })
  }

  async approveApplication(userId: string, applicationId: string) {
    const application = await this.findApplication(userId, applicationId)
    if (application.status !== 'Aguardando revisão') {
      throw new AutomationError(
        'AUTOMATION_REVIEW_REQUIRED',
        'A candidatura não está aguardando revisão.',
        409,
      )
    }
    const preparation = parsePreparation(application.preparation)
    preparation.approval = {
      required: true,
      approved: true,
      approvedAt: new Date().toISOString(),
      approvedBy: userId,
    }
    const updated = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        status: 'Aprovada',
        preparation: asInputJson(preparation),
      },
    })
    await this.auditService.record({
      userId,
      actionType: 'APPLICATION_APPROVED',
      entityType: 'APPLICATION',
      entityId: application.id,
      platform: preparation.draft.platform,
      status: 'SUCCESS',
      summary: `Revisão humana aprovada para ${application.role}.`,
      metadata: { vacancyId: application.vacancyId, humanApproval: true },
    })
    return updated
  }

  async simulateSubmission(userId: string, applicationId: string) {
    const application = await this.findApplication(userId, applicationId)
    const preparation = parsePreparation(application.preparation)
    if (application.status !== 'Aprovada' || !preparation.approval.approved) {
      await this.auditService.record({
        userId,
        actionType: 'APPLICATION_SUBMISSION_BLOCKED',
        entityType: 'APPLICATION',
        entityId: application.id,
        platform: preparation.draft.platform,
        status: 'BLOCKED',
        summary: `Envio bloqueado para ${application.role}: aprovação humana ausente.`,
        metadata: { vacancyId: application.vacancyId, humanApproval: false },
      })
      throw new AutomationError(
        'AUTOMATION_REVIEW_REQUIRED',
        'Revise e aprove a candidatura antes de continuar.',
        409,
      )
    }

    const settings = await this.prisma.automationSettings.findUnique({ where: { userId } })
    const startOfDay = new Date()
    startOfDay.setHours(0, 0, 0, 0)
    const submittedToday = await this.prisma.application.count({
      where: {
        userId,
        status: 'Envio simulado',
        updatedAt: { gte: startOfDay },
      },
    })
    const dailyLimit = settings?.maximumApplicationsPerDay ?? 10
    if (submittedToday >= dailyLimit) {
      throw new AutomationError(
        'AUTOMATION_DAILY_LIMIT',
        `O limite diário de ${dailyLimit} candidaturas foi atingido.`,
        429,
      )
    }

    const result = await this.adapter.submitApplication(preparation.draft, {
      approvedByUser: true,
      approvedAt: preparation.approval.approvedAt ?? new Date().toISOString(),
    })
    preparation.submission = result
    const status = result.status === 'SIMULATED_SUBMITTED'
      ? 'Envio simulado'
      : 'Exige ação manual'
    const updated = await this.prisma.application.update({
      where: { id: application.id },
      data: {
        status,
        preparation: asInputJson(preparation),
      },
    })
    if (application.vacancyId) {
      await this.prisma.jobVacancy.update({
        where: { id: application.vacancyId },
        data: {
          status: result.status === 'SIMULATED_SUBMITTED'
            ? 'APPLICATION_SIMULATED'
            : 'MANUAL_ACTION_REQUIRED',
        },
      })
    }
    await this.auditService.record({
      userId,
      actionType: result.status === 'SIMULATED_SUBMITTED'
        ? 'APPLICATION_SUBMITTED_SIMULATED'
        : 'MANUAL_ACTION_REQUIRED',
      entityType: 'APPLICATION',
      entityId: application.id,
      platform: preparation.draft.platform,
      status: result.status,
      summary: result.message,
      metadata: {
        vacancyId: application.vacancyId,
        humanApproval: true,
        realSubmission: false,
        manualActionReasons: result.manualActionReasons,
      },
    })
    return updated
  }

  async submitApprovedApplication(userId: string, applicationId: string) {
    if (!this.platformSessionService || !this.applicationRunner) {
      throw new AutomationOperationError(
        'TEMPORARY_FAILURE',
        'O serviço de candidatura assistida não está disponível.',
        503,
      )
    }
    const application = await this.findApplication(userId, applicationId)
    const preparation = parsePreparation(application.preparation)
    if (application.status !== 'Aprovada' || !preparation.approval.approved) {
      throw new AutomationError(
        'AUTOMATION_REVIEW_REQUIRED',
        'Revise e aprove a candidatura antes de continuar.',
        409,
      )
    }
    const platform = normalizePlatform(preparation.draft.platform)
    if (!platform) {
      throw new AutomationOperationError(
        'FORM_NOT_SUPPORTED',
        'Esta plataforma ainda não possui candidatura assistida.',
        422,
        'Abra a vaga e candidate-se manualmente.',
      )
    }
    const resume = await this.prisma.resume.findFirst({
      where: { id: preparation.draft.resumeId, userId },
    })
    if (!resume) {
      throw new AutomationError(
        'AUTOMATION_RESUME_REQUIRED',
        'O currículo selecionado não está mais disponível.',
        422,
      )
    }

    await this.recordStage(userId, applicationId, application.vacancyId, platform, 'STARTING')
    await this.recordStage(userId, applicationId, application.vacancyId, platform, 'OPENING_BROWSER')
    await this.platformSessionService.validateSession(userId, platform)
    const authenticated = await this.platformSessionService.getAuthenticatedContext(userId, platform)
    try {
      const confirmation = await this.applicationRunner.run({
        page: authenticated.page,
        draft: preparation.draft,
        resume: { originalName: resume.originalName, data: resume.data },
        onStage: (stage) => this.recordStage(
          userId,
          applicationId,
          application.vacancyId,
          platform,
          stage,
        ).then(() => undefined),
      })
      const submittedAt = new Date()
      preparation.submission = {
        status: 'SUBMITTED_AUTOMATICALLY',
        submittedAt: submittedAt.toISOString(),
        message: 'Envio confirmado pela plataforma.',
        manualActionReasons: [],
      }
      const [updated] = await this.prisma.$transaction([
        this.prisma.application.update({
          where: { id: application.id },
          data: {
            status: 'SUBMITTED_AUTOMATICALLY',
            submissionMethod: 'ASSISTED',
            submittedAt,
            externalApplicationId: confirmation.externalApplicationId,
            preparation: asInputJson(preparation),
          },
        }),
        ...(application.vacancyId
          ? [this.prisma.jobVacancy.update({
              where: { id: application.vacancyId },
              data: { status: 'SUBMITTED_AUTOMATICALLY', savedAt: null },
            })]
          : []),
      ])
      await this.auditService.record({
        userId,
        actionType: 'APPLICATION_SUBMITTED_AUTOMATICALLY',
        entityType: 'APPLICATION',
        entityId: application.id,
        platform,
        status: 'SUCCESS',
        summary: `Envio confirmado para ${application.role}.`,
        metadata: {
          vacancyId: application.vacancyId,
          evidence: confirmation.evidence,
          externalApplicationIdPresent: Boolean(confirmation.externalApplicationId),
          humanApproval: true,
        },
      })
      return updated
    } catch (error) {
      const controlled = error instanceof AutomationOperationError
        ? error
        : new AutomationOperationError(
            'TEMPORARY_FAILURE',
            'A candidatura falhou antes de ser confirmada.',
            503,
          )
      await this.recordStage(
        userId,
        applicationId,
        application.vacancyId,
        platform,
        controlled.actionRequired ? 'MANUAL_REQUIRED' : 'FAILED',
        controlled,
      )
      if (application.vacancyId) {
        await this.prisma.jobVacancy.update({
          where: { id: application.vacancyId },
          data: { status: controlled.actionRequired ? 'MANUAL_ACTION_REQUIRED' : 'ERROR' },
        })
      }
      throw controlled
    } finally {
      await authenticated.context.close().catch(() => undefined)
      await authenticated.browser.close().catch(() => undefined)
    }
  }

  private async recordStage(
    userId: string,
    applicationId: string,
    vacancyId: string | null,
    platform: string,
    stage: AutomationStage,
    error?: AutomationOperationError,
  ) {
    const application = await this.prisma.application.findUnique({
      where: { id: applicationId },
      select: { jobUrl: true },
    })
    await this.prisma.automationAttempt.create({
      data: {
        userId,
        applicationId,
        vacancyId,
        platform,
        stage,
        status: error ? 'FAILED' : stage,
        errorCode: error?.code,
        errorMessage: error?.message.slice(0, 500),
        actionRequired: error?.actionRequired?.slice(0, 500),
        jobUrl: application?.jobUrl,
      },
    })
    await this.auditService.record({
      userId,
      actionType: `AUTOMATION_${stage}`,
      entityType: 'APPLICATION',
      entityId: applicationId,
      platform,
      status: error ? 'FAILED' : stage,
      summary: error?.message ?? `Automação avançou para ${stage}.`,
      metadata: {
        vacancyId,
        errorCode: error?.code,
        actionRequired: error?.actionRequired,
      },
    })
  }

  private async findApplication(userId: string, applicationId: string) {
    const application = await this.prisma.application.findFirst({
      where: { id: applicationId, userId },
    })
    if (!application) {
      throw new AutomationError(
        'AUTOMATION_APPLICATION_NOT_FOUND',
        'A candidatura não foi encontrada.',
        404,
      )
    }
    return application
  }
}
