<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import {
  ApiError,
  createAnalysis,
  listAnalyses,
  removeAnalysis,
  retryAnalysis,
  type VacancyAnalysis,
  type VacancyAnalysisResult,
} from '@/services/api'
import { compatibilityLabel as getCompatibilityLabel } from '@/utils/compatibility'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const route = useRoute()
const analyses = ref<VacancyAnalysis[]>([])
const expandedAnalysisId = ref<string | null>(null)
const isLoading = ref(true)
const isSubmitting = ref(false)
const retryingAnalysisId = ref<string | null>(null)
const errorMessage = ref('')
const form = reactive({
  role: '',
  company: '',
  platform: '',
  location: '',
  workModel: '',
  jobUrl: '',
  description: '',
})

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

function apiError(error: unknown) {
  if (error instanceof ApiError) {
    const geminiMessages: Record<string, string> = {
      GEMINI_CONFIGURATION_ERROR: tr(
        'A chave do Gemini não está configurada.',
        'The Gemini key is not configured.',
      ),
      GEMINI_AUTHENTICATION_ERROR: tr(
        'Não foi possível conectar ao Gemini.',
        'Could not connect to Gemini.',
      ),
      GEMINI_MODEL_NOT_FOUND: tr(
        'O modelo Gemini configurado não foi encontrado.',
        'The configured Gemini model was not found.',
      ),
      GEMINI_RATE_LIMIT: tr(
        'O limite de requisições do Gemini foi atingido.',
        'The Gemini request limit has been reached.',
      ),
      GEMINI_QUOTA_EXCEEDED: tr(
        'A cota da API do Gemini foi atingida.',
        'The Gemini API quota has been reached.',
      ),
      GEMINI_TIMEOUT: tr(
        'A análise demorou mais que o esperado.',
        'The analysis took longer than expected.',
      ),
      GEMINI_INVALID_RESPONSE: tr(
        'O Gemini retornou uma resposta inválida.',
        'Gemini returned an invalid response.',
      ),
      GEMINI_EMPTY_RESPONSE: tr(
        'O Gemini não retornou conteúdo para a análise.',
        'Gemini returned no content for the analysis.',
      ),
      GEMINI_SAFETY_BLOCKED: tr(
        'A resposta foi bloqueada pelos filtros de segurança.',
        'The response was blocked by safety filters.',
      ),
      GEMINI_UNAVAILABLE: tr(
        'Não foi possível concluir a análise neste momento.',
        'The analysis could not be completed at this time.',
      ),
    }
    return (error.code && geminiMessages[error.code]) || error.message
  }

  return tr('Não foi possível concluir a operação.', 'Could not complete the operation.')
}

function failedAnalysisFrom(error: unknown) {
  if (!(error instanceof ApiError) || typeof error.data !== 'object' || error.data === null) {
    return null
  }

  const candidate = error.data as Partial<VacancyAnalysis>
  return typeof candidate.id === 'string'
    && typeof candidate.role === 'string'
    && typeof candidate.company === 'string'
    && candidate.status === 'FAILED'
    ? candidate as VacancyAnalysis
    : null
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

function compatibilityLabel(level: VacancyAnalysisResult['compatibilityLevel']) {
  return getCompatibilityLabel(level, props.locale)
}

function scoreCriterionLabel(criterion: keyof VacancyAnalysisResult['scoreBreakdown']) {
  const labels = {
    technicalSkills: tr('Habilidades técnicas', 'Technical skills'),
    experience: tr('Experiência', 'Experience'),
    education: tr('Formação e cursos', 'Education and courses'),
    locationAndWorkModel: tr('Local e modalidade', 'Location and work model'),
    additionalRequirements: tr('Requisitos adicionais', 'Additional requirements'),
  }
  return labels[criterion]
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
    form.platform = ''
    form.location = ''
    form.workModel = ''
    form.jobUrl = ''
    form.description = ''
  } catch (error) {
    const failedAnalysis = failedAnalysisFrom(error)
    if (failedAnalysis && !analyses.value.some(({ id }) => id === failedAnalysis.id)) {
      analyses.value.unshift(failedAnalysis)
    }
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
    const failedAnalysis = failedAnalysisFrom(error)
    if (failedAnalysis) {
      analyses.value = analyses.value.map((analysis) =>
        analysis.id === id ? failedAnalysis : analysis,
      )
    }
    errorMessage.value = apiError(error)
  } finally {
    retryingAnalysisId.value = null
  }
}

function fillFromRoute() {
  const fields = [
    'role',
    'company',
    'platform',
    'location',
    'workModel',
    'jobUrl',
    'description',
  ] as const
  for (const field of fields) {
    const value = route.query[field]
    if (typeof value === 'string') form[field] = value
  }
}

