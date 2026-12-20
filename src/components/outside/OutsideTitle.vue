<script setup lang="ts">
import { t } from '@/i18n'

// A Not legal entry's title on its dex page, `EntryTitle`'s place: its name, and a quiet badge after it saying
// Champions doesn't have it. No favorite star, nor a visit among the recently viewed: nothing outside the dex knows of
// it.
defineProps<{ name: string }>()
</script>

<template>
  <div class="outside-title">
    <h1>{{ name }}</h1>
    <span class="badge">{{ t('legality.notInChampions') }}</span>
  </div>
</template>

<style scoped>
.outside-title {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin-bottom: 8px;
}
.outside-title h1 {
  margin: 0;
}
/* Small and quiet, dashed, as the meta's caveat tags (`LegalTag`). */
.badge {
  padding: 0 5px;
  font-size: 0.8em;
  color: var(--muted);
  white-space: nowrap;
  border: 1px dashed currentColor;
}
</style>
