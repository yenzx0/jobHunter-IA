<script setup lang="ts">
import { onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import {
  ApiError,
  autofillAutomationSettings,
  getAutomationSettings,
  updateAutomationSettings,
  type AutomationSettings,
} from '@/services/api'
const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const saved = ref(false)
const error = ref('')
const isAutofilling = ref(false)
const autofillMessage = ref('')
const form = reactive({
  minimumCompatibility: 60,
  maximumApplicationsPerDay: 30,
  roles: '',
  excludedRoles: '',
  locations: '',
  workModes: '',
  employmentTypes: '',
  minimumSalary: null as number | null,
  allowUnknownSalary: true,
  allowNightShift: false,
  allowTravel: false,
  allowRelocation: false,
  requireReviewForOpenQuestions: true,
})
const list = (value: string) => value.split(/[;\n]+/).map((item) => item.trim()).filter(Boolean)
const joinList = (items: string[]) => items.join('; ')

function assignSettings(data: AutomationSettings) {
  Object.assign(form, {
    minimumCompatibility: data.minimumCompatibility,
    maximumApplicationsPerDay: data.maximumApplicationsPerDay,
    roles: joinList(data.allowedRoles),
    excludedRoles: joinList(data.excludedRoles),
    locations: joinList(data.allowedLocations),
    workModes: joinList(data.allowedWorkModes),
    employmentTypes: joinList(data.allowedEmploymentTypes),
    minimumSalary: data.minimumSalary,
    allowUnknownSalary: data.allowUnknownSalary,
    allowNightShift: data.allowNightShift,
    allowTravel: data.allowTravel,
    allowRelocation: data.allowRelocation,
    requireReviewForOpenQuestions: data.requireReviewForOpenQuestions,
  })
}

function hasInferredPreferences(data: AutomationSettings) {
  return data.allowedRoles.length > 0
    || data.allowedLocations.length > 0
    || data.allowedWorkModes.length > 0
    || data.allowedEmploymentTypes.length > 0
}

async function autofill(showError = true) {
  if (isAutofilling.value) return
  isAutofilling.value = true
  autofillMessage.value = ''
  if (showError) error.value = ''
  try {
    const result = await autofillAutomationSettings()
    assignSettings(result.settings)
    const count = [
      result.suggestions.allowedRoles,
      result.suggestions.allowedLocations,
      result.suggestions.allowedWorkModes,
      result.suggestions.allowedEmploymentTypes,
    ].reduce((total, items) => total + items.length, 0)
    autofillMessage.value = count > 0
      ? tr(
          'Preferências preenchidas com seu currículo e sua base de conhecimento.',
          'Preferences filled from your resume and knowledge base.',
        )
      : tr(
          'Nenhuma preferência nova foi encontrada. Você ainda pode editar os campos.',
          'No new preferences were found. You can still edit the fields.',
        )
  } catch (cause) {
    if (showError) {
      error.value = cause instanceof ApiError
        ? cause.message
        : tr('Não foi possível preencher automaticamente.', 'Could not autofill preferences.')
    }
  } finally {
    isAutofilling.value = false
  }
}

async function load() {
  try {
    const data = await getAutomationSettings()
    assignSettings(data)
    if (!hasInferredPreferences(data)) await autofill(false)
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao carregar.', 'Failed to load.') }
}
async function save() {
  saved.value = false
  try {
    await updateAutomationSettings({
      mode: 'AUTOMATIC',
      minimumCompatibility: form.minimumCompatibility,
      maximumApplicationsPerDay: form.maximumApplicationsPerDay,
      allowedRoles: list(form.roles),
      excludedRoles: list(form.excludedRoles),
      allowedLocations: list(form.locations),
      allowedWorkModes: list(form.workModes),
      allowedEmploymentTypes: list(form.employmentTypes),
      minimumSalary: form.minimumSalary,
      allowUnknownSalary: form.allowUnknownSalary,
      allowNightShift: form.allowNightShift,
      allowTravel: form.allowTravel,
      allowRelocation: form.allowRelocation,
      requireReviewForOpenQuestions: form.requireReviewForOpenQuestions,
      active: true,
    })
    saved.value = true
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao salvar.', 'Failed to save.') }
}
function handlePreferencesAutofilled() {
  void load()
}

onMounted(() => {
  window.addEventListener('jobhunter:preferences-autofilled', handlePreferencesAutofilled)
  void load()
})
onBeforeUnmount(() => {
  window.removeEventListener('jobhunter:preferences-autofilled', handlePreferencesAutofilled)
})
</script>
<template>
  <section class="phase-page">
    <div class="page-intro"><div><p class="eyebrow">{{ tr('PREFERÊNCIAS', 'PREFERENCES') }}</p><h1>{{ tr('Configurações de automação', 'Automation settings') }}</h1><p>{{ tr('Defina como o JobHunter deve buscar, analisar e processar suas candidaturas.', 'Choose how JobHunter should search, analyze and process your applications.') }}</p></div></div>
    <form class="content-card settings-form" @submit.prevent="save">
      <p class="safe-notice">{{ tr('Modo automático ativo: vagas elegíveis podem ser enviadas sem confirmação individual.', 'Automatic mode active: eligible jobs may be submitted without individual confirmation.') }}</p>
      <div class="preferences-autofill">
        <div>
          <strong>{{ tr('Preenchimento inteligente', 'Smart autofill') }}</strong>
          <small>
            {{ isAutofilling
              ? tr('Hunter está lendo seu currículo e sua base de conhecimento...', 'Hunter is reading your resume and knowledge base...')
              : tr('Os campos profissionais são sugeridos automaticamente e continuam editáveis.', 'Professional fields are suggested automatically and remain editable.') }}
          </small>
        </div>
        <button class="secondary-button" type="button" :disabled="isAutofilling" @click="autofill()">
          {{ isAutofilling ? tr('Preenchendo...', 'Filling...') : tr('Preencher novamente', 'Autofill again') }}
        </button>
      </div>
      <p v-if="autofillMessage" class="saved-label">{{ autofillMessage }}</p>
      <p v-if="error" class="form-error">{{ error }}</p>
      <div class="settings-columns"><label class="form-field"><span>{{ tr('Score mínimo', 'Minimum score') }}</span><input v-model.number="form.minimumCompatibility" type="number" min="0" max="100" /></label><label class="form-field"><span>{{ tr('Limite diário', 'Daily limit') }}</span><input v-model.number="form.maximumApplicationsPerDay" type="number" min="1" max="30" /></label></div>
      <label class="form-field"><span>{{ tr('Cargos, separados por ponto e vírgula', 'Roles, separated by semicolons') }}</span><input v-model="form.roles" /></label>
      <label class="form-field"><span>{{ tr('Cargos excluídos', 'Excluded roles') }}</span><input v-model="form.excludedRoles" /></label>
      <label class="form-field"><span>{{ tr('Localizações', 'Locations') }}</span><input v-model="form.locations" /></label>
      <label class="form-field"><span>{{ tr('Modalidades', 'Work models') }}</span><input v-model="form.workModes" /></label>
      <label class="form-field"><span>{{ tr('Tipos de contrato', 'Employment types') }}</span><input v-model="form.employmentTypes" /></label>
      <label class="form-field"><span>{{ tr('Salário mínimo', 'Minimum salary') }}</span><input v-model.number="form.minimumSalary" type="number" min="0" /></label>
      <div class="option-grid">
        <label class="check-row"><input v-model="form.allowUnknownSalary" type="checkbox" /> {{ tr('Permitir salário não informado', 'Allow unknown salary') }}</label>
        <label class="check-row"><input v-model="form.allowNightShift" type="checkbox" /> {{ tr('Aceitar trabalho noturno', 'Allow night shift') }}</label>
        <label class="check-row"><input v-model="form.allowTravel" type="checkbox" /> {{ tr('Aceitar viagens', 'Allow travel') }}</label>
        <label class="check-row"><input v-model="form.allowRelocation" type="checkbox" /> {{ tr('Aceitar mudança', 'Allow relocation') }}</label>
        <label class="check-row"><input v-model="form.requireReviewForOpenQuestions" type="checkbox" /> {{ tr('Revisar perguntas abertas', 'Review open questions') }}</label>
      </div>
      <small>{{ tr('CAPTCHA, 2FA, sessão expirada e perguntas desconhecidas sempre exigirão ação manual.', 'CAPTCHA, 2FA, expired sessions and unknown questions will always require manual action.') }}</small>
      <button class="primary-button">{{ tr('Salvar preferências', 'Save preferences') }}</button><span v-if="saved" class="saved-label">{{ tr('Salvo.', 'Saved.') }}</span>
    </form>
  </section>
</template>

<style scoped>
.preferences-autofill {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  padding: 1rem;
  border: 1px solid var(--line);
  border-radius: 18px;
  background: var(--lavender);
}

.preferences-autofill div {
  display: grid;
  gap: 0.35rem;
}

.preferences-autofill small {
  color: var(--muted);
}

@media (max-width: 640px) {
  .preferences-autofill {
    align-items: stretch;
    flex-direction: column;
  }
}
</style>
