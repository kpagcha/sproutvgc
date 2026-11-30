<script setup lang="ts">
import { computed } from 'vue'
import { periodLabel, selectedSnapshot, standInOf } from '@/data/meta'
import { t } from '@/i18n'

// Over a meta page, while a new regulation has no data of its own yet and the regulation before's stands in for it
// (`standIns` in `meta.ts`): whose numbers these are, in a slim line. Gone with its first month, or once another
// regulation's data is picked, which then is what it says it is.
const parts = computed(() => {
  const s = selectedSnapshot.value
  const base = standInOf(s)
  return s && base
    ? { data: t('meta.standIn', { reg: base.regulation, period: periodLabel(base) }), reg: s.regulation }
    : null
})
</script>

<template>
  <p v-if="parts" class="stand-in" role="note">
    <strong>{{ parts.data }}</strong>
    <span class="muted">{{ t('meta.standInUntil', { reg: parts.reg }) }}</span>
  </p>
</template>

<style scoped>
/* A slim line, a bar of the warning's color at its left: the page's point is under it. */
.stand-in {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 8px;
  margin: 0 0 12px;
  padding: 4px 10px;
  font-size: 0.85em;
  border-left: 4px solid var(--warn);
  background: color-mix(in srgb, var(--warn) 7%, transparent);
}
</style>
