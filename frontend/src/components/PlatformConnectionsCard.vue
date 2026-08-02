<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  ApiError,
  connectPlatform,
  disconnectPlatform,
  getPlatformConnection,
  listPlatformSessions,
  validatePlatformSession,
  type PlatformConnection,
  type PlatformSession,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en

const platforms: Array<{ id: PlatformSession['platform']; label: string; mark: string; accent: string }> = [
  { id: 'LINKEDIN', label: 'LinkedIn', mark: 'in', accent: '#4f8fd8' },
  { id: 'GUPY', label: 'Gupy', mark: 'G', accent: '#8b5bd6' },
  { id: 'INDEED', label: 'Indeed', mark: 'I', accent: '#5578d8' },
  { id: 'VAGAS_COM', label: 'Vagas.com', mark: 'V', accent: '#e06491' },
  { id: 'CATHO', label: 'Catho', mark: 'C', accent: '#ef8d4d' },
  { id: 'INFOJOBS', label: 'InfoJobs', mark: 'ij', accent: '#43a78a' },
  { id: 'GLASSDOOR', label: 'Glassdoor', mark: 'Gd', accent: '#39a56d' },
  { id: 'TOTVS', label: 'TOTVS', mark: 'T', accent: '#4eb8bc' },
]

const sessions = ref<PlatformSession[]>([])
const connections = ref<Record<string, PlatformConnection>>({})
const activePlatform = ref<PlatformSession['platform'] | null>(null)
const message = ref('')
const errorMessage = ref('')
const timers = new Set<number>()
let refreshTimer: number | undefined

const rows = computed(() => platforms.map((platform) => ({
  ...platform,
  session: sessions.value.find(({ platform: id }) => id === platform.id) ?? null,
  connection: Object.values(connections.value).find(({ platform: id }) => id === platform.id) ?? null,
})))

const connectedCount = computed(() => rows.value.filter((row) => row.session?.status === 'CONNECTED').length)
const attentionCount = computed(() => rows.value.filter((row) => visualStatus(row) === 'attention').length)

function visualStatus(row: (typeof rows.value)[number]) {
  const status = row.connection?.status || row.session?.status || 'NOT_CONNECTED'
  if (status === 'CONNECTED') return 'connected'
  if (['STARTING', 'BROWSER_OPENED', 'WAITING_FOR_LOGIN', 'AUTHENTICATED', 'SAVING_SESSION', 'PENDING', 'ACTION_REQUIRED'].includes(status)) return 'attention'
  return 'error'
}

function statusLabel(row: (typeof rows.value)[number]) {
  const status = row.connection?.status || row.session?.status || 'NOT_CONNECTED'
  const labels: Record<string, string> = {
    NOT_CONNECTED: tr('Não conectada', 'Not connected'),
    STARTING: tr('Iniciando', 'Starting'),
    BROWSER_OPENED: tr('Janela aberta', 'Window open'),
    WAITING_FOR_LOGIN: tr('Aguardando login', 'Waiting for login'),
    AUTHENTICATED: tr('Login confirmado', 'Authenticated'),
    SAVING_SESSION: tr('Salvando sessão', 'Saving session'),
    CONNECTED: tr('Conectada', 'Connected'),
    ACTION_REQUIRED: tr('Ação necessária', 'Action required'),
    EXPIRED: tr('Sessão expirada', 'Session expired'),
    TIMEOUT: tr('Tempo esgotado', 'Timed out'),
    CANCELLED: tr('Cancelada', 'Cancelled'),
    FAILED: tr('Falha na conexão', 'Connection failed'),
    ERROR: tr('Erro', 'Error'),
  }
  return labels[status] || status.replaceAll('_', ' ')
}

function connectionHint(row: (typeof rows.value)[number]) {
  if (row.connection?.message) return row.connection.message
  if (row.session?.lastError) return row.session.lastError
  if (row.session?.status === 'CONNECTED') {
    return tr('Pronta para candidaturas automáticas.', 'Ready for automatic applications.')
  }
  return tr('Conecte uma vez e reutilize a sessão com segurança.', 'Connect once and securely reuse the session.')
}

function readableError(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : tr('Não foi possível atualizar a conexão.', 'Could not update the connection.')
}

async function load() {
  try {
    sessions.value = await listPlatformSessions()
  } catch (error) {
    errorMessage.value = readableError(error)
  }
}

function schedulePoll(connectionId: string) {
  const timer = window.setTimeout(() => {
    timers.delete(timer)
    void poll(connectionId)
  }, 1500)
  timers.add(timer)
}

async function poll(connectionId: string) {
  try {
    const connection = await getPlatformConnection(connectionId)
    connections.value[connectionId] = connection
    if (['CONNECTED', 'ACTION_REQUIRED', 'TIMEOUT', 'CANCELLED', 'FAILED'].includes(connection.status)) {
      activePlatform.value = null
      if (connection.status === 'CONNECTED') {
        message.value = tr('Plataforma conectada. A sessão já pode ser usada.', 'Platform connected. The session is ready to use.')
        await load()
      }
      return
    }
    schedulePoll(connectionId)
  } catch (error) {
    activePlatform.value = null
    errorMessage.value = readableError(error)
  }
}

