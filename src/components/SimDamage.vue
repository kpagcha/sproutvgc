<script setup lang="ts">
import { POKEMON } from '@/data/pokemon'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { Expected } from '@/lib/sim/damage'
import { monName } from '@/lib/sim/words'
import type { BattleView } from '@/lib/sim/types'
import type { Hit } from '@/lib/damage'
import { chancePct, wholePct } from '@/components/calcKo'
import PokemonIcon from '@/components/PokemonIcon'

// What a move is expected to do to each Pokémon it could hit, in percent of its whole HP, and whether that knocks it out
// from where it is. `alone` leaves out whose it is, on a button that says it.
defineProps<{ hits: readonly Expected[]; view: BattleView; alone?: boolean }>()

const range = (h: Hit) => {
  const [lo, hi] = [wholePct(h.minPct), wholePct(h.maxPct)]
  return lo === hi ? `${hi}%` : `${lo} – ${hi}%`
}
const ko = (h: Hit) =>
  h.koHits !== 1 || !h.koChance
    ? ''
    : h.koChance >= 1
      ? t('calc.log.ko')
      : t('calc.log.koChance', { pct: chancePct(h.koChance) })
const icon = (view: BattleView, ref: string) => {
  const species = view.mons.find((m) => m.ref === ref)?.species
  return species && species in POKEMON ? (species as PokemonId) : null
}
</script>

<template>
  <span class="hits">
    <span v-for="x in hits" :key="x.target" class="hit" :class="x.target.slice(0, 2)">
      <template v-if="!alone">
        <PokemonIcon v-if="icon(view, x.target)" :id="icon(view, x.target)!" :scale="0.75" />
        <span class="sr-only">{{ monName(view, x.target) }}</span>
      </template>
      <span>{{ x.hit.none ? t('sim.noEffect') : range(x.hit) }}</span>
      <b v-if="ko(x.hit)" class="ko">{{ ko(x.hit) }}</b>
    </span>
  </span>
</template>

<style scoped>
.hits {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 12px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
.hit {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
/* As the calculator's: a knockout of an opponent is good for the reader, one of theirs bad. */
.ko {
  padding: 0 6px;
  line-height: 18px;
  color: #ffffff;
  background: var(--opponent);
}
.p2 .ko {
  background: #23803a;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
