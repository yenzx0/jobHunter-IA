import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AssistedApplicationsPage from '../AssistedApplicationsPage.vue'

const { approveAssistedApplication, createApplicationAnswer, discoverJobs, getAiCentralOverview, getCurrentUser, inspectApplicationForm, performVacancyAction, retryAutomaticApplication, submitAssistedApplication } = vi.hoisted(() => ({
  approveAssistedApplication: vi.fn(),
  createApplicationAnswer: vi.fn(),
  discoverJobs: vi.fn(),
  getAiCentralOverview: vi.fn(),
  getCurrentUser: vi.fn(),
  inspectApplicationForm: vi.fn(),
  performVacancyAction: vi.fn(),
  retryAutomaticApplication: vi.fn(),
  submitAssistedApplication: vi.fn(),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  approveAssistedApplication,
  createApplicationAnswer,
  discoverJobs,
  getAiCentralOverview,
  getCurrentUser,
  inspectApplicationForm,
  performVacancyAction,
  retryAutomaticApplication,
  submitAssistedApplication,
}))

describe('AssistedApplicationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getAiCentralOverview.mockResolvedValue({ processing: [], pending: [], recent: [] })
    getCurrentUser.mockResolvedValue({ desiredRole: '' })
    createApplicationAnswer.mockResolvedValue({})
    discoverJobs.mockResolvedValue({
      source: 'TAVILY',
      vacancies: [],
      skippedDismissed: 0,
      summary: { found: 4, analyzed: 4, submitted: 1, pending: 3, applicationBatchSize: 5, batches: 1, skippedDismissed: 0 },
    })
  })

  it('busca por uma única palavra-chave e mantém somente a área de pendências', async () => {
    const wrapper = mount(AssistedApplicationsPage, { props: { locale: 'pt-BR' } })
    await flushPromises()
    await wrapper.get('input').setValue('analista de TI júnior')
    await wrapper.get('.ai-central-search').trigger('submit')
    await flushPromises()
    expect(discoverJobs).toHaveBeenCalledWith({ query: 'analista de TI júnior', limit: 1 })
    expect(wrapper.text()).toContain('Pendentes')
    expect(wrapper.text()).not.toContain('Resumo da execução')
    expect(wrapper.text()).not.toContain('Vagas encontradas')
  })

  it('mostra as etapas animadas enquanto busca uma vaga', async () => {
    let finishSearch!: (value: unknown) => void
    discoverJobs.mockReturnValue(new Promise((resolve) => { finishSearch = resolve }))
    const wrapper = mount(AssistedApplicationsPage, { props: { locale: 'pt-BR' } })
    await flushPromises()
    await wrapper.get('input').setValue('analista de suporte')
    await wrapper.get('.ai-central-search').trigger('submit')
    await flushPromises()

    expect(discoverJobs).toHaveBeenCalledWith({ query: 'analista de suporte', limit: 1 })
    expect(wrapper.find('.job-search-progress').exists()).toBe(true)
    expect(wrapper.text()).toContain('Localizando uma vaga')
    expect(wrapper.text()).toContain('Preparando a vaga para sua revisão')

    finishSearch({
      source: 'TAVILY', vacancies: [], skippedDismissed: 0,
      summary: { found: 0, analyzed: 0, submitted: 0, pending: 0, applicationBatchSize: 5, batches: 0, skippedDismissed: 0 },
    })
    await flushPromises()
    wrapper.unmount()
  })
})
