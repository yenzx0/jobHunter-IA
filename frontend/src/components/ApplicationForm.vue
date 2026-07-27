<script setup lang="ts">
import { reactive } from 'vue'
import type { Application, ApplicationDraft, ApplicationStatus, WorkMode } from '@/types/application'

const props = defineProps<{
  locale: 'pt-BR' | 'en'
  application?: Application | null
  submitting?: boolean
}>()

const emit = defineEmits<{
  close: []
  submit: [application: ApplicationDraft]
}>()

function toDateTimeLocal(value: string | null | undefined) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return localDate.toISOString().slice(0, 16)
}

const form = reactive<ApplicationDraft>({
  company: props.application?.company || '',
  role: props.application?.role || '',
  location: props.application?.location || '',
  mode: props.application?.mode || 'Remoto',
  status: props.application?.status || 'Salva',
  jobUrl: props.application?.jobUrl || '',
  notes: props.application?.notes || '',
  interviewAt: toDateTimeLocal(props.application?.interviewAt),
  preparation: props.application?.preparation || [],
})

type RequiredField = 'company' | 'role' | 'location' | 'jobUrl' | 'interviewAt'

const errors = reactive<Partial<Record<RequiredField, string>>>({})

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

function validateForm() {
  errors.company = form.company ? '' : tr('Informe a empresa.', 'Enter the company.')
  errors.role = form.role ? '' : tr('Informe o cargo.', 'Enter the role.')
  errors.location = form.location ? '' : tr('Informe a localização.', 'Enter the location.')

  if (form.jobUrl) {
    try {
      const url = new URL(form.jobUrl)
      errors.jobUrl =
        url.protocol === 'http:' || url.protocol === 'https:'
          ? ''
          : tr('Use um link começando com http:// ou https://.', 'Use a link starting with http:// or https://.')
    } catch {
      errors.jobUrl = tr('Informe um link válido.', 'Enter a valid link.')
    }
  } else {
    errors.jobUrl = ''
  }
  errors.interviewAt =
    form.status === 'Entrevista' && !form.interviewAt
      ? tr(
          'Informe quando será a entrevista.',
          'Enter the interview date and time.',
        )
      : ''

  return !Object.values(errors).some(Boolean)
}

function submitForm() {
  if (!validateForm()) return

  emit('submit', {
    ...form,
    mode: form.mode as WorkMode,
    status: form.status as ApplicationStatus,
    interviewAt:
      form.status === 'Entrevista' && form.interviewAt
        ? new Date(form.interviewAt).toISOString()
        : null,
  })
}
</script>