onMounted(() => {
  fillFromRoute()
  void loadAnalyses()
})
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
          <label class="form-field">
            <span>{{ tr('Plataforma', 'Platform') }}</span>
            <input v-model.trim="form.platform" type="text" maxlength="80" :placeholder="tr('Ex.: LinkedIn, site da empresa', 'E.g. LinkedIn, company website')" />
          </label>
          <label class="form-field">
            <span>{{ tr('Localização', 'Location') }}</span>
            <input v-model.trim="form.location" type="text" maxlength="160" />
          </label>
          <label class="form-field">
            <span>{{ tr('Modalidade', 'Work model') }}</span>
            <select v-model="form.workModel">
              <option value="">{{ tr('Não informada', 'Not provided') }}</option>
              <option value="Remoto">{{ tr('Remoto', 'Remote') }}</option>
              <option value="Híbrido">{{ tr('Híbrido', 'Hybrid') }}</option>
              <option value="Presencial">{{ tr('Presencial', 'On-site') }}</option>
            </select>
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
          {{ tr('Ao solicitar, os dados profissionais necessários e seu currículo serão enviados ao Gemini para esta análise. Revise as sugestões antes de usá-las.', 'When requested, the necessary professional data and your resume will be sent to Gemini for this analysis. Review suggestions before using them.') }}
        </p>
        <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
        <button class="primary-button" type="submit" :disabled="isSubmitting">
          {{ isSubmitting ? tr('Analisando currículo e vaga...', 'Analyzing resume and job...') : tr('Analisar com IA', 'Analyze with AI') }}
        </button>
      </form>

      <aside class="content-card ai-status-card">
        <span class="ai-status-icon" aria-hidden="true">◉</span>
        <p class="eyebrow">{{ tr('STATUS DA IA', 'AI STATUS') }}</p>
        <h2>{{ tr('Gemini configurado', 'Gemini configured') }}</h2>
        <p>{{ tr('A análise é executada somente quando você aperta o botão e depende da disponibilidade e da cota da API do Gemini.', 'Analysis runs only when you press the button and depends on Gemini API availability and quota.') }}</p>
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
                <strong>{{ analysis.result.compatibilityScore }}</strong>
                <span>%</span>
              </div>
              <div>
                <p class="eyebrow">{{ compatibilityLabel(analysis.result.compatibilityLevel) }}</p>
                <h3>{{ analysis.result.recommended ? tr('Recomendada para sua revisão', 'Recommended for your review') : tr('Abaixo do limite de recomendação', 'Below the recommendation threshold') }}</h3>
              </div>
            </header>

            <p class="analysis-summary">{{ analysis.result.summary }}</p>

            <div class="score-breakdown">
              <div v-for="(score, criterion) in analysis.result.scoreBreakdown" :key="criterion">
                <span>{{ scoreCriterionLabel(criterion) }}</span>
                <strong>{{ score }}%</strong>
                <i><b :style="{ width: `${score}%` }"></b></i>
              </div>
            </div>

            <div class="analysis-result-grid">
              <div class="analysis-result-block result-strengths">
                <h4>{{ tr('Pontos fortes', 'Strengths') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.strengths" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block result-gaps">
                <h4>{{ tr('Requisitos ausentes', 'Missing requirements') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.missingRequirements" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block">
                <h4>{{ tr('Habilidades correspondentes', 'Matched skills') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.matchedSkills" :key="item">{{ item }}</li>
                </ul>
              </div>
              <div class="analysis-result-block">
                <h4>{{ tr('Melhorias no currículo', 'Resume improvements') }}</h4>
                <ul>
                  <li v-for="item in analysis.result.resumeSuggestions" :key="item">{{ item }}</li>
                </ul>
              </div>
            </div>

            <div v-if="analysis.result.risks.length" class="analysis-missing">
              <strong>{{ tr('Riscos e pontos de atenção:', 'Risks and attention points:') }}</strong>
              {{ analysis.result.risks.join(' · ') }}
            </div>

            <div class="application-message">
              <p class="eyebrow">{{ tr('MENSAGEM PARA REVISAR', 'MESSAGE TO REVIEW') }}</p>
              <p>{{ analysis.result.applicationMessage }}</p>
            </div>
            <small class="confidence-note">
              {{ tr('Score calculado pelo backend com os pesos 40/25/15/10/10. Revise toda sugestão antes de usar.', 'Score calculated by the backend using 40/25/15/10/10 weights. Review every suggestion before use.') }}
            </small>
          </section>
        </article>
      </div>
    </article>
  </section>
</template>
