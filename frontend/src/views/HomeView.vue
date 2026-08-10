<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import AiHubPage from '@/components/AiHubPage.vue'
import ApplicationForm from '@/components/ApplicationForm.vue'
import ProfileKnowledgeCard from '@/components/ProfileKnowledgeCard.vue'
import ResumeCard from '@/components/ResumeCard.vue'
import PlatformConnectionsCard from '@/components/PlatformConnectionsCard.vue'
import ApplicationAnswersPage from '@/components/ApplicationAnswersPage.vue'
import SiteTour from '@/components/SiteTour.vue'
import {
  calculateStoredAge,
  formatBirthDateInput,
  formatStoredBirthDate,
  isAllowedBirthDate,
} from '@/utils/birth-date'
import { formatDashboardDate } from '@/utils/dashboard-date'
import {
  buildWeeklyActivity,
  findNextInterview,
  PREPARATION_TASK_IDS,
  preparationProgress,
} from '@/utils/dashboard-metrics'
import {
  ApiError,
  createApplication,
  getCurrentUser,
  listApplications,
  removeApplication,
  updateApplication,
  updateCurrentUser,
  type ApiApplication,
  type AuthUser,
} from '@/services/api'
import type {
  Application,
  ApplicationDraft,
  ApplicationStatus,
  PreparationTaskId,
} from '@/types/application'

type Locale = 'pt-BR' | 'en'
type Theme = 'light' | 'dark'
type DashboardPage =
  | 'home'
  | 'applications'
  | 'saved-jobs'
  | 'profile'
  | 'ai-hub'

const router = useRouter()
const route = useRoute()
const applications = ref<Application[]>([])
const currentUser = ref<AuthUser | null>(null)
const isLoadingApplications = ref(true)
const isSavingApplication = ref(false)
const isEditingProfile = ref(false)
const isSavingProfile = ref(false)
const profileError = ref('')
const loadError = ref('')
const query = ref('')
const activeFilter = ref<'Todas' | ApplicationStatus>('Todas')
const showApplicationForm = ref(false)
const showSuccessToast = ref(false)
const editingApplication = ref<Application | null>(null)
const preparationApplication = ref<Application | null>(null)
const isSavingPreparation = ref(false)
const activeActionsId = ref<string | null>(null)
const pendingDelete = ref<Application | null>(null)
const toastTitle = ref('')
const toastMessage = ref('')
const locale = ref<Locale>((localStorage.getItem('jobhunter-locale') as Locale) || 'pt-BR')
const theme = ref<Theme>((localStorage.getItem('jobhunter-theme') as Theme) || 'light')
const isThemeChanging = ref(false)
const showSiteTour = ref(false)
const profileForm = reactive({
  name: '',
  email: '',
  birthDate: '',
  cpf: '',
  rg: '',
  phone: '',
  postalCode: '',
  address: '',
  addressNumber: '',
  neighborhood: '',
  state: '',
  country: 'Brasil',
  desiredRole: '',
  city: '',
  bio: '',
  skills: '',
  experienceSummary: '',
  workPreference: '',
  linkedinUrl: '',
  githubUrl: '',
})
let themeAnimationTimer: number | undefined
const siteTourStorageKey = 'jobhunter-site-tour-v1'

const userName = computed(() => currentUser.value?.name || tr('Pessoa candidata', 'Candidate'))
const firstName = computed(() => userName.value.split(/\s+/)[0] || userName.value)
const userInitials = computed(() => createInitials(userName.value) || 'JH')
const dashboardDate = computed(() => formatDashboardDate(new Date(), locale.value))
const appliedCount = computed(
  () => applications.value.filter((application) => application.status === 'Candidatado').length,
)
const interviewCount = computed(
  () => applications.value.filter((application) => application.status === 'Entrevista').length,
)
const savedCount = computed(
  () => applications.value.filter((application) => application.status === 'Salva').length,
)
const activePage = computed<DashboardPage>(() => {
  const routeName = String(route.name)
  return [
    'applications',
    'saved-jobs',
    'profile',
    'ai-hub',
  ].includes(routeName)
    ? (routeName as DashboardPage)
    : 'home'
})
const visibleApplications = computed(() => {
  const items = filteredApplications.value
  return activePage.value === 'home' ? items.slice(0, 3) : items
})
const memberSince = computed(() => {
  if (!currentUser.value) return tr('Carregando...', 'Loading...')

  return new Intl.DateTimeFormat(locale.value, {
    month: 'long',
    year: 'numeric',
  }).format(new Date(currentUser.value.createdAt))
})
const currentAge = computed(() => calculateStoredAge(currentUser.value?.birthDate ?? null))
const displayedBirthDate = computed(
  () => formatStoredBirthDate(currentUser.value?.birthDate ?? null),
)
const applicationsPageTitle = computed(() => {
  if (activePage.value === 'saved-jobs') return tr('Vagas salvas', 'Saved jobs')
  if (activePage.value === 'applications') return tr('Todas as candidaturas', 'All applications')
  return tr('Candidaturas recentes', 'Recent applications')
})
const applicationsPageEyebrow = computed(() => {
  if (activePage.value === 'saved-jobs') return tr('PARA ANALISAR', 'TO REVIEW')
  if (activePage.value === 'applications') return tr('SEU FUNIL', 'YOUR PIPELINE')
  return tr('SEU CAMINHO', 'YOUR JOURNEY')
})
const nextInterview = computed(() => findNextInterview(applications.value))
const nextInterviewProgress = computed(() =>
  preparationProgress(nextInterview.value?.preparation ?? []),
)
const weeklyActivity = computed(() => buildWeeklyActivity(applications.value))
const weeklyHeading = computed(() =>
  weeklyActivity.value.totalEvents > 0
    ? tr('Uma semana consistente', 'A consistent week')
    : tr('Sua semana começa aqui', 'Your week starts here'),
)
const weeklySummary = computed(() => {
  const advanced = weeklyActivity.value.advancedCount
  const saved = weeklyActivity.value.savedCount
  if (locale.value === 'en') {
    return `You moved forward with ${advanced} ${advanced === 1 ? 'opportunity' : 'opportunities'} and saved ${saved} to review.`
  }
  return `Você avançou em ${advanced} ${advanced === 1 ? 'oportunidade' : 'oportunidades'} e salvou ${saved} para analisar.`
})
const preparationTasks = computed<Array<{
  id: PreparationTaskId
  title: string
  description: string
}>>(() => [
  {
    id: 'RESEARCH_COMPANY',
    title: tr('Pesquisar a empresa', 'Research the company'),
    description: tr(
      'Revise o produto, os valores e as notícias recentes.',
      'Review its product, values, and recent news.',
    ),
  },
  {
    id: 'REVIEW_JOB',
    title: tr('Revisar a vaga', 'Review the job'),
    description: tr(
      'Separe os requisitos que combinam com sua experiência.',
      'Highlight the requirements that match your experience.',
    ),
  },
  {
    id: 'PREPARE_INTRO',
    title: tr('Preparar apresentação', 'Prepare your introduction'),
    description: tr(
      'Pratique um resumo verdadeiro da sua trajetória.',
      'Practice an honest summary of your background.',
    ),
  },
  {
    id: 'PREPARE_QUESTIONS',
    title: tr('Preparar perguntas', 'Prepare questions'),
    description: tr(
      'Anote o que deseja entender sobre a vaga e a equipe.',
      'Write down what you want to learn about the role and team.',
    ),
  },
  {
    id: 'CHECK_EQUIPMENT',
    title: tr('Testar equipamentos', 'Check your equipment'),
    description: tr(
      'Confira câmera, microfone, internet e local da conversa.',
      'Check camera, microphone, internet, and meeting location.',
    ),
  },
])
const activePreparationProgress = computed(() =>
  preparationProgress(preparationApplication.value?.preparation ?? []),
)

