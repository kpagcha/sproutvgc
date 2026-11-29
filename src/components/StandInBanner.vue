<script setup lang="ts">
import { computed } from 'vue'
import { Hourglass } from '@lucide/vue'
import { periodLabel, selectedSnapshot, standInOf } from '@/data/meta'
import { t } from '@/i18n'

// Over a meta page, while a new regulation has no data of its own yet and the regulation before's stands in for it
// (`standIns` in `meta.ts`): what the numbers are, in one line. Gone with its first month, or once another regulation's
// data is picked, which then is what it says it is.
const text = computed(() => {
  const s = selectedSnapshot.value
  const base = standInOf(s)
  return s && base
    ? t('meta.standInBanner', { reg: s.regulation, before: base.regulation, period: periodLabel(base) })
    : null
})
</script>

<template>
  <p v-if="text" class="stand-in" role="note">
    <Hourglass :size="16" class="icon" aria-hidden="true" />
    <span>{{ text }}</span>
  </p>
</template>

<style scoped>
/* A soft warning's box, as wide as the page, quiet: the page's point is under it. */
.stand-in {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  margin: 0 0 12px;
  padding: 8px 12px;
  font-size: 0.9em;
  border: 1px dashed var(--warn);
  background: color-mix(in srgb, var(--warn) 8%, transparent);
}
.icon {
  flex: none;
  margin-top: 2px;
  color: var(--warn);
}
</style>
