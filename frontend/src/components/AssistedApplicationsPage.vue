<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ApiError,
  discoverJobs,
  getAiCentralOverview,
  getCurrentUser,
  performVacancyAction,
  retryAutomaticApplication,
  type AiCentralOverview,
  type JobDiscoveryResult,
  type PendingVacancy,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const query = ref('')
const overview = ref<AiCentralOverview>({ processing: [], pending: [], history: [] })
const summary = ref<JobDiscoveryResult['summary'] | null>(null)
const isSearching = ref(false)
const activeVacancyId = ref<string | null>(null)
const errorMessage = ref('')
let overviewTimer: number | undefined

const counters = computed(() => ({
  processing: overview.value.processing.length,
  pending: overview.value.pending.length,
  submitted: summary.value?.submitted ?? overview.value.history.filter(
    ({ stage }) => stage === 'SUBMITTED',
  ).length,
}))

function readableError(error: unknown) {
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

async function loadOverview() {
  try {
    overview.value = await getAiCentralOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

async function searchJobs() {
  if (isSearching.value) return
  if (query.value.trim().length < 2) {
    errorMessage.value = tr('Informe uma palavra-chave.', 'Enter a keyword.')
    return
  }
  isSearching.value = true
  overviewTimer = window.setInterval(() => void loadOverview(), 1500)
  errorMessage.value = ''
  summary.value = null
  try {
    const result = await discoverJobs({ query: query.value.trim(), limit: 20 })
    summary.value = result.summary
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
    await loadOverview()
  } finally {
    window.clearInterval(overviewTimer)
    overviewTimer = undefined
    isSearching.value = false
  }
}

function openVacancy(vacancy: PendingVacancy) {
  if (vacancy.jobUrl) window.open(vacancy.jobUrl, '_blank', 'noopener,noreferrer')
}

async function retry(vacancy: PendingVacancy) {
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await retryAutomaticApplication(vacancy.id)
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeVacancyId.value = null
  }
}

function applyManually(vacancy: PendingVacancy) {
  openVacancy(vacancy)
}

async function act(
  vacancy: PendingVacancy,
  action: 'SUBMITTED_MANUALLY' | 'DISMISS',
) {
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await performVacancyAction(vacancy.id, action)
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeVacancyId.value = null
  }
}

onMounted(async () => {
  await loadOverview()
  try {
    const user = await getCurrentUser()
    if (!query.value) query.value = user.desiredRole || ''
  } catch {
    // O painel continua utilizável mesmo se o perfil estiver temporariamente indisponível.
  }
})
onBeforeUnmount(() => window.clearInterval(overviewTimer))
</script>

<template>
  <section class="ai-central-page">
    <header class="ai-central-header">
      <div>
        <p class="eyebrow">{{ tr('AUTOMAÇÃO DE CANDIDATURAS', 'APPLICATION AUTOMATION') }}</p>
        <h1>{{ tr('Central IA', 'AI Hub') }}</h1>
        <p>{{ tr('Encontre vagas e acompanhe cada tentativa em um só lugar.', 'Find jobs and follow every attempt in one place.') }}</p>
      </div>
      <div class="ai-central-counters" aria-label="Resumo atual">
        <span><strong>{{ counters.processing }}</strong>{{ tr('processando', 'processing') }}</span>
        <span><strong>{{ counters.pending }}</strong>{{ tr('pendentes', 'pending') }}</span>
        <span><strong>{{ counters.submitted }}</strong>{{ tr('enviadas', 'submitted') }}</span>
      </div>
    </header>

    <form class="ai-central-search" @submit.prevent="searchJobs">
      <label>
        <span class="sr-only">{{ tr('Palavra-chave', 'Keyword') }}</span>
        <input v-model.trim="query" :placeholder="tr('Ex.: analista de TI júnior', 'E.g. junior IT analyst')" />
      </label>
      <button class="primary-button" type="submit" :disabled="isSearching">
        {{ isSearching ? tr('Buscando vagas...', 'Searching jobs...') : tr('Buscar vagas', 'Search jobs') }}
      </button>
    </form>

    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

    <section v-if="summary" class="ai-execution-summary" aria-live="polite">
      <strong>{{ tr('Resumo da execução', 'Execution summary') }}</strong>
      <span>{{ summary.found }} {{ tr('localizadas', 'found') }}</span>
      <span>{{ summary.analyzed }} {{ tr('analisadas', 'analyzed') }}</span>
      <span>{{ summary.submitted }} {{ tr('enviadas', 'submitted') }}</span>
      <span>{{ summary.pending }} {{ tr('pendentes', 'pending') }}</span>
      <span v-if="summary.skippedDismissed">{{ summary.skippedDismissed }} {{ tr('ignoradas', 'skipped') }}</span>
    </section>

    <section class="ai-central-section">
      <div class="section-heading"><h2>{{ tr('Em processamento', 'Processing') }}</h2><span class="count-badge">{{ overview.processing.length }}</span></div>
      <div v-if="overview.processing.length" class="ai-compact-list">
        <article v-for="vacancy in overview.processing" :key="vacancy.id" class="ai-compact-row">
          <div><strong>{{ vacancy.title }}</strong><span>{{ vacancy.company }} · {{ vacancy.platform }}</span></div>
          <span class="analysis-status">{{ vacancy.status }}</span>
        </article>
      </div>
      <p v-else class="empty-copy">{{ tr('Nenhuma vaga em processamento.', 'No jobs are processing.') }}</p>
    </section>

    <section class="ai-central-section">
      <div class="section-heading"><h2>{{ tr('Pendentes', 'Pending') }}</h2><span class="count-badge">{{ overview.pending.length }}</span></div>
      <div v-if="overview.pending.length" class="ai-pending-list">
        <article v-for="vacancy in overview.pending" :key="vacancy.id" class="ai-pending-row">
          <div class="ai-pending-main">
            <span class="assisted-platform">{{ vacancy.platform || 'EXTERNAL' }}</span>
            <h3>{{ vacancy.title }}</h3>
            <p>{{ vacancy.company }} · <strong>{{ vacancy.compatibilityScore === null ? '—' : `${vacancy.compatibilityScore}%` }}</strong></p>
          </div>
          <dl class="ai-pending-details">
            <div><dt>{{ tr('Erro', 'Error') }}</dt><dd>{{ vacancy.lastAttempt?.errorCode || 'TEMPORARY_FAILURE' }}</dd></div>
            <div><dt>{{ tr('Explicação', 'Explanation') }}</dt><dd>{{ vacancy.lastAttempt?.errorMessage || tr('A tentativa não foi concluída.', 'The attempt was not completed.') }}</dd></div>
            <div><dt>{{ tr('Ação necessária', 'Required action') }}</dt><dd>{{ vacancy.lastAttempt?.actionRequired || tr('Revise a vaga manualmente.', 'Review the job manually.') }}</dd></div>
            <div><dt>{{ tr('Última tentativa', 'Last attempt') }}</dt><dd>{{ formatDate(vacancy.lastAttempt?.createdAt || vacancy.updatedAt) }}</dd></div>
          </dl>
          <div class="ai-pending-actions">
            <button class="secondary-button" type="button" @click="openVacancy(vacancy)">{{ tr('Abrir vaga', 'Open job') }}</button>
            <button class="secondary-button" type="button" :disabled="Boolean(activeVacancyId)" @click="retry(vacancy)">{{ tr('Tentar novamente', 'Try again') }}</button>
            <button class="secondary-button" type="button" @click="applyManually(vacancy)">{{ tr('Candidatar manualmente', 'Apply manually') }}</button>
            <button class="secondary-button" type="button" :disabled="Boolean(activeVacancyId)" @click="act(vacancy, 'SUBMITTED_MANUALLY')">{{ tr('Já me candidatei', 'I already applied') }}</button>
            <button class="text-danger-button" type="button" :disabled="Boolean(activeVacancyId)" @click="act(vacancy, 'DISMISS')">{{ tr('Não tenho interesse', 'Not interested') }}</button>
          </div>
        </article>
      </div>
      <p v-else class="empty-copy">{{ tr('Nenhuma pendência no momento.', 'No pending jobs right now.') }}</p>
    </section>

    <section class="ai-central-section">
      <div class="section-heading"><h2>{{ tr('Histórico recente', 'Recent history') }}</h2></div>
      <div v-if="overview.history.length" class="ai-compact-list">
        <article v-for="attempt in overview.history" :key="attempt.id" class="ai-compact-row">
          <div><strong>{{ attempt.vacancy?.title || tr('Vaga removida', 'Removed job') }}</strong><span>{{ attempt.vacancy?.company }} · {{ attempt.platform }} · {{ attempt.errorCode || attempt.application?.status || attempt.stage }}</span></div>
          <time :datetime="attempt.createdAt">{{ formatDate(attempt.createdAt) }}</time>
        </article>
      </div>
      <p v-else class="empty-copy">{{ tr('O histórico aparecerá após a primeira execução.', 'History will appear after the first run.') }}</p>
    </section>
  </section>
</template>
