<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { t } from '@/i18n'
import { plainName } from '@/lib/sim/words'
import type { BattleView, MonRef } from '@/lib/sim/types'
import PokemonIcon from '@/components/PokemonIcon'

// A Pokémon of the battle by its icon and name, on a wash of its side's color, so whose it is needn't be written; it's
// read out. `bare`, its icon alone.
const props = defineProps<{ view: BattleView; mon: MonRef; bare?: boolean }>()
const species = computed(() => {
  const id = props.view.mons.find((m) => m.ref === props.mon)?.species
  return id && id in POKEMON ? (id as PokemonId) : null
})
</script>

<template>
  <span class="sim-name" :class="[mon.slice(0, 2), { bare }]"
    ><PokemonIcon v-if="species" :id="species" :scale="0.6" /><span v-if="mon.startsWith('p2')" class="sr-only">{{
      t('sim.opposingShort')
    }}</span
    ><span :class="{ 'sr-only': bare }">{{ plainName(view, mon) }}</span></span
  >
</template>

<style scoped>
.sim-name {
  --side: var(--accent);
  display: inline-flex;
  align-items: baseline;
  gap: 2px;
  padding-right: 5px;
  line-height: 20px;
  max-width: 100%;
  /* Its own, on its own wash: what it's on may have another (a choice picked, in yellow). */
  color: var(--text);
  background: color-mix(in srgb, var(--side) 18%, var(--cell));
}
.sim-name.p2 {
  --side: var(--opponent);
}
/* The name on the line's baseline, the icon in the middle of it. */
.sim-name > :deep(.sheet-icon) {
  align-self: center;
}
/* With no name on show it has no baseline to share, and would stand on the text's: its middle (18px tall) at that of
   the capitals instead. */
.bare {
  padding: 0;
  vertical-align: calc(0.36em - 9px);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
