import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import KnowledgePage from '../KnowledgePage.vue'

const {
  autofillAutomationSettings,
  listKnowledgeDocuments,
  createKnowledgeDocument,
} = vi.hoisted(() => ({
  autofillAutomationSettings: vi.fn<() => Promise<unknown>>(),
  listKnowledgeDocuments: vi.fn<() => Promise<unknown[]>>(),
  createKnowledgeDocument: vi.fn<(input: unknown) => Promise<unknown>>(),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  autofillAutomationSettings,
  listKnowledgeDocuments,
  createKnowledgeDocument,
  importProfileKnowledge: vi.fn<() => Promise<unknown>>(),
  removeKnowledgeDocument: vi.fn<(id: string) => Promise<void>>(),
  queryKnowledge: vi.fn<(input: unknown) => Promise<unknown>>(),
}))

describe('KnowledgePage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listKnowledgeDocuments.mockResolvedValue([])
    createKnowledgeDocument.mockResolvedValue({})
    autofillAutomationSettings.mockResolvedValue({})
  })

  it('lista o estado vazio e envia conteúdo confirmado', async () => {
    const wrapper = mount(KnowledgePage, { props: { locale: 'pt-BR' } })
    await flushPromises()
    expect(wrapper.text()).toContain('Nenhum documento cadastrado')

    await wrapper.get('input[required]').setValue('Projeto Vue')
    await wrapper.get('textarea[required]').setValue(
      'Projeto pessoal confirmado, desenvolvido com Vue 3 e TypeScript.',
    )
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(createKnowledgeDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Projeto Vue',
        documentType: 'PROJECT',
        confidence: 'CONFIRMED',
      }),
    )
    expect(autofillAutomationSettings).toHaveBeenCalledOnce()
  })
})
