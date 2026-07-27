import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import type { AuditService } from '../services/audit.service.js'
import type { JobPlatformAdapter } from './job-platform-adapter.js'
import type {
  AutomationApplicationDraft,
  AutomationJobSearchFilters,
} from './types.js'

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
    if (vacancy.platform !== this.adapter.platformName || !vacancy.jobUrl) {
      throw new AutomationError(
        'AUTOMATION_PLATFORM_UNSUPPORTED',
        'Somente a plataforma local de demonstração está disponível nesta etapa.',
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

    const job = await this.adapter.readJobDetails(vacancy.jobUrl)
    const draft = await this.adapter.prepareApplication(job, {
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
    })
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

