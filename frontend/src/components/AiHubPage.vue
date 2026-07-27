<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AiAnalysisPage from '@/components/AiAnalysisPage.vue'
import ApplicationAnswersPage from '@/components/ApplicationAnswersPage.vue'
import AuditPage from '@/components/AuditPage.vue'
import AutomationSettingsPage from '@/components/AutomationSettingsPage.vue'
import AssistedApplicationsPage from '@/components/AssistedApplicationsPage.vue'
import KnowledgePage from '@/components/KnowledgePage.vue'
import VacanciesPage from '@/components/VacanciesPage.vue'

type Locale = 'pt-BR' | 'en'
type AiHubSection =
  | 'overview'
  | 'analysis'
  | 'vacancies'
  | 'knowledge'
  | 'answers'
  | 'audit'
  | 'preferences'
  | 'assisted'

type AiFeature = {
  id: Exclude<AiHubSection, 'overview'>
  icon: string
  title: string
  description: string
  hunterTip: string
}

const props = defineProps<{ locale: Locale }>()
const route = useRoute()
const router = useRouter()
const previewedSection = ref<Exclude<AiHubSection, 'overview'> | null>(null)

const tr = (portuguese: string, english: string) =>
  props.locale === 'pt-BR' ? portuguese : english

const features = computed<AiFeature[]>(() => [
  {
    id: 'assisted',
    icon: '↗',
    title: tr('Candidatura assistida', 'Assisted application'),
    description: tr(
      'Teste busca, preparação, revisão e preenchimento em uma plataforma local segura.',
      'Test search, preparation, review, and form filling on a safe local platform.',
    ),
    hunterTip: tr(
      'Eu preparo o rascunho e seleciono o currículo, mas só continuo depois da sua aprovação.',
      'I prepare the draft and select the resume, but continue only after your approval.',
    ),
  },
  {
    id: 'analysis',
    icon: '✦',
    title: tr('Analisar uma vaga', 'Analyze a job'),
    description: tr(
      'Compare a descrição da vaga com seu perfil, currículo e conhecimentos.',
      'Compare a job description with your profile, resume, and knowledge.',
    ),
    hunterTip: tr(
      'Eu organizo pontos fortes, lacunas e sugestões — você sempre revisa o resultado.',
      'I organize strengths, gaps, and suggestions — you always review the result.',
    ),
  },
  {
    id: 'vacancies',
    icon: '◎',
    title: tr('Vagas analisadas', 'Analyzed jobs'),
    description: tr(
      'Veja scores, recomendações e requisitos das vagas já processadas.',
      'Review scores, recommendations, and requirements from processed jobs.',
    ),
    hunterTip: tr(
      'Aqui você compara oportunidades sem depender apenas da cor ou da porcentagem.',
      'Here you compare opportunities without relying only on color or percentage.',
    ),
  },
  {
    id: 'knowledge',
    icon: '◆',
    title: tr('Base de conhecimento', 'Knowledge base'),
    description: tr(
      'Guarde experiências, cursos, projetos e fatos profissionais confirmados.',
      'Store confirmed experience, courses, projects, and professional facts.',
    ),
    hunterTip: tr(
      'Eu uso somente informações que você cadastrou e confirmou como contexto.',
      'I use only information you added and confirmed as context.',
    ),
  },
  {
    id: 'answers',
    icon: '✓',
    title: tr('Respostas aprovadas', 'Approved answers'),
    description: tr(
      'Salve respostas verdadeiras para perguntas frequentes de recrutamento.',
      'Save truthful answers for common recruiting questions.',
    ),
    hunterTip: tr(
      'Perguntas sensíveis ou desconhecidas continuam exigindo sua resposta manual.',
      'Sensitive or unknown questions still require your manual answer.',
    ),
  },
  {
    id: 'audit',
    icon: '☷',
    title: tr('Auditoria', 'Audit'),
    description: tr(
      'Acompanhe análises, resultados, falhas e ações registradas pelo sistema.',
      'Track analyses, results, failures, and actions recorded by the system.',
    ),
    hunterTip: tr(
      'Este histórico mostra o que aconteceu sem expor chaves ou dados sensíveis.',
      'This history shows what happened without exposing keys or sensitive data.',
    ),
  },
  {
    id: 'preferences',
    icon: '⚙',
    title: tr('Preferências e limites', 'Preferences and limits'),
    description: tr(
      'Defina cargos, locais, modalidades, score mínimo e limites de segurança.',
      'Define roles, locations, work models, minimum score, and safety limits.',
    ),
    hunterTip: tr(
      'Nesta fase, nenhuma candidatura é enviada sem revisão e aprovação humana.',
      'At this stage, no application is submitted without human review and approval.',
    ),
  },
])

const sectionIds = new Set<AiHubSection>([
  'overview',
  'analysis',
  'vacancies',
  'knowledge',
  'answers',
  'audit',
  'preferences',
  'assisted',
])

const activeSection = computed<AiHubSection>(() => {
  const requested = String(route.query.section || 'overview') as AiHubSection
  return sectionIds.has(requested) ? requested : 'overview'
})

const activeFeature = computed(() =>
  features.value.find((feature) => feature.id === activeSection.value),
)
const previewedFeature = computed(() =>
  features.value.find((feature) => feature.id === previewedSection.value),
)

