import assert from 'node:assert/strict'
import test from 'node:test'
import type { JobPlatformAdapter } from './job-platform-adapter.js'
import { AutomationError, AutomationService } from './automation.service.js'
import type {
  AutomationApplicationDraft,
  AutomationJobListing,
} from './types.js'

const listing: AutomationJobListing = {
  externalId: 'frontend-junior',
  title: 'Desenvolvedor Front-end Júnior',
  company: 'Aurora Tecnologia',
  platform: 'LOCAL_TEST',
  location: 'São Paulo - SP',
  workModel: 'Híbrido',
  employmentType: 'CLT',
  jobUrl: 'local-test://vacancies/frontend-junior',
  description: 'Vue 3, TypeScript, HTML e CSS.',
  publishedAt: new Date('2026-07-27T12:00:00Z'),
  requiresCaptcha: false,
  requiresAuthentication: false,
}

function createDraft(manualActionReasons: string[] = []): AutomationApplicationDraft {
  return {
    platform: 'LOCAL_TEST',
    vacancyExternalId: listing.externalId,
    jobUrl: listing.jobUrl,
    role: listing.title,
    company: listing.company,
    candidateName: 'Murilo',
    candidateEmail: 'murilo@teste.com',
    resumeId: 'resume-1',
    resumeName: 'curriculo.pdf',
    applicationMessage: 'Tenho interesse na vaga.',
    questions: [{
      id: 'availability',
      label: 'Disponibilidade',
      answer: null,
      source: 'MANUAL',
      requiresManualReview: true,
      sensitive: false,
    }],
    requiresCaptcha: manualActionReasons.includes('CAPTCHA identificado'),
    requiresAuthentication: false,
    manualActionReasons,
  }
}

function createHarness(options: {
  score?: number | null
  resume?: boolean
  dailyCount?: number
  manualActionReasons?: string[]
} = {}) {
  const audits: Array<Record<string, unknown>> = []
  const vacancies: Array<Record<string, unknown>> = [{
    id: 'vacancy-1',
    userId: 'user-1',
    ...listing,
    platform: 'LOCAL_TEST',
    compatibilityScore: options.score === undefined ? 82 : options.score,
    recommended: true,
    status: 'ANALYZED',
  }]
  const applications: Array<Record<string, any>> = []
  const draft = createDraft(options.manualActionReasons)
  const adapter: JobPlatformAdapter = {
    platformName: 'LOCAL_TEST',
    async searchJobs() {
      return [listing]
    },
    async readJobDetails() {
      return listing
    },
    async prepareApplication() {
      return draft
    },
    async submitApplication(applicationDraft, confirmation) {
      assert.equal(confirmation.approvedByUser, true)
      if (applicationDraft.manualActionReasons.length > 0) {
        return {
          status: 'MANUAL_ACTION_REQUIRED',
          submittedAt: null,
          message: 'Ação manual necessária.',
          manualActionReasons: applicationDraft.manualActionReasons,
        }
      }
      return {
        status: 'SIMULATED_SUBMITTED',
        submittedAt: new Date().toISOString(),
        message: 'Envio simulado.',
        manualActionReasons: [],
      }
    },
  }
  const prisma = {
    automationSettings: {
      async findUnique() {
        return {
          allowedRoles: [],
          allowedLocations: [],
          allowedWorkModes: [],
          minimumCompatibility: 60,
          maximumApplicationsPerDay: 10,
        }
      },
    },
    jobVacancy: {
      async findFirst(args: any) {
        return vacancies.find((vacancy) =>
          args.where.id
            ? vacancy.id === args.where.id && vacancy.userId === args.where.userId
            : vacancy.userId === args.where.userId && vacancy.jobUrl === args.where.jobUrl,
        ) ?? null
      },
      async create(args: any) {
        const vacancy = { id: `vacancy-${vacancies.length + 1}`, ...args.data }
        vacancies.push(vacancy)
        return vacancy
      },
      async update(args: any) {
        const vacancy = vacancies.find((item) => item.id === args.where.id)
        assert.ok(vacancy)
        Object.assign(vacancy, args.data)
        return vacancy
      },
    },
    user: {
      async findUnique() {
        return {
          id: 'user-1',
          name: 'Murilo',
          email: 'murilo@teste.com',
          city: 'São Paulo',
          desiredRole: 'Desenvolvedor Front-end Júnior',
          bio: 'Profissional de tecnologia.',
          skills: 'Vue, TypeScript',
        }
      },
    },
    resume: {
      async findUnique() {
        return options.resume === false
          ? null
          : {
              id: 'resume-1',
              originalName: 'curriculo.pdf',
              mimeType: 'application/pdf',
              size: 2048,
            }
      },
    },
    applicationAnswer: {
      async findMany() {
        return []
      },
    },
    application: {
      async create(args: any) {
        const application = {
          id: `application-${applications.length + 1}`,
          vacancyId: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...args.data,
        }
        applications.push(application)
        return application
      },
      async findMany() {
        return applications
      },
      async findFirst(args: any) {
        return applications.find((application) =>
          application.id === args.where.id && application.userId === args.where.userId,
        ) ?? null
      },
      async update(args: any) {
        const application = applications.find((item) => item.id === args.where.id)
        assert.ok(application)
        Object.assign(application, args.data, { updatedAt: new Date() })
        return application
      },
      async count() {
        return options.dailyCount ?? 0
      },
    },
  }
  const auditService = {
    async record(event: Record<string, unknown>) {
      audits.push(event)
      return event
    },
  }
  const service = new AutomationService(
    prisma as never,
    auditService as never,
    adapter,
  )
  return { service, audits, vacancies, applications, prisma }
}

