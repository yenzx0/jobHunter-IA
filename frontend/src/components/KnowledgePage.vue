<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import {
  ApiError,
  autofillAutomationSettings,
  createKnowledgeDocument,
  getKnowledgeDocument,
  importProfileKnowledge,
  listKnowledgeDocuments,
  queryKnowledge,
  removeKnowledgeDocument,
  updateKnowledgeDocument,
  type KnowledgeDocument,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const documents = ref<KnowledgeDocument[]>([])
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const question = ref('')
const purpose = ref('PROFILE_QUESTION')
const jobDescription = ref('')
const answer = ref('')
const sources = ref<Array<{ chunkId: string; title: string; category: string; confidence: string }>>([])
const form = reactive({ title: '', documentType: 'PROJECT', originalText: '' })
const editingId = ref<string | null>(null)
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en

async function refreshPreferencesFromKnowledge() {
  try {
    await autofillAutomationSettings()
    window.dispatchEvent(new CustomEvent('jobhunter:preferences-autofilled'))
  } catch {
    // O documento continua salvo; o usuário poderá tentar novamente em Preferências.
  }
}

async function load() {
  loading.value = true
  error.value = ''
  try { documents.value = await listKnowledgeDocuments() }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao carregar.', 'Failed to load.') }
  finally { loading.value = false }
}

async function addDocument() {
  saving.value = true
  error.value = ''
  try {
    const payload = {
      title: form.title,
      documentType: form.documentType,
      originalText: form.originalText,
      visibility: 'PROFESSIONAL',
      confidence: 'CONFIRMED',
      allowedUses: ['JOB_ANALYSIS', 'PROFILE_QUESTION', 'APPLICATION_FORM'],
    }
    if (editingId.value) {
      await updateKnowledgeDocument(editingId.value, payload)
    } else {
      await createKnowledgeDocument({ ...payload, sourceType: 'MANUAL' })
    }
    await refreshPreferencesFromKnowledge()
    form.title = ''
    form.originalText = ''
    editingId.value = null
    await load()
  } catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao salvar.', 'Failed to save.') }
  finally { saving.value = false }
}

async function editDocument(id: string) {
  const document = await getKnowledgeDocument(id)
  editingId.value = id
  form.title = document.title
  form.documentType = document.documentType
  form.originalText = document.originalText
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

function cancelEdit() {
  editingId.value = null
  form.title = ''
  form.originalText = ''
}

async function importJson(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  saving.value = true
  try {
    const parsed: unknown = JSON.parse(await file.text())
    const entries = Array.isArray(parsed) ? parsed : [parsed]
    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') throw new Error('invalid')
      const record = entry as Record<string, unknown>
      await createKnowledgeDocument({
        title: String(record.title ?? ''),
        documentType: String(record.documentType ?? 'OTHER'),
        sourceType: 'IMPORT',
        sourceName: file.name,
        originalText: String(record.originalText ?? ''),
        visibility: String(record.visibility ?? 'PROFESSIONAL'),
        confidence: String(record.confidence ?? 'PENDING_CONFIRMATION'),
        allowedUses: Array.isArray(record.allowedUses)
          ? record.allowedUses.map(String)
          : ['PROFILE_QUESTION'],
      })
    }
    await refreshPreferencesFromKnowledge()
    await load()
  } catch {
    error.value = tr('JSON inválido ou incompatível.', 'Invalid or incompatible JSON.')
  } finally {
    saving.value = false
    ;(event.target as HTMLInputElement).value = ''
  }
}

async function importProfile() {
  saving.value = true
  try {
    await importProfileKnowledge()
    await refreshPreferencesFromKnowledge()
    await load()
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Complete seu perfil primeiro.', 'Complete your profile first.') }
  finally { saving.value = false }
}

async function removeDocument(id: string) {
  await removeKnowledgeDocument(id)
  documents.value = documents.value.filter((document) => document.id !== id)
}

async function ask() {
  saving.value = true
  error.value = ''
  answer.value = ''
  try {
    const result = await queryKnowledge({
      query: question.value,
      purpose: purpose.value,
      language: props.locale,
      jobDescription: jobDescription.value || undefined,
    })
    answer.value = result.answer
    sources.value = result.sources
  } catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Não foi possível responder.', 'Could not answer.') }
  finally { saving.value = false }
}

onMounted(load)
</script>

<template>
  <section class="phase-page">
    <div class="page-intro">
      <div><p class="eyebrow">{{ tr('BASE PESSOAL', 'PERSONAL KNOWLEDGE') }}</p><h1>{{ tr('Base de conhecimento', 'Knowledge base') }}</h1>
        <p>{{ tr('Registre apenas fatos profissionais que você confirmou.', 'Store only professional facts you have confirmed.') }}</p></div>
      <div class="page-actions">
        <label class="secondary-button file-button">{{ tr('Importar JSON', 'Import JSON') }}<input type="file" accept="application/json,.json" @change="importJson" /></label>
        <button class="secondary-button" type="button" :disabled="saving" @click="importProfile">{{ tr('Importar meu perfil', 'Import my profile') }}</button>
      </div>
    </div>
    <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
    <div class="phase-grid">
      <form class="content-card management-form" @submit.prevent="addDocument">
        <p class="eyebrow">{{ editingId ? tr('CORRIGIR CONTEÚDO', 'CORRECT CONTENT') : tr('NOVO CONTEÚDO', 'NEW CONTENT') }}</p><h2>{{ editingId ? tr('Editar informação', 'Edit information') : tr('Adicionar informação', 'Add information') }}</h2>
        <label class="form-field"><span>{{ tr('Título', 'Title') }}</span><input v-model.trim="form.title" required minlength="2" maxlength="200" /></label>
        <label class="form-field"><span>{{ tr('Categoria', 'Category') }}</span>
          <select v-model="form.documentType"><option value="PROJECT">{{ tr('Projeto', 'Project') }}</option><option value="EXPERIENCE">{{ tr('Experiência', 'Experience') }}</option><option value="COURSE">{{ tr('Curso', 'Course') }}</option><option value="SKILL">{{ tr('Habilidade', 'Skill') }}</option><option value="OTHER">{{ tr('Outro', 'Other') }}</option></select>
        </label>
        <label class="form-field"><span>{{ tr('Conteúdo confirmado', 'Confirmed content') }}</span><textarea v-model.trim="form.originalText" required minlength="20" maxlength="100000" rows="7"></textarea></label>
        <div class="form-actions"><button v-if="editingId" class="secondary-button" type="button" @click="cancelEdit">{{ tr('Cancelar', 'Cancel') }}</button><button class="primary-button" type="submit" :disabled="saving">{{ tr('Salvar e processar', 'Save and process') }}</button></div>
      </form>
      <article class="content-card management-list">
        <p class="eyebrow">{{ tr('DOCUMENTOS', 'DOCUMENTS') }}</p><h2>{{ documents.length }}</h2>
        <p v-if="loading">{{ tr('Carregando...', 'Loading...') }}</p>
        <div v-for="document in documents" :key="document.id" class="management-item">
          <div><strong>{{ document.title }}</strong><small>{{ document.documentType }} · {{ document._count.chunks }} chunks · {{ document.status }}</small></div>
          <div class="item-actions"><button class="text-button" type="button" @click="editDocument(document.id)">{{ tr('Editar', 'Edit') }}</button><button class="danger-link" type="button" @click="removeDocument(document.id)">{{ tr('Excluir', 'Delete') }}</button></div>
        </div>
        <p v-if="!loading && !documents.length" class="muted-copy">{{ tr('Nenhum documento cadastrado.', 'No documents yet.') }}</p>
      </article>
    </div>
    <form class="content-card rag-question" @submit.prevent="ask">
      <p class="eyebrow">RAG</p><h2>{{ tr('Pergunte sobre seu perfil', 'Ask about your profile') }}</h2>
      <div class="settings-columns"><label class="form-field"><span>{{ tr('Finalidade', 'Purpose') }}</span><select v-model="purpose"><option value="PROFILE_QUESTION">{{ tr('Pergunta sobre o perfil', 'Profile question') }}</option><option value="JOB_ANALYSIS">{{ tr('Análise de vaga', 'Job analysis') }}</option><option value="RESUME_GENERATION">{{ tr('Currículo', 'Resume') }}</option><option value="INTERVIEW_PREPARATION">{{ tr('Entrevista', 'Interview') }}</option></select></label><label class="form-field"><span>{{ tr('Vaga opcional', 'Optional job') }}</span><input v-model.trim="jobDescription" /></label></div>
      <div class="inline-form"><input v-model.trim="question" required minlength="2" :placeholder="tr('Ex.: Quais projetos comprovam Vue?', 'E.g. Which projects demonstrate Vue?')" /><button class="primary-button" :disabled="saving">{{ tr('Perguntar', 'Ask') }}</button></div>
      <p v-if="answer" class="rag-answer">{{ answer }}</p>
      <small v-if="sources.length">{{ tr('Fontes:', 'Sources:') }} {{ sources.map((source) => source.title).join(', ') }}</small>
    </form>
  </section>
</template>
