import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AssistedApplicationsPage from '../AssistedApplicationsPage.vue'

const {
  approveAssistedApplication,
  discoverJobs,
  listAssistedApplications,
  performVacancyAction,
  prepareAssistedApplication,
  push,
  simulateAssistedApplicationSubmission,
  submitAssistedApplication,
} = vi.hoisted(() => ({
  approveAssistedApplication: vi.fn<() => Promise<unknown>>(),
  discoverJobs: vi.fn<() => Promise<unknown>>(),
  listAssistedApplications: vi.fn<() => Promise<unknown>>(),
  performVacancyAction: vi.fn<() => Promise<unknown>>(),
  prepareAssistedApplication: vi.fn<() => Promise<unknown>>(),
  push: vi.fn<(location: unknown) => void>(),
  simulateAssistedApplicationSubmission: vi.fn<() => Promise<unknown>>(),
  submitAssistedApplication: vi.fn<() => Promise<unknown>>(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  approveAssistedApplication,
  discoverJobs,
  listAssistedApplications,
  performVacancyAction,
  prepareAssistedApplication,
  simulateAssistedApplicationSubmission,
  submitAssistedApplication,
}))

const vacancy = {
  id: 'vacancy-1',
  title: 'Desenvolvedor Front-end Júnior',
  company: 'Aurora Tecnologia',
  platform: 'LOCAL_TEST',
  location: 'São Paulo - SP',
  workModel: 'Híbrido',
  jobUrl: 'local-test://vacancies/frontend-junior',
  externalId: 'frontend-junior',
  savedAt: null,
  dismissedAt: null,
  description: 'Vue 3 e TypeScript',
  publishedAt: null,
  status: 'ANALYZED',
  compatibilityScore: 82,
  recommended: true,
  userId: 'user-1',
  createdAt: '2026-07-27T12:00:00.000Z',
  updatedAt: '2026-07-27T12:00:00.000Z',
  latestAnalysis: null,
}

function application(status: string, approved: boolean) {
  return {
    id: 'application-1',
    company: vacancy.company,
    role: vacancy.title,
    location: vacancy.location,
    mode: vacancy.workModel,
    status,
    jobUrl: vacancy.jobUrl,
    notes: null,
    vacancyId: vacancy.id,
    preparation: {
      draft: {
        platform: 'LOCAL_TEST',
        vacancyExternalId: 'frontend-junior',
        jobUrl: vacancy.jobUrl,
        role: vacancy.title,
        company: vacancy.company,
        candidateName: 'Murilo',
        candidateEmail: 'murilo@teste.com',
        resumeId: 'resume-1',
        resumeName: 'curriculo.pdf',
        applicationMessage: 'Tenho interesse na vaga.',
        questions: [{
          id: 'availability',
          label: 'Qual é a sua disponibilidade?',
          answer: null,
          source: 'MANUAL',
          requiresManualReview: true,
          sensitive: false,
        }],
        requiresCaptcha: false,
        requiresAuthentication: false,
        manualActionReasons: [],
      },
      approval: {
        required: true,
        approved,
        approvedAt: approved ? '2026-07-27T13:00:00.000Z' : null,
        approvedBy: approved ? 'user-1' : null,
      },
    },
    createdAt: '2026-07-27T12:00:00.000Z',
    updatedAt: '2026-07-27T12:00:00.000Z',
  }
}

describe('AssistedApplicationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listAssistedApplications.mockResolvedValue([])
    discoverJobs.mockResolvedValue({
      source: 'TAVILY',
      vacancies: [vacancy],
      skippedDismissed: 0,
    })
    prepareAssistedApplication.mockResolvedValue(
      application('Aguardando revisão', false),
    )
    approveAssistedApplication.mockResolvedValue(application('Aprovada', true))
    simulateAssistedApplicationSubmission.mockResolvedValue(
      application('Envio simulado', true),
    )
  })

  it('mantém revisão humana no fluxo de demonstração', async () => {
    const wrapper = mount(AssistedApplicationsPage, {
      props: { locale: 'pt-BR' },
    })
    await flushPromises()

    expect(wrapper.text()).toContain('Você mantém o controle.')

    await wrapper.get('input').setValue('frontend')
    await wrapper.get('.assisted-search').trigger('submit')
    await flushPromises()
    expect(discoverJobs).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain(vacancy.title)

    const prepareButton = wrapper.findAll('button').find(
      (button) => button.text().includes('Preparar candidatura'),
    )
    expect(prepareButton).toBeTruthy()
    await prepareButton!.trigger('click')
    await flushPromises()
    expect(prepareAssistedApplication).toHaveBeenCalledWith(vacancy.id)
    expect(wrapper.text()).toContain('Aguardando sua aprovação')

    const approveButton = wrapper.findAll('button').find(
      (button) => button.text().includes('Aprovar revisão'),
    )
    await approveButton!.trigger('click')
    await flushPromises()
    expect(approveAssistedApplication).toHaveBeenCalledWith('application-1')
    expect(wrapper.text()).toContain('Aprovada por você')

    const simulateButton = wrapper.findAll('button').find(
      (button) => button.text().includes('Simular preenchimento'),
    )
    await simulateButton!.trigger('click')
    await flushPromises()
    expect(simulateAssistedApplicationSubmission).toHaveBeenCalledWith('application-1')
    expect(wrapper.text()).toContain('Envio simulado')
  })
})
