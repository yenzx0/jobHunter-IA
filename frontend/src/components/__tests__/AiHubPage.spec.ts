import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import AiHubPage from '../AiHubPage.vue'

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  getAiCentralOverview: vi.fn(async () => ({ processing: [], pending: [], history: [] })),
  getCurrentUser: vi.fn(async () => ({ desiredRole: 'Analista de Service Desk Jr' })),
  discoverJobs: vi.fn(),
  performVacancyAction: vi.fn(),
  retryAutomaticApplication: vi.fn(),
}))

describe('AiHubPage', () => {
  it('mostra somente a central minimalista de busca e acompanhamento', () => {
    const wrapper = mount(AiHubPage, { props: { locale: 'pt-BR' } })
    expect(wrapper.text()).toContain('Central IA')
    expect(wrapper.text()).toContain('Buscar vagas')
    expect(wrapper.text()).toContain('Pendentes')
    expect(wrapper.text()).toContain('Histórico recente')
    expect(wrapper.findAll('.ai-feature-card')).toHaveLength(0)
  })
})
