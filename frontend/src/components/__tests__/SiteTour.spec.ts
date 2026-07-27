import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import SiteTour from '../SiteTour.vue'

const { push } = vi.hoisted(() => ({
  push: vi.fn<(path: string) => Promise<void>>(),
}))

vi.mock('vue-router', () => ({
  useRouter: () => ({ push }),
}))

describe('SiteTour', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    push.mockResolvedValue()
  })

  it('explica as abas e navega para a próxima seção', async () => {
    const wrapper = mount(SiteTour, {
      props: { open: true, locale: 'pt-BR' },
      attachTo: document.body,
    })

    expect(document.body.textContent).toContain('Visão geral')
    expect(document.body.textContent).toContain('1/5')

    const nextButton = document.querySelector<HTMLButtonElement>('.tour-next')
    expect(nextButton).not.toBeNull()
    nextButton?.click()
    await flushPromises()

    expect(push).toHaveBeenCalledWith('/candidaturas')
    expect(document.body.textContent).toContain('Candidaturas')
    wrapper.unmount()
  })

  it('permite fechar e repetir o tour depois', async () => {
    const wrapper = mount(SiteTour, {
      props: { open: true, locale: 'en' },
      attachTo: document.body,
    })

    const closeButton = document.querySelector<HTMLButtonElement>('.tour-close')
    expect(closeButton).not.toBeNull()
    closeButton?.click()
    await flushPromises()
    expect(wrapper.emitted('close')).toHaveLength(1)
    wrapper.unmount()
  })

  it('apresenta a Central IA no menu compacto', async () => {
    const wrapper = mount(SiteTour, {
      props: { open: true, locale: 'pt-BR' },
      attachTo: document.body,
    })

    const dots = document.querySelectorAll<HTMLButtonElement>('.tour-dots button')
    dots[3]?.click()
    await flushPromises()
    expect(push).toHaveBeenLastCalledWith('/central-ia')
    expect(document.body.textContent).toContain('Central IA')

    dots[4]?.click()
    await flushPromises()
    expect(push).toHaveBeenLastCalledWith('/perfil')
    wrapper.unmount()
  })
})
