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

const platforms: Array<{ id: PlatformSession['platform']; label: string }> = [
  { id: 'LINKEDIN', label: 'LinkedIn' },
  { id: 'GUPY', label: 'Gupy' },
  { id: 'INDEED', label: 'Indeed' },
  { id: 'VAGAS_COM', label: 'Vagas.com' },
  { id: 'CATHO', label: 'Catho' },
  { id: 'INFOJOBS', label: 'InfoJobs' },
]

const sessions = ref<PlatformSession[]>([])
const connections = ref<Record<string, PlatformConnection>>({})
const activePlatform = ref<PlatformSession['platform'] | null>(null)
const message = ref('')
const errorMessage = ref('')
const timers = new Set<number>()

const rows = computed(() => platforms.map((platform) => ({
  ...platform,
  session: sessions.value.find(({ platform: id }) => id === platform.id) ?? null,
  connection: Object.values(connections.value).find(({ platform: id }) => id === platform.id) ?? null,
})))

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
  const timer = window.setTimeout(() => void poll(connectionId), 1500)
  timers.add(timer)
}

async function poll(connectionId: string) {
  try {
    const connection = await getPlatformConnection(connectionId)
    connections.value[connectionId] = connection
    if (['CONNECTED', 'TIMEOUT', 'CANCELLED', 'FAILED'].includes(connection.status)) {
      activePlatform.value = null
      if (connection.status === 'CONNECTED') await load()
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
    'Uma janela será aberta. Faça login normalmente e conclua as verificações solicitadas pela plataforma.',
    'A window will open. Sign in normally and complete the checks requested by the platform.',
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

onMounted(load)
onBeforeUnmount(() => timers.forEach((timer) => window.clearTimeout(timer)))
</script>

<template>
  <article class="content-card platform-connections-card">
    <div class="section-heading">
      <div>
        <p class="eyebrow">{{ tr('PLATAFORMAS', 'PLATFORMS') }}</p>
        <h2>{{ tr('Conexões para candidatura', 'Application connections') }}</h2>
      </div>
    </div>
    <p class="platform-privacy-copy">
      {{ tr('Você faz o login diretamente na plataforma. O JobHunter guarda somente uma sessão criptografada; nunca sua senha.', 'You sign in directly on the platform. JobHunter stores only an encrypted session, never your password.') }}
    </p>
    <p v-if="message" class="form-success" role="status">{{ message }}</p>
    <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>

    <div class="platform-connection-list">
      <div v-for="row in rows" :key="row.id" class="platform-connection-row">
        <div>
          <strong>{{ row.label }}</strong>
          <span>{{ row.connection?.message || row.session?.lastError || (row.session ? tr('Conectada', 'Connected') : tr('Não conectada', 'Not connected')) }}</span>
          <small v-if="row.session">
            {{ tr('Última validação:', 'Last validation:') }} {{ formatDate(row.session.lastValidatedAt) }}
          </small>
        </div>
        <span class="platform-status" :class="`status-${(row.connection?.status || row.session?.status || 'DISCONNECTED').toLowerCase()}`">
          {{ row.connection?.status || row.session?.status || tr('Desconectada', 'Disconnected') }}
        </span>
        <div class="platform-actions">
          <button
            v-if="!row.session || row.session.status === 'EXPIRED'"
            class="primary-button"
            type="button"
            :disabled="Boolean(activePlatform)"
            @click="connect(row.id)"
          >
            {{ row.session ? tr('Reconectar', 'Reconnect') : tr('Conectar', 'Connect') }}
          </button>
          <template v-else>
            <button class="secondary-button" type="button" :disabled="Boolean(activePlatform)" @click="validate(row.id)">
              {{ tr('Validar sessão', 'Validate session') }}
            </button>
            <button class="text-danger-button" type="button" :disabled="Boolean(activePlatform)" @click="disconnect(row.id)">
              {{ tr('Desconectar', 'Disconnect') }}
            </button>
          </template>
        </div>
      </div>
    </div>
  </article>
</template>
