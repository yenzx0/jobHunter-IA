<script setup lang="ts">
import { reactive } from 'vue'

const props = defineProps<{
  locale: 'pt-BR' | 'en'
}>()

const emit = defineEmits<{
  close: []
}>()

const form = reactive({
  company: '',
  role: '',
  location: '',
  mode: 'Remoto',
  status: 'Salva',
  jobUrl: '',
  notes: '',
})

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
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
          <p class="eyebrow">{{ tr('NOVA OPORTUNIDADE', 'NEW OPPORTUNITY') }}</p>
          <h2 id="application-form-title">
            {{ tr('Adicionar candidatura', 'Add application') }}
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

      <form class="application-form" @submit.prevent>
        <label class="form-field">
          <span>{{ tr('Empresa', 'Company') }} <b>*</b></span>
          <input
            v-model.trim="form.company"
            name="company"
            type="text"
            autocomplete="organization"
            :placeholder="tr('Ex.: Nuvem Labs', 'E.g. Nuvem Labs')"
            required
          />
        </label>

        <label class="form-field">
          <span>{{ tr('Cargo', 'Role') }} <b>*</b></span>
          <input
            v-model.trim="form.role"
            name="role"
            type="text"
            autocomplete="organization-title"
            :placeholder="tr('Ex.: Frontend Júnior', 'E.g. Junior Frontend')"
            required
          />
        </label>

        <label class="form-field">
          <span>{{ tr('Localização', 'Location') }} <b>*</b></span>
          <input
            v-model.trim="form.location"
            name="location"
            type="text"
            autocomplete="address-level2"
            :placeholder="tr('Ex.: São Paulo, SP', 'E.g. São Paulo, SP')"
            required
          />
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

        <label class="form-field">
          <span>{{ tr('Link da vaga', 'Job link') }}</span>
          <input
            v-model.trim="form.jobUrl"
            name="jobUrl"
            type="url"
            placeholder="https://"
            inputmode="url"
          />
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
            <strong>{{ tr('Próxima etapa:', 'Next step:') }}</strong>
            {{
              tr(
                'vamos validar e ativar o salvamento destes dados.',
                'we will validate and enable saving this data.',
              )
            }}
          </p>
        </div>

        <div class="form-actions">
          <button class="secondary-button" type="button" @click="emit('close')">
            {{ tr('Cancelar', 'Cancel') }}
          </button>
          <button class="primary-button" type="submit" disabled>
            {{ tr('Salvar candidatura', 'Save application') }}
          </button>
        </div>
      </form>
    </section>
  </div>
</template>
