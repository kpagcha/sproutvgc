<script setup lang="ts">
import { t } from '@/i18n'

// The dex's tag for an entry the regulation doesn't have (`src/data/outside.ts`), in its lists' rows: a label alone,
// knowing nothing of the entries, so the dex's shared tables can show it on the rows their views give them.
</script>

<template>
  <span v-tip="t('legality.note')" class="legality-tag">{{ t('legality.notLegal') }}</span>
</template>

<style scoped>
/* Small and quiet after the name, dashed, as the meta's caveat tags (`LegalTag`): the row is muted already. */
.legality-tag {
  flex: none;
  padding: 0 4px;
  font-size: 0.75em;
  font-weight: normal;
  line-height: 1.5;
  color: var(--muted);
  border: 1px dashed currentColor;
  white-space: nowrap;
}
</style>
