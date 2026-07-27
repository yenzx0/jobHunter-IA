import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AutomationSettingsPage from '../AutomationSettingsPage.vue'

const {
  autofillAutomationSettings,
  getAutomationSettings,
  updateAutomationSettings,
} = vi.hoisted(() => ({
  autofillAutomationSettings: vi.fn<() => Promise<unknown>>(),
  getAutomationSettings: vi.fn<() => Promise<unknown>>(),
  updateAutomationSettings: vi.fn<(input: unknown) => Promise<unknown>>(),
}))

vi.mock('@/services/api', () => ({
  ApiError: class ApiError extends Error {},
  autofillAutomationSettings,
  getAutomationSettings,
  updateAutomationSettings,
}))

const settings = {
  id: 'settings-1',
  mode: 'MANUAL',
  minimumCompatibility: 60,
  maximumApplicationsPerDay: 10,
  allowedRoles: [],
  excludedRoles: [],
  allowedLocations: [],
  allowedWorkModes: [],
  allowedEmploymentTypes: [],
  minimumSalary: null,
  allowUnknownSalary: true,
  allowNightShift: false,
  allowTravel: false,
  allowRelocation: false,
  requireReviewForOpenQuestions: true,
  requireReviewBeforeSubmission: true,
  active: false,
}

describe('AutomationSettingsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    getAutomationSettings.mockResolvedValue(settings)
    autofillAutomationSettings.mockResolvedValue({
      settings: {
        ...settings,
        allowedRoles: ['Desenvolvedor Frontend'],
        allowedLocations: ['São Paulo, SP'],
        allowedWorkModes: ['Remoto'],
      },
      suggestions: {
        allowedRoles: ['Desenvolvedor Frontend'],
        allowedLocations: ['São Paulo, SP'],
        allowedWorkModes: ['Remoto'],
        allowedEmploymentTypes: [],
        profile: {
          desiredRole: 'Desenvolvedor Frontend',
          city: 'São Paulo, SP',
          bio: '',
          skills: '',
          experienceSummary: '',
          workPreference: 'Remoto',
        },
      },
      profileUpdated: true,
    })
    updateAutomationSettings.mockResolvedValue(settings)
  })

  it('preenche campos vazios e permite salvar a revisão', async () => {
    const wrapper = mount(AutomationSettingsPage, { props: { locale: 'pt-BR' } })
    await flushPromises()

    expect(autofillAutomationSettings).toHaveBeenCalledOnce()
    expect(wrapper.text()).toContain('Preferências preenchidas')
    const inputValues = wrapper.findAll('input').map((input) => input.element.value)
    expect(inputValues).toContain('Desenvolvedor Frontend')
    expect(inputValues).toContain('São Paulo, SP')

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(updateAutomationSettings).toHaveBeenCalledWith(
      expect.objectContaining({
        allowedRoles: ['Desenvolvedor Frontend'],
        allowedLocations: ['São Paulo, SP'],
        allowedWorkModes: ['Remoto'],
      }),
    )
  })
})
