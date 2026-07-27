<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue'
import { useRouter } from 'vue-router'

type Locale = 'pt-BR' | 'en'
type TourStep = {
  route: string
  target: string
  icon: string
  title: string
  description: string
  tip: string
}

const props = defineProps<{
  open: boolean
  locale: Locale
}>()

const emit = defineEmits<{
  close: []
}>()

const router = useRouter()
const currentStep = ref(0)
const dialog = ref<HTMLElement | null>(null)
const targetStyle = ref<Record<string, string>>({})
const cardStyle = ref<Record<string, string>>({})
let delayedPositionUpdate: number | undefined

const tr = (portuguese: string, english: string) =>
  props.locale === 'pt-BR' ? portuguese : english

const steps = computed<TourStep[]>(() => [
  {
    route: '/',
    target: 'overview',
    icon: '⌂',
    title: tr('Visão geral', 'Overview'),
    description: tr(
      'Seu resumo de candidaturas, entrevistas e próximos passos.',
      'Your summary of applications, interviews and next steps.',
    ),
    tip: tr('Comece o dia conferindo seus números.', 'Start your day by checking your numbers.'),
  },
  {
    route: '/candidaturas',
    target: 'applications',
    icon: '▣',
    title: tr('Candidaturas', 'Applications'),
    description: tr(
      'Cadastre oportunidades e acompanhe cada etapa do processo.',
      'Add opportunities and track every stage of the process.',
    ),
    tip: tr('Use busca, filtros e o menu de ações.', 'Use search, filters and the actions menu.'),
  },
  {
    route: '/vagas-salvas',
    target: 'saved-jobs',
    icon: '☆',
    title: tr('Vagas salvas', 'Saved jobs'),
    description: tr(
      'Separe vagas interessantes para analisar com calma.',
      'Set interesting jobs aside to review carefully.',
    ),
    tip: tr('Mude o status quando decidir avançar.', 'Change the status when you decide to move forward.'),
  },
  {
    route: '/central-ia',
    target: 'ai-hub',
    icon: '✦',
    title: tr('Central IA', 'AI Hub'),
    description: tr(
      'Análises, vagas, conhecimento, currículos, respostas, auditoria e preferências ficam juntas.',
      'Analysis, jobs, knowledge, resumes, answers, audit, and preferences live together.',
    ),
    tip: tr(
      'O Hunter explica cada ferramenta dentro da própria Central IA.',
      'Hunter explains each tool inside the AI Hub.',
    ),
  },
  {
    route: '/perfil',
    target: 'profile',
    icon: '♙',
    title: tr('Meu perfil', 'My profile'),
    description: tr(
      'Atualize seus dados pessoais e profissionais.',
      'Keep your personal and professional details up to date.',
    ),
    tip: tr('Um perfil completo melhora as análises.', 'A complete profile improves analyses.'),
  },
])

const step = computed(() => steps.value[currentStep.value] ?? steps.value[0]!)
const isLastStep = computed(() => currentStep.value === steps.value.length - 1)

function measureTarget() {
  window.clearTimeout(delayedPositionUpdate)
  const element = document.querySelector<HTMLElement>(
    `[data-tour="${step.value.target}"]`,
  )

  if (!element || window.innerWidth <= 900) {
    targetStyle.value = {}
    cardStyle.value = {}
    return
  }

  const rect = element.getBoundingClientRect()
  if (!rect.width || !rect.height) {
    targetStyle.value = {}
    cardStyle.value = {}
    return
  }

  const padding = 7
  targetStyle.value = {
    top: `${rect.top - padding}px`,
    left: `${rect.left - padding}px`,
    width: `${rect.width + padding * 2}px`,
    height: `${rect.height + padding * 2}px`,
  }

  const cardWidth = 360
  const cardHeight = 300
  const gap = 18
  const preferredLeft = rect.right + gap
  const left = preferredLeft + cardWidth < window.innerWidth - 16
    ? preferredLeft
    : Math.max(16, rect.left - cardWidth - gap)
  const top = Math.max(
    16,
    Math.min(
      rect.top + rect.height / 2 - cardHeight / 2,
      window.innerHeight - cardHeight - 16,
    ),
  )

  cardStyle.value = {
    top: `${top}px`,
    left: `${left}px`,
    right: 'auto',
    bottom: 'auto',
  }
}

