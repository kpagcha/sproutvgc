<script setup lang="ts">
import { Square } from '@lucide/vue'

// A chip that's on or off, any number of them together: a checkbox's square before its label, filled while on (as
// the damage calculator's conditions' chips).
defineProps<{ label: string }>()
const on = defineModel<boolean>({ required: true })
</script>

<template>
  <button type="button" class="check-chip tactile no-lift" :class="{ on }" :aria-pressed="on" @click="on = !on">
    <span class="mark" aria-hidden="true"><Square :size="14" /></span>{{ label }}<slot />
  </button>
</template>

<style scoped>
.check-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 9px 3px 6px;
  font: inherit;
  font-size: 0.875em;
  color: var(--text);
  cursor: pointer;
}
.mark {
  position: relative;
  display: inline-flex;
  flex: none;
  color: var(--muted);
}
.on .mark {
  color: var(--text);
}
/* On, filled inside its outline, a gap between them, as a checkbox's. */
.on .mark::after {
  content: '';
  position: absolute;
  inset: 4px;
  background: currentColor;
}
</style>