function tr(portuguese: string, english: string) {
  return locale.value === 'pt-BR' ? portuguese : english
}

function translateStatus(status: 'Todas' | ApplicationStatus) {
  const labels = {
    Todas: tr('Todas', 'All'),
    Candidatado: tr('Candidatado', 'Applied'),
    Entrevista: tr('Entrevista', 'Interview'),
    Salva: tr('Salva', 'Saved'),
  }
  return labels[status]
}

function translateRole(role: string) {
  const roles: Record<string, string> = {
    'Desenvolvedor Frontend Júnior': 'Junior Frontend Developer',
    'Pessoa Desenvolvedora Vue': 'Vue Developer',
    'Analista de Sistemas': 'Systems Analyst',
  }
  return locale.value === 'en' ? roles[role] || role : role
}

function translateMode(mode: string) {
  if (locale.value === 'pt-BR') return mode
  const modes: Record<string, string> = {
    Remoto: 'Remote',
    Híbrido: 'Hybrid',
    Presencial: 'On-site',
  }
  return modes[mode] || mode
}

function translateUpdated(updated: string) {
  if (locale.value === 'pt-BR') return updated
  return updated
    .replace('Agora', 'Just now')
    .replace('Hoje', 'Today')
    .replace('Ontem', 'Yesterday')
    .replace('jul', 'Jul')
}

function formatUpdated(updatedAt: string) {
  const date = new Date(updatedAt)
  const today = new Date()
  const isToday = date.toDateString() === today.toDateString()

  if (isToday) {
    return `Hoje, ${new Intl.DateTimeFormat('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date)}`
  }

  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function normalizeApplication(application: ApiApplication): Application {
  return {
    id: application.id,
    company: application.company,
    role: application.role,
    location: application.location,
    mode: application.mode,
    status: application.status,
    jobUrl: application.jobUrl || '',
    notes: application.notes || '',
    interviewAt: application.interviewAt,
    preparation: application.preparation,
    createdAt: application.createdAt,
    updatedAt: application.updatedAt,
    initials: createInitials(application.company),
    updated: formatUpdated(application.updatedAt),
  }
}

const filteredApplications = computed(() => {
  const normalizedQuery = query.value.trim().toLocaleLowerCase(locale.value)

  return applications.value.filter((application) => {
    const matchesFilter =
      activePage.value === 'saved-jobs'
        ? application.status === 'Salva'
        : activeFilter.value === 'Todas' || application.status === activeFilter.value
    const matchesQuery =
      !normalizedQuery ||
      `${application.company} ${application.role} ${translateRole(application.role)} ${application.location}`
        .toLocaleLowerCase(locale.value)
        .includes(normalizedQuery)

    return matchesFilter && matchesQuery
  })
})

function createInitials(company: string) {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase('pt-BR'))
    .join('')
}