function revealTarget() {
  const element = document.querySelector<HTMLElement>(
    `[data-tour="${step.value.target}"]`,
  )
  if (element && typeof element.scrollIntoView === 'function') {
    element.scrollIntoView({ behavior: 'smooth', block: 'center' })
  }
  measureTarget()
  delayedPositionUpdate = window.setTimeout(measureTarget, 320)
}

async function showStep(index: number) {
  currentStep.value = Math.max(0, Math.min(index, steps.value.length - 1))
  await router.push(step.value.route)
  await nextTick()
  revealTarget()
  dialog.value?.focus()
}

function next() {
  if (isLastStep.value) {
    emit('close')
    return
  }
  void showStep(currentStep.value + 1)
}

function previous() {
  if (currentStep.value > 0) void showStep(currentStep.value - 1)
}

function handleKeydown(event: KeyboardEvent) {
  if (!props.open) return
  if (event.key === 'Escape') emit('close')
  if (event.key === 'ArrowRight') next()
  if (event.key === 'ArrowLeft') previous()
}

watch(
  () => props.open,
  (open) => {
    if (open) void showStep(0)
  },
  { immediate: true },
)

onMounted(() => {
  window.addEventListener('keydown', handleKeydown)
  window.addEventListener('resize', measureTarget)
  window.addEventListener('scroll', measureTarget, true)
})

onBeforeUnmount(() => {
  window.clearTimeout(delayedPositionUpdate)
  window.removeEventListener('keydown', handleKeydown)
  window.removeEventListener('resize', measureTarget)
  window.removeEventListener('scroll', measureTarget, true)
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="tour-overlay tour-overlay-compact">
      <div
        v-if="Object.keys(targetStyle).length"
        class="tour-spotlight"
        :style="targetStyle"
        aria-hidden="true"
      ></div>

      <section
        ref="dialog"
        class="site-tour site-tour-compact"
        :style="cardStyle"
        role="dialog"
        aria-modal="true"
        aria-labelledby="site-tour-title"
        tabindex="-1"
      >
        <div class="tour-ghost" aria-hidden="true">
          <span class="tour-ghost-eye"></span>
          <span class="tour-ghost-eye"></span>
        </div>

        <button
          class="tour-close"
          type="button"
          :aria-label="tr('Fechar tutorial', 'Close tutorial')"
          @click="emit('close')"
        >
          ×
        </button>

        <Transition name="tour-step" mode="out-in">
          <div :key="step.target" class="tour-step-content">
            <div class="tour-step-heading">
              <span class="tour-icon" aria-hidden="true">{{ step.icon }}</span>
              <div>
                <small>
                  {{ tr('CONHECENDO O SITE', 'GETTING TO KNOW THE SITE') }}
                  · {{ currentStep + 1 }}/{{ steps.length }}
                </small>
                <h2 id="site-tour-title">{{ step.title }}</h2>
              </div>
            </div>

            <p class="tour-description">{{ step.description }}</p>
            <p class="tour-tip"><span aria-hidden="true">✦</span> {{ step.tip }}</p>
          </div>
        </Transition>

        <div class="tour-dots" :aria-label="tr('Progresso do tutorial', 'Tutorial progress')">
          <button
            v-for="(_tourStep, index) in steps"
            :key="index"
            type="button"
            :class="{ active: index === currentStep, visited: index < currentStep }"
            :aria-label="tr(`Ir para o passo ${index + 1}`, `Go to step ${index + 1}`)"
            @click="showStep(index)"
          ></button>
        </div>

        <div class="tour-actions">
          <button
            class="tour-back"
            type="button"
            :disabled="currentStep === 0"
            @click="previous"
          >
            ← {{ tr('Voltar', 'Back') }}
          </button>
          <button class="tour-next" type="button" @click="next">
            {{ isLastStep ? tr('Concluir', 'Finish') : tr('Próxima', 'Next') }} →
          </button>
        </div>
      </section>
    </div>
  </Teleport>
</template>
