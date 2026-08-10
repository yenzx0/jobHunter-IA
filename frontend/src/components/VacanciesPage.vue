<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import {
  ApiError,
  listVacancies,
  performVacancyAction,
  removeVacancy,
  type JobVacancy,
  type VacancyAnalysisResult,
} from '@/services/api'
import { compatibilityLabel as getCompatibilityLabel } from '@/utils/compatibility'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const vacancies = ref<JobVacancy[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const activeFilter = ref<'ALL' | 'RECOMMENDED' | 'ERROR'>('ALL')
const expandedId = ref<string | null>(null)

function notifyApplicationsUpdated() {
  window.dispatchEvent(new CustomEvent('jobhunter:applications-updated'))
}

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

const visibleVacancies = computed(() => {
  if (activeFilter.value === 'RECOMMENDED') {
    return vacancies.value.filter(({ recommended }) => recommended)
  }
  if (activeFilter.value === 'ERROR') {
    return vacancies.value.filter(({ status }) => status === 'ERROR')
  }
  return vacancies.value
})

function compatibilityLabel(level: VacancyAnalysisResult['compatibilityLevel']) {
  return getCompatibilityLabel(level, props.locale)
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    FOUND: tr('Encontrada', 'Found'),
    ANALYSIS_IN_PROGRESS: tr('Analisando', 'Analyzing'),
    ANALYZED: tr('Analisada', 'Analyzed'),
    RECOMMENDED: tr('Recomendada', 'Recommended'),
    ERROR: tr('Erro', 'Error'),
  }
  return labels[status] || status
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(props.locale, { dateStyle: 'short' })
    .format(new Date(value))
}

async function load() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    vacancies.value = await listVacancies()
  } catch (error) {
    errorMessage.value = error instanceof ApiError
      ? error.message
      : tr('Não foi possível carregar as vagas.', 'Could not load jobs.')
  } finally {
    isLoading.value = false
  }
}

async function deleteVacancy(vacancy: JobVacancy) {
  const confirmed = window.confirm(
    tr(
      `Excluir a vaga “${vacancy.title}”? O histórico de análise continuará preservado.`,
      `Delete “${vacancy.title}”? Its analysis history will remain preserved.`,
    ),
  )
  if (!confirmed) return

  try {
    await removeVacancy(vacancy.id)
    vacancies.value = vacancies.value.filter(({ id }) => id !== vacancy.id)
  } catch (error) {
    errorMessage.value = error instanceof ApiError
      ? error.message
      : tr('Não foi possível excluir a vaga.', 'Could not delete the job.')
  }
}

async function vacancyAction(
  vacancy: JobVacancy,
  action: 'SAVE' | 'UNSAVE' | 'SUBMITTED_MANUALLY' | 'DISMISS' | 'RETRY',
) {
  try {
    const result = await performVacancyAction(vacancy.id, action)
    if (action === 'SUBMITTED_MANUALLY') notifyApplicationsUpdated()
    if (action === 'DISMISS' || action === 'SUBMITTED_MANUALLY') {
      vacancies.value = vacancies.value.filter(({ id }) => id !== vacancy.id)
      return
    }
    const index = vacancies.value.findIndex(({ id }) => id === vacancy.id)
    if (index >= 0) vacancies.value.splice(index, 1, result.vacancy)
  } catch (error) {
    errorMessage.value = error instanceof ApiError ? error.message : tr('Não foi possível atualizar a vaga.', 'Could not update the job.')
  }
}

function openManual(vacancy: JobVacancy) {
  if (!vacancy.jobUrl) return
  window.open(vacancy.jobUrl, '_blank', 'noopener,noreferrer')
  void performVacancyAction(vacancy.id, 'MANUAL_IN_PROGRESS').then(load).catch((error) => {
    errorMessage.value = error instanceof ApiError ? error.message : tr('Não foi possível atualizar a vaga.', 'Could not update the job.')
  })
}

onMounted(load)
</script>

