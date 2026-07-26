<script setup lang="ts">
import { computed, ref } from 'vue'
import ApplicationForm from '@/components/ApplicationForm.vue'
import type { Application, ApplicationDraft, ApplicationStatus } from '@/types/application'

type Locale = 'pt-BR' | 'en'
type Theme = 'light' | 'dark'

const demoApplications: Application[] = [
  {
    id: 'nuvem-labs-frontend',
    company: 'Nuvem Labs',
    role: 'Desenvolvedor Frontend Júnior',
    location: 'São Paulo, SP',
    mode: 'Remoto',
    status: 'Entrevista',
    updated: 'Hoje, 10:30',
    initials: 'NL',
  },
  {
    id: 'aurora-tech-vue',
    company: 'Aurora Tech',
    role: 'Pessoa Desenvolvedora Vue',
    location: 'Curitiba, PR',
    mode: 'Híbrido',
    status: 'Candidatado',
    updated: 'Ontem, 16:45',
    initials: 'AT',
  },
  {
    id: 'ritmo-digital-sistemas',
    company: 'Ritmo Digital',
    role: 'Analista de Sistemas',
    location: 'Belo Horizonte, MG',
    mode: 'Remoto',
    status: 'Salva',
    updated: '24 jul, 09:12',
    initials: 'RD',
  },
]

const storageKey = 'jobhunter-local-applications'

function loadLocalApplications(): Application[] {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || '[]')
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

const localApplications = ref<Application[]>(loadLocalApplications())
const applications = computed(() => [...localApplications.value, ...demoApplications])
const query = ref('')
const activeFilter = ref<'Todas' | ApplicationStatus>('Todas')
const showNotice = ref(false)
const showApplicationForm = ref(false)
const showSuccessToast = ref(false)
const editingApplication = ref<Application | null>(null)
const activeActionsId = ref<string | null>(null)
const pendingDelete = ref<Application | null>(null)
const toastTitle = ref('')
const toastMessage = ref('')
const locale = ref<Locale>((localStorage.getItem('jobhunter-locale') as Locale) || 'pt-BR')
const theme = ref<Theme>((localStorage.getItem('jobhunter-theme') as Theme) || 'light')
const isThemeChanging = ref(false)
let themeAnimationTimer: number | undefined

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
  return mode === 'Remoto' ? 'Remote' : 'Hybrid'
}

function translateUpdated(updated: string) {
  if (locale.value === 'pt-BR') return updated
  return updated
    .replace('Agora', 'Just now')
    .replace('Hoje', 'Today')
    .replace('Ontem', 'Yesterday')
    .replace('jul', 'Jul')
}

const filteredApplications = computed(() => {
  const normalizedQuery = query.value.trim().toLocaleLowerCase(locale.value)

  return applications.value.filter((application) => {
    const matchesFilter =
      activeFilter.value === 'Todas' || application.status === activeFilter.value
    const matchesQuery =
      !normalizedQuery ||
      `${application.company} ${application.role} ${translateRole(application.role)} ${application.location}`
        .toLocaleLowerCase(locale.value)
        .includes(normalizedQuery)

    return matchesFilter && matchesQuery
  })
})

function openDemoNotice() {
  showNotice.value = true
}

function createInitials(company: string) {
  return company
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toLocaleUpperCase('pt-BR'))
    .join('')
}

function saveApplication(draft: ApplicationDraft) {
  if (editingApplication.value) {
    const editedId = editingApplication.value.id
    localApplications.value = localApplications.value.map((application) =>
      application.id === editedId
        ? {
            ...application,
            ...draft,
            initials: createInitials(draft.company),
            updated: 'Agora',
          }
        : application,
    )
    showToast(
      tr('Candidatura atualizada!', 'Application updated!'),
      tr('As alterações já aparecem na sua lista.', 'Your changes are now visible in the list.'),
    )
  } else {
  const newApplication: Application = {
    ...draft,
    id: crypto.randomUUID(),
    initials: createInitials(draft.company),
    updated: 'Agora',
  }

  localApplications.value.unshift(newApplication)
    showToast(
      tr('Candidatura salva!', 'Application saved!'),
      tr('Ela já aparece no topo da sua lista.', 'It is now at the top of your list.'),
    )
  }

  persistLocalApplications()
  showApplicationForm.value = false
  editingApplication.value = null
}

