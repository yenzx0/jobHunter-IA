<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError, getAutomationSettings, updateAutomationSettings } from '@/services/api'
const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const saved = ref(false)
const error = ref('')
const form = reactive({
  mode: 'MANUAL' as 'MANUAL' | 'ASSISTED' | 'AUTOMATIC',
  minimumCompatibility: 60,
  maximumApplicationsPerDay: 10,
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
  active: false,
})
const list = (value: string) => value.split(',').map((item) => item.trim()).filter(Boolean)
async function load() {
  try {
    const data = await getAutomationSettings()
    Object.assign(form, {
      mode: data.mode,
      minimumCompatibility: data.minimumCompatibility,
      maximumApplicationsPerDay: data.maximumApplicationsPerDay,
      roles: data.allowedRoles.join(', '),
      excludedRoles: data.excludedRoles.join(', '),
      locations: data.allowedLocations.join(', '),
      workModes: data.allowedWorkModes.join(', '),
      employmentTypes: data.allowedEmploymentTypes.join(', '),
      minimumSalary: data.minimumSalary,
      allowUnknownSalary: data.allowUnknownSalary,
      allowNightShift: data.allowNightShift,
      allowTravel: data.allowTravel,
      allowRelocation: data.allowRelocation,
      requireReviewForOpenQuestions: data.requireReviewForOpenQuestions,
      active: data.active,
    })
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao carregar.', 'Failed to load.') }
}
async function save() {
  saved.value = false
  try {
    await updateAutomationSettings({
      mode: form.mode,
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
      active: form.active,
    })
    saved.value = true
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao salvar.', 'Failed to save.') }
}
onMounted(load)
</script>
<template>
  <section class="phase-page">
    <div class="page-intro"><div><p class="eyebrow">{{ tr('PREFERÊNCIAS', 'PREFERENCES') }}</p><h1>{{ tr('Configurações de automação', 'Automation settings') }}</h1><p>{{ tr('A Fase 1 apenas salva preferências. Nenhuma busca ou candidatura automática é executada.', 'Phase 1 only stores preferences. No automatic search or application runs.') }}</p></div></div>
    <form class="content-card settings-form" @submit.prevent="save">
      <p class="safe-notice">{{ tr('Revisão humana antes do envio permanece obrigatória.', 'Human review before submission remains mandatory.') }}</p>
      <label class="form-field"><span>{{ tr('Modo desejado', 'Desired mode') }}</span><select v-model="form.mode"><option value="MANUAL">{{ tr('Manual', 'Manual') }}</option><option value="ASSISTED">{{ tr('Assistido (futuro)', 'Assisted (future)') }}</option><option value="AUTOMATIC">{{ tr('Automático (bloqueado nesta fase)', 'Automatic (blocked in this phase)') }}</option></select></label>
      <div class="settings-columns"><label class="form-field"><span>{{ tr('Score mínimo', 'Minimum score') }}</span><input v-model.number="form.minimumCompatibility" type="number" min="0" max="100" /></label><label class="form-field"><span>{{ tr('Limite diário', 'Daily limit') }}</span><input v-model.number="form.maximumApplicationsPerDay" type="number" min="1" max="50" /></label></div>
      <label class="form-field"><span>{{ tr('Cargos, separados por vírgula', 'Roles, comma-separated') }}</span><input v-model="form.roles" /></label>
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
      <label class="check-row"><input v-model="form.active" type="checkbox" /> {{ tr('Marcar preferências como ativas (não inicia automação)', 'Mark preferences active (does not start automation)') }}</label>
      <small>{{ tr('CAPTCHA, 2FA, sessão expirada e perguntas desconhecidas sempre exigirão ação manual em fases futuras.', 'CAPTCHA, 2FA, expired sessions and unknown questions will always require manual action in future phases.') }}</small>
      <button class="primary-button">{{ tr('Salvar preferências', 'Save preferences') }}</button><span v-if="saved" class="saved-label">{{ tr('Salvo.', 'Saved.') }}</span>
    </form>
  </section>
</template>
