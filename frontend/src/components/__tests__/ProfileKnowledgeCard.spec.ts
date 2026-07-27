import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import ProfileKnowledgeCard from '../ProfileKnowledgeCard.vue'

const {
  autofillAutomationSettings,
  createKnowledgeDocument,
  listKnowledgeDocuments,
  uploadKnowledgePdf,
} = vi.hoisted(() => ({
  autofillAutomationSettings: vi.fn<() => Promise<unknown>>(),
  createKnowledgeDocument: vi.fn<(input: unknown) => Promise<unknown>>(),
  listKnowledgeDocuments: vi.fn<() => Promise<unknown[]>>(),
  uploadKnowledgePdf: vi.fn<(file: File) => Promise<unknown>>(),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  autofillAutomationSettings,
  createKnowledgeDocument,
  importProfileKnowledge: vi.fn<() => Promise<unknown>>(),
  listKnowledgeDocuments,
  removeKnowledgeDocument: vi.fn<(id: string) => Promise<void>>(),
  uploadKnowledgePdf,
}))

describe('ProfileKnowledgeCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    listKnowledgeDocuments.mockResolvedValue([])
    uploadKnowledgePdf.mockResolvedValue({})
    createKnowledgeDocument.mockResolvedValue({})
    autofillAutomationSettings.mockResolvedValue({})
  })

  it('envia PDF ao RAG e atualiza preferências automaticamente', async () => {
    const wrapper = mount(ProfileKnowledgeCard, { props: { locale: 'pt-BR' } })
    await flushPromises()

    const file = new File(['%PDF-test'], 'curso.pdf', {
      type: 'application/pdf',
    })
    const input = wrapper.get('input[accept*=".pdf"]')
    Object.defineProperty(input.element, 'files', {
      value: [file],
      configurable: true,
    })
    await input.trigger('change')
    await flushPromises()

    expect(uploadKnowledgePdf).toHaveBeenCalledWith(file)
    expect(autofillAutomationSettings).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('adicionado ao RAG')
  })

  it('aceita JSON comum e transforma o objeto em conteúdo do RAG', async () => {
    const wrapper = mount(ProfileKnowledgeCard, { props: { locale: 'pt-BR' } })
    await flushPromises()

    const file = new File([
      JSON.stringify({
        nome: 'Murilo',
        habilidades: ['Vue', 'TypeScript'],
      }),
    ], 'meus-dados.json', { type: 'application/json' })
    const input = wrapper.get('input[accept*=".json"]')
    Object.defineProperty(input.element, 'files', {
      value: [file],
      configurable: true,
    })
    await input.trigger('change')
    await flushPromises()

    expect(createKnowledgeDocument).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'meus-dados',
        documentType: 'OTHER',
        originalText: expect.stringContaining('"habilidades"'),
      }),
    )
    expect(autofillAutomationSettings).toHaveBeenCalledOnce()
  })
})
