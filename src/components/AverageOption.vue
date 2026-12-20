<script setup lang="ts">
import { t } from '@/i18n'

// A part of a set left to the average of its common builds, where it can be (the damage calculator's average build):
// after a rule with "or, if unknown", a placeholder drawn as the moves' Leave empty ("— Average —"), a line saying
// what it's from under it, outside its box; on or off alike, what's averaged said where its part is shown. Its nature's step's and its stat points' alike.
defineProps<{ on: boolean }>()
const emit = defineEmits<{ pick: [] }>()
</script>

<template>
  <div class="average-option">
    <p class="or muted">{{ t('calc.sets.orUnknown') }}</p>
    <div class="choice">
      <button type="button" class="none-pick" :aria-pressed="on" @click="emit('pick')">
        — {{ t('calc.sets.average') }} —
      </button>
      <p class="hint muted">{{ t('calc.sets.fromCommon') }}</p>
    </div>
  </div>
</template>

<style scoped>
.average-option {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* A rule each side of its words, as the steps' other ways have them. */
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
.choice {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
/* The moves' Leave empty exactly (`MoveTable`'s `.none-pick`): a dashed box, muted, its whole width the button,
   outlined in the text's color when pointed at; the same while on, as the step's own label says so. */
.none-pick {
  display: block;
  width: 100%;
  padding: 3px 8px;
  font: inherit;
  font-size: 0.875em;
  color: var(--muted);
  text-align: left;
  background: none;
  border: 1px dashed var(--border-strong);
  cursor: pointer;
}
.none-pick:hover,
.none-pick:focus-visible {
  color: var(--text);
  border-color: var(--text);
}
/* What it's from, under it, outside its box. */
.hint {
  margin: 0;
  font-size: 0.8em;
}
</style>
