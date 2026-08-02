import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AssistedApplicationsPage from '../AssistedApplicationsPage.vue'

const { discoverJobs, getAiCentralOverview, getCurrentUser, performVacancyAction, retryAutomaticApplication } = vi.hoisted(() => ({
  discoverJobs: vi.fn(),
  getAiCentralOverview: vi.fn(),
  getCurrentUser: vi.fn(),
  performVacancyAction: vi.fn(),
  retryAutomaticApplication: vi.fn(),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  discoverJobs,
  getAiCentralOverview,
  getCurrentUser,
  performVacancyAction,
  retryAutomaticApplication,
}))

describe('AssistedApplicationsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getAiCentralOverview.mockResolvedValue({ processing: [], pending: [] })
    getCurrentUser.mockResolvedValue({ desiredRole: '' })
    discoverJobs.mockResolvedValue({
      source: 'TAVILY',
      vacancies: [],
      skippedDismissed: 0,
      summary: { found: 4, analyzed: 4, submitted: 1, pending: 3, applicationBatchSize: 5, batches: 1, skippedDismissed: 0 },
    })
  })

  it('busca por uma única palavra-chave e mostra o resumo da execução', async () => {
    const wrapper = mount(AssistedApplicationsPage, { props: { locale: 'pt-BR' } })
    await flushPromises()
    await wrapper.get('input').setValue('analista de TI júnior')
    await wrapper.get('.ai-central-search').trigger('submit')
    await flushPromises()
    expect(discoverJobs).toHaveBeenCalledWith({ query: 'analista de TI júnior', limit: 30 })
    expect(wrapper.text()).toContain('Resumo da execução')
    expect(wrapper.text()).toContain('4 localizadas')
    expect(wrapper.text()).toContain('3 pendentes')
    expect(wrapper.text()).toContain('1 lotes de até 5')
  })
})
