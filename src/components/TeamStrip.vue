<script setup lang="ts">
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { BROUGHT } from '@/lib/team'
import BroughtIcons from '@/components/BroughtIcons.vue'

// The team builder's team as a strip at the end of its row of section links, stuck to the top: its Pokémon as icons, the
// four brought to a battle picked there (`BroughtIcons`), every panel under it following. None picked, it's the whole
// team, and says so. Before them how many are, not on phones, where there's no room.
defineProps<{ slots: readonly { slot: number; id: PokemonId }[] }>()
/** The slots brought; none for the whole team. */
const brought = defineModel<readonly number[]>({ required: true })
</script>

<template>
  <div class="strip">
    <span class="strip-label muted" aria-live="polite">{{
      brought.length
        ? t('builder.bring.count', { n: brought.length, of: BROUGHT })
        : t('builder.bring.all', { n: slots.length })
    }}</span>
    <BroughtIcons v-model="brought" class="strip-mons" :slots />
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9em;
}
.strip-mons {
  box-shadow: var(--hard-xs);
}
.strip-label {
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* On phones, across its row. */
@media (max-width: 720px) {
  .strip,
  .strip-mons {
    flex: 1;
    min-width: 0;
  }
  .strip-label {
    display: none;
  }
  .strip-mons > :deep(.mon) {
    flex: 1;
    min-width: 0;
    padding: 4px 0 2px;
    overflow: hidden;
  }
}
</style>