function formatInterviewDate(value: string | null) {
  if (!value) return tr('Horário a confirmar', 'Time to be confirmed')
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    return tr('Horário a confirmar', 'Time to be confirmed')
  }

  return new Intl.DateTimeFormat(locale.value, {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

function maskDocument(value: string | null | undefined) {
  if (!value) return tr('Não informado', 'Not provided')
  const visible = value.replace(/\D/g, '').slice(-4) || value.slice(-4)
  return `••••••${visible}`
}

function interviewDay(value: string | null) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(locale.value, { day: '2-digit' }).format(date)
}

function formatActivityTitle(date: Date, eventCount: number) {
  const formattedDate = new Intl.DateTimeFormat(locale.value, {
    weekday: 'short',
    day: '2-digit',
  }).format(date)
  return `${formattedDate}: ${eventCount} ${
    eventCount === 1 ? tr('movimento', 'event') : tr('movimentos', 'events')
  }`
}

function toApplicationDraft(application: Application): ApplicationDraft {
  return {
    company: application.company,
    role: application.role,
    location: application.location,
    mode: application.mode,
    status: application.status,
    jobUrl: application.jobUrl,
    notes: application.notes,
    interviewAt: application.interviewAt,
    preparation: application.preparation,
  }
}

function openInterviewPreparation() {
  if (!nextInterview.value) {
    openNewApplication()
    return
  }
  preparationApplication.value = nextInterview.value
}

async function togglePreparationTask(taskId: PreparationTaskId) {
  const application = preparationApplication.value
  if (!application || isSavingPreparation.value) return

  const completed = new Set(application.preparation)
  if (completed.has(taskId)) completed.delete(taskId)
  else completed.add(taskId)
  const preparation = PREPARATION_TASK_IDS.filter((task) => completed.has(task))

  isSavingPreparation.value = true
  try {
    const saved = await updateApplication(application.id, {
      ...toApplicationDraft(application),
      preparation,
    })
    const normalized = normalizeApplication(saved)
    applications.value = applications.value.map((item) =>
      item.id === normalized.id ? normalized : item,
    )
    preparationApplication.value = normalized
  } catch (error) {
    showToast(
      tr('Não foi possível salvar a preparação.', 'Could not save preparation.'),
      apiErrorMessage(error),
    )
  } finally {
    isSavingPreparation.value = false
  }
}

async function saveApplication(draft: ApplicationDraft) {
  if (isSavingApplication.value) return
  isSavingApplication.value = true

  try {
    if (editingApplication.value) {
      const saved = await updateApplication(editingApplication.value.id, draft)
      const normalized = normalizeApplication(saved)
      applications.value = applications.value.map((application) =>
        application.id === normalized.id ? normalized : application,
      )
      showToast(
        tr('Candidatura atualizada!', 'Application updated!'),
        tr('As alterações foram salvas no banco.', 'Your changes were saved to the database.'),
      )
    } else {
      const saved = await createApplication(draft)
      applications.value.unshift(normalizeApplication(saved))
      showToast(
        tr('Candidatura salva!', 'Application saved!'),
        tr('Ela já está protegida no seu banco.', 'It is now stored in your database.'),
      )
    }

    showApplicationForm.value = false
    editingApplication.value = null
  } catch (error) {
    showToast(
      tr('Não foi possível salvar.', 'Could not save.'),
      apiErrorMessage(error),
    )
  } finally {
    isSavingApplication.value = false
  }
}

function showToast(title: string, message: string) {
  toastTitle.value = title
  toastMessage.value = message
  showSuccessToast.value = true
  window.setTimeout(() => {
    showSuccessToast.value = false
  }, 3500)
}

function openNewApplication() {
  editingApplication.value = null
  showApplicationForm.value = true
}

function toggleApplicationActions(application: Application) {
  activeActionsId.value = activeActionsId.value === application.id ? null : application.id
}

function editApplication(application: Application) {
  editingApplication.value = application
  activeActionsId.value = null
  showApplicationForm.value = true
}

function requestDeleteApplication(application: Application) {
  pendingDelete.value = application
  activeActionsId.value = null
}

async function deleteApplication() {
  if (!pendingDelete.value) return

  const application = pendingDelete.value
  try {
    await removeApplication(application.id)
    applications.value = applications.value.filter((item) => item.id !== application.id)
    pendingDelete.value = null
    showToast(
      tr('Candidatura excluída.', 'Application deleted.'),
      tr('Ela foi removida do seu banco.', 'It was removed from your database.'),
    )
  } catch (error) {
    pendingDelete.value = null
    showToast(tr('Não foi possível excluir.', 'Could not delete.'), apiErrorMessage(error))
  }
}

function apiErrorMessage(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : tr('Tente novamente em alguns instantes.', 'Please try again in a moment.')
}

function openProfileEditor() {
  profileForm.name = currentUser.value?.name || ''
  profileForm.email = currentUser.value?.email || ''
  profileForm.birthDate = formatStoredBirthDate(currentUser.value?.birthDate ?? null)
  profileForm.cpf = currentUser.value?.cpf || ''
  profileForm.rg = currentUser.value?.rg || ''
  profileForm.phone = currentUser.value?.phone || ''
  profileForm.postalCode = currentUser.value?.postalCode || ''
  profileForm.address = currentUser.value?.address || ''
  profileForm.addressNumber = currentUser.value?.addressNumber || ''
  profileForm.neighborhood = currentUser.value?.neighborhood || ''
  profileForm.state = currentUser.value?.state || ''
  profileForm.country = currentUser.value?.country || 'Brasil'
  profileForm.desiredRole = currentUser.value?.desiredRole || ''
  profileForm.city = currentUser.value?.city || ''
  profileForm.bio = currentUser.value?.bio || ''
  profileForm.skills = currentUser.value?.skills || ''
  profileForm.experienceSummary = currentUser.value?.experienceSummary || ''
  profileForm.workPreference = currentUser.value?.workPreference || ''
  profileForm.linkedinUrl = currentUser.value?.linkedinUrl || ''
  profileForm.githubUrl = currentUser.value?.githubUrl || ''
  profileError.value = ''
  isEditingProfile.value = true
}

function updateProfileBirthDate(event: Event) {
  profileForm.birthDate = formatBirthDateInput((event.target as HTMLInputElement).value)
}

function cancelProfileEditor() {
  profileError.value = ''
  isEditingProfile.value = false
}

async function saveProfile() {
  const name = profileForm.name.trim()

  if (name.length < 2) {
    profileError.value = tr(
      'Informe um nome com pelo menos 2 caracteres.',
      'Enter a name with at least 2 characters.',
    )
    return
  }

  if (!isAllowedBirthDate(profileForm.birthDate)) {
    profileError.value = tr(
      'Informe uma data válida no formato DD/MM/AAAA. É necessário ter pelo menos 14 anos.',
      'Enter a valid date in DD/MM/YYYY format. You must be at least 14 years old.',
    )
    return
  }

  isSavingProfile.value = true
  profileError.value = ''

  try {
    currentUser.value = await updateCurrentUser({
      name,
      email: profileForm.email,
      birthDate: profileForm.birthDate,
      cpf: profileForm.cpf,
      rg: profileForm.rg,
      phone: profileForm.phone,
      postalCode: profileForm.postalCode,
      address: profileForm.address,
      addressNumber: profileForm.addressNumber,
      neighborhood: profileForm.neighborhood,
      state: profileForm.state,
      country: profileForm.country,
      desiredRole: profileForm.desiredRole,
      city: profileForm.city,
      bio: profileForm.bio,
      skills: profileForm.skills,
      experienceSummary: profileForm.experienceSummary,
      workPreference: profileForm.workPreference,
      linkedinUrl: profileForm.linkedinUrl,
      githubUrl: profileForm.githubUrl,
    })
    isEditingProfile.value = false
    showToast(
      tr('Perfil atualizado!', 'Profile updated!'),
      tr(
        'Seus dados pessoais e profissionais foram salvos no banco.',
        'Your personal and professional details were saved to the database.',
      ),
    )
  } catch (error) {
    profileError.value = apiErrorMessage(error)
  } finally {
    isSavingProfile.value = false
  }
}

async function loadDashboard() {
  isLoadingApplications.value = true
  loadError.value = ''

  try {
    const [user, savedApplications] = await Promise.all([
      getCurrentUser(),
      listApplications(),
    ])
    currentUser.value = user
    applications.value = savedApplications.map(normalizeApplication)
  } catch (error) {
    loadError.value = apiErrorMessage(error)
  } finally {
    isLoadingApplications.value = false
  }
}

async function refreshApplications() {
  try {
    const savedApplications = await listApplications()
    applications.value = savedApplications.map(normalizeApplication)
  } catch (error) {
    loadError.value = apiErrorMessage(error)
  }
}

function handleApplicationsUpdated() {
  void refreshApplications()
}

function startSiteTour() {
  showSiteTour.value = true
}

function closeSiteTour() {
  localStorage.setItem(siteTourStorageKey, 'completed')
  showSiteTour.value = false
}

async function handleProfileAutofilled() {
  try {
    currentUser.value = await getCurrentUser()
  } catch {
    // O próximo carregamento normal da página tentará buscar o perfil novamente.
  }
}

function toggleTheme() {
  window.clearTimeout(themeAnimationTimer)
  isThemeChanging.value = false
  theme.value = theme.value === 'light' ? 'dark' : 'light'
  localStorage.setItem('jobhunter-theme', theme.value)
  requestAnimationFrame(() => {
    isThemeChanging.value = true
    themeAnimationTimer = window.setTimeout(() => {
      isThemeChanging.value = false
    }, 700)
  })
}

function toggleLocale() {
  locale.value = locale.value === 'pt-BR' ? 'en' : 'pt-BR'
  localStorage.setItem('jobhunter-locale', locale.value)
  document.documentElement.lang = locale.value
  query.value = ''
}

document.documentElement.lang = locale.value
window.addEventListener('jobhunter:profile-autofilled', handleProfileAutofilled)
window.addEventListener('jobhunter:applications-updated', handleApplicationsUpdated)
onMounted(async () => {
  await loadDashboard()
  if (!localStorage.getItem(siteTourStorageKey)) {
    showSiteTour.value = true
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('jobhunter:profile-autofilled', handleProfileAutofilled)
  window.removeEventListener('jobhunter:applications-updated', handleApplicationsUpdated)
})
</script>

<template>
  <div
    class="app-shell"
    :class="[`theme-${theme}`, { 'theme-changing': isThemeChanging }]"
  >
    <aside class="sidebar" :aria-label="tr('Navegação principal', 'Main navigation')">
      <RouterLink class="brand" to="/" :aria-label="tr('JobHunter AI — início', 'JobHunter AI — home')">
        <span class="brand-mark" aria-hidden="true">
          <span class="brand-eye"></span>
          <span class="brand-eye"></span>
        </span>
        <span>
          <strong>JobHunter</strong>
          <small>AI</small>
        </span>
      </RouterLink>

      <nav class="main-nav">
        <RouterLink class="nav-link" to="/" data-tour="overview">
          <span aria-hidden="true">⌂</span> {{ tr('Visão geral', 'Overview') }}
        </RouterLink>
        <RouterLink class="nav-link" to="/candidaturas" data-tour="applications">
          <span aria-hidden="true">▣</span> {{ tr('Candidaturas', 'Applications') }}
          <b>{{ applications.length }}</b>
        </RouterLink>
        <RouterLink class="nav-link" to="/vagas-salvas" data-tour="saved-jobs">
          <span aria-hidden="true">☆</span> {{ tr('Vagas salvas', 'Saved jobs') }}
          <b v-if="savedCount">{{ savedCount }}</b>
        </RouterLink>
        <RouterLink class="nav-link nav-link-ai" to="/central-ia" data-tour="ai-hub">
          <span aria-hidden="true">✦</span> {{ tr('Central IA', 'AI Hub') }}
        </RouterLink>
      </nav>

      <div class="sidebar-bottom">
        <button class="tour-replay-button" type="button" @click="startSiteTour">
          <span aria-hidden="true">?</span>
          <span>
            <strong>{{ tr('Como usar o site', 'How to use the site') }}</strong>
            <small>{{ tr('Ver o tutorial novamente', 'Replay the tutorial') }}</small>
          </span>
        </button>
        <div class="support-card">
          <span class="support-spark" aria-hidden="true">✦</span>
          <strong>{{ tr('Você não está sozinho.', 'You are not alone.') }}</strong>
          <p>{{ tr('Cada candidatura é um passo. Continue no seu ritmo.', 'Every application is a step. Keep your own pace.') }}</p>
        </div>
        <RouterLink class="profile-button" to="/perfil">
          <span class="avatar">{{ userInitials }}</span>
          <span><strong>{{ userName }}</strong><small>{{ tr('Ver meu perfil', 'View my profile') }}</small></span>
          <span aria-hidden="true">›</span>
        </RouterLink>
      </div>
    </aside>

    <main id="inicio" class="dashboard">
      <header class="topbar">
        <RouterLink class="mobile-brand" to="/" :aria-label="tr('Ir para o início', 'Go to home')">
          <span class="brand-mark mini" aria-hidden="true"></span>
          <strong>JobHunter AI</strong>
        </RouterLink>
        <div class="top-actions">
          <button
            class="preference-button help-button"
            type="button"
            :aria-label="tr('Explicar como usar o site', 'Explain how to use the site')"
            :title="tr('Como usar o site', 'How to use the site')"
            @click="startSiteTour"
          >
            <span aria-hidden="true">?</span>
          </button>
          <button
            class="preference-button"
            type="button"
            :aria-label="tr('Mudar idioma para inglês', 'Switch language to Portuguese')"
            @click="toggleLocale"
          >
            {{ locale === 'pt-BR' ? 'EN' : 'PT' }}
          </button>
          <button
            class="preference-button theme-toggle"
            type="button"
            :aria-label="theme === 'light' ? tr('Ativar tema escuro', 'Enable dark theme') : tr('Ativar tema claro', 'Enable light theme')"
            @click="toggleTheme"
          >
            <span aria-hidden="true">{{ theme === 'light' ? '☾' : '☀' }}</span>
          </button>
          <button
            v-if="['home', 'applications', 'saved-jobs'].includes(activePage)"
            class="primary-button new-application-button"
            type="button"
            :aria-label="tr('Nova candidatura', 'New application')"
            @click="openNewApplication"
          >
            <span aria-hidden="true">＋</span>
            <span class="button-label">{{ tr('Nova candidatura', 'New application') }}</span>
          </button>
        </div>
      </header>

      <nav class="mobile-tabs" :aria-label="tr('Navegação do painel', 'Dashboard navigation')">
        <RouterLink to="/">
          <span class="mobile-tab-icon" aria-hidden="true">⌂</span>
          <span>{{ tr('Início', 'Home') }}</span>
        </RouterLink>
        <RouterLink to="/candidaturas">
          <span class="mobile-tab-icon" aria-hidden="true">▣</span>
          <span>{{ tr('Candidaturas', 'Applications') }}</span>
        </RouterLink>
        <RouterLink to="/vagas-salvas">
          <span class="mobile-tab-icon" aria-hidden="true">☆</span>
          <span>{{ tr('Salvas', 'Saved') }}</span>
        </RouterLink>
        <RouterLink to="/central-ia">
          <span class="mobile-tab-icon" aria-hidden="true">✦</span>
          <span>IA</span>
        </RouterLink>
        <RouterLink to="/perfil">
          <span class="mobile-tab-icon" aria-hidden="true">♙</span>
          <span>{{ tr('Perfil', 'Profile') }}</span>
        </RouterLink>
      </nav>

      <div :key="activePage" class="dashboard-page-content">
      <AiHubPage v-if="activePage === 'ai-hub'" :locale="locale" />

      <section v-if="activePage === 'home'" class="welcome">
        <div>
          <p class="eyebrow">{{ dashboardDate }}</p>
          <h1>{{ tr(`Olá, ${firstName}.`, `Hello, ${firstName}.`) }} <span>{{ tr('Vamos em frente?', 'Shall we move forward?') }}</span></h1>
          <p>{{ tr('Organizamos o caminho para você focar no que realmente importa.', 'We organize the path so you can focus on what really matters.') }}</p>
        </div>
        <div class="ghost-orbit" aria-hidden="true">
          <span class="hunter-bubble">{{ tr('Vamos caçar boas vagas!', 'Let’s hunt great jobs!') }}</span>
          <span class="hunter-spark spark-one">✦</span>
          <span class="hunter-spark spark-two">·</span>
          <span class="hunter-spark spark-three">✦</span>
          <span class="orbit-dot one"></span>
          <span class="orbit-dot two"></span>
          <div class="friendly-ghost">
            <span class="ghost-eye"></span>
            <span class="ghost-eye"></span>
            <span class="ghost-smile"></span>
            <span class="ghost-arm left"></span>
            <span class="ghost-arm right"></span>
          </div>
        </div>
      </section>

      <section v-if="activePage === 'home'" class="summary-grid" :aria-label="tr('Resumo das candidaturas', 'Application summary')">
        <article class="stat-card">
          <div class="stat-icon violet" aria-hidden="true">↗</div>
          <div><span>{{ tr('Candidaturas', 'Applications') }}</span><strong>{{ applications.length }}</strong></div>
          <small>{{ tr('Total no seu painel', 'Total in your dashboard') }}</small>
        </article>
        <article class="stat-card">
          <div class="stat-icon pink" aria-hidden="true">◉</div>
          <div><span>{{ tr('Em andamento', 'In progress') }}</span><strong>{{ appliedCount }}</strong></div>
          <small>{{ tr('Aguardando retorno', 'Awaiting reply') }}</small>
        </article>
        <article class="stat-card">
          <div class="stat-icon amber" aria-hidden="true">✦</div>
          <div><span>{{ tr('Entrevistas', 'Interviews') }}</span><strong>{{ interviewCount }}</strong></div>
          <small><b class="orange">{{ tr('Etapa de conversa', 'Conversation stage') }}</b></small>
        </article>
        <article class="stat-card">
          <div class="stat-icon blue" aria-hidden="true">♡</div>
          <div><span>{{ tr('Vagas salvas', 'Saved jobs') }}</span><strong>{{ savedCount }}</strong></div>
          <small>{{ tr('Para analisar depois', 'Review later') }}</small>
        </article>
      </section>

      <section
        v-if="activePage === 'applications' || activePage === 'saved-jobs'"
        class="page-intro"
      >
        <div>
          <p class="eyebrow">{{ applicationsPageEyebrow }}</p>
          <h1>{{ applicationsPageTitle }}</h1>
          <p>
            {{
              activePage === 'saved-jobs'
                ? tr(
                    'Oportunidades que você separou para analisar com calma.',
                    'Opportunities you set aside to review carefully.',
                  )
                : tr(
                    'Acompanhe cada oportunidade e mova seu processo adiante.',
                    'Track every opportunity and keep your process moving.',
                  )
            }}
          </p>
        </div>
        <div class="page-count">
          <strong>{{ activePage === 'saved-jobs' ? savedCount : applications.length }}</strong>
          <span>{{ activePage === 'saved-jobs' ? tr('salvas', 'saved') : tr('no total', 'in total') }}</span>
        </div>
      </section>

      <section
        v-if="['home', 'applications', 'saved-jobs'].includes(activePage)"
        id="candidaturas"
        class="content-card applications-card"
        :class="{ 'applications-page-card': activePage !== 'home' }"
      >
        <div class="section-heading">
          <div>
            <p class="eyebrow">{{ applicationsPageEyebrow }}</p>
            <h2>{{ applicationsPageTitle }}</h2>
          </div>
          <RouterLink v-if="activePage === 'home'" to="/candidaturas">
            {{ tr('Ver todas', 'View all') }} <span aria-hidden="true">→</span>
          </RouterLink>
        </div>

        <div class="toolbar">
          <label class="search">
            <span aria-hidden="true">⌕</span>
            <span class="sr-only">{{ tr('Buscar candidaturas', 'Search applications') }}</span>
            <input v-model="query" type="search" :placeholder="tr('Busque por vaga ou empresa', 'Search by role or company')" />
          </label>
          <div
            v-if="activePage !== 'saved-jobs'"
            class="filters"
            :aria-label="tr('Filtrar por status', 'Filter by status')"
          >
            <button
              v-for="filter in ['Todas', 'Candidatado', 'Entrevista', 'Salva'] as const"
              :key="filter"
              type="button"
              :class="{ active: activeFilter === filter }"
              @click="activeFilter = filter"
            >
              {{ translateStatus(filter) }}
            </button>
          </div>
        </div>

        <div v-if="isLoadingApplications" class="empty-state dashboard-loading">
          <span class="loading-spinner" aria-hidden="true"></span>
          <strong>{{ tr('Carregando suas candidaturas...', 'Loading your applications...') }}</strong>
        </div>
        <div v-else-if="loadError" class="empty-state dashboard-error" role="alert">
          <span aria-hidden="true">!</span>
          <strong>{{ tr('Não conseguimos carregar o painel', 'We could not load your dashboard') }}</strong>
          <p>{{ loadError }}</p>
          <button class="secondary-button" type="button" @click="loadDashboard">
            {{ tr('Tentar novamente', 'Try again') }}
          </button>
        </div>
        <div v-else class="application-list">
          <article
            v-for="application in visibleApplications"
            :key="application.id"
            class="application-row"
          >
            <div class="company-logo">{{ application.initials }}</div>
            <div class="application-main">
              <strong>{{ translateRole(application.role) }}</strong>
              <span>{{ application.company }}</span>
              <a
                v-if="activePage === 'applications' && application.jobUrl"
                class="application-job-link"
                :href="application.jobUrl"
                target="_blank"
                rel="noopener noreferrer"
                :aria-label="tr(`Abrir vaga de ${application.role}`, `Open ${application.role} job`)"
              >
                <span aria-hidden="true">↗</span> {{ tr('Abrir vaga', 'Open job') }}
              </a>
            </div>
            <div class="application-meta">
              <span>⌖ {{ application.location }}</span>
              <span>◫ {{ translateMode(application.mode) }}</span>
            </div>
            <span class="status-pill" :class="application.status.toLowerCase()">
              {{ translateStatus(application.status) }}
            </span>
            <small>{{ translateUpdated(application.updated) }}</small>
            <div class="row-actions">
              <button
                type="button"
                :aria-label="tr('Mais opções', 'More options')"
                :aria-expanded="activeActionsId === application.id"
                @click="toggleApplicationActions(application)"
              >
                ⋯
              </button>
              <div v-if="activeActionsId === application.id" class="actions-menu">
                <button type="button" @click="editApplication(application)">
                  <span aria-hidden="true">✎</span> {{ tr('Editar', 'Edit') }}
                </button>
                <button class="danger-action" type="button" @click="requestDeleteApplication(application)">
                  <span aria-hidden="true">⌫</span> {{ tr('Excluir', 'Delete') }}
                </button>
              </div>
            </div>
          </article>
          <div v-if="visibleApplications.length === 0" class="empty-state">
            <span aria-hidden="true">{{ activePage === 'saved-jobs' ? '☆' : '☁' }}</span>
            <strong>
              {{
                activePage === 'saved-jobs'
                  ? tr('Nenhuma vaga salva ainda', 'No saved jobs yet')
                  : tr('Nenhuma candidatura encontrada', 'No applications found')
              }}
            </strong>
            <p>
              {{
                activePage === 'saved-jobs'
                  ? tr(
                      'Cadastre uma oportunidade com o status “Salva”.',
                      'Add an opportunity with the “Saved” status.',
                    )
                  : tr('Tente outro termo ou filtro.', 'Try another term or filter.')
              }}
            </p>
            <button
              v-if="activePage === 'saved-jobs' && !query"
              class="secondary-button"
              type="button"
              @click="openNewApplication"
            >
              {{ tr('Salvar uma oportunidade', 'Save an opportunity') }}
            </button>
          </div>
        </div>
      </section>

      <section v-if="activePage === 'home'" id="proximos-passos" class="bottom-grid">
        <article class="content-card next-step">
          <div class="section-heading">
            <div>
              <p class="eyebrow">{{ tr('PRÓXIMO PASSO', 'NEXT STEP') }}</p>
              <h2>
                {{
                  nextInterview
                    ? tr('Prepare-se para a entrevista', 'Get ready for the interview')
                    : tr('Nenhuma entrevista agendada', 'No interview scheduled')
                }}
              </h2>
            </div>
            <span class="calendar-icon" aria-hidden="true">
              {{ interviewDay(nextInterview?.interviewAt ?? null) }}
            </span>
          </div>
          <div v-if="nextInterview" class="interview-company">
            <div class="company-logo">{{ nextInterview.initials }}</div>
            <div>
              <strong>{{ nextInterview.company }}</strong>
              <span>
                {{ nextInterview.role }} · {{ formatInterviewDate(nextInterview.interviewAt) }}
              </span>
            </div>
          </div>
          <div v-else class="interview-empty">
            <span aria-hidden="true">◇</span>
            <p>
              {{
                tr(
                  'Mude uma candidatura para “Entrevista” e informe a data para acompanhar a preparação aqui.',
                  'Move an application to “Interview” and add its date to track your preparation here.',
                )
              }}
            </p>
          </div>
          <template v-if="nextInterview">
            <div
              class="progress-line"
              role="progressbar"
              :aria-label="tr('Progresso da preparação', 'Preparation progress')"
              :aria-valuenow="nextInterviewProgress"
              aria-valuemin="0"
              aria-valuemax="100"
            >
              <span :style="{ width: `${nextInterviewProgress}%` }"></span>
            </div>
            <p>
              {{
                tr(
                  `${nextInterview.preparation.length} de ${PREPARATION_TASK_IDS.length} etapas concluídas. Continue no seu ritmo.`,
                  `${nextInterview.preparation.length} of ${PREPARATION_TASK_IDS.length} steps completed. Keep going at your pace.`,
                )
              }}
            </p>
          </template>
          <button type="button" @click="openInterviewPreparation">
            {{
              nextInterview
                ? tr('Ver preparação', 'View preparation')
                : tr('Registrar entrevista', 'Add interview')
            }}
            <span>→</span>
          </button>
        </article>

        <article class="content-card weekly-note">
          <span class="note-icon" aria-hidden="true">✦</span>
          <div>
            <p class="eyebrow">{{ tr('SEU RITMO', 'YOUR PACE') }}</p>
            <h2>{{ weeklyHeading }}</h2>
            <p>{{ weeklySummary }}</p>
            <small>{{ tr('Constância vale mais que pressa.', 'Consistency matters more than speed.') }}</small>
          </div>
          <div
            class="mini-chart"
            :aria-label="tr('Atividade dos últimos sete dias', 'Activity over the last seven days')"
          >
            <span
              v-for="day in weeklyActivity.days"
              :key="day.date.toISOString()"
              :class="{ today: day.isToday }"
              :style="{ height: `${day.height}%` }"
              :title="formatActivityTitle(day.date, day.eventCount)"
            ></span>
          </div>
        </article>
      </section>

      <section v-if="activePage === 'profile'" id="perfil" class="profile-page">
        <div v-if="isLoadingApplications" class="content-card empty-state profile-loading">
          <span class="loading-spinner" aria-hidden="true"></span>
          <strong>{{ tr('Carregando seu perfil...', 'Loading your profile...') }}</strong>
        </div>

        <div v-else-if="loadError" class="content-card empty-state dashboard-error profile-loading" role="alert">
          <span aria-hidden="true">!</span>
          <strong>{{ tr('Não conseguimos carregar seu perfil', 'We could not load your profile') }}</strong>
          <p>{{ loadError }}</p>
          <button class="secondary-button" type="button" @click="loadDashboard">
            {{ tr('Tentar novamente', 'Try again') }}
          </button>
        </div>

        <div v-else class="page-intro profile-intro">
          <div>
            <p class="eyebrow">{{ tr('SUA CONTA', 'YOUR ACCOUNT') }}</p>
            <h1>{{ tr('Meu perfil', 'My profile') }}</h1>
            <p>
              {{
                tr(
                  'Suas informações e um resumo da sua jornada no JobHunter AI.',
                  'Your information and a summary of your JobHunter AI journey.',
                )
              }}
            </p>
          </div>
          <div class="profile-hero-avatar">{{ userInitials }}</div>
        </div>

        <div v-if="!isLoadingApplications && !loadError" class="profile-grid">
          <article
            class="content-card profile-details"
            :class="{ 'is-editing': isEditingProfile }"
          >
            <div class="section-heading">
              <div>
                <p class="eyebrow">{{ tr('DADOS PESSOAIS', 'PERSONAL DETAILS') }}</p>
                <h2>{{ userName }}</h2>
              </div>
              <div class="profile-heading-actions">
                <span class="profile-status"><i></i>{{ tr('Conta ativa', 'Active account') }}</span>
                <button
                  v-if="!isEditingProfile"
                  class="secondary-button profile-edit-button"
                  type="button"
                  @click="openProfileEditor"
                >
                  <span aria-hidden="true">✎</span> {{ tr('Editar perfil', 'Edit profile') }}
                </button>
              </div>
            </div>

            <form v-if="isEditingProfile" class="profile-edit-form" @submit.prevent="saveProfile">
              <label class="form-field">
                <span>{{ tr('Nome', 'Name') }} <b>*</b></span>
                <input
                  v-model.trim="profileForm.name"
                  name="profile-name"
                  type="text"
                  autocomplete="name"
                  minlength="2"
                  maxlength="120"
                  required
                />
              </label>

              <label class="form-field">
                <span>{{ tr('E-mail para candidaturas', 'Application email') }} <b>*</b></span>
                <input
                  v-model.trim="profileForm.email"
                  type="email"
                  autocomplete="email"
                  maxlength="191"
                  required
                />
              </label>

              <label class="form-field">
                <span>{{ tr('Data de nascimento', 'Date of birth') }} <b>*</b></span>
                <input
                  :value="profileForm.birthDate"
                  name="profile-birth-date"
                  type="text"
                  inputmode="numeric"
                  maxlength="10"
                  placeholder="DD/MM/AAAA"
                  required
                  @input="updateProfileBirthDate"
                />
              </label>

              <label class="form-field">
                <span>CPF</span>
                <input v-model.trim="profileForm.cpf" type="text" inputmode="numeric" maxlength="14" placeholder="000.000.000-00" />
              </label>

              <label class="form-field">
                <span>RG</span>
                <input v-model.trim="profileForm.rg" type="text" maxlength="30" />
              </label>

              <label class="form-field">
                <span>{{ tr('Telefone', 'Phone') }}</span>
                <input v-model.trim="profileForm.phone" type="tel" autocomplete="tel" maxlength="30" placeholder="(11) 99999-9999" />
              </label>

              <label class="form-field">
                <span>CEP</span>
                <input v-model.trim="profileForm.postalCode" type="text" inputmode="numeric" autocomplete="postal-code" maxlength="12" placeholder="00000-000" />
              </label>

              <label class="form-field form-field-full">
                <span>{{ tr('Endereço', 'Address') }}</span>
                <input v-model.trim="profileForm.address" type="text" autocomplete="street-address" maxlength="255" />
              </label>

              <label class="form-field">
                <span>{{ tr('Número', 'Number') }}</span>
                <input v-model.trim="profileForm.addressNumber" type="text" maxlength="20" />
              </label>

              <label class="form-field">
                <span>{{ tr('Bairro', 'Neighborhood') }}</span>
                <input v-model.trim="profileForm.neighborhood" type="text" maxlength="120" />
              </label>

              <label class="form-field">
                <span>{{ tr('Estado', 'State') }}</span>
                <input v-model.trim="profileForm.state" type="text" autocomplete="address-level1" maxlength="80" />
              </label>

              <label class="form-field">
                <span>{{ tr('País', 'Country') }}</span>
                <input v-model.trim="profileForm.country" type="text" autocomplete="country-name" maxlength="80" />
              </label>

              <label class="form-field">
                <span>{{ tr('Cargo desejado', 'Desired role') }}</span>
                <input
                  v-model.trim="profileForm.desiredRole"
                  type="text"
                  maxlength="160"
                  :placeholder="tr('Ex.: Desenvolvedor Frontend Júnior', 'E.g. Junior Frontend Developer')"
                />
              </label>

              <label class="form-field">
                <span>{{ tr('Cidade', 'City') }}</span>
                <input
                  v-model.trim="profileForm.city"
                  type="text"
                  maxlength="160"
                  :placeholder="tr('Ex.: São Paulo, SP', 'E.g. São Paulo, SP')"
                />
              </label>

              <label class="form-field">
                <span>{{ tr('Preferência de trabalho', 'Work preference') }}</span>
                <select v-model="profileForm.workPreference">
                  <option value="">{{ tr('Não informada', 'Not provided') }}</option>
                  <option value="Remoto">{{ tr('Remoto', 'Remote') }}</option>
                  <option value="Híbrido">{{ tr('Híbrido', 'Hybrid') }}</option>
                  <option value="Presencial">{{ tr('Presencial', 'On-site') }}</option>
                  <option value="Indiferente">{{ tr('Indiferente', 'No preference') }}</option>
                </select>
              </label>

              <label class="form-field">
                <span>LinkedIn</span>
                <input
                  v-model.trim="profileForm.linkedinUrl"
                  type="url"
                  maxlength="500"
                  placeholder="https://linkedin.com/in/..."
                />
              </label>

              <label class="form-field form-field-full">
                <span>{{ tr('Resumo profissional', 'Professional summary') }}</span>
                <textarea
                  v-model.trim="profileForm.bio"
                  rows="4"
                  maxlength="1200"
                  :placeholder="tr('Conte brevemente sua área, objetivos e principais qualidades.', 'Briefly describe your field, goals and main strengths.')"
                ></textarea>
              </label>

              <label class="form-field form-field-full">
                <span>{{ tr('Habilidades', 'Skills') }}</span>
                <textarea
                  v-model.trim="profileForm.skills"
                  rows="3"
                  maxlength="1000"
                  :placeholder="tr('Ex.: Vue 3, TypeScript, Node.js, MySQL', 'E.g. Vue 3, TypeScript, Node.js, MySQL')"
                ></textarea>
              </label>

              <label class="form-field form-field-full">
                <span>{{ tr('Experiência', 'Experience') }}</span>
                <textarea
                  v-model.trim="profileForm.experienceSummary"
                  rows="5"
                  maxlength="2500"
                  :placeholder="tr('Resuma projetos, empregos, estudos ou experiências relevantes.', 'Summarize relevant projects, jobs, studies or experience.')"
                ></textarea>
              </label>

              <label class="form-field form-field-full">
                <span>GitHub</span>
                <input
                  v-model.trim="profileForm.githubUrl"
                  type="url"
                  maxlength="500"
                  placeholder="https://github.com/..."
                />
              </label>

              <p v-if="profileError" class="auth-error profile-form-error" role="alert">
                {{ profileError }}
              </p>

              <div class="form-actions profile-form-actions">
                <button class="secondary-button" type="button" :disabled="isSavingProfile" @click="cancelProfileEditor">
                  {{ tr('Cancelar', 'Cancel') }}
                </button>
                <button class="primary-button" type="submit" :disabled="isSavingProfile">
                  {{ isSavingProfile ? tr('Salvando...', 'Saving...') : tr('Salvar perfil', 'Save profile') }}
                </button>
              </div>
            </form>

            <dl v-else class="profile-data">
              <div>
                <dt>{{ tr('Nome', 'Name') }}</dt>
                <dd>{{ userName }}</dd>
              </div>
              <div>
                <dt>{{ tr('E-mail', 'Email') }}</dt>
                <dd>{{ currentUser?.email || tr('Carregando...', 'Loading...') }}</dd>
              </div>
              <div>
                <dt>{{ tr('Data de nascimento', 'Date of birth') }}</dt>
                <dd>
                  {{ displayedBirthDate || tr('Não informada', 'Not provided') }}
                </dd>
              </div>
              <div>
                <dt>{{ tr('Idade atual', 'Current age') }}</dt>
                <dd>
                  {{ currentAge !== null ? tr(`${currentAge} anos`, `${currentAge} years old`) : tr('Não calculada', 'Not calculated') }}
                </dd>
              </div>
              <div>
                <dt>CPF</dt>
                <dd>{{ maskDocument(currentUser?.cpf) }}</dd>
              </div>
              <div>
                <dt>RG</dt>
                <dd>{{ maskDocument(currentUser?.rg) }}</dd>
              </div>
              <div>
                <dt>{{ tr('Telefone', 'Phone') }}</dt>
                <dd>{{ currentUser?.phone || tr('Não informado', 'Not provided') }}</dd>
              </div>
              <div>
                <dt>{{ tr('Endereço', 'Address') }}</dt>
                <dd>{{ [currentUser?.address, currentUser?.addressNumber, currentUser?.neighborhood, currentUser?.city, currentUser?.state, currentUser?.postalCode, currentUser?.country].filter(Boolean).join(', ') || tr('Não informado', 'Not provided') }}</dd>
              </div>
              <div>
                <dt>{{ tr('Membro desde', 'Member since') }}</dt>
                <dd>{{ memberSince }}</dd>
              </div>
              <div>
                <dt>{{ tr('Idioma', 'Language') }}</dt>
                <dd>{{ locale === 'pt-BR' ? 'Português' : 'English' }}</dd>
              </div>
            </dl>
          </article>

          <article v-if="!isEditingProfile" class="content-card professional-details">
            <div class="section-heading">
              <div>
                <p class="eyebrow">{{ tr('PERFIL PROFISSIONAL', 'PROFESSIONAL PROFILE') }}</p>
                <h2>{{ currentUser?.desiredRole || tr('Complete seus objetivos', 'Complete your goals') }}</h2>
              </div>
              <button
                class="secondary-button profile-edit-button"
                type="button"
                @click="openProfileEditor"
              >
                <span aria-hidden="true">✎</span>
                {{ tr('Editar perfil profissional', 'Edit professional profile') }}
              </button>
            </div>

            <p class="professional-bio">
              {{ currentUser?.bio || tr('Adicione um resumo para apresentar sua experiência e seus objetivos profissionais.', 'Add a summary to present your experience and professional goals.') }}
            </p>

            <dl class="profile-data professional-data">
              <div>
                <dt>{{ tr('Cidade', 'City') }}</dt>
                <dd>{{ currentUser?.city || tr('Não informada', 'Not provided') }}</dd>
              </div>
              <div>
                <dt>{{ tr('Preferência', 'Preference') }}</dt>
                <dd>{{ currentUser?.workPreference || tr('Não informada', 'Not provided') }}</dd>
              </div>
              <div class="professional-wide">
                <dt>{{ tr('Habilidades', 'Skills') }}</dt>
                <dd>{{ currentUser?.skills || tr('Nenhuma habilidade informada', 'No skills provided') }}</dd>
              </div>
              <div class="professional-wide">
                <dt>{{ tr('Experiência', 'Experience') }}</dt>
                <dd>{{ currentUser?.experienceSummary || tr('Nenhuma experiência informada', 'No experience provided') }}</dd>
              </div>
            </dl>

            <div v-if="currentUser?.linkedinUrl || currentUser?.githubUrl" class="professional-links">
              <a v-if="currentUser?.linkedinUrl" :href="currentUser.linkedinUrl" target="_blank" rel="noopener">LinkedIn ↗</a>
              <a v-if="currentUser?.githubUrl" :href="currentUser.githubUrl" target="_blank" rel="noopener">GitHub ↗</a>
            </div>
          </article>

          <ResumeCard :locale="locale" />

          <article class="content-card profile-summary">
            <p class="eyebrow">{{ tr('SUA JORNADA', 'YOUR JOURNEY') }}</p>
            <h2>{{ tr('Seu progresso até aqui', 'Your progress so far') }}</h2>
            <div class="profile-numbers">
              <div><strong>{{ applications.length }}</strong><span>{{ tr('candidaturas', 'applications') }}</span></div>
              <div><strong>{{ savedCount }}</strong><span>{{ tr('vagas salvas', 'saved jobs') }}</span></div>
              <div><strong>{{ interviewCount }}</strong><span>{{ tr('entrevistas', 'interviews') }}</span></div>
            </div>
            <p>{{ tr('Cada registro conta uma parte da sua trajetória.', 'Every record tells part of your journey.') }}</p>
          </article>

          <ProfileKnowledgeCard :locale="locale" />

          <PlatformConnectionsCard :locale="locale" />

          <ApplicationAnswersPage :locale="locale" />

          <article class="content-card account-actions">
            <div>
              <p class="eyebrow">{{ tr('HISTÓRICO', 'HISTORY') }}</p>
              <h2>{{ tr('Auditoria do sistema', 'System audit') }}</h2>
              <p>{{ tr('Consulte as ações registradas pelo JobHunter.', 'Review the actions recorded by JobHunter.') }}</p>
            </div>
            <div class="account-action-buttons">
              <RouterLink class="secondary-button" to="/central-ia?section=audit">
                {{ tr('Ver auditoria', 'View audit') }}
              </RouterLink>
            </div>
          </article>
        </div>
      </section>
      </div>

      <footer>JobHunter AI · {{ tr('Seu caminho, no seu ritmo.', 'Your journey, at your pace.') }}</footer>
    </main>

    <ApplicationForm
      v-if="showApplicationForm"
      :locale="locale"
      :application="editingApplication"
      :submitting="isSavingApplication"
      @close="showApplicationForm = false; editingApplication = null"
      @submit="saveApplication"
    />

    <div v-if="showSuccessToast" class="success-toast" role="status" aria-live="polite">
      <span aria-hidden="true">✓</span>
      <div>
        <strong>{{ toastTitle }}</strong>
        <small>{{ toastMessage }}</small>
      </div>
      <button type="button" :aria-label="tr('Fechar aviso', 'Close notification')" @click="showSuccessToast = false">×</button>
    </div>

    <div v-if="pendingDelete" class="modal-backdrop" @click.self="pendingDelete = null">
      <section class="confirm-modal" role="alertdialog" aria-modal="true" aria-labelledby="delete-title">
        <span class="danger-icon" aria-hidden="true">!</span>
        <p class="eyebrow">{{ tr('CONFIRMAR EXCLUSÃO', 'CONFIRM DELETION') }}</p>
        <h2 id="delete-title">{{ tr('Excluir esta candidatura?', 'Delete this application?') }}</h2>
        <p>
          {{ tr('A candidatura para', 'The application for') }}
          <strong>{{ pendingDelete.role }}</strong>
          {{ tr('na empresa', 'at') }}
          <strong>{{ pendingDelete.company }}</strong>
          {{ tr('será removida do seu banco.', 'will be removed from your database.') }}
        </p>
        <div class="form-actions">
          <button class="secondary-button" type="button" @click="pendingDelete = null">
            {{ tr('Cancelar', 'Cancel') }}
          </button>
          <button class="danger-button" type="button" @click="deleteApplication">
            {{ tr('Sim, excluir', 'Yes, delete') }}
          </button>
        </div>
      </section>
    </div>

    <div
      v-if="preparationApplication"
      class="modal-backdrop"
      @click.self="preparationApplication = null"
    >
      <section
        class="interview-preparation-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="preparation-title"
      >
        <button
          class="modal-close"
          type="button"
          :aria-label="tr('Fechar preparação', 'Close preparation')"
          @click="preparationApplication = null"
        >
          ×
        </button>
        <div class="preparation-heading">
          <span class="modal-ghost" aria-hidden="true">✦</span>
          <div>
            <p class="eyebrow">{{ tr('CHECKLIST DA ENTREVISTA', 'INTERVIEW CHECKLIST') }}</p>
            <h2 id="preparation-title">{{ preparationApplication.company }}</h2>
            <p>
              {{ preparationApplication.role }} ·
              {{ formatInterviewDate(preparationApplication.interviewAt) }}
            </p>
          </div>
        </div>

        <div class="preparation-progress">
          <div>
            <strong>{{ activePreparationProgress }}%</strong>
            <span>{{ tr('preparado', 'prepared') }}</span>
          </div>
          <div class="progress-line">
            <span :style="{ width: `${activePreparationProgress}%` }"></span>
          </div>
        </div>

        <div class="preparation-list">
          <button
            v-for="task in preparationTasks"
            :key="task.id"
            class="preparation-task"
            :class="{ completed: preparationApplication.preparation.includes(task.id) }"
            type="button"
            :disabled="isSavingPreparation"
            @click="togglePreparationTask(task.id)"
          >
            <span class="task-check" aria-hidden="true">
              {{ preparationApplication.preparation.includes(task.id) ? '✓' : '' }}
            </span>
            <span>
              <strong>{{ task.title }}</strong>
              <small>{{ task.description }}</small>
            </span>
          </button>
        </div>

        <div class="preparation-actions">
          <a
            v-if="preparationApplication.jobUrl"
            class="secondary-button"
            :href="preparationApplication.jobUrl"
            target="_blank"
            rel="noreferrer"
          >
            {{ tr('Rever vaga', 'Review job') }} ↗
          </a>
          <button
            class="primary-button"
            type="button"
            @click="preparationApplication = null"
          >
            {{ tr('Concluir por agora', 'Done for now') }}
          </button>
        </div>
      </section>
    </div>

    <SiteTour :open="showSiteTour" :locale="locale" @close="closeSiteTour" />
  </div>
</template>
