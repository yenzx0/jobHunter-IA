<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ApiError,
  approveAssistedApplication,
  createApplicationAnswer,
  discoverJobs,
  getAiCentralOverview,
  getCurrentUser,
  inspectApplicationForm,
  performVacancyAction,
  retryAutomaticApplication,
  submitAssistedApplication,
  type AiCentralOverview,
  type JobDiscoveryResult,
  type JobVacancy,
  type PendingVacancy,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const query = ref('')
const overview = ref<AiCentralOverview>({ processing: [], pending: [], recent: [] })
const summary = ref<JobDiscoveryResult['summary'] | null>(null)
const isSearching = ref(false)
const searchStage = ref(0)
const activeVacancyId = ref<string | null>(null)
const errorMessage = ref('')
const questionAnswers = ref<Record<string, string>>({})
let overviewTimer: number | undefined
let stageTimer: number | undefined

const searchStages = computed(() => [
  tr('Localizando uma vaga nas plataformas conectadas', 'Finding one job on connected platforms'),
  tr('Removendo vagas repetidas e já descartadas', 'Removing duplicate and previously dismissed jobs'),
  tr('Analisando compatibilidade com seu perfil', 'Analyzing compatibility with your profile'),
  tr('Preparando a vaga para sua revisão', 'Preparing the job for your review'),
])

const counters = computed(() => ({
  pending: overview.value.pending.length,
}))

function readableError(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : tr('Não foi possível concluir a operação.', 'Could not complete the operation.')
}

function notifyApplicationsUpdated() {
  window.dispatchEvent(new CustomEvent('jobhunter:applications-updated'))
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
  searchStage.value = 0
  stageTimer = window.setInterval(() => {
    searchStage.value = Math.min(searchStage.value + 1, searchStages.value.length - 1)
  }, 3200)
  overviewTimer = window.setInterval(() => void loadOverview(), 1500)
  errorMessage.value = ''
  summary.value = null
  try {
    // A candidatura é executada no mesmo fluxo da busca. Processar 20 links
    // deixava a tela aguardando vários timeouts de plataformas; uma vaga por
    // vez mantém o retorno previsível e mostra o erro/pergunta imediatamente.
    const result = await discoverJobs({ query: query.value.trim(), limit: 1 })
    summary.value = result.summary
    if (result.summary.submitted > 0) notifyApplicationsUpdated()
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
    await loadOverview()
  } finally {
    window.clearInterval(overviewTimer)
    window.clearInterval(stageTimer)
    overviewTimer = undefined
    stageTimer = undefined
    isSearching.value = false
  }
}

function openVacancy(vacancy: JobVacancy) {
  if (vacancy.jobUrl) window.open(vacancy.jobUrl, '_blank', 'noopener,noreferrer')
}

async function retry(vacancy: PendingVacancy) {
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await retryAutomaticApplication(vacancy.id)
    notifyApplicationsUpdated()
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeVacancyId.value = null
  }
}

async function inspectForm(vacancy: PendingVacancy) {
  if (!vacancy.applicationId) return
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await inspectApplicationForm(vacancy.applicationId)
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
    await loadOverview()
  } finally {
    activeVacancyId.value = null
  }
}

async function approveAndSubmit(vacancy: PendingVacancy) {
  if (!vacancy.applicationId || !vacancy.formPreview?.readyToSubmit) return
  const confirmed = window.confirm(tr(
    `Confirmar o envio da candidatura para ${vacancy.title}, na empresa ${vacancy.company}? O JobHunter preencherÃ¡ novamente o formulÃ¡rio e clicarÃ¡ no botÃ£o final.`,
    `Confirm submission for ${vacancy.title} at ${vacancy.company}? JobHunter will fill the form again and click the final button.`,
  ))
  if (!confirmed) return
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await approveAssistedApplication(vacancy.applicationId)
    await submitAssistedApplication(vacancy.applicationId)
    notifyApplicationsUpdated()
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
    await loadOverview()
  } finally {
    activeVacancyId.value = null
  }
}

function applyManually(vacancy: PendingVacancy) {
  openVacancy(vacancy)
}

function pendingQuestion(vacancy: PendingVacancy) {
  if (vacancy.lastAttempt?.errorCode !== 'UNKNOWN_QUESTION') return null
  const source = vacancy.lastAttempt.actionRequired || vacancy.lastAttempt.errorMessage || ''
  return source.match(/[“"](.+?)[”"]/)?.[1] || source.replace(/^Responda:\s*/i, '').trim() || null
}