<template>
  <div class="modal-backdrop" @click.self="emit('close')" @keydown.esc="emit('close')">
    <section
      class="application-form-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="application-form-title"
    >
      <div class="form-modal-header">
        <div>
          <p class="eyebrow">
            {{ props.application ? tr('EDITAR OPORTUNIDADE', 'EDIT OPPORTUNITY') : tr('NOVA OPORTUNIDADE', 'NEW OPPORTUNITY') }}
          </p>
          <h2 id="application-form-title">
            {{ props.application ? tr('Editar candidatura', 'Edit application') : tr('Adicionar candidatura', 'Add application') }}
          </h2>
          <p>
            {{
              tr(
                'Guarde os detalhes da vaga para acompanhar cada próximo passo.',
                'Save the job details to follow every next step.',
              )
            }}
          </p>
        </div>
        <button type="button" :aria-label="tr('Fechar formulário', 'Close form')" @click="emit('close')">
          ×
        </button>
      </div>

      <form class="application-form" novalidate @submit.prevent="submitForm">
        <label class="form-field" :class="{ 'has-error': errors.company }">
          <span>{{ tr('Empresa', 'Company') }} <b>*</b></span>
          <input
            v-model.trim="form.company"
            name="company"
            type="text"
            autocomplete="organization"
            :placeholder="tr('Ex.: Nuvem Labs', 'E.g. Nuvem Labs')"
            required
            :aria-invalid="Boolean(errors.company)"
            aria-describedby="company-error"
            @input="errors.company = ''"
          />
          <small v-if="errors.company" id="company-error" class="field-error">{{ errors.company }}</small>
        </label>

        <label class="form-field" :class="{ 'has-error': errors.role }">
          <span>{{ tr('Cargo', 'Role') }} <b>*</b></span>
          <input
            v-model.trim="form.role"
            name="role"
            type="text"
            autocomplete="organization-title"
            :placeholder="tr('Ex.: Frontend Júnior', 'E.g. Junior Frontend')"
            required
            :aria-invalid="Boolean(errors.role)"
            aria-describedby="role-error"
            @input="errors.role = ''"
          />
          <small v-if="errors.role" id="role-error" class="field-error">{{ errors.role }}</small>
        </label>

        <label class="form-field" :class="{ 'has-error': errors.location }">
          <span>{{ tr('Localização', 'Location') }} <b>*</b></span>
          <input
            v-model.trim="form.location"
            name="location"
            type="text"
            autocomplete="address-level2"
            :placeholder="tr('Ex.: São Paulo, SP', 'E.g. São Paulo, SP')"
            required
            :aria-invalid="Boolean(errors.location)"
            aria-describedby="location-error"
            @input="errors.location = ''"
          />
          <small v-if="errors.location" id="location-error" class="field-error">{{ errors.location }}</small>
        </label>

        <label class="form-field">
          <span>{{ tr('Modalidade', 'Work mode') }} <b>*</b></span>
          <select v-model="form.mode" name="mode" required>
            <option value="Remoto">{{ tr('Remoto', 'Remote') }}</option>
            <option value="Híbrido">{{ tr('Híbrido', 'Hybrid') }}</option>
            <option value="Presencial">{{ tr('Presencial', 'On-site') }}</option>
          </select>
        </label>

        <label class="form-field">
          <span>{{ tr('Etapa atual', 'Current stage') }} <b>*</b></span>
          <select v-model="form.status" name="status" required>
            <option value="Salva">{{ tr('Salva', 'Saved') }}</option>
            <option value="Candidatado">{{ tr('Candidatado', 'Applied') }}</option>
            <option value="Entrevista">{{ tr('Entrevista', 'Interview') }}</option>
          </select>
        </label>

        <label
          v-if="form.status === 'Entrevista'"
          class="form-field form-field-full"
          :class="{ 'has-error': errors.interviewAt }"
        >
          <span>{{ tr('Data e hora da entrevista', 'Interview date and time') }} <b>*</b></span>
          <input
            v-model="form.interviewAt"
            name="interviewAt"
            type="datetime-local"
            required
            :aria-invalid="Boolean(errors.interviewAt)"
            aria-describedby="interview-date-help interview-date-error"
            @input="errors.interviewAt = ''"
          />
          <small id="interview-date-help" class="field-help">
            {{
              tr(
                'Essa data será usada no cartão “Próximo passo” da tela inicial.',
                'This date will be used in the “Next step” card on the home page.',
              )
            }}
          </small>
          <small
            v-if="errors.interviewAt"
            id="interview-date-error"
            class="field-error"
          >
            {{ errors.interviewAt }}
          </small>
        </label>

        <label class="form-field" :class="{ 'has-error': errors.jobUrl }">
          <span>{{ tr('Link da vaga', 'Job link') }}</span>
          <input
            v-model.trim="form.jobUrl"
            name="jobUrl"
            type="url"
            placeholder="https://"
            inputmode="url"
            :aria-invalid="Boolean(errors.jobUrl)"
            aria-describedby="url-error"
            @input="errors.jobUrl = ''"
          />
          <small v-if="errors.jobUrl" id="url-error" class="field-error">{{ errors.jobUrl }}</small>
        </label>

        <label class="form-field form-field-full">
          <span>{{ tr('Observações', 'Notes') }}</span>
          <textarea
            v-model.trim="form.notes"
            name="notes"
            rows="3"
            :placeholder="
              tr(
                'Requisitos importantes, contato ou lembrete...',
                'Important requirements, contact or reminder...',
              )
            "
          ></textarea>
        </label>

        <div class="form-coming-next">
          <span aria-hidden="true">✦</span>
          <p>
            <strong>{{ tr('Salvamento seguro:', 'Secure saving:') }}</strong>
            {{
              tr(
                'os dados serão enviados ao seu backend e armazenados no MySQL.',
                'data will be sent to your backend and stored in MySQL.',
              )
            }}
          </p>
        </div>

        <div class="form-actions">
          <button class="secondary-button" type="button" @click="emit('close')">
            {{ tr('Cancelar', 'Cancel') }}
          </button>
          <button class="primary-button" type="submit" :disabled="props.submitting">
            {{
              props.submitting
                ? tr('Salvando...', 'Saving...')
                : props.application
                  ? tr('Salvar alterações', 'Save changes')
                  : tr('Salvar candidatura', 'Save application')
            }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
