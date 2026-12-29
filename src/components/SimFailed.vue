<script setup lang="ts">
import { t } from '@/i18n'

// Something that went wrong in the battle simulator, said where it'd be: a plain line in red, no box, and what to do about it as
// underlined text at its end.
defineProps<{ text: string; action?: string }>()
const emit = defineEmits<{ again: [] }>()
</script>

<template>
  <p class="sim-failed" role="alert">
    {{ text }} <button type="button" @click="emit('again')">{{ action ?? t('sim.tryAgain') }}</button>
  </p>
</template>

<style scoped>
.sim-failed {
  margin: 0;
  color: var(--bad);
}
button {
  position: relative;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-decoration: underline;
  text-underline-offset: 2px;
  white-space: nowrap;
  background: none;
  border: 0;
  cursor: pointer;
}
/* A finger's room. */
button::after {
  position: absolute;
  inset: -7px -6px;
  content: '';
}
</style>
