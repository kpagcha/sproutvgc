<script setup lang="ts">
import { t } from '@/i18n'
import LegalityTag from '@/components/LegalityTag.vue'

// Under a Not legal entry's title on its dex page: what Not legal means for it.
</script>

<template>
  <p class="legality-banner"><LegalityTag /> {{ t('legality.note') }}</p>
</template>

<style scoped>
.legality-banner {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 8px;
  margin: 0;
  padding: 6px 10px;
  color: var(--muted);
  background: var(--panel-alt);
  border: 1px dashed var(--border-strong);
}
</style>
