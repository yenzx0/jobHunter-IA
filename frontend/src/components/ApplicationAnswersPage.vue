<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { ApiError, createApplicationAnswer, listApplicationAnswers, removeApplicationAnswer, updateApplicationAnswer, type ApplicationAnswer } from '@/services/api'
const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const answers = ref<ApplicationAnswer[]>([])
const error = ref('')
const saving = ref(false)
const editingId = ref<string | null>(null)
const form = reactive({ originalQuestion: '', answerType: 'TEXT', answerValue: '', category: 'GENERAL', confidence: 'CONFIRMED', sensitive: false, allowedAutoSubmit: false, active: true })
async function load() { try { answers.value = await listApplicationAnswers() } catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao carregar.', 'Failed to load.') } }
async function add() {
  saving.value = true
  try {
    if (editingId.value) await updateApplicationAnswer(editingId.value, form)
    else await createApplicationAnswer(form)
    resetForm()
    await load()
  }
  catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao salvar.', 'Failed to save.') }
  finally { saving.value = false }
}
function edit(item: ApplicationAnswer) {
  editingId.value = item.id
  Object.assign(form, {
    originalQuestion: item.originalQuestion,
    answerType: item.answerType,
    answerValue: item.answerValue,
    category: item.category,
    confidence: item.confidence,
    sensitive: item.sensitive,
    allowedAutoSubmit: item.allowedAutoSubmit,
    active: item.active,
  })
}
function resetForm() {
  editingId.value = null
  Object.assign(form, { originalQuestion: '', answerType: 'TEXT', answerValue: '', category: 'GENERAL', confidence: 'CONFIRMED', sensitive: false, allowedAutoSubmit: false, active: true })
}
async function remove(id: string) { await removeApplicationAnswer(id); answers.value = answers.value.filter((item) => item.id !== id) }
onMounted(load)
</script>
<template>
  <section class="phase-page">
    <div class="page-intro"><div><p class="eyebrow">{{ tr('REVISÃO HUMANA', 'HUMAN REVIEW') }}</p><h1>{{ tr('Respostas de candidatura', 'Application answers') }}</h1><p>{{ tr('Guarde respostas verdadeiras para reutilizar com segurança.', 'Save truthful answers for safe reuse.') }}</p></div></div>
    <p v-if="error" class="auth-error">{{ error }}</p>
    <div class="phase-grid">
      <form class="content-card management-form" @submit.prevent="add">
        <label class="form-field"><span>{{ tr('Pergunta', 'Question') }}</span><textarea v-model.trim="form.originalQuestion" required rows="3"></textarea></label>
        <label class="form-field"><span>{{ tr('Resposta aprovada', 'Approved answer') }}</span><textarea v-model.trim="form.answerValue" required rows="5"></textarea></label>
        <label class="form-field"><span>{{ tr('Tipo', 'Type') }}</span><select v-model="form.answerType"><option value="TEXT">{{ tr('Texto', 'Text') }}</option><option value="BOOLEAN">{{ tr('Sim/não', 'Yes/no') }}</option><option value="NUMBER">{{ tr('Número', 'Number') }}</option><option value="DATE">{{ tr('Data', 'Date') }}</option><option value="SELECT">{{ tr('Seleção', 'Select') }}</option></select></label>
        <label class="form-field"><span>{{ tr('Categoria', 'Category') }}</span><input v-model.trim="form.category" maxlength="40" /></label>
        <label class="form-field"><span>{{ tr('Confiança', 'Confidence') }}</span><select v-model="form.confidence"><option value="CONFIRMED">{{ tr('Confirmada', 'Confirmed') }}</option><option value="INFERRED">{{ tr('Inferida', 'Inferred') }}</option><option value="PENDING_CONFIRMATION">{{ tr('Aguardando confirmação', 'Pending confirmation') }}</option></select></label>
        <label class="check-row"><input v-model="form.active" type="checkbox" /> {{ tr('Resposta ativa', 'Active answer') }}</label>
        <label class="check-row"><input v-model="form.sensitive" type="checkbox" /> {{ tr('Resposta sensível', 'Sensitive answer') }}</label>
        <label class="check-row"><input v-model="form.allowedAutoSubmit" type="checkbox" /> {{ tr('Permitir reutilização automática futura', 'Allow future automatic reuse') }}</label>
        <small>{{ tr('Respostas sensíveis ou não confirmadas nunca são autorizadas automaticamente.', 'Sensitive or unconfirmed answers are never automatically authorized.') }}</small>
        <div class="form-actions"><button v-if="editingId" class="secondary-button" type="button" @click="resetForm">{{ tr('Cancelar', 'Cancel') }}</button><button class="primary-button" :disabled="saving">{{ tr('Salvar resposta', 'Save answer') }}</button></div>
      </form>
      <article class="content-card management-list">
        <div v-for="answerItem in answers" :key="answerItem.id" class="management-item stacked">
          <div><strong>{{ answerItem.originalQuestion }}</strong><p>{{ answerItem.answerValue }}</p><small>{{ answerItem.category }} · {{ answerItem.confidence }} · {{ answerItem.allowedAutoSubmit ? tr('reutilização permitida', 'reuse allowed') : tr('exige revisão', 'review required') }}</small></div>
          <div class="item-actions"><button class="text-button" type="button" @click="edit(answerItem)">{{ tr('Editar', 'Edit') }}</button><button class="danger-link" type="button" @click="remove(answerItem.id)">{{ tr('Excluir', 'Delete') }}</button></div>
        </div>
        <p v-if="!answers.length" class="muted-copy">{{ tr('Nenhuma resposta cadastrada.', 'No answers yet.') }}</p>
      </article>
    </div>
  </section>
</template>
