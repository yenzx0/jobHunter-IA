<script setup lang="ts">
import AssistedApplicationsPage from '@/components/AssistedApplicationsPage.vue'

defineProps<{ locale: 'pt-BR' | 'en' }>()
</script>

<template>
  <AssistedApplicationsPage :locale="locale" />
</template>