<template>
  <section class="vacancies-page">
    <div class="page-intro">
      <div>
        <p class="eyebrow">{{ tr('PAINEL DE VAGAS', 'JOB DASHBOARD') }}</p>
        <h1>{{ tr('Compatibilidade com clareza', 'Compatibility at a glance') }}</h1>
        <p>{{ tr('Acompanhe a análise sem depender apenas de cores.', 'Track each analysis without relying on color alone.') }}</p>
      </div>
      <span class="page-count">
        <strong>{{ vacancies.length }}</strong>
        <small>{{ tr('vagas', 'jobs') }}</small>
      </span>
    </div>

    <article class="content-card vacancies-card">
      <div class="section-heading vacancy-toolbar">
        <div>
          <p class="eyebrow">{{ tr('SUAS OPORTUNIDADES', 'YOUR OPPORTUNITIES') }}</p>
          <h2>{{ tr('Vagas cadastradas', 'Registered jobs') }}</h2>
        </div>
        <div class="filters">
          <button :class="{ active: activeFilter === 'ALL' }" @click="activeFilter = 'ALL'">
            {{ tr('Todas', 'All') }}
          </button>
          <button :class="{ active: activeFilter === 'RECOMMENDED' }" @click="activeFilter = 'RECOMMENDED'">
            {{ tr('Recomendadas', 'Recommended') }}
          </button>
          <button :class="{ active: activeFilter === 'ERROR' }" @click="activeFilter = 'ERROR'">
            {{ tr('Com erro', 'With errors') }}
          </button>
        </div>
      </div>

      <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
      <div v-if="isLoading" class="resume-loading">
        <span class="loading-spinner" aria-hidden="true"></span>
        {{ tr('Carregando vagas...', 'Loading jobs...') }}
      </div>
      <div v-else-if="!visibleVacancies.length" class="empty-state compact-empty">
        <span aria-hidden="true">◎</span>
        <strong>{{ tr('Nenhuma vaga neste filtro', 'No jobs in this filter') }}</strong>
        <p>{{ tr('Use a Análise IA para cadastrar e avaliar uma vaga.', 'Use AI Analysis to register and evaluate a job.') }}</p>
      </div>
      <div v-else class="vacancy-list">
        <article v-for="vacancy in visibleVacancies" :key="vacancy.id" class="vacancy-entry">
          <div class="vacancy-score" :class="vacancy.latestAnalysis?.result?.compatibilityLevel.toLowerCase()">
            <strong>{{ vacancy.compatibilityScore ?? '—' }}</strong>
            <span>{{ vacancy.compatibilityScore === null ? '' : '%' }}</span>
          </div>
          <div class="vacancy-main">
            <div>
              <strong>{{ vacancy.title }}</strong>
              <span class="analysis-status" :class="`status-${vacancy.status.toLowerCase()}`">
                {{ statusLabel(vacancy.status) }}
              </span>
            </div>
            <p>{{ vacancy.company }}<template v-if="vacancy.platform"> · {{ vacancy.platform }}</template></p>
            <small>
              {{ vacancy.location || tr('Local não informado', 'Location not provided') }}
              <template v-if="vacancy.workModel"> · {{ vacancy.workModel }}</template>
              · {{ formatDate(vacancy.createdAt) }}
            </small>
            <p v-if="vacancy.latestAnalysis?.result" class="compatibility-copy">
              <strong>{{ compatibilityLabel(vacancy.latestAnalysis.result.compatibilityLevel) }}</strong>
              · {{ vacancy.latestAnalysis.result.recommended ? tr('Recomendada para revisão', 'Recommended for review') : tr('Não recomendada pelo limite atual', 'Not recommended by the current threshold') }}
            </p>
          </div>
          <div class="vacancy-actions">
            <button v-if="vacancy.jobUrl" type="button" @click="openManual(vacancy)">
              {{ tr('Candidatar manualmente ↗', 'Apply manually ↗') }}
            </button>
            <button type="button" @click="vacancyAction(vacancy, vacancy.savedAt ? 'UNSAVE' : 'SAVE')">
              {{ vacancy.savedAt ? tr('Remover dos salvos', 'Remove saved') : tr('Salvar vaga', 'Save job') }}
            </button>
            <button type="button" @click="vacancyAction(vacancy, 'SUBMITTED_MANUALLY')">
              {{ tr('Já me candidatei', 'I already applied') }}
            </button>
            <button
              v-if="vacancy.latestAnalysis?.result"
              type="button"
              @click="expandedId = expandedId === vacancy.id ? null : vacancy.id"
            >
              {{ expandedId === vacancy.id ? tr('Fechar', 'Close') : tr('Detalhes', 'Details') }}
            </button>
            <button class="text-danger-button" type="button" @click="deleteVacancy(vacancy)">×</button>
            <button class="text-danger-button" type="button" @click="vacancyAction(vacancy, 'DISMISS')">
              {{ tr('Sem interesse', 'Dismiss') }}
            </button>
          </div>

          <div
            v-if="expandedId === vacancy.id && vacancy.latestAnalysis?.result"
            class="vacancy-details"
          >
            <div>
              <h3>{{ tr('Requisitos correspondentes', 'Matched requirements') }}</h3>
              <ul>
                <li v-for="item in vacancy.latestAnalysis.result.matchedSkills" :key="item">{{ item }}</li>
              </ul>
            </div>
            <div>
              <h3>{{ tr('Requisitos ausentes', 'Missing requirements') }}</h3>
              <ul>
                <li v-for="item in vacancy.latestAnalysis.result.missingRequirements" :key="item">{{ item }}</li>
              </ul>
            </div>
          </div>
        </article>
      </div>
    </article>
  </section>
</template>
