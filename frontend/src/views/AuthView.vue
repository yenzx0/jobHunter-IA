<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ApiError, loginUser, registerUser } from '@/services/api'
import { formatBirthDateInput, isAllowedBirthDate } from '@/utils/birth-date'

type AuthMode = 'login' | 'register'
type Locale = 'pt-BR' | 'en'

const router = useRouter()
const mode = ref<AuthMode>('login')
const locale = ref<Locale>((localStorage.getItem('jobhunter-locale') as Locale) || 'pt-BR')
const loading = ref(false)
const errorMessage = ref('')
const successMessage = ref('')
const form = reactive({
  name: '',
  birthDate: '',
  email: '',
  password: '',
})

const isRegistering = computed(() => mode.value === 'register')

function tr(portuguese: string, english: string) {
  return locale.value === 'pt-BR' ? portuguese : english
}

function switchMode(nextMode: AuthMode) {
  mode.value = nextMode
  errorMessage.value = ''
  successMessage.value = ''
}

function toggleLocale() {
  locale.value = locale.value === 'pt-BR' ? 'en' : 'pt-BR'
  localStorage.setItem('jobhunter-locale', locale.value)
  document.documentElement.lang = locale.value
}

function updateBirthDate(event: Event) {
  form.birthDate = formatBirthDateInput((event.target as HTMLInputElement).value)
}

async function submit() {
  errorMessage.value = ''
  successMessage.value = ''
  loading.value = true
  const submittingRegistration = isRegistering.value

  try {
    if (submittingRegistration) {
      if (!isAllowedBirthDate(form.birthDate)) {
        errorMessage.value = tr(
          'Informe uma data válida no formato DD/MM/AAAA. A idade deve estar entre 14 e 120 anos.',
          'Enter a valid date in DD/MM/YYYY format. Age must be between 14 and 120.',
        )
        return
      }

      await registerUser({
        name: form.name,
        birthDate: form.birthDate,
        email: form.email,
        password: form.password,
      })
      mode.value = 'login'
      form.password = ''
      form.birthDate = ''
      successMessage.value = tr(
        'Conta criada com sucesso! Agora informe sua senha para entrar.',
        'Account created successfully! Now enter your password to sign in.',
      )
      return
    }

    await loginUser({ email: form.email, password: form.password })
    await router.replace('/')
  } catch (error) {
    errorMessage.value =
      error instanceof ApiError
        ? error.message
        : submittingRegistration
          ? tr(
              'Não foi possível criar a conta. Tente novamente.',
              'Could not create the account. Please try again.',
            )
          : tr('Não foi possível entrar. Tente novamente.', 'Could not sign in. Please try again.')
  } finally {
    loading.value = false
  }
}

document.documentElement.lang = locale.value
</script>

<template>
  <main class="auth-page">
    <section class="auth-intro">
      <a class="brand auth-brand" href="#" aria-label="JobHunter AI">
        <span class="brand-mark" aria-hidden="true">
          <span class="brand-eye"></span>
          <span class="brand-eye"></span>
        </span>
        <span><strong>JobHunter</strong><small>AI</small></span>
      </a>

      <div class="auth-copy">
        <p class="eyebrow">{{ tr('SEU CAMINHO PROFISSIONAL', 'YOUR CAREER JOURNEY') }}</p>
        <h1>
          {{ tr('Candidaturas organizadas,', 'Applications organized,') }}
          <span>{{ tr('mente tranquila.', 'peace of mind.') }}</span>
        </h1>
        <p>
          {{
            tr(
              'Acompanhe cada oportunidade sem perder o seu ritmo — com clareza, cuidado e inteligência.',
              'Track every opportunity at your own pace — with clarity, care, and intelligence.',
            )
          }}
        </p>
      </div>

      <div class="auth-ghost-orbit" aria-hidden="true">
        <span class="auth-orbit"></span>
        <div class="friendly-ghost auth-ghost">
          <span class="ghost-eye"></span>
          <span class="ghost-eye"></span>
          <span class="ghost-smile"></span>
        </div>
      </div>
    </section>

    <section class="auth-panel">
      <button class="auth-language" type="button" @click="toggleLocale">
        {{ locale === 'pt-BR' ? 'EN' : 'PT' }}
      </button>

      <div class="auth-card">
        <p class="eyebrow">{{ tr('BEM-VINDO', 'WELCOME') }}</p>
        <h2>
          {{ isRegistering ? tr('Crie sua conta', 'Create your account') : tr('Entre no JobHunter', 'Sign in to JobHunter') }}
        </h2>
        <p class="auth-subtitle">
          {{
            isRegistering
              ? tr('Comece a construir seu painel pessoal.', 'Start building your personal dashboard.')
              : tr('Continue de onde você parou.', 'Continue where you left off.')
          }}
        </p>

        <div class="auth-tabs" role="tablist">
          <button
            type="button"
            :class="{ active: mode === 'login' }"
            @click="switchMode('login')"
          >
            {{ tr('Entrar', 'Sign in') }}
          </button>
          <button
            type="button"
            :class="{ active: mode === 'register' }"
            @click="switchMode('register')"
          >
            {{ tr('Criar conta', 'Create account') }}
          </button>
        </div>

        <form class="auth-form" @submit.prevent="submit">
          <label v-if="isRegistering">
            <span>{{ tr('Seu nome', 'Your name') }}</span>
            <input
              v-model.trim="form.name"
              name="name"
              autocomplete="name"
              minlength="2"
              required
              :placeholder="tr('Como podemos chamar você?', 'What should we call you?')"
            />
          </label>

          <label v-if="isRegistering">
            <span>{{ tr('Data de nascimento', 'Date of birth') }}</span>
            <input
              :value="form.birthDate"
              name="birthDate"
              type="text"
              inputmode="numeric"
              maxlength="10"
              required
              placeholder="DD/MM/AAAA"
              @input="updateBirthDate"
            />
          </label>

          <label>
            <span>{{ tr('E-mail', 'Email') }}</span>
            <input
              v-model.trim="form.email"
              name="email"
              type="email"
              autocomplete="email"
              required
              placeholder="voce@exemplo.com"
            />
          </label>

          <label>
            <span>{{ tr('Senha', 'Password') }}</span>
            <input
              v-model="form.password"
              name="password"
              type="password"
              :autocomplete="isRegistering ? 'new-password' : 'current-password'"
              minlength="8"
              required
              :placeholder="tr('8 caracteres, maiúscula e símbolo', '8 characters, uppercase and symbol')"
            />
          </label>

          <p v-if="successMessage" class="auth-success" role="status">
            <span aria-hidden="true">✓</span>
            {{ successMessage }}
          </p>

          <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>

          <button class="primary-button auth-submit" type="submit" :disabled="loading">
            <span v-if="loading" class="button-spinner" aria-hidden="true"></span>
            {{
              loading
                ? tr('Aguarde...', 'Please wait...')
                : isRegistering
                  ? tr('Criar minha conta', 'Create my account')
                  : tr('Entrar no painel', 'Open dashboard')
            }}
          </button>
        </form>

        <p class="auth-note">
          <span aria-hidden="true">✦</span>
          {{ tr('Seus dados ficam protegidos no seu banco.', 'Your data stays protected in your database.') }}
        </p>
      </div>
    </section>
  </main>
</template>
