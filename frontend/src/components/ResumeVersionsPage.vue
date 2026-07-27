<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import ResumeCard from './ResumeCard.vue'
import { ApiError, createResumeVersion, listResumeVersions, removeResumeVersion, updateResumeVersion, type ResumeVersion } from '@/services/api'
const props = defineProps<{ locale: 'pt-BR' | 'en' }>()
const tr = (pt: string, en: string) => props.locale === 'pt-BR' ? pt : en
const versions = ref<ResumeVersion[]>([])
const error = ref('')
const form = reactive({ name: '', targetRole: '', summary: '', isDefault: false })
async function load() { try { versions.value = await listResumeVersions() } catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao carregar.', 'Failed to load.') } }
async function add() { try { await createResumeVersion({ name: form.name, targetRole: form.targetRole, language: props.locale, structuredContent: { summary: form.summary }, isDefault: form.isDefault }); Object.assign(form, { name: '', targetRole: '', summary: '', isDefault: false }); await load() } catch (cause) { error.value = cause instanceof ApiError ? cause.message : tr('Falha ao salvar.', 'Failed to save.') } }
async function remove(id: string) { await removeResumeVersion(id); versions.value = versions.value.filter((item) => item.id !== id) }
async function setDefault(id: string) { await updateResumeVersion(id, { isDefault: true }); await load() }
onMounted(load)
</script>
<template>
  <section class="phase-page">
    <div class="page-intro"><div><p class="eyebrow">{{ tr('CURRÍCULOS', 'RESUMES') }}</p><h1>{{ tr('Currículo e versões', 'Resume and versions') }}</h1><p>{{ tr('Mantenha o PDF principal e versões estruturadas por objetivo.', 'Keep your main PDF and structured versions by goal.') }}</p></div></div>
    <p v-if="error" class="auth-error">{{ error }}</p>
    <div class="phase-grid"><ResumeCard :locale="locale" />
      <form class="content-card management-form" @submit.prevent="add">
        <h2>{{ tr('Nova versão', 'New version') }}</h2>
        <label class="form-field"><span>{{ tr('Nome da versão', 'Version name') }}</span><input v-model.trim="form.name" required /></label>
        <label class="form-field"><span>{{ tr('Cargo-alvo', 'Target role') }}</span><input v-model.trim="form.targetRole" /></label>
        <label class="form-field"><span>{{ tr('Resumo estruturado', 'Structured summary') }}</span><textarea v-model.trim="form.summary" required rows="6"></textarea></label>
        <label class="check-row"><input v-model="form.isDefault" type="checkbox" /> {{ tr('Usar como padrão', 'Use as default') }}</label>
        <button class="primary-button">{{ tr('Criar versão', 'Create version') }}</button>
      </form>
    </div>
    <article class="content-card management-list">
      <div v-for="version in versions" :key="version.id" class="management-item"><div><strong>{{ version.name }} · v{{ version.version }}</strong><small>{{ version.targetRole || tr('Sem cargo-alvo', 'No target role') }} · {{ version.language }} <b v-if="version.isDefault">· {{ tr('padrão', 'default') }}</b></small></div><div class="item-actions"><button v-if="!version.isDefault" class="text-button" type="button" @click="setDefault(version.id)">{{ tr('Definir padrão', 'Set default') }}</button><button class="danger-link" type="button" @click="remove(version.id)">{{ tr('Excluir', 'Delete') }}</button></div></div>
      <p v-if="!versions.length" class="muted-copy">{{ tr('Nenhuma versão estruturada.', 'No structured versions.') }}</p>
    </article>
  </section>
</template>