test('modo automático ativo prepara e envia sem aprovação individual', async () => {
  const { service, prisma } = createHarness()
  prisma.automationSettings.findUnique = async () => ({
    allowedRoles: [],
    allowedLocations: [],
    allowedWorkModes: [],
    minimumCompatibility: 60,
    mode: 'AUTOMATIC',
    active: true,
    maximumApplicationsPerDay: 10,
  })
  let preparedAutomatically = false
  let submitted = false
  service.prepareApplication = async (_userId, _vacancyId, options = {}) => {
    preparedAutomatically = options.automatic === true
    return { id: 'application-auto' } as never
  }
  service.submitApprovedApplication = async (_userId, applicationId) => {
    assert.equal(applicationId, 'application-auto')
    submitted = true
    return { id: applicationId, status: 'SUBMITTED_AUTOMATICALLY' } as never
  }

  const result = await service.processVacancyAutomatically('user-1', 'vacancy-1')
  assert.equal(result.status, 'SUBMITTED_AUTOMATICALLY')
  assert.equal(preparedAutomatically, true)
  assert.equal(submitted, true)
})

test('busca local cadastra a vaga e registra auditoria', async () => {
  const { service, audits, vacancies } = createHarness()
  const result = await service.searchLocalJobs('user-1', { query: 'front' })
  assert.equal(result.simulated, true)
  assert.equal(result.vacancies.length, 1)
  assert.equal(vacancies.length, 1)
  assert.ok(audits.some((event) => event.actionType === 'JOB_FOUND'))
})

test('preparação exige análise e score mínimo', async () => {
  const withoutAnalysis = createHarness({ score: null })
  await assert.rejects(
    () => withoutAnalysis.service.prepareApplication('user-1', 'vacancy-1'),
    (error: unknown) =>
      error instanceof AutomationError
      && error.code === 'AUTOMATION_VACANCY_NOT_ANALYZED',
  )

  const lowScore = createHarness({ score: 40 })
  await assert.rejects(
    () => lowScore.service.prepareApplication('user-1', 'vacancy-1'),
    (error: unknown) =>
      error instanceof AutomationError
      && error.code === 'AUTOMATION_SCORE_TOO_LOW',
  )
})

test('preparação exige currículo e cria revisão obrigatória', async () => {
  const withoutResume = createHarness({ resume: false })
  await assert.rejects(
    () => withoutResume.service.prepareApplication('user-1', 'vacancy-1'),
    (error: unknown) =>
      error instanceof AutomationError
      && error.code === 'AUTOMATION_RESUME_REQUIRED',
  )

  const { service, applications } = createHarness()
  const application = await service.prepareApplication('user-1', 'vacancy-1')
  assert.equal(application.status, 'Aguardando revisão')
  const storedApplication = applications[0]
  assert.ok(storedApplication)
  assert.equal(storedApplication.preparation.approval.approved, false)
})

test('envio é bloqueado sem aprovação humana', async () => {
  const { service, audits } = createHarness()
  const application = await service.prepareApplication('user-1', 'vacancy-1')
  await assert.rejects(
    () => service.simulateSubmission('user-1', application.id),
    (error: unknown) =>
      error instanceof AutomationError
      && error.code === 'AUTOMATION_REVIEW_REQUIRED',
  )
  assert.ok(audits.some((event) => event.actionType === 'APPLICATION_SUBMISSION_BLOCKED'))
})

test('aprovação permite apenas envio simulado', async () => {
  const { service } = createHarness()
  const application = await service.prepareApplication('user-1', 'vacancy-1')
  const approved = await service.approveApplication('user-1', application.id)
  assert.equal(approved.status, 'Aprovada')
  const submitted = await service.simulateSubmission('user-1', application.id)
  assert.equal(submitted.status, 'Envio simulado')
})

test('CAPTCHA pausa a simulação para ação manual', async () => {
  const { service } = createHarness({
    manualActionReasons: ['CAPTCHA identificado'],
  })
  const application = await service.prepareApplication('user-1', 'vacancy-1')
  await service.approveApplication('user-1', application.id)
  const result = await service.simulateSubmission('user-1', application.id)
  assert.equal(result.status, 'Exige ação manual')
})

test('limite diário bloqueia uma nova simulação', async () => {
  const { service } = createHarness({ dailyCount: 10 })
  const application = await service.prepareApplication('user-1', 'vacancy-1')
  await service.approveApplication('user-1', application.id)
  await assert.rejects(
    () => service.simulateSubmission('user-1', application.id),
    (error: unknown) =>
      error instanceof AutomationError
      && error.code === 'AUTOMATION_DAILY_LIMIT',
  )
})
