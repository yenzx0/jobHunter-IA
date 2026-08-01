import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AiHubPage from '../AiHubPage.vue'

const { push, replace, route } = vi.hoisted(() => ({
  push: vi.fn<(location: {
    path: string
    query: Record<string, string>
  }) => void>(),
  replace: vi.fn<(location: {
    path: string
    query: Record<string, string>
  }) => void>(),
  route: { query: {} as Record<string, string> },
}))

vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ push, replace }),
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
    expect(wrapper.text()).toContain('eu vou te explicando')

    const analysisCard = wrapper.findAll('.ai-feature-card').find(
      (card) => card.text().includes('Analisar uma vaga'),
    )
    await analysisCard?.trigger('mouseenter')
    expect(wrapper.find('.ai-hunter-message').text()).toContain(
      'pontos fortes, lacunas e sugestões',
    )

    await analysisCard?.trigger('click')
    expect(push).toHaveBeenCalledWith({
      path: '/central-ia',
      query: { section: 'analysis' },
    })
    expect(replace).not.toHaveBeenCalled()
  })
})
