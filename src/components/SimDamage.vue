<script setup lang="ts">
import { t } from '@/i18n'
import type { BattleView, Expected } from '@/lib/sim/types'
import { noneText } from '@/lib/sim/words'
import { chancePct, wholePct } from '@/components/calcKo'
import SimName from '@/components/SimName.vue'

// What a move is expected to do to each Pokémon it could hit, in percent of its whole HP, and whether that knocks it out
// from where it is; or that it does nothing there, and why. `alone` leaves out whose it is, on a button that says it.
defineProps<{ hits: readonly Expected[]; view: BattleView; alone?: boolean }>()

function range(x: Expected): string {
  if (x.heals) return t('sim.heals', { pct: wholePct(x.heals) })
  const [lo, hi] = [wholePct(x.min), wholePct(x.max)]
  return lo === hi ? `${hi}%` : `${lo} – ${hi}%`
}
const ko = (x: Expected) =>
  !x.ko ? '' : x.ko >= 1 ? t('calc.log.ko') : t('calc.log.koChance', { pct: chancePct(x.ko) })
</script>

<template>
  <span class="hits">
    <span v-for="x in hits" :key="x.target" class="hit" :class="x.target.slice(0, 2)">
      <template v-if="!alone">
        <SimName :view :mon="x.target" bare />
      </template>
      <span :class="x.none ? 'muted none' : 'range'">{{ x.none ? noneText(x) : range(x) }}</span>
      <b v-if="ko(x)" class="ko">{{ ko(x) }}</b>
    </span>
  </span>
</template>

<style scoped>
.hits {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  font-variant-numeric: tabular-nums;
}
/* Its knockout under the damage where they don't both fit, never past its box. */
.hit {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 4px;
  white-space: nowrap;
}
/* As long as what it names: over as many lines as it takes. */
.none {
  white-space: normal;
}
/* What's weighed when choosing: the boldest thing on its button. */
.range {
  font-weight: bold;
}
/* As the calculator's: a knockout of an opponent is good for the reader, one of theirs bad. */
.ko {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  color: #ffffff;
  background: var(--opponent);
}
.p2 .ko {
  background: #23803a;
}
</style>
