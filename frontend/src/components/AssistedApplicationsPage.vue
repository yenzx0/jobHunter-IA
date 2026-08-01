<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import {
  ApiError,
  approveAssistedApplication,
  discoverJobs,
  listAssistedApplications,
  performVacancyAction,
  prepareAssistedApplication,
  simulateAssistedApplicationSubmission,
  submitAssistedApplication,
  type AssistedApplication,
  type JobVacancy,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const router = useRouter()
const query = ref('')
const location = ref('')
const vacancies = ref<JobVacancy[]>([])
const reviews = ref<AssistedApplication[]>([])
const isSearching = ref(false)
const isLoadingReviews = ref(true)
const activeVacancyId = ref<string | null>(null)
const activeApplicationId = ref<string | null>(null)
const message = ref('')
const errorMessage = ref('')

const tr = (portuguese: string, english: string) =>
  props.locale === 'pt-BR' ? portuguese : english

function readableError(error: unknown) {
  if (error instanceof ApiError) return error.message
  return tr(
    'Não foi possível concluir a operação de demonstração.',
    'Could not complete the demo operation.',
  )
}

function updateReview(updated: AssistedApplication) {
  const index = reviews.value.findIndex(({ id }) => id === updated.id)
  if (index >= 0) reviews.value.splice(index, 1, updated)
  else reviews.value.unshift(updated)
}

async function loadReviews() {
  isLoadingReviews.value = true
  try {
    reviews.value = await listAssistedApplications()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    isLoadingReviews.value = false
  }
}

async function searchJobs() {
  if (isSearching.value) return
  if (query.value.trim().length < 2) {
    errorMessage.value = tr('Informe um cargo ou palavra-chave.', 'Enter a role or keyword.')
    return
  }
  isSearching.value = true
  errorMessage.value = ''
  message.value = ''
  try {
    const result = await discoverJobs({
      query: query.value,
      locations: location.value ? [location.value] : undefined,
      limit: 10,
    })
    vacancies.value = result.vacancies
    message.value = tr(
      `${result.vacancies.length} vaga(s) encontrada(s), salva(s) e analisada(s).`,
      `${result.vacancies.length} job(s) found, saved, and analyzed.`,
    )
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    isSearching.value = false
  }
}

function analyzeVacancy(vacancy: JobVacancy) {
  void router.push({
    path: '/central-ia',
    query: {
      section: 'analysis',
      role: vacancy.title,
      company: vacancy.company,
      platform: vacancy.platform || '',
      location: vacancy.location || '',
      workModel: vacancy.workModel || '',
      jobUrl: vacancy.jobUrl || '',
      description: vacancy.description,
    },
  })
}

async function prepare(vacancy: JobVacancy) {
  if (activeVacancyId.value) return
  activeVacancyId.value = vacancy.id
  errorMessage.value = ''
  message.value = ''
  try {
    const application = await prepareAssistedApplication(vacancy.id)
    updateReview(application)
    message.value = tr(
      'Rascunho preparado. Revise os dados antes de aprovar.',
      'Draft prepared. Review the data before approval.',
    )
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeVacancyId.value = null
  }
}

async function approve(application: AssistedApplication) {
  if (activeApplicationId.value) return
  activeApplicationId.value = application.id
  errorMessage.value = ''
  try {
    updateReview(await approveAssistedApplication(application.id))
    message.value = tr(
      'Revisão aprovada. O envio só continuará quando você clicar em tentar candidatura.',
      'Review approved. Submission will continue only when you click try application.',
    )
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeApplicationId.value = null
  }
}

async function submitApplication(application: AssistedApplication) {
  if (activeApplicationId.value) return
  activeApplicationId.value = application.id
  errorMessage.value = ''
  try {
    const updated = application.preparation.draft.platform === 'LOCAL_TEST'
      ? await simulateAssistedApplicationSubmission(application.id)
      : await submitAssistedApplication(application.id)
    updateReview(updated)
    message.value = tr(
      application.preparation.draft.platform === 'LOCAL_TEST'
        ? 'Simulação local concluída.'
        : 'A candidatura foi confirmada pela plataforma.',
      application.preparation.draft.platform === 'LOCAL_TEST'
        ? 'Local simulation completed.'
        : 'The application was confirmed by the platform.',
    )
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activeApplicationId.value = null
  }
}

async function vacancyAction(
  vacancy: JobVacancy,
  action: 'SAVE' | 'UNSAVE' | 'SUBMITTED_MANUALLY' | 'DISMISS' | 'RETRY',
) {
  errorMessage.value = ''
  try {
    const result = await performVacancyAction(vacancy.id, action)
    if (action === 'DISMISS' || action === 'SUBMITTED_MANUALLY') {
      vacancies.value = vacancies.value.filter(({ id }) => id !== vacancy.id)
    } else {
      const index = vacancies.value.findIndex(({ id }) => id === vacancy.id)
      if (index >= 0) vacancies.value.splice(index, 1, result.vacancy)
    }
    message.value = action === 'SUBMITTED_MANUALLY'
      ? tr('Candidatura manual registrada.', 'Manual application recorded.')
      : tr('Vaga atualizada.', 'Job updated.')
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

function openManualApplication(vacancy: JobVacancy) {
  if (!vacancy.jobUrl) return
  window.open(vacancy.jobUrl, '_blank', 'noopener,noreferrer')
  void performVacancyAction(vacancy.id, 'MANUAL_IN_PROGRESS').then((result) => {
    const index = vacancies.value.findIndex(({ id }) => id === vacancy.id)
    if (index >= 0) vacancies.value.splice(index, 1, result.vacancy)
  }).catch((error) => {
    errorMessage.value = readableError(error)
  })
}

onMounted(loadReviews)
</script>

<template>
  <section class="assisted-page">
    <div class="page-intro assisted-intro">
      <div>
        <p class="eyebrow">{{ tr('TAVILY + GEMINI + PLAYWRIGHT', 'TAVILY + GEMINI + PLAYWRIGHT') }}</p>
        <h1>{{ tr('Candidatura assistida', 'Assisted application') }}</h1>
        <p>
          {{
            tr(
              'Pesquise vagas públicas, compare com seu perfil e revise cada candidatura antes do envio.',
              'Search public jobs, compare them with your profile, and review every application before submission.',
            )
          }}
        </p>
      </div>
      <span class="assisted-demo-badge">{{ tr('Revisão obrigatória', 'Review required') }}</span>
    </div>

    <div class="assisted-warning" role="note">
      <strong>{{ tr('Você mantém o controle.', 'You stay in control.') }}</strong>
      <span>
        {{
          tr(
            'A busca usa Tavily. Gemini + RAG analisam. O Playwright só tenta preencher após sua aprovação e nunca contorna CAPTCHA ou 2FA.',
            'Search uses Tavily. Gemini + RAG analyze. Playwright only attempts filling after your approval and never bypasses CAPTCHA or 2FA.',
          )
        }}
      </span>
    </div>

    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
    <p v-if="message" class="form-success" role="status">{{ message }}</p>

    <article class="content-card assisted-search-card">
      <div class="section-heading">
        <div>
          <p class="eyebrow">{{ tr('PASSO 1', 'STEP 1') }}</p>
          <h2>{{ tr('Pesquisar e analisar vagas', 'Search and analyze jobs') }}</h2>
        </div>
      </div>
      <form class="assisted-search" @submit.prevent="searchJobs">
        <label class="form-field">
          <span>{{ tr('Cargo ou palavra-chave', 'Role or keyword') }}</span>
          <input
            v-model.trim="query"
            :placeholder="tr('Ex.: Front-end, suporte...', 'E.g. Front-end, support...')"
          />
        </label>
        <label class="form-field">
          <span>{{ tr('Localização opcional', 'Optional location') }}</span>
          <input v-model.trim="location" :placeholder="tr('Ex.: São Paulo ou remoto', 'E.g. São Paulo or remote')" />
        </label>
        <button class="primary-button" type="submit" :disabled="isSearching">
          {{ isSearching ? tr('Buscando e analisando...', 'Searching and analyzing...') : tr('Buscar com Tavily', 'Search with Tavily') }}
        </button>
      </form>

      <div v-if="vacancies.length" class="assisted-job-list">
        <article v-for="vacancy in vacancies" :key="vacancy.id" class="assisted-job">
          <div>
            <span class="assisted-platform">{{ vacancy.platform }}</span>
            <h3>{{ vacancy.title }}</h3>
            <p>{{ vacancy.company }} · {{ vacancy.location }} · {{ vacancy.workModel }}</p>
          </div>
          <div class="assisted-job-score">
            <strong>{{ vacancy.compatibilityScore ?? '—' }}</strong>
            <span>{{ vacancy.compatibilityScore === null ? tr('não analisada', 'not analyzed') : '%' }}</span>
          </div>
          <div class="assisted-actions">
            <button v-if="vacancy.compatibilityScore === null" class="secondary-button" type="button" @click="analyzeVacancy(vacancy)">
              {{ tr('Analisar com Gemini', 'Analyze with Gemini') }}
            </button>
            <button
              class="primary-button"
              type="button"
              :disabled="vacancy.compatibilityScore === null || Boolean(activeVacancyId)"
              @click="prepare(vacancy)"
            >
              {{
                activeVacancyId === vacancy.id
                  ? tr('Preparando...', 'Preparing...')
                  : tr('Preparar candidatura', 'Prepare application')
              }}
            </button>
            <button class="secondary-button" type="button" @click="vacancyAction(vacancy, vacancy.savedAt ? 'UNSAVE' : 'SAVE')">
              {{ vacancy.savedAt ? tr('Remover dos salvos', 'Remove saved') : tr('Salvar vaga', 'Save job') }}
            </button>
            <button class="secondary-button" type="button" @click="openManualApplication(vacancy)">
              {{ tr('Candidatar manualmente ↗', 'Apply manually ↗') }}
            </button>
            <button class="secondary-button" type="button" @click="vacancyAction(vacancy, 'SUBMITTED_MANUALLY')">
              {{ tr('Já me candidatei', 'I already applied') }}
            </button>
            <button class="text-danger-button" type="button" @click="vacancyAction(vacancy, 'DISMISS')">
              {{ tr('Não tenho interesse', 'Not interested') }}
            </button>
          </div>
        </article>
      </div>
    </article>

    <article class="content-card assisted-review-card">
      <div class="section-heading">
        <div>
          <p class="eyebrow">{{ tr('PASSOS 2 E 3', 'STEPS 2 AND 3') }}</p>
          <h2>{{ tr('Revisar e aprovar', 'Review and approve') }}</h2>
        </div>
        <span class="count-badge">{{ reviews.length }}</span>
      </div>

      <p v-if="isLoadingReviews" class="empty-copy">{{ tr('Carregando revisões...', 'Loading reviews...') }}</p>
      <div v-else-if="reviews.length" class="assisted-review-list">
        <article v-for="application in reviews" :key="application.id" class="assisted-review">
          <header>
            <div>
              <span class="analysis-status">{{ application.status }}</span>
              <h3>{{ application.role }}</h3>
              <p>{{ application.company }} · {{ application.location }}</p>
            </div>
            <span class="assisted-review-resume">PDF · {{ application.preparation.draft.resumeName }}</span>
          </header>

          <div class="assisted-review-grid">
            <div>
              <strong>{{ tr('Mensagem sugerida', 'Suggested message') }}</strong>
              <p>{{ application.preparation.draft.applicationMessage }}</p>
            </div>
            <div>
              <strong>{{ tr('Perguntas para revisar', 'Questions to review') }}</strong>
              <ul>
                <li
                  v-for="question in application.preparation.draft.questions"
                  :key="question.id"
                >
                  {{ question.label }} —
                  {{ question.answer || tr('resposta manual necessária', 'manual answer required') }}
                </li>
              </ul>
            </div>
          </div>

          <div
            v-if="application.preparation.draft.manualActionReasons.length"
            class="assisted-manual-warning"
          >
            <strong>{{ tr('Ação manual identificada:', 'Manual action detected:') }}</strong>
            {{ application.preparation.draft.manualActionReasons.join(', ') }}
          </div>

          <footer>
            <span>
              {{
                application.preparation.approval.approved
                  ? tr('✓ Aprovada por você', '✓ Approved by you')
                  : tr('Aguardando sua aprovação', 'Waiting for your approval')
              }}
            </span>
            <div class="assisted-actions">
              <button
                v-if="application.status === 'Aguardando revisão'"
                class="primary-button"
                type="button"
                :disabled="Boolean(activeApplicationId)"
                @click="approve(application)"
              >
                {{ tr('Aprovar revisão', 'Approve review') }}
              </button>
              <button
                v-if="application.status === 'Aprovada'"
                class="primary-button"
                type="button"
                :disabled="Boolean(activeApplicationId)"
                @click="submitApplication(application)"
              >
                {{ application.preparation.draft.platform === 'LOCAL_TEST' ? tr('Simular preenchimento', 'Simulate form filling') : tr('Tentar candidatura', 'Try application') }}
              </button>
            </div>
          </footer>
        </article>
      </div>
      <div v-else class="empty-copy">
        {{ tr('Nenhuma candidatura aguardando revisão.', 'No application waiting for review.') }}
      </div>
    </article>
  </section>
</template>
