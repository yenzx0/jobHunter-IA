<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  ApiError,
  createAnalysis,
  listAnalyses,
  removeAnalysis,
  retryAnalysis,
  type VacancyAnalysis,
  type VacancyAnalysisResult,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const analyses = ref<VacancyAnalysis[]>([])
const expandedAnalysisId = ref<string | null>(null)
const isLoading = ref(true)
const isSubmitting = ref(false)
const retryingAnalysisId = ref<string | null>(null)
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

function statusLabel(status: VacancyAnalysis['status']) {
  const labels = {
    PENDING: tr('Aguardando', 'Waiting'),
    PROCESSING: tr('Analisando', 'Analyzing'),
    COMPLETED: tr('Concluída', 'Completed'),
    FAILED: tr('Falhou', 'Failed'),
  }
  return labels[status]
}

function verdictLabel(verdict: VacancyAnalysisResult['verdict']) {
  const labels = {
    LOW: tr('Baixa compatibilidade', 'Low match'),
    MEDIUM: tr('Compatibilidade média', 'Medium match'),
    HIGH: tr('Alta compatibilidade', 'High match'),
  }
  return labels[verdict]
}

function toggleResult(id: string) {
  expandedAnalysisId.value = expandedAnalysisId.value === id ? null : id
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
    const analysis = await createAnalysis({
      ...form,
      language: props.locale,
    })
    analyses.value.unshift(analysis)
    if (analysis.status === 'COMPLETED') {
      expandedAnalysisId.value = analysis.id
    }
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
    if (expandedAnalysisId.value === id) expandedAnalysisId.value = null
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

async function retryExistingAnalysis(id: string) {
  if (retryingAnalysisId.value) return
  retryingAnalysisId.value = id
  errorMessage.value = ''

  try {
    const updated = await retryAnalysis(id, props.locale)
    analyses.value = analyses.value.map((analysis) => analysis.id === id ? updated : analysis)
    if (updated.status === 'COMPLETED') expandedAnalysisId.value = updated.id
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    retryingAnalysisId.value = null
  }
}

onMounted(loadAnalyses)
</script>

<template>
  <section class="ai-page">
    <div class="page-intro ai-intro">
      <div>
        <p class="eyebrow">{{ tr('ANÁLISE IA', 'AI ANALYSIS') }}</p>
        <h1>{{ tr('Compare seu currículo com uma vaga', 'Compare your resume with a job') }}</h1>
        <p>{{ tr('Receba uma leitura prática dos seus pontos fortes, lacunas e próximos passos.', 'Get a practical view of your strengths, gaps and next steps.') }}</p>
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
          {{ tr('Ao solicitar, seu perfil profissional e seu currículo serão enviados à OpenAI para esta análise. Revise as sugestões antes de usá-las.', 'When requested, your professional profile and resume will be sent to OpenAI for this analysis. Review suggestions before using them.') }}
        </p>
        <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? tr('Analisando currículo e vaga...', 'Analyzing resume and job...') : tr('Analisar com IA', 'Analyze with AI') }}
        </button>
      </form>

      <aside class="content-card ai-status-card">
        <span class="ai-status-icon" aria-hidden="true">◉</span>
        <p class="eyebrow">{{ tr('STATUS DA IA', 'AI STATUS') }}</p>
        <h2>{{ tr('Integração configurada', 'Integration configured') }}</h2>
        <p>{{ tr('A análise é executada somente quando você aperta o botão e depende dos créditos disponíveis na conta da API.', 'Analysis runs only when you press the button and depends on available API account credits.') }}</p>
        <ul>
          <li>{{ tr('Comparação com o currículo', 'Resume comparison') }}</li>
          <li>{{ tr('Pontos fortes e lacunas', 'Strengths and gaps') }}</li>
          <li>{{ tr('Mensagem de candidatura', 'Application message') }}</li>
        </ul>
      </aside>
    </div>

    <article class="content-card analysis-queue">
      <div class="section-heading">
        <div>
          <p class="eyebrow">{{ tr('HISTÓRICO DE ANÁLISES', 'ANALYSIS HISTORY') }}</p>
          <h2>{{ tr('Vagas analisadas', 'Analyzed jobs') }}</h2>
        </div>
        <span class="queue-count">{{ analyses.length }}</span>
      </div>

      <div v-if="isLoading" class="resume-loading">
        <span class="loading-spinner" aria-hidden="true"></span>
        {{ tr('Carregando análises...', 'Loading analyses...') }}
      </div>
      <div v-else-if="!analyses.length" class="empty-state compact-empty">
        <span aria-hidden="true">✦</span>
        <strong>{{ tr('Nenhuma análise ainda', 'No analyses yet') }}</strong>
        <p>{{ tr('Preencha a vaga acima para compará-la com seu currículo.', 'Fill in the job above to compare it with your resume.') }}</p>
      </div>
      <div v-else class="analysis-list">
        <article v-for="analysis in analyses" :key="analysis.id" class="analysis-entry">
          <div class="analysis-item">
            <span class="analysis-company">{{ analysis.company.slice(0, 2).toUpperCase() }}</span>
            <div class="analysis-main">
              <strong>{{ analysis.role }}</strong>
              <small>{{ analysis.company }} · {{ formatDate(analysis.createdAt) }}</small>
            </div>
            <span class="analysis-status" :class="`status-${analysis.status.toLowerCase()}`">
              {{ statusLabel(analysis.status) }}
            </span>
            <button
              v-if="analysis.status === 'COMPLETED' && analysis.result"
              class="analysis-view-button"
              type="button"
              @click="toggleResult(analysis.id)"
            >
              {{ expandedAnalysisId === analysis.id ? tr('Fechar', 'Close') : tr('Ver resultado', 'View result') }}
            </button>
            <button
              v-else-if="analysis.status === 'PENDING' || analysis.status === 'FAILED'"
              class="analysis-view-button"
              type="button"
              :disabled="retryingAnalysisId === analysis.id"
              @click="retryExistingAnalysis(analysis.id)"
            >
              {{ retryingAnalysisId === analysis.id ? tr('Tentando...', 'Retrying...') : tr('Tentar novamente', 'Try again') }}
            </button>
            <button
              class="analysis-delete-button"
              type="button"
              :aria-label="tr('Excluir análise', 'Delete analysis')"
              @click="deleteAnalysis(analysis.id)"
            >
              ×
            </button>
          </div>

          <p v-if="analysis.status === 'FAILED'" class="analysis-error" role="alert">
            {{ analysis.error || tr('Não foi possível concluir esta análise.', 'This analysis could not be completed.') }}
          </p>

          <section
            v-if="analysis.status === 'COMPLETED' && analysis.result && expandedAnalysisId === analysis.id"
            class="analysis-result"
          >
            <header class="analysis-result-header">
              <div class="match-score">
                <strong>{{ analysis.result.matchScore }}</strong>
                <span>/100</span>
              </div>
              <div>
                <p class="eyebrow">{{ verdictLabel(analysis.result.verdict) }}</p>
                <h3>{{ tr('Compatibilidade estimada', 'Estimated match') }}</h3>
              </div>
            </header>

            <p class="analysis-summary">{{ analysis.result.summary }}</p>

            <div class="analysis-result-grid">
              <div class="analysis-result-block result-strengths">
                <h4>{{ tr('Pontos fortes', 'Strengths') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.strengths" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block result-gaps">
                <h4>{{ tr('Lacunas', 'Gaps') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.gaps" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block">
                <h4>{{ tr('Próximos passos', 'Next steps') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.recommendations" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block">
                <h4>{{ tr('Melhorias no currículo', 'Resume improvements') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.resumeSuggestions" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>

            <div v-if="analysis.result.missingInformation.length" class="analysis-missing">
              <strong>{{ tr('Informações que faltaram:', 'Missing information:') }}</strong>
              {{ analysis.result.missingInformation.join(' · ') }}
            </div>

            <div class="application-message">
              <p class="eyebrow">{{ tr('MENSAGEM PARA REVISAR', 'MESSAGE TO REVIEW') }}</p>
              <p>{{ analysis.result.applicationMessage }}</p>
            </div>

            <small class="confidence-note">{{ analysis.result.confidenceNote }}</small>
          </section>
        </article>
      </div>
    </article>
  </section>
</template>