const hunterMessage = computed(() =>
  activeFeature.value?.hunterTip
  ?? previewedFeature.value?.hunterTip
  ?? tr(
    'Posso ajudar? Passe por uma ferramenta e eu vou te explicando o que ela faz.',
    'Can I help? Move through each tool and I will explain what it does.',
  ),
)
const hunterMessageKey = computed(() =>
  activeFeature.value?.id ?? previewedFeature.value?.id ?? 'overview',
)

function sectionLocation(section: AiHubSection) {
  return {
    path: '/central-ia',
    query: section === 'overview' ? {} : { section },
  }
}

function openSection(section: Exclude<AiHubSection, 'overview'>) {
  void router.push(sectionLocation(section))
}

function showOverview() {
  void router.replace(sectionLocation('overview'))
}

function selectFromInput(event: Event) {
  void router.replace(
    sectionLocation((event.target as HTMLSelectElement).value as AiHubSection),
  )
}

function previewFeature(section: Exclude<AiHubSection, 'overview'>) {
  previewedSection.value = section
}

function clearFeaturePreview(section: Exclude<AiHubSection, 'overview'>) {
  if (previewedSection.value === section) previewedSection.value = null
}
</script>

<template>
  <section class="ai-hub-page">
    <header class="ai-hub-hero">
      <div class="ai-hub-copy">
        <p class="eyebrow">{{ tr('TODAS AS FERRAMENTAS EM UM LUGAR', 'ALL TOOLS IN ONE PLACE') }}</p>
        <h1>
          {{
            activeFeature
              ? activeFeature.title
              : tr('Central IA', 'AI Hub')
          }}
        </h1>
        <p>
          {{
            activeFeature
              ? activeFeature.description
              : tr(
                  'O Hunter organiza as ferramentas de inteligência artificial e explica o que cada uma faz.',
                  'Hunter organizes the artificial intelligence tools and explains what each one does.',
                )
          }}
        </p>
      </div>

      <div class="ai-hunter-sky" aria-live="polite">
        <span class="ai-flight-path path-one" aria-hidden="true"></span>
        <span class="ai-flight-path path-two" aria-hidden="true"></span>
        <span class="ai-hunter-spark spark-a" aria-hidden="true">✦</span>
        <span class="ai-hunter-spark spark-b" aria-hidden="true">·</span>
        <div class="ai-hunter-guide">
          <Transition name="hunter-message" mode="out-in">
            <div :key="hunterMessageKey" class="ai-hunter-message">
              <strong>{{ tr('Hunter explica:', 'Hunter explains:') }}</strong>
              <span>{{ hunterMessage }}</span>
            </div>
          </Transition>
          <div class="ai-hunter" aria-hidden="true">
            <span class="ai-hunter-eye"></span>
            <span class="ai-hunter-eye"></span>
            <span class="ai-hunter-smile"></span>
          </div>
        </div>
      </div>
    </header>

    <div v-if="activeSection === 'overview'" class="ai-feature-grid">
      <button
        v-for="(feature, index) in features"
        :key="feature.id"
        class="ai-feature-card"
        :class="{ 'is-previewed': previewedSection === feature.id }"
        type="button"
        :style="{ '--feature-index': index }"
        @mouseenter="previewFeature(feature.id)"
        @mouseleave="clearFeaturePreview(feature.id)"
        @focus="previewFeature(feature.id)"
        @blur="clearFeaturePreview(feature.id)"
        @click="openSection(feature.id)"
      >
        <span class="ai-feature-icon" aria-hidden="true">{{ feature.icon }}</span>
        <span>
          <strong>{{ feature.title }}</strong>
          <small>{{ feature.description }}</small>
        </span>
        <span class="ai-feature-arrow" aria-hidden="true">→</span>
      </button>
    </div>

    <section v-else class="ai-tool-area">
      <div class="ai-tool-toolbar">
        <button
          class="secondary-button ai-hub-back"
          type="button"
          @click="showOverview"
        >
          ← {{ tr('Ver todas', 'View all') }}
        </button>

        <label class="ai-tool-select">
          <span>{{ tr('Trocar ferramenta', 'Switch tool') }}</span>
          <select :value="activeSection" @change="selectFromInput">
            <option
              v-for="feature in features"
              :key="feature.id"
              :value="feature.id"
            >
              {{ feature.title }}
            </option>
          </select>
        </label>

        <span class="ai-provider-badge">
          <i aria-hidden="true"></i>
          Gemini
        </span>
      </div>

      <Transition name="ai-tool" mode="out-in">
        <div :key="activeSection" class="ai-tool-content">
          <AiAnalysisPage v-if="activeSection === 'analysis'" :locale="locale" />
          <AssistedApplicationsPage
            v-else-if="activeSection === 'assisted'"
            :locale="locale"
          />
          <VacanciesPage v-else-if="activeSection === 'vacancies'" :locale="locale" />
          <KnowledgePage v-else-if="activeSection === 'knowledge'" :locale="locale" />
          <ApplicationAnswersPage v-else-if="activeSection === 'answers'" :locale="locale" />
          <AuditPage v-else-if="activeSection === 'audit'" :locale="locale" />
          <AutomationSettingsPage
            v-else-if="activeSection === 'preferences'"
            :locale="locale"
          />
        </div>
      </Transition>
    </section>

    <footer class="ai-hub-safety">
      <span aria-hidden="true">◎</span>
      <p>
        <strong>{{ tr('Você mantém o controle.', 'You stay in control.') }}</strong>
        {{
          tr(
            'As análises são sugestões. Revise informações e ações importantes antes de utilizá-las.',
            'Analyses are suggestions. Review important information and actions before using them.',
          )
        }}
      </p>
    </footer>
  </section>
</template>