function persistLocalApplications() {
  localStorage.setItem(storageKey, JSON.stringify(localApplications.value))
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

function isLocalApplication(applicationId: string) {
  return localApplications.value.some((application) => application.id === applicationId)
}

function toggleApplicationActions(application: Application) {
  if (!isLocalApplication(application.id)) {
    openDemoNotice()
    return
  }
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

function deleteApplication() {
  if (!pendingDelete.value) return

  localApplications.value = localApplications.value.filter(
    (application) => application.id !== pendingDelete.value?.id,
  )
  persistLocalApplications()
  pendingDelete.value = null
  showToast(
    tr('Candidatura excluída.', 'Application deleted.'),
    tr('Ela foi removida deste navegador.', 'It was removed from this browser.'),
  )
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
</script>

<template>
  <div
    class="app-shell"
    :class="[`theme-${theme}`, { 'theme-changing': isThemeChanging }]"
  >
    <aside class="sidebar" :aria-label="tr('Navegação principal', 'Main navigation')">
      <a class="brand" href="#" :aria-label="tr('JobHunter AI — início', 'JobHunter AI — home')">
        <span class="brand-mark" aria-hidden="true">
          <span class="brand-eye"></span>
          <span class="brand-eye"></span>
        </span>
        <span>
          <strong>JobHunter</strong>
          <small>AI</small>
        </span>
      </a>

      <nav class="main-nav">
        <a class="nav-link active" href="#inicio">
          <span aria-hidden="true">⌂</span> {{ tr('Visão geral', 'Overview') }}
        </a>
        <a class="nav-link" href="#candidaturas">
          <span aria-hidden="true">▣</span> {{ tr('Candidaturas', 'Applications') }}
          <b>3</b>
        </a>
        <a class="nav-link" href="#proximos-passos">
          <span aria-hidden="true">☆</span> {{ tr('Vagas salvas', 'Saved jobs') }}
        </a>
        <a class="nav-link" href="#perfil">
          <span aria-hidden="true">♙</span> {{ tr('Meu perfil', 'My profile') }}
        </a>
      </nav>

      <div class="sidebar-bottom">
        <div class="support-card">
          <span class="support-spark" aria-hidden="true">✦</span>
          <strong>{{ tr('Você não está sozinho.', 'You are not alone.') }}</strong>
          <p>{{ tr('Cada candidatura é um passo. Continue no seu ritmo.', 'Every application is a step. Keep your own pace.') }}</p>
        </div>
        <button class="profile-button" type="button">
          <span class="avatar">MS</span>
          <span><strong>Murilo Silva</strong><small>{{ tr('Ver perfil', 'View profile') }}</small></span>
          <span aria-hidden="true">⋯</span>
        </button>
      </div>
    </aside>

    <main id="inicio" class="dashboard">
      <header class="topbar">
        <button class="mobile-brand" type="button" :aria-label="tr('Abrir menu', 'Open menu')">
          <span class="brand-mark mini" aria-hidden="true"></span>
          <strong>JobHunter AI</strong>
        </button>
        <div class="top-actions">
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
          <button class="primary-button" type="button" @click="openNewApplication">
            <span aria-hidden="true">＋</span> {{ tr('Nova candidatura', 'New application') }}
          </button>
        </div>
      </header>

      <section class="welcome">
        <div>
          <p class="eyebrow">{{ tr('DOMINGO, 26 DE JULHO', 'SUNDAY, JULY 26') }}</p>
          <h1>{{ tr('Olá, Murilo.', 'Hello, Murilo.') }} <span>{{ tr('Vamos em frente?', 'Shall we move forward?') }}</span></h1>
          <p>{{ tr('Organizamos o caminho para você focar no que realmente importa.', 'We organize the path so you can focus on what really matters.') }}</p>
        </div>
        <div class="ghost-orbit" aria-hidden="true">
          <span class="orbit-dot one"></span>
          <span class="orbit-dot two"></span>
          <div class="friendly-ghost">
            <span class="ghost-eye"></span>
            <span class="ghost-eye"></span>
            <span class="ghost-smile"></span>
          </div>
        </div>
      </section>

      <section class="summary-grid" :aria-label="tr('Resumo das candidaturas', 'Application summary')">
        <article class="stat-card">
          <div class="stat-icon violet" aria-hidden="true">↗</div>
          <div><span>{{ tr('Candidaturas', 'Applications') }}</span><strong>{{ 12 + localApplications.length }}</strong></div>
          <small><b>+3</b> {{ tr('nesta semana', 'this week') }}</small>
        </article>
        <article class="stat-card">
          <div class="stat-icon pink" aria-hidden="true">◉</div>
          <div><span>{{ tr('Em andamento', 'In progress') }}</span><strong>5</strong></div>
          <small>{{ tr('Aguardando retorno', 'Awaiting reply') }}</small>
        </article>
        <article class="stat-card">
          <div class="stat-icon amber" aria-hidden="true">✦</div>
          <div><span>{{ tr('Entrevistas', 'Interviews') }}</span><strong>2</strong></div>
          <small><b class="orange">{{ tr('Próxima amanhã', 'Next one tomorrow') }}</b></small>
        </article>
        <article class="stat-card">
          <div class="stat-icon blue" aria-hidden="true">♡</div>
          <div><span>{{ tr('Vagas salvas', 'Saved jobs') }}</span><strong>8</strong></div>
          <small>{{ tr('Para analisar depois', 'Review later') }}</small>
        </article>
      </section>

      <section id="candidaturas" class="content-card applications-card">
        <div class="section-heading">
          <div>
            <p class="eyebrow">{{ tr('SEU CAMINHO', 'YOUR JOURNEY') }}</p>
            <h2>{{ tr('Candidaturas recentes', 'Recent applications') }}</h2>
          </div>
          <a href="#candidaturas">{{ tr('Ver todas', 'View all') }} <span aria-hidden="true">→</span></a>
        </div>

        <div class="toolbar">
          <label class="search">
            <span aria-hidden="true">⌕</span>
            <span class="sr-only">{{ tr('Buscar candidaturas', 'Search applications') }}</span>
            <input v-model="query" type="search" :placeholder="tr('Busque por vaga ou empresa', 'Search by role or company')" />
          </label>
          <div class="filters" :aria-label="tr('Filtrar por status', 'Filter by status')">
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

        <div class="application-list">
          <article
            v-for="application in filteredApplications"
            :key="application.id"
            class="application-row"
          >
            <div class="company-logo">{{ application.initials }}</div>
            <div class="application-main">
              <strong>{{ translateRole(application.role) }}</strong>
              <span>{{ application.company }}</span>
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
          <div v-if="filteredApplications.length === 0" class="empty-state">
            <span aria-hidden="true">☁</span>
            <strong>{{ tr('Nenhuma candidatura encontrada', 'No applications found') }}</strong>
            <p>{{ tr('Tente outro termo ou filtro.', 'Try another term or filter.') }}</p>
          </div>
        </div>
      </section>

      <section id="proximos-passos" class="bottom-grid">
        <article class="content-card next-step">
          <div class="section-heading">
            <div>
              <p class="eyebrow">{{ tr('PRÓXIMO PASSO', 'NEXT STEP') }}</p>
              <h2>{{ tr('Prepare-se para a entrevista', 'Get ready for the interview') }}</h2>
            </div>
            <span class="calendar-icon" aria-hidden="true">27</span>
          </div>
          <div class="interview-company">
            <div class="company-logo">NL</div>
            <div><strong>Nuvem Labs</strong><span>{{ tr('Frontend Júnior', 'Junior Frontend') }} · 14:30</span></div>
          </div>
          <div class="progress-line"><span></span></div>
          <p>{{ tr('Falta pouco. Revise suas anotações e respire — você está preparado.', 'Almost there. Review your notes and breathe — you are prepared.') }}</p>
          <button type="button" @click="openDemoNotice">{{ tr('Ver preparação', 'View preparation') }} <span>→</span></button>
        </article>

        <article class="content-card weekly-note">
          <span class="note-icon" aria-hidden="true">✦</span>
          <div>
            <p class="eyebrow">{{ tr('SEU RITMO', 'YOUR PACE') }}</p>
            <h2>{{ tr('Uma semana consistente', 'A consistent week') }}</h2>
            <p>{{ tr('Você avançou em', 'You moved forward with') }} <strong>{{ tr('3 oportunidades', '3 opportunities') }}</strong> {{ tr('e salvou outras 2 para analisar.', 'and saved 2 more to review.') }}</p>
            <small>{{ tr('Constância vale mais que pressa.', 'Consistency matters more than speed.') }}</small>
          </div>
          <div class="mini-chart" :aria-label="tr('Atividade crescente na semana', 'Growing activity this week')">
            <span style="height: 28%"></span><span style="height: 46%"></span>
            <span style="height: 38%"></span><span style="height: 72%"></span>
            <span style="height: 58%"></span><span style="height: 88%"></span>
            <span class="today" style="height: 100%"></span>
          </div>
        </article>
      </section>

      <footer>JobHunter AI · {{ tr('Seu caminho, no seu ritmo.', 'Your journey, at your pace.') }}</footer>
    </main>

    <ApplicationForm
      v-if="showApplicationForm"
      :locale="locale"
      :application="editingApplication"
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
          {{ tr('será removida deste navegador.', 'will be removed from this browser.') }}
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

    <div v-if="showNotice" class="modal-backdrop" @click.self="showNotice = false">
      <section class="demo-modal" role="dialog" aria-modal="true" aria-labelledby="demo-title">
        <button type="button" :aria-label="tr('Fechar', 'Close')" @click="showNotice = false">×</button>
        <span class="modal-ghost" aria-hidden="true">✦</span>
        <p class="eyebrow">{{ tr('PRIMEIRA VERSÃO', 'FIRST VERSION') }}</p>
        <h2 id="demo-title">{{ tr('Essa função chega no próximo passo.', 'This feature is coming in the next step.') }}</h2>
        <p>
          {{ tr('A interface já está preparada. Em seguida, vamos criar o formulário e definir como os dados serão armazenados com segurança.', 'The interface is ready. Next, we will create the form and define how data will be stored securely.') }}
        </p>
        <button class="primary-button" type="button" @click="showNotice = false">{{ tr('Entendi', 'Got it') }}</button>
      </section>
    </div>
  </div>
</template>
