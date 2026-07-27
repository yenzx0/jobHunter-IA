import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AiHubPage from '../AiHubPage.vue'

const { replace, route } = vi.hoisted(() => ({
  replace: vi.fn<(location: {
    path: string
    query: Record<string, string>
  }) => void>(),
  route: { query: {} as Record<string, string> },
}))

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ replace }),
}))

describe('AiHubPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    route.query = {}
  })

  it('reúne as sete ferramentas e deixa o Hunter explicar a Central IA', async () => {
    const wrapper = mount(AiHubPage, {
      props: { locale: 'pt-BR' },
    })

    expect(wrapper.findAll('.ai-feature-card')).toHaveLength(7)
    expect(wrapper.text()).toContain('Central IA')
    expect(wrapper.text()).toContain('Eu voo com você')

    await wrapper.findAll('.ai-feature-card')[0]?.trigger('click')
    expect(replace).toHaveBeenCalledWith({
      path: '/central-ia',
      query: { section: 'analysis' },
    })
  })
})