async function connect(platform: PlatformSession['platform']) {
  activePlatform.value = platform
  errorMessage.value = ''
  message.value = tr(
    'Uma janela do Chrome será aberta. Depois de entrar, aguarde o JobHunter confirmar e fechar a janela; não a feche manualmente. Se Google, Apple ou Microsoft rejeitar o navegador, use o login por e-mail da plataforma.',
    'A Chrome window will open. After signing in, wait for JobHunter to confirm and close it; do not close it manually. If Google, Apple, or Microsoft rejects the browser, use the platform email sign-in.',
  )
  try {
    const connection = await connectPlatform(platform)
    connections.value[connection.connectionId] = connection
    schedulePoll(connection.connectionId)
  } catch (error) {
    activePlatform.value = null
    errorMessage.value = readableError(error)
  }
}

async function validate(platform: PlatformSession['platform']) {
  activePlatform.value = platform
  errorMessage.value = ''
  try {
    await validatePlatformSession(platform)
    message.value = tr('Sessão válida.', 'Session is valid.')
    await load()
  } catch (error) {
    errorMessage.value = readableError(error)
    await load()
  } finally {
    activePlatform.value = null
  }
}

async function disconnect(platform: PlatformSession['platform']) {
  if (!window.confirm(tr('Desconectar esta plataforma?', 'Disconnect this platform?'))) return
  activePlatform.value = platform
  try {
    await disconnectPlatform(platform)
    message.value = tr('Plataforma desconectada.', 'Platform disconnected.')
    await load()
  } catch (error) {
    errorMessage.value = readableError(error)
  } finally {
    activePlatform.value = null
  }
}

function formatDate(value: string | null) {
  return value
    ? new Intl.DateTimeFormat(props.locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value))
    : tr('Nunca', 'Never')
}

onMounted(() => {
  void load()
  refreshTimer = window.setInterval(() => void load(), 30_000)
})
onBeforeUnmount(() => {
  timers.forEach((timer) => window.clearTimeout(timer))
  window.clearInterval(refreshTimer)
})
</script>

<template>
  <article class="content-card platform-connections-card">
    <div class="platform-connections-heading">
      <div class="platform-connections-title">
        <p class="eyebrow">{{ tr('PLATAFORMAS', 'PLATFORMS') }}</p>
        <h2>{{ tr('Plataformas conectadas', 'Connected platforms') }}</h2>
        <p class="platform-privacy-copy">
          {{ tr('Conecte suas contas uma vez. O JobHunter guarda somente a sessão criptografada — nunca sua senha.', 'Connect your accounts once. JobHunter stores only the encrypted session — never your password.') }}
        </p>
      </div>
      <div class="platform-summary" aria-label="Resumo das conexões">
        <span class="platform-summary-ready"><strong>{{ connectedCount }}</strong>{{ tr('prontas', 'ready') }}</span>
        <span><strong>{{ platforms.length - connectedCount }}</strong>{{ tr('a conectar', 'to connect') }}</span>
        <span v-if="attentionCount" class="platform-summary-live"><i></i>{{ attentionCount }} {{ tr('em andamento', 'in progress') }}</span>
      </div>
    </div>
    <p v-if="message" class="form-success" role="status">{{ message }}</p>
    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

    <TransitionGroup name="platform-card" tag="div" class="platform-connection-list">
      <article
        v-for="(row, index) in rows"
        :key="row.id"
        class="platform-connection-row"
        :class="[`is-${visualStatus(row)}`, { 'is-busy': activePlatform === row.id }]"
        :style="{ '--platform-accent': row.accent, '--platform-index': index }"
      >
        <header class="platform-card-header">
          <span class="platform-mark" aria-hidden="true">{{ row.mark }}</span>
          <div>
            <strong>{{ row.label }}</strong>
            <span class="platform-status" :class="`status-${visualStatus(row)}`">
              <i aria-hidden="true"></i>{{ statusLabel(row) }}
            </span>
          </div>
        </header>

        <div class="platform-card-body">
          <p>{{ connectionHint(row) }}</p>
          <small>
            {{ tr('Última validação', 'Last validation') }} · {{ formatDate(row.session?.lastValidatedAt || null) }}
          </small>
        </div>

        <footer class="platform-actions">
          <button
            v-if="!row.session || ['EXPIRED', 'ERROR', 'NOT_CONNECTED'].includes(row.session.status)"
            class="primary-button"
            type="button"
            :disabled="Boolean(activePlatform)"
            @click="connect(row.id)"
          >
            <span v-if="activePlatform === row.id" class="button-spinner" aria-hidden="true"></span>
            {{ activePlatform === row.id ? tr('Aguardando login...', 'Waiting for login...') : row.session ? tr('Reconectar', 'Reconnect') : tr('Conectar', 'Connect') }}
          </button>
          <template v-else>
            <button class="secondary-button" type="button" :disabled="Boolean(activePlatform)" @click="validate(row.id)">
              {{ tr('Validar sessão', 'Validate session') }}
            </button>
            <button class="text-danger-button" type="button" :disabled="Boolean(activePlatform)" @click="disconnect(row.id)">
              {{ tr('Desconectar', 'Disconnect') }}
            </button>
          </template>
        </footer>
      </article>
    </TransitionGroup>
  </article>
</template>
