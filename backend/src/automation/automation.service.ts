import { Prisma, type PrismaClient } from '../generated/prisma/client.js'
import type { AuditService } from '../services/audit.service.js'
import type { RagService } from '../modules/rag/rag.service.js'
import type { JobPlatformAdapter } from './job-platform-adapter.js'
import type {
  AutomationApplicationDraft,
  AutomationFormPreview,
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
  formPreview?: AutomationFormPreview
  approval: {
    required: boolean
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
    private readonly ragService?: RagService,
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

  async prepareApplication(
    userId: string,
    vacancyId: string,
    options: { automatic?: boolean } = {},
  ) {
    const [vacancy, user, settings, resume, approvedAnswers] = await Promise.all([
      this.prisma.jobVacancy.findFirst({ where: { id: vacancyId, userId } }),
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          email: true,
          cpf: true,
          rg: true,
          phone: true,
          postalCode: true,
          address: true,
          addressNumber: true,
          neighborhood: true,
          state: true,
          country: true,
          city: true,
          desiredRole: true,
          bio: true,
          skills: true,
        },
      }),
      this.prisma.automationSettings.findUnique({ where: { userId } }),
      this.prisma.resume.findUnique({ where: { userId } }),
      this.prisma.applicationAnswer.findMany({
        where: {
          userId,
          active: true,
          confidence: 'CONFIRMED',
          allowedAutoSubmit: true,
          sensitive: false,
        },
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
      cpf: user.cpf,
      rg: user.rg,
      phone: user.phone,
      postalCode: user.postalCode,
      address: user.address,
      addressNumber: user.addressNumber,
      neighborhood: user.neighborhood,
      state: user.state,
      country: user.country,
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
      const publicPlatform = ['GREENHOUSE', 'LEVER', 'WORKDAY', 'EXTERNAL'].includes(
        vacancy.platform ?? '',
      )
      if (!platform && !publicPlatform) {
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
        platform: platform ?? vacancy.platform ?? 'EXTERNAL',
        vacancyExternalId: vacancy.externalId ?? vacancy.id,
        jobUrl: vacancy.jobUrl,
        role: vacancy.title,
        company: vacancy.company,
        candidateName: user.name,
        candidateEmail: user.email,
        candidateCpf: user.cpf,
        candidateRg: user.rg,
        candidatePhone: user.phone,
        candidatePostalCode: user.postalCode,
        candidateAddress: user.address,
        candidateAddressNumber: user.addressNumber,
        candidateNeighborhood: user.neighborhood,
        candidateState: user.state,
        candidateCountry: user.country,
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
        required: !options.automatic,
        approved: Boolean(options.automatic),
        approvedAt: options.automatic ? new Date().toISOString() : null,
        approvedBy: options.automatic ? 'SYSTEM' : null,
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
        status: options.automatic ? 'Aprovada' : 'Aguardando revisão',
        jobUrl: vacancy.jobUrl,
        notes: options.automatic
          ? 'Candidatura preparada automaticamente pela Central IA.'
          : 'Candidatura de demonstração preparada. Nenhum site real foi acessado.',
        preparation: asInputJson(preparation),
        platform: vacancy.platform,
        scoreSnapshot: vacancy.compatibilityScore,
        selectedResumeName: resume.originalName,
      },
    })
    await this.prisma.jobVacancy.update({
      where: { id: vacancy.id },
      data: { status: options.automatic ? 'APPLYING' : 'AWAITING_REVIEW' },
    })
    await this.auditService.record({
      userId,
      actionType: 'APPLICATION_PREPARED',
      entityType: 'APPLICATION',
      entityId: application.id,
      platform: this.adapter.platformName,
      status: options.automatic ? 'AUTOMATIC' : 'AWAITING_REVIEW',
      summary: `Candidatura de demonstração preparada para ${vacancy.title}.`,
      metadata: {
        vacancyId: vacancy.id,
        resumeSelected: true,
        questionCount: draft.questions.length,
        manualActionRequired: draft.manualActionReasons.length > 0,
        humanReviewRequired: !options.automatic,
      },
    })
    return application
  }

  async processVacancyAutomatically(userId: string, vacancyId: string) {
    try {
      const settings = await this.prisma.automationSettings.findUnique({ where: { userId } })
      const automaticEnabled = true
      if (automaticEnabled) {
        const startOfDay = new Date()
        startOfDay.setHours(0, 0, 0, 0)
        const submittedToday = await this.prisma.application.count({
          where: {
            userId,
            status: 'SUBMITTED_AUTOMATICALLY',
            submittedAt: { gte: startOfDay },
          },
        })
        const dailyLimit = Math.min(settings?.maximumApplicationsPerDay ?? 10, 30)
        if (submittedToday >= dailyLimit) {
          throw new AutomationError(
            'AUTOMATION_DAILY_LIMIT',
            `O limite diário de ${dailyLimit} candidaturas foi atingido.`,
            429,
          )
        }
        const application = await this.prepareApplication(userId, vacancyId, { automatic: true })
        const submitted = await this.submitApprovedApplication(userId, application.id)
        return { status: 'SUBMITTED_AUTOMATICALLY' as const, application: submitted }
      }
      const application = await this.prepareApplication(userId, vacancyId)
      return { status: 'PENDING_ACTION' as const, application }
    } catch (error) {
      const controlled = this.normalizeAutomaticError(error)
      const vacancy = await this.prisma.jobVacancy.findFirst({
        where: { id: vacancyId, userId },
      })
      if (vacancy) {
        await this.prisma.$transaction([
          this.prisma.jobVacancy.update({
            where: { id: vacancy.id },
            data: { status: 'PENDING_ACTION' },
          }),
          this.prisma.automationAttempt.create({
            data: {
              userId,
              vacancyId: vacancy.id,
              platform: vacancy.platform ?? 'EXTERNAL',
              stage: 'MANUAL_REQUIRED',
              status: 'ACTION_REQUIRED',
              errorCode: controlled.code,
              errorMessage: controlled.message.slice(0, 500),
              actionRequired: controlled.actionRequired?.slice(0, 500),
              jobUrl: vacancy.jobUrl,
            },
          }),
        ])
      }
      return {
        status: 'PENDING_ACTION' as const,
        errorCode: controlled.code,
        error: controlled.message,
        actionRequired: controlled.actionRequired ?? 'Abra a vaga e conclua a candidatura manualmente.',
      }
    }
  }

  async inspectApplicationForm(userId: string, applicationId: string) {
    if (!this.platformSessionService || !this.applicationRunner) {
      throw new AutomationOperationError('TEMPORARY_FAILURE', 'O leitor de formulários não está disponível.', 503)
    }
    const application = await this.findApplication(userId, applicationId)
    const preparation = parsePreparation(application.preparation)
    const connectedPlatform = normalizePlatform(preparation.draft.platform)
    const publicPlatforms = ['GREENHOUSE', 'LEVER', 'WORKDAY', 'EXTERNAL']
    if (!connectedPlatform && !publicPlatforms.includes(preparation.draft.platform)) {
      throw new AutomationOperationError('FORM_NOT_SUPPORTED', 'Esta plataforma ainda não possui leitura assistida.', 422)
    }
    const resume = await this.prisma.resume.findFirst({
      where: { id: preparation.draft.resumeId, userId },
    })
    if (!resume) throw new AutomationError('AUTOMATION_RESUME_REQUIRED', 'O currículo selecionado não está disponível.', 422)

    if (connectedPlatform) await this.platformSessionService.validateSession(userId, connectedPlatform)
    const authenticated = connectedPlatform
      ? await this.platformSessionService.getAuthenticatedContext(userId, connectedPlatform)
      : await this.platformSessionService.getPublicContext()
    const platform = connectedPlatform ?? preparation.draft.platform
    try {
      const result = await this.applicationRunner.run({
        page: authenticated.page,
        draft: preparation.draft,
        resume: { originalName: resume.originalName, data: resume.data },
        mode: 'PREVIEW',
        onStage: (stage) => this.recordStage(userId, application.id, application.vacancyId, platform, stage).then(() => undefined),
        resolveQuestion: (question, options) => this.resolveApplicationQuestion(
          userId,
          question,
          options,
          preparation.draft,
          `${application.role}\n${application.company}`,
        ),
      })
      if (!('preview' in result)) {
        throw new AutomationOperationError('SUBMISSION_NOT_CONFIRMED', 'A leitura terminou em um estado inesperado.', 502)
      }
      preparation.formPreview = result
      await this.prisma.application.update({
        where: { id: application.id },
        data: { status: 'Aguardando revisão', preparation: asInputJson(preparation) },
      })
      await this.auditService.record({
        userId,
        actionType: 'APPLICATION_FORM_INSPECTED',
        entityType: 'APPLICATION',
        entityId: application.id,
        platform,
        status: result.readyToSubmit ? 'READY_FOR_REVIEW' : 'ACTION_REQUIRED',
        summary: result.readyToSubmit
          ? 'Formulário preenchido em prévia e aguardando revisão.'
          : 'Formulário lido com perguntas pendentes.',
        metadata: { fieldCount: result.fields.length, pendingCount: result.pendingQuestions.length },
      })
      return result
    } catch (error) {
      const controlled = this.normalizeAutomaticError(error)
      await this.recordStage(
        userId,
        application.id,
        application.vacancyId,
        platform,
        controlled.actionRequired ? 'MANUAL_REQUIRED' : 'FAILED',
        controlled,
      )
      throw controlled
    } finally {
      await authenticated.context.close().catch(() => undefined)
      await authenticated.browser.close().catch(() => undefined)
    }
  }

  retryVacancy(userId: string, vacancyId: string) {
    return this.processVacancyAutomatically(userId, vacancyId)
  }

  async getCentralOverview(userId: string) {
    const [processing, pending, recent] = await Promise.all([
      this.prisma.jobVacancy.findMany({
        where: { userId, status: { in: ['PROCESSING', 'ANALYZING', 'APPLYING'] } },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.jobVacancy.findMany({
        where: { userId, status: { in: ['AWAITING_REVIEW', 'PENDING_ACTION', 'MANUAL_ACTION_REQUIRED', 'ERROR'] } },
        include: {
          automationAttempts: { orderBy: { createdAt: 'desc' }, take: 1 },
          applications: {
            orderBy: { createdAt: 'desc' },
            take: 1,
            select: { id: true, status: true, preparation: true },
          },
        },
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.jobVacancy.findMany({
        where: { userId, status: { not: 'DISMISSED' } },
        orderBy: { updatedAt: 'desc' },
        take: 50,
      }),
    ])
    return {
      processing,
      recent,
      pending: pending.map(({ automationAttempts, applications, ...vacancy }) => ({
        ...vacancy,
        lastAttempt: automationAttempts[0] ?? null,
        applicationId: applications[0]?.id ?? null,
        applicationStatus: applications[0]?.status ?? null,
        formPreview: (() => {
          try {
            return applications[0]?.preparation
              ? parsePreparation(applications[0].preparation).formPreview ?? null
              : null
          } catch {
            return null
          }
        })(),
      })),
    }
  }

  private normalizeAutomaticError(error: unknown) {
    if (error instanceof AutomationOperationError) {
      if (error.code === 'PLATFORM_NOT_CONNECTED') {
        return new AutomationOperationError(
          'LOGIN_REQUIRED',
          error.message,
          error.status,
          error.actionRequired,
        )
      }
      return error
    }
    if (error instanceof AutomationError) {
      const mapping: Partial<Record<AutomationErrorCode, import('./automation-errors.js').AutomationErrorCode>> = {
        AUTOMATION_PLATFORM_UNSUPPORTED: 'FORM_NOT_SUPPORTED',
        AUTOMATION_SCORE_TOO_LOW: 'PLATFORM_RESTRICTED',
        AUTOMATION_RESUME_REQUIRED: 'RESUME_UPLOAD_FAILED',
      }
      return new AutomationOperationError(
        mapping[error.code] ?? 'TEMPORARY_FAILURE',
        error.message,
        error.status,
        error.code === 'AUTOMATION_SCORE_TOO_LOW'
          ? 'Revise o score mínimo ou candidate-se manualmente.'
          : undefined,
      )
    }
    return new AutomationOperationError(
      'TEMPORARY_FAILURE',
      'A tentativa automática falhou temporariamente.',
      503,
      'Tente novamente em alguns instantes.',
    )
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
    if (
      preparation.draft.platform !== this.adapter.platformName
      && (!preparation.formPreview?.readyToSubmit || preparation.formPreview.pendingQuestions.length > 0)
    ) {
      throw new AutomationError(
        'AUTOMATION_REVIEW_REQUIRED',
        'Leia e revise o formulÃ¡rio real antes de aprovar o envio.',
        409,
      )
    }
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
    const dailyLimit = Math.min(settings?.maximumApplicationsPerDay ?? 30, 30)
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
    const connectedPlatform = normalizePlatform(preparation.draft.platform)
    const publicPlatforms = ['GREENHOUSE', 'LEVER', 'WORKDAY', 'EXTERNAL']
    if (!connectedPlatform && !publicPlatforms.includes(preparation.draft.platform)) {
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

    const platform = connectedPlatform ?? preparation.draft.platform
    await this.recordStage(userId, applicationId, application.vacancyId, platform, 'STARTING')
    await this.recordStage(userId, applicationId, application.vacancyId, platform, 'OPENING_BROWSER')
    if (connectedPlatform) {
      await this.platformSessionService.validateSession(userId, connectedPlatform)
    }
    const authenticated = connectedPlatform
      ? await this.platformSessionService.getAuthenticatedContext(userId, connectedPlatform)
      : await this.platformSessionService.getPublicContext()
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
        resolveQuestion: (question, options) => this.resolveApplicationQuestion(
          userId,
          question,
          options,
          preparation.draft,
          `${application.role}\n${application.company}`,
        ),
      })
      if ('preview' in confirmation) {
        throw new AutomationOperationError(
          'SUBMISSION_NOT_CONFIRMED',
          'A execução parou na prévia e não enviou a candidatura.',
          409,
        )
      }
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
      if (!(error instanceof AutomationOperationError)) {
        console.error('[automation:submission] unclassified runner failure', {
          name: error instanceof Error ? error.name : typeof error,
          message: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
          platform,
          vacancyId: application.vacancyId,
        })
      }
      const controlled = error instanceof AutomationOperationError
        ? error
        : new AutomationOperationError(
            'TEMPORARY_FAILURE',
            'A candidatura falhou antes de ser confirmada.',
            503,
          )
      if (connectedPlatform && controlled.code === 'LOGIN_REQUIRED') {
        await this.platformSessionService.markSessionExpired(userId, connectedPlatform)
      }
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

  private async resolveApplicationQuestion(
    userId: string,
    question: string,
    options: string[],
    draft: AutomationApplicationDraft,
    jobDescription: string,
  ) {
    const normalize = (value: string) => value.normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, ' ')
      .trim()
    const normalizedQuestion = normalize(question)
    const saved = draft.questions.find((candidate) => {
      if (!candidate.answer || candidate.requiresManualReview || candidate.sensitive) return false
      const normalizedSaved = normalize(candidate.label)
      return normalizedSaved === normalizedQuestion
        || normalizedSaved.includes(normalizedQuestion)
        || normalizedQuestion.includes(normalizedSaved)
    })
    if (saved?.answer) {
      if (!options.length) return saved.answer
      const normalizedSavedAnswer = normalize(saved.answer)
      const matchedOption = options.find((option) => normalize(option) === normalizedSavedAnswer)
      if (matchedOption) return matchedOption
    }
    if (this.ragService) {
      try {
        let timeout: ReturnType<typeof setTimeout> | undefined
        const result = await Promise.race([
          this.ragService.query(userId, {
            query: `Responda à pergunta de candidatura usando apenas informação explícita confirmada. Se não houver resposta, responda exatamente NÃO ENCONTRADO. Pergunta: ${question}`,
            jobDescription,
            purpose: 'APPLICATION_FORM',
            language: 'pt-BR',
          }),
          new Promise<never>((_resolve, reject) => {
            timeout = setTimeout(() => reject(new Error('RAG_APPLICATION_QUESTION_TIMEOUT')), 20_000)
          }),
        ]).finally(() => {
          if (timeout) clearTimeout(timeout)
        })
        const hasConfirmedSource = result.sources.some(({ confidence }) => confidence === 'CONFIRMED')
        const answer = result.answer.trim()
        const uncertain = /não encontrado|nao encontrado|informação insuficiente|evidência insuficiente|não é possível|nao e possivel|não posso confirmar|nao posso confirmar|pendente de confirmação|incerteza|sem certeza|certeza absoluta/i.test(answer)
        const binaryPreference = /\b(aceita|aceitaria|concorda|possui|tem disponibilidade|pode viajar|viagens|horário|horario|pj|clt|salário|salario|mudança|mudanca)\b/i.test(question)
        const decisiveBinaryAnswer = /^(sim|não|nao|yes|no)\b/i.test(answer)
        if (hasConfirmedSource && !uncertain && (!binaryPreference || decisiveBinaryAnswer)) {
          if (!options.length) return answer
          const normalizedAnswer = normalize(answer)
          const matchedOption = options.find((option) => {
            const normalizedOption = normalize(option)
            return normalizedAnswer === normalizedOption
              || normalizedAnswer.startsWith(`${normalizedOption} `)
          })
          if (matchedOption) return matchedOption
        }
      } catch {
        // Sem contexto RAG suficiente: tenta respostas explicitamente salvas.
      }
    }
    return null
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
