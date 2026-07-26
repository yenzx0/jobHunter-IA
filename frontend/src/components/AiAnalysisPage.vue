<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  ApiError,
  createAnalysis,
  listAnalyses,
  removeAnalysis,
  type VacancyAnalysis,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const analyses = ref<VacancyAnalysis[]>([])
const isLoading = ref(true)
const isSubmitting = ref(false)
const errorMessage = ref('')
const form = reactive({
  role: '',
  company: '',
  jobUrl: '',
  description: '',
})

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

function apiError(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : tr('Não foi possível concluir a operação.', 'Could not complete the operation.')
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(props.locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

async function loadAnalyses() {
  isLoading.value = true
  try {
    analyses.value = await listAnalyses()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isLoading.value = false
  }
}

async function submitAnalysis() {
  if (isSubmitting.value) return
  isSubmitting.value = true
  errorMessage.value = ''

  try {
    const analysis = await createAnalysis(form)
    analyses.value.unshift(analysis)
    form.role = ''
    form.company = ''
    form.jobUrl = ''
    form.description = ''
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isSubmitting.value = false
  }
}

async function deleteAnalysis(id: string) {
  try {
    await removeAnalysis(id)
    analyses.value = analyses.value.filter((analysis) => analysis.id !== id)
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

onMounted(loadAnalyses)
</script>

<template>
  <section class="ai-page">
    <div class="page-intro ai-intro">
      <div>
        <p class="eyebrow">{{ tr('ANÁLISE IA', 'AI ANALYSIS') }}</p>
        <h1>{{ tr('Envie uma vaga para análise', 'Send a job for analysis') }}</h1>
        <p>{{ tr('Organize as vagas que você quer comparar com seu perfil e currículo.', 'Organize jobs you want to compare with your profile and resume.') }}</p>
      </div>
      <span class="ai-orb" aria-hidden="true">✦</span>
    </div>

    <div class="ai-layout">
      <form class="content-card ai-form" @submit.prevent="submitAnalysis">
        <div class="section-heading">
          <div>
            <p class="eyebrow">{{ tr('NOVA VAGA', 'NEW JOB') }}</p>
            <h2>{{ tr('Dados para comparar', 'Details to compare') }}</h2>
          </div>
        </div>

        <div class="ai-form-grid">
          <label class="form-field">
            <span>{{ tr('Cargo', 'Role') }} <b>*</b></span>
            <input v-model.trim="form.role" type="text" maxlength="160" required />
          </label>
          <label class="form-field">
            <span>{{ tr('Empresa', 'Company') }} <b>*</b></span>
            <input v-model.trim="form.company" type="text" maxlength="120" required />
          </label>
          <label class="form-field form-field-full">
            <span>{{ tr('Link da vaga', 'Job link') }}</span>
            <input v-model.trim="form.jobUrl" type="url" maxlength="2048" placeholder="https://..." />
          </label>
          <label class="form-field form-field-full">
            <span>{{ tr('Descrição completa da vaga', 'Full job description') }} <b>*</b></span>
            <textarea
              v-model.trim="form.description"
              rows="9"
              minlength="80"
              maxlength="15000"
              :placeholder="tr('Cole aqui requisitos, responsabilidades e benefícios...', 'Paste requirements, responsibilities and benefits here...')"
              required
            ></textarea>
            <small>{{ form.description.length }}/15000</small>
          </label>
        </div>

        <p class="ai-consent">
          <span aria-hidden="true">◎</span>
          {{ tr('A análise só será executada quando você solicitar e usará apenas os dados do seu perfil.', 'Analysis will only run when you request it and will only use your profile data.') }}
        </p>
        <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? tr('Enviando...', 'Sending...') : tr('Enviar para análise', 'Send for analysis') }}
        </button>
      </form>

      <aside class="content-card ai-status-card">
        <span class="ai-status-icon" aria-hidden="true">◌</span>
        <p class="eyebrow">{{ tr('STATUS DA IA', 'AI STATUS') }}</p>
        <h2>{{ tr('Integração em preparação', 'Integration being prepared') }}</h2>
        <p>{{ tr('As vagas já podem ser armazenadas com segurança. A conexão com a OpenAI será ativada depois da configuração da chave secreta.', 'Jobs can already be stored securely. The OpenAI connection will be enabled after the secret key is configured.') }}</p>
        <ul>
          <li>{{ tr('Comparação com habilidades', 'Skill comparison') }}</li>
          <li>{{ tr('Pontos fortes e lacunas', 'Strengths and gaps') }}</li>
          <li>{{ tr('Sugestões para candidatura', 'Application suggestions') }}</li>
        </ul>
      </aside>
    </div>

    <article class="content-card analysis-queue">
      <div class="section-heading">
        <div>
          <p class="eyebrow">{{ tr('FILA DE ANÁLISE', 'ANALYSIS QUEUE') }}</p>
          <h2>{{ tr('Vagas enviadas', 'Submitted jobs') }}</h2>
        </div>
        <span class="queue-count">{{ analyses.length }}</span>
      </div>

      <div v-if="isLoading" class="resume-loading">
        <span class="loading-spinner" aria-hidden="true"></span>
        {{ tr('Carregando vagas...', 'Loading jobs...') }}
      </div>
      <div v-else-if="!analyses.length" class="empty-state compact-empty">
        <span aria-hidden="true">✦</span>
        <strong>{{ tr('Nenhuma vaga enviada ainda', 'No jobs submitted yet') }}</strong>
        <p>{{ tr('Use o formulário acima para iniciar sua fila.', 'Use the form above to start your queue.') }}</p>
      </div>
      <div v-else class="analysis-list">
        <div v-for="analysis in analyses" :key="analysis.id" class="analysis-item">
          <span class="analysis-company">{{ analysis.company.slice(0, 2).toUpperCase() }}</span>
          <div>
            <strong>{{ analysis.role }}</strong>
            <small>{{ analysis.company }} · {{ formatDate(analysis.createdAt) }}</small>
          </div>
          <span class="analysis-status">{{ tr('Aguardando IA', 'Waiting for AI') }}</span>
          <button type="button" :aria-label="tr('Excluir análise', 'Delete analysis')" @click="deleteAnalysis(analysis.id)">×</button>
        </div>
      </div>
    </article>
  </section>
</template>
