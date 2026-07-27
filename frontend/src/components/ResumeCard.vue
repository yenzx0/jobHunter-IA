<script setup lang="ts">
import { onMounted, ref } from 'vue'
import {
  ApiError,
  autofillAutomationSettings,
  downloadResume,
  getResume,
  importProfileKnowledge,
  removeResume,
  uploadResume,
  type ResumeMetadata,
} from '@/services/api'

const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const resume = ref<ResumeMetadata | null>(null)
const selectedFile = ref<File | null>(null)
const fileInput = ref<HTMLInputElement | null>(null)
const isLoading = ref(true)
const isUploading = ref(false)
const errorMessage = ref('')

function tr(portuguese: string, english: string) {
  return props.locale === 'pt-BR' ? portuguese : english
}

function formatSize(bytes: number) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`
}

function apiError(error: unknown) {
  return error instanceof ApiError
    ? error.message
    : tr('Não foi possível concluir a operação.', 'Could not complete the operation.')
}

async function loadResume() {
  isLoading.value = true
  try {
    resume.value = await getResume()
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isLoading.value = false
  }
}

function chooseFile() {
  fileInput.value?.click()
}

function selectFile(event: Event) {
  errorMessage.value = ''
  const file = (event.target as HTMLInputElement).files?.[0] ?? null

  if (!file) return
  if (file.type !== 'application/pdf') {
    errorMessage.value = tr('Selecione um arquivo PDF.', 'Select a PDF file.')
    return
  }
  if (file.size > 5 * 1024 * 1024) {
    errorMessage.value = tr('O PDF deve ter no máximo 5 MB.', 'The PDF must be at most 5 MB.')
    return
  }

  selectedFile.value = file
}

async function sendResume() {
  if (!selectedFile.value || isUploading.value) return
  isUploading.value = true
  errorMessage.value = ''

  try {
    resume.value = await uploadResume(selectedFile.value)
    try {
      await autofillAutomationSettings()
      await importProfileKnowledge()
      window.dispatchEvent(new CustomEvent('jobhunter:preferences-autofilled'))
      window.dispatchEvent(new CustomEvent('jobhunter:profile-autofilled'))
    } catch (error) {
      errorMessage.value = tr(
        `Currículo salvo, mas o preenchimento automático falhou: ${apiError(error)}`,
        `Resume saved, but autofill failed: ${apiError(error)}`,
      )
    }
    selectedFile.value = null
    if (fileInput.value) fileInput.value.value = ''
  } catch (error) {
    errorMessage.value = apiError(error)
  } finally {
    isUploading.value = false
  }
}

async function saveDownload() {
  if (!resume.value) return
  try {
    const blob = await downloadResume()
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = resume.value.originalName
    anchor.click()
    URL.revokeObjectURL(url)
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

async function deleteResume() {
  try {
    await removeResume()
    resume.value = null
    selectedFile.value = null
  } catch (error) {
    errorMessage.value = apiError(error)
  }
}

onMounted(loadResume)
</script>

<template>
  <article class="content-card resume-card">
    <div class="section-heading">
      <div>
        <p class="eyebrow">{{ tr('CURRÍCULO', 'RESUME') }}</p>
        <h2>{{ tr('Seu documento profissional', 'Your professional document') }}</h2>
      </div>
      <span class="resume-format">PDF · 5 MB</span>
    </div>

    <div v-if="isLoading" class="resume-loading">
      <span class="loading-spinner" aria-hidden="true"></span>
      {{ tr('Verificando currículo...', 'Checking resume...') }}
    </div>

    <div v-else-if="resume" class="resume-current">
      <span class="resume-file-icon" aria-hidden="true">PDF</span>
      <div>
        <strong>{{ resume.originalName }}</strong>
        <small>{{ formatSize(resume.size) }} · {{ tr('armazenado com segurança', 'stored securely') }}</small>
      </div>
      <button class="secondary-button" type="button" @click="saveDownload">
        {{ tr('Baixar', 'Download') }}
      </button>
      <button class="text-danger-button" type="button" @click="deleteResume">
        {{ tr('Excluir', 'Delete') }}
      </button>
    </div>

    <div v-else class="resume-empty">
      <span aria-hidden="true">↥</span>
      <div>
        <strong>{{ tr('Anexe seu currículo', 'Attach your resume') }}</strong>
        <p>{{ tr('Ele será usado somente nas análises solicitadas por você.', 'It will only be used in analyses you request.') }}</p>
      </div>
    </div>

    <input
      ref="fileInput"
      class="sr-only"
      type="file"
      accept="application/pdf,.pdf"
      @change="selectFile"
    />

    <div class="resume-upload-actions">
      <button class="secondary-button" type="button" @click="chooseFile">
        {{ resume ? tr('Trocar PDF', 'Replace PDF') : tr('Selecionar PDF', 'Select PDF') }}
      </button>
      <span v-if="selectedFile">{{ selectedFile.name }}</span>
      <button
        v-if="selectedFile"
        class="primary-button"
        type="button"
        :disabled="isUploading"
        @click="sendResume"
      >
        {{ isUploading ? tr('Enviando...', 'Uploading...') : tr('Enviar currículo', 'Upload resume') }}
      </button>
    </div>

    <p v-if="errorMessage" class="auth-error" role="alert">{{ errorMessage }}</p>
  </article>
</template>