async function saveAnswerAndRetry(vacancy: PendingVacancy) {
  const question = pendingQuestion(vacancy)
  const answer = questionAnswers.value[vacancy.id]?.trim()
  if (!question || !answer) return
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await createApplicationAnswer({
      originalQuestion: question,
      answerType: 'TEXT',
      answerValue: answer,
      category: 'JOB_APPLICATION',
      confidence: 'CONFIRMED',
      sensitive: false,
      allowedAutoSubmit: true,
      active: true,
    })
    delete questionAnswers.value[vacancy.id]
    await retryAutomaticApplication(vacancy.id)
    notifyApplicationsUpdated()
    await loadOverview()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeVacancyId.value = null
  }
}

async function act(
  vacancy: PendingVacancy,
  action: 'SAVE' | 'SUBMITTED_MANUALLY' | 'DISMISS',
) {
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  try {
    await performVacancyAction(vacancy.id, action)
    if (action === 'SUBMITTED_MANUALLY') notifyApplicationsUpdated()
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
onBeforeUnmount(() => {
  window.clearInterval(overviewTimer)
  window.clearInterval(stageTimer)
})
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
        <span><strong>{{ counters.pending }}</strong>{{ tr('pendentes', 'pending') }}</span>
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

    <Transition name="search-progress">
      <section v-if="isSearching" class="job-search-progress" aria-live="polite" aria-busy="true">
        <div class="job-search-orbit" aria-hidden="true">
          <span></span><span></span><span></span>
          <strong>{{ searchStage + 1 }}/{{ searchStages.length }}</strong>
        </div>
        <div class="job-search-progress-copy">
          <p class="eyebrow">{{ tr('BUSCA INTELIGENTE EM ANDAMENTO', 'SMART SEARCH IN PROGRESS') }}</p>
          <h2>{{ searchStages[searchStage] }}</h2>
          <div class="job-search-progress-track" aria-hidden="true"><i :style="{ width: `${((searchStage + 1) / searchStages.length) * 100}%` }"></i></div>
          <div class="job-search-stage-list">
            <span v-for="(stage, index) in searchStages" :key="stage" :class="{ active: index === searchStage, done: index < searchStage }">
              <i>{{ index < searchStage ? '✓' : index + 1 }}</i>{{ stage }}
            </span>
          </div>
        </div>
      </section>
    </Transition>

    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

    <section class="ai-central-section">
      <div class="section-heading"><h2>{{ tr('Pendentes', 'Pending') }}</h2><span class="count-badge">{{ overview.pending.length }}</span></div>
      <div v-if="overview.pending.length" class="ai-pending-list">
        <article v-for="vacancy in overview.pending" :key="vacancy.id" class="ai-pending-row">
          <div class="ai-pending-main">
            <div class="ai-pending-title-row">
              <span class="assisted-platform">{{ vacancy.platform || 'EXTERNAL' }}</span>
              <button
                class="vacancy-star-button"
                type="button"
                :title="tr('Salvar vaga', 'Save job')"
                :aria-label="tr(`Salvar ${vacancy.title}`, `Save ${vacancy.title}`)"
                :disabled="Boolean(activeVacancyId)"
                @click="act(vacancy, 'SAVE')"
              >☆</button>
            </div>
            <h3>{{ vacancy.title }}</h3>
            <p><strong>{{ tr('Empresa:', 'Company:') }}</strong> {{ vacancy.company }} · <strong>{{ vacancy.compatibilityScore === null ? '—' : `${vacancy.compatibilityScore}%` }}</strong></p>
          </div>
          <dl class="ai-pending-details">
            <div><dt>{{ tr('Erro', 'Error') }}</dt><dd>{{ vacancy.lastAttempt?.errorCode || 'TEMPORARY_FAILURE' }}</dd></div>
            <div><dt>{{ tr('Explicação', 'Explanation') }}</dt><dd>{{ vacancy.lastAttempt?.errorMessage || tr('A tentativa não foi concluída.', 'The attempt was not completed.') }}</dd></div>
            <div><dt>{{ tr('Ação necessária', 'Required action') }}</dt><dd>{{ vacancy.lastAttempt?.actionRequired || tr('Revise a vaga manualmente.', 'Review the job manually.') }}</dd></div>
            <div><dt>{{ tr('Última tentativa', 'Last attempt') }}</dt><dd>{{ formatDate(vacancy.lastAttempt?.createdAt || vacancy.updatedAt) }}</dd></div>
          </dl>
          <section v-if="vacancy.formPreview" class="application-form-preview">
            <div class="section-heading">
              <h4>{{ tr('Prévia do formulário', 'Form preview') }}</h4>
              <span class="count-badge">{{ vacancy.formPreview.fields.length }}</span>
            </div>
            <p>
              {{ vacancy.formPreview.readyToSubmit
                ? tr('Campos reconhecidos. Revise antes de aprovar o envio.', 'Fields recognized. Review before approving submission.')
                : tr('Ainda existem perguntas que precisam da sua resposta.', 'Some questions still need your answer.') }}
            </p>
            <dl class="application-preview-fields">
              <div v-for="field in vacancy.formPreview.fields" :key="`${field.label}-${field.kind}`">
                <dt>{{ field.label }}</dt>
                <dd v-if="field.sensitive">{{ tr('Resposta manual obrigatória', 'Manual answer required') }}</dd>
                <dd v-else>{{ field.value || tr('Não preenchido', 'Not filled') }}</dd>
              </div>
            </dl>
            <div v-if="vacancy.formPreview.pendingQuestions.length" class="form-error" role="status">
              <strong>{{ tr('Perguntas pendentes:', 'Pending questions:') }}</strong>
              <span v-for="question in vacancy.formPreview.pendingQuestions" :key="question.label">
                {{ question.label }}{{ question.sensitive ? tr(' (resposta manual)', ' (manual answer)') : '' }}
              </span>
            </div>
            <button
              v-if="vacancy.formPreview.readyToSubmit && vacancy.applicationId"
              class="primary-button"
              type="button"
              :disabled="Boolean(activeVacancyId)"
              @click="approveAndSubmit(vacancy)"
            >{{ activeVacancyId === vacancy.id ? tr('Tentando enviar...', 'Submitting...') : tr('Aprovar e tentar enviar', 'Approve and submit') }}</button>
          </section>
          <form v-if="pendingQuestion(vacancy)" class="pending-question-form" @submit.prevent="saveAnswerAndRetry(vacancy)">
            <div>
              <span class="eyebrow">{{ tr('PERGUNTA ENCONTRADA', 'QUESTION FOUND') }}</span>
              <strong>{{ pendingQuestion(vacancy) }}</strong>
              <small>{{ tr('Sua resposta será salva nas respostas frequentes e reutilizada com segurança.', 'Your answer will be saved and safely reused.') }}</small>
            </div>
            <textarea v-model.trim="questionAnswers[vacancy.id]" required rows="2" :placeholder="tr('Digite sua resposta...', 'Enter your answer...')"></textarea>
            <button class="primary-button" type="submit" :disabled="activeVacancyId === vacancy.id || !questionAnswers[vacancy.id]?.trim()">
              {{ activeVacancyId === vacancy.id ? tr('Salvando...', 'Saving...') : tr('Salvar e tentar novamente', 'Save and try again') }}
            </button>
          </form>
          <div class="ai-pending-actions">
            <button class="secondary-button" type="button" @click="openVacancy(vacancy)">{{ tr('Abrir vaga', 'Open job') }}</button>
            <button
              v-if="vacancy.applicationId"
              class="primary-button"
              type="button"
              :disabled="Boolean(activeVacancyId)"
              @click="inspectForm(vacancy)"
            >{{ activeVacancyId === vacancy.id ? tr('Lendo formulário...', 'Reading form...') : tr('Ler formulário', 'Read form') }}</button>
            <button class="secondary-button" type="button" :disabled="Boolean(activeVacancyId)" @click="retry(vacancy)">{{ tr('Tentar novamente', 'Try again') }}</button>
            <button class="secondary-button" type="button" @click="applyManually(vacancy)">{{ tr('Candidatar manualmente', 'Apply manually') }}</button>
            <button class="secondary-button" type="button" :disabled="Boolean(activeVacancyId)" @click="act(vacancy, 'SUBMITTED_MANUALLY')">{{ tr('Já me candidatei', 'I already applied') }}</button>
            <button class="text-danger-button" type="button" :disabled="Boolean(activeVacancyId)" @click="act(vacancy, 'DISMISS')">{{ tr('Não tenho interesse', 'Not interested') }}</button>
          </div>
        </article>
      </div>
      <p v-else class="empty-copy">{{ tr('Nenhuma pendência no momento.', 'No pending jobs right now.') }}</p>
    </section>

  </section>
</template>
