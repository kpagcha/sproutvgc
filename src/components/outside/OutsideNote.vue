<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { Generation } from '@/data/outside'

// On a Not legal entry's Champions page, above its panels: that Champions doesn't have it, and for a Pokémon, the last
// games that had it (`games`). Quiet: a small card as wide as its text, outlined in dashes, muted, as the caveat tags
// (`LegalTag`) and the Not legal badge it replaces; the lead in the text's color.
const props = defineProps<{ games?: Generation }>()
const last = computed(
  () => props.games && t('legality.lastIn', { n: props.games, games: t(`gen.games.${props.games}`) }),
)
</script>

<template>
  <p class="outside-note" role="note">
    <b>{{ t('legality.notInChampions') }}</b
    ><template v-if="last">{{ ` · ${last}` }}</template>
  </p>
</template>

<style scoped>
.outside-note {
  width: fit-content;
  margin: 0 0 12px;
  padding: 3px 10px;
  font-size: 0.9em;
  color: var(--muted);
  border: 1px dashed currentColor;
}
.outside-note b {
  color: var(--text);
}
</style>
