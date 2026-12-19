<script setup lang="ts">
import { t } from '@/i18n'

// Showdown's text of a Not legal entry, as it is, saying so: ours is written for the regulation's entries alone.
defineProps<{ text: string }>()
</script>

<template>
  <p class="showdown-text">
    {{ text }} <span class="muted source">{{ t('text.fromShowdown') }}</span>
  </p>
</template>

<style scoped>
.source {
  font-size: 0.85em;
  white-space: nowrap;
}
.source::before {
  content: '— ';
}
</style>
