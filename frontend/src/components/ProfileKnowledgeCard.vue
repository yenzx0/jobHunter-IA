<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  ApiError,
  autofillAutomationSettings,
  createKnowledgeDocument,
  importProfileKnowledge,
  listKnowledgeDocuments,
  removeKnowledgeDocument,
  uploadKnowledgePdf,
  type KnowledgeDocument,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const documents = ref<KnowledgeDocument[]>([])
const jsonInput = ref<HTMLInputElement | null>(null)
const pdfInput = ref<HTMLInputElement | null>(null)
const isLoading = ref(true)
const isProcessing = ref(false)
const message = ref('')
const error = ref('')

const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en

function errorMessage(cause: unknown) {
  return cause instanceof ApiError
    ? cause.message
    : tr('Não foi possível processar o documento.', 'Could not process the document.')
}

async function loadDocuments() {
  isLoading.value = true
  try {
    documents.value = await listKnowledgeDocuments()
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isLoading.value = false
  }
}

async function refreshPreferences(throwOnError = false) {
  try {
    await autofillAutomationSettings()
    window.dispatchEvent(new CustomEvent('jobhunter:preferences-autofilled'))
    window.dispatchEvent(new CustomEvent('jobhunter:profile-autofilled'))
    return true
  } catch (cause) {
    if (throwOnError) throw cause
    return false
  }
}

async function syncProfileKnowledgeSilently() {
  try {
    await importProfileKnowledge()
  } catch {
    // O documento e o preenchimento permanecem válidos mesmo sem um perfil importável.
  }
}

function chooseJson() {
  jsonInput.value?.click()
}

function choosePdf() {
  pdfInput.value?.click()
}

async function importJson(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || isProcessing.value) return
  isProcessing.value = true
  error.value = ''
  message.value = ''

  try {
    const parsed: unknown = JSON.parse(await file.text())
    const entries = Array.isArray(parsed) ? parsed : [parsed]

    for (const entry of entries) {
      if (!entry || typeof entry !== 'object') throw new Error('INVALID_JSON')
      const record = entry as Record<string, unknown>
      const content = typeof record.originalText === 'string'
        ? record.originalText
        : typeof record.content === 'string'
          ? record.content
          : JSON.stringify(record, null, 2)
      const supportedDocumentTypes = new Set([
        'RESUME',
        'PROFESSIONAL_PROFILE',
        'EXPERIENCE',
        'EDUCATION',
        'COURSE',
        'CERTIFICATION',
        'PROJECT',
        'SKILL',
        'CAREER_PREFERENCE',
        'INTERVIEW_ANSWER',
        'PERSONAL_CONTEXT',
        'OTHER',
      ])
      const requestedType = String(record.documentType ?? 'OTHER')
      await createKnowledgeDocument({
        title: String(record.title ?? file.name.replace(/\.json$/i, '')),
        documentType: supportedDocumentTypes.has(requestedType) ? requestedType : 'OTHER',
        sourceType: 'IMPORT',
        sourceName: file.name,
        originalText: content,
        visibility: String(record.visibility ?? 'PROFESSIONAL'),
        confidence: String(record.confidence ?? 'PENDING_CONFIRMATION'),
        allowedUses: Array.isArray(record.allowedUses)
          ? record.allowedUses.map(String)
          : ['JOB_ANALYSIS', 'PROFILE_QUESTION', 'APPLICATION_FORM'],
      })
    }

    await loadDocuments()
    try {
      await refreshPreferences(true)
      await syncProfileKnowledgeSilently()
      message.value = tr(
        'JSON adicionado ao RAG e perfil preenchido automaticamente.',
        'JSON added to RAG and profile filled automatically.',
      )
    } catch (cause) {
      message.value = tr('JSON adicionado ao RAG.', 'JSON added to RAG.')
      error.value = tr(
        `O preenchimento automático falhou: ${errorMessage(cause)}`,
        `Autofill failed: ${errorMessage(cause)}`,
      )
    }
  } catch (cause) {
    error.value = cause instanceof SyntaxError
      ? tr('O arquivo JSON não é válido.', 'The JSON file is invalid.')
      : errorMessage(cause)
  } finally {
    isProcessing.value = false
    input.value = ''
  }
}

async function importPdf(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file || isProcessing.value) return
  if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) {
    error.value = tr('Selecione um arquivo PDF.', 'Select a PDF file.')
    input.value = ''
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    error.value = tr('O PDF deve ter no máximo 5 MB.', 'The PDF must be at most 5 MB.')
    input.value = ''
    return
  }

  isProcessing.value = true
  error.value = ''
  message.value = ''
  try {
    await uploadKnowledgePdf(file)
    await loadDocuments()
    try {
      await refreshPreferences(true)
      await syncProfileKnowledgeSilently()
      message.value = tr(
        'PDF adicionado ao RAG e perfil preenchido automaticamente.',
        'PDF added to RAG and profile filled automatically.',
      )
    } catch (cause) {
      message.value = tr('PDF adicionado ao RAG.', 'PDF added to RAG.')
      error.value = tr(
        `O preenchimento automático falhou: ${errorMessage(cause)}`,
        `Autofill failed: ${errorMessage(cause)}`,
      )
    }
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isProcessing.value = false
    input.value = ''
  }
}

