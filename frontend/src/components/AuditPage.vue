<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError, listAuditEntries, type AuditEntry } from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const entries = ref<AuditEntry[]>([])
const isLoading = ref(true)
const errorMessage = ref('')
const filters = reactive({
  actionType: '',
  status: '',
  platform: '',
  dateFrom: '',
  dateTo: '',
})

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat(props.locale, {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(new Date(value))
}

function actionLabel(actionType: string) {
  const labels: Record<string, string> = {
    VACANCY_REGISTERED: tr('Vaga cadastrada', 'Job registered'),
    ANALYSIS_STARTED: tr('Análise iniciada', 'Analysis started'),
    ANALYSIS_RETRIED: tr('Análise reiniciada', 'Analysis retried'),
    SCORE_CALCULATED: tr('Score calculado', 'Score calculated'),
    ANALYSIS_COMPLETED: tr('Análise concluída', 'Analysis completed'),
    SUGGESTION_GENERATED: tr('Sugestão gerada', 'Suggestion generated'),
    ANALYSIS_FAILED: tr('Falha na análise', 'Analysis failed'),
    ANALYSIS_DELETED: tr('Análise excluída', 'Analysis deleted'),
    VACANCY_DELETED: tr('Vaga excluída', 'Job deleted'),
  }
  return labels[actionType] || actionType
}

async function load() {
  isLoading.value = true
  errorMessage.value = ''
  try {
    entries.value = await listAuditEntries(filters)
  } catch (error) {
    errorMessage.value = error instanceof ApiError
      ? error.message
      : tr('Não foi possível carregar a auditoria.', 'Could not load audit history.')
  } finally {
    isLoading.value = false
  }
}

function clearFilters() {
  Object.assign(filters, {
    actionType: '',
    status: '',
    platform: '',
    dateFrom: '',
    dateTo: '',
  })
  void load()
}

onMounted(load)
</script>

<template>
  <section class="audit-page">
    <div class="page-intro">
      <div>
        <p class="eyebrow">{{ tr('AUDITORIA', 'AUDIT') }}</p>
        <h1>{{ tr('Cada ação deixa um registro', 'Every action leaves a record') }}</h1>
        <p>{{ tr('Veja o que o sistema fez, quando fez e qual foi o resultado.', 'See what the system did, when it happened, and the result.') }}</p>
      </div>
      <span class="page-count">
        <strong>{{ entries.length }}</strong>
        <small>{{ tr('eventos', 'events') }}</small>
      </span>
    </div>

    <article class="content-card audit-card">
      <form class="audit-filters" @submit.prevent="load">
        <label>
          <span>{{ tr('Ação', 'Action') }}</span>
          <select v-model="filters.actionType">
            <option value="">{{ tr('Todas', 'All') }}</option>
            <option value="ANALYSIS_STARTED">{{ tr('Análise iniciada', 'Analysis started') }}</option>
            <option value="VACANCY_REGISTERED">{{ tr('Vaga cadastrada', 'Job registered') }}</option>
            <option value="SCORE_CALCULATED">{{ tr('Score calculado', 'Score calculated') }}</option>
            <option value="ANALYSIS_COMPLETED">{{ tr('Análise concluída', 'Analysis completed') }}</option>
            <option value="SUGGESTION_GENERATED">{{ tr('Sugestão gerada', 'Suggestion generated') }}</option>
            <option value="ANALYSIS_FAILED">{{ tr('Falha na análise', 'Analysis failed') }}</option>
          </select>
        </label>
        <label>
          <span>Status</span>
          <select v-model="filters.status">
            <option value="">{{ tr('Todos', 'All') }}</option>
            <option value="SUCCESS">{{ tr('Sucesso', 'Success') }}</option>
            <option value="IN_PROGRESS">{{ tr('Em andamento', 'In progress') }}</option>
            <option value="FAILED">{{ tr('Falhou', 'Failed') }}</option>
          </select>
        </label>
        <label>
          <span>{{ tr('Plataforma', 'Platform') }}</span>
          <input v-model.trim="filters.platform" maxlength="80" />
        </label>
        <label>
          <span>{{ tr('De', 'From') }}</span>
          <input v-model="filters.dateFrom" type="date" />
        </label>
        <label>
          <span>{{ tr('Até', 'To') }}</span>
          <input v-model="filters.dateTo" type="date" />
        </label>
        <div class="audit-filter-actions">
          <button class="secondary-button" type="button" @click="clearFilters">{{ tr('Limpar', 'Clear') }}</button>
          <button class="primary-button" type="submit">{{ tr('Filtrar', 'Filter') }}</button>
        </div>
      </form>

      <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
      <div v-if="isLoading" class="resume-loading">
        <span class="loading-spinner" aria-hidden="true"></span>
        {{ tr('Carregando auditoria...', 'Loading audit history...') }}
      </div>
      <div v-else-if="!entries.length" class="empty-state compact-empty">
        <span aria-hidden="true">☷</span>
        <strong>{{ tr('Nenhum evento encontrado', 'No events found') }}</strong>
        <p>{{ tr('As ações de análise aparecerão aqui.', 'Analysis actions will appear here.') }}</p>
      </div>
      <ol v-else class="audit-timeline">
        <li v-for="entry in entries" :key="entry.id">
          <span class="audit-dot" :class="entry.status.toLowerCase()" aria-hidden="true"></span>
          <div class="audit-event">
            <div>
              <strong>{{ actionLabel(entry.actionType) }}</strong>
              <span class="analysis-status" :class="`status-${entry.status.toLowerCase()}`">{{ entry.status }}</span>
            </div>
            <p>{{ entry.summary }}</p>
            <small>
              {{ formatDate(entry.createdAt) }}
              <template v-if="entry.platform"> · {{ entry.platform }}</template>
              · {{ entry.entityType }}
            </small>
          </div>
        </li>
      </ol>
    </article>
  </section>
</template>