async function importProfile() {
  if (isProcessing.value) return
  isProcessing.value = true
  error.value = ''
  message.value = ''
  try {
    await refreshPreferences(true)
    await importProfileKnowledge()
    await loadDocuments()
    message.value = tr(
      'Currículo, RAG e perfil foram analisados e sincronizados.',
      'Resume, RAG, and profile were analyzed and synced.',
    )
  } catch (cause) {
    error.value = errorMessage(cause)
  } finally {
    isProcessing.value = false
  }
}

async function removeDocument(id: string) {
  try {
    await removeKnowledgeDocument(id)
    documents.value = documents.value.filter((document) => document.id !== id)
  } catch (cause) {
    error.value = errorMessage(cause)
  }
}

onMounted(loadDocuments)
</script>

<template>
  <article class="content-card profile-knowledge-card">
    <div class="profile-knowledge-heading">
      <div>
        <p class="eyebrow">{{ tr('DADOS PARA A IA', 'DATA FOR AI') }}</p>
        <h2>{{ tr('Sua base pessoal de conhecimento', 'Your personal knowledge base') }}</h2>
        <p>
          {{
            tr(
              'Adicione documentos sobre sua formação, cursos, projetos e experiências. O Hunter organiza tudo para o RAG.',
              'Add documents about your education, courses, projects, and experience. Hunter organizes everything for RAG.',
            )
          }}
        </p>
      </div>
      <span class="knowledge-count">{{ documents.length }}</span>
    </div>

    <div class="knowledge-import-actions">
      <input ref="jsonInput" type="file" accept=".json,application/json" hidden @change="importJson" />
      <input ref="pdfInput" type="file" accept=".pdf,application/pdf" hidden @change="importPdf" />
      <button class="primary-button" type="button" :disabled="isProcessing" @click="choosePdf">
        {{ isProcessing ? tr('Processando...', 'Processing...') : tr('Adicionar PDF ao RAG', 'Add PDF to RAG') }}
      </button>
      <button class="secondary-button" type="button" :disabled="isProcessing" @click="chooseJson">
        {{ tr('Importar JSON', 'Import JSON') }}
      </button>
      <button class="secondary-button" type="button" :disabled="isProcessing" @click="importProfile">
        {{ tr('Analisar e sincronizar perfil', 'Analyze and sync profile') }}
      </button>
    </div>

    <p class="knowledge-safety">
      {{
        tr(
          'PDFs extraídos ficam pendentes de confirmação. A IA nunca deve inventar informações sobre você.',
          'Extracted PDFs remain pending confirmation. AI must never invent information about you.',
        )
      }}
    </p>

    <p v-if="message" class="saved-label">{{ message }}</p>
    <p v-if="error" class="form-error" role="alert">{{ error }}</p>

    <div v-if="isLoading" class="profile-knowledge-empty">
      {{ tr('Carregando seus documentos...', 'Loading your documents...') }}
    </div>
    <div v-else-if="documents.length" class="profile-knowledge-list">
      <div v-for="document in documents" :key="document.id" class="profile-knowledge-item">
        <span class="knowledge-file-icon" aria-hidden="true">◆</span>
        <span>
          <strong>{{ document.title }}</strong>
          <small>
            {{ document.documentType }} ·
            {{ document.status === 'READY' ? tr('processado', 'processed') : document.status }}
          </small>
        </span>
        <button type="button" :aria-label="tr('Excluir documento', 'Delete document')" @click="removeDocument(document.id)">×</button>
      </div>
    </div>
    <div v-else class="profile-knowledge-empty">
      {{ tr('Nenhum documento no RAG ainda.', 'No RAG documents yet.') }}
    </div>
  </article>
</template>

<style scoped>
.profile-knowledge-card {
  grid-column: 1 / -1;
  padding: 28px;
}

.profile-knowledge-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 20px;
}

.profile-knowledge-heading h2,
.profile-knowledge-heading p {
  margin-top: 0;
}

.profile-knowledge-heading > div > p:last-child {
  max-width: 720px;
  color: var(--muted);
  line-height: 1.6;
}

.knowledge-count {
  min-width: 38px;
  height: 38px;
  display: grid;
  place-items: center;
  border-radius: 14px;
  color: var(--purple-700);
  background: var(--lavender);
  font-weight: 800;
}

.knowledge-import-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 20px 0 14px;
}

.knowledge-safety {
  padding: 12px 14px;
  border: 1px solid var(--line);
  border-radius: 13px;
  color: var(--muted);
  background: var(--lavender);
  font-size: 12px;
}

.profile-knowledge-list {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin-top: 18px;
}

.profile-knowledge-item {
  min-width: 0;
  padding: 13px;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 11px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--input-bg);
}

.profile-knowledge-item > span:nth-child(2) {
  min-width: 0;
  display: grid;
  gap: 4px;
}

.profile-knowledge-item strong,
.profile-knowledge-item small {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.profile-knowledge-item small {
  color: var(--muted);
}

.profile-knowledge-item button {
  border: 0;
  color: var(--muted);
  background: transparent;
  cursor: pointer;
  font-size: 20px;
}

.knowledge-file-icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 11px;
  color: var(--purple-700);
  background: var(--lavender);
}

.profile-knowledge-empty {
  margin-top: 16px;
  padding: 22px;
  border: 1px dashed var(--line);
  border-radius: 14px;
  color: var(--muted);
  text-align: center;
}

@media (max-width: 720px) {
  .profile-knowledge-card {
    padding: 20px;
  }

  .profile-knowledge-list {
    grid-template-columns: 1fr;
  }

  .knowledge-import-actions {
    display: grid;
  }
}
</style>
