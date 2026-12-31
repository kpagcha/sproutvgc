<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsDown, ChevronsUp } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent, type Spread } from '@/data/meta'
import { natureName } from '@/data/natures'
import { STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { spreadStats } from '@/lib/spreadStats'
import { MAX_POINTS } from '@/lib/stats'
import { natureTip } from '@/components/natureTip'

// A Pokémon's common exact spreads in full, a tall card each, side by side: its rank and share of its sets on top, then
// its nature, then a bar per stat of the points put there with the stat they give; the stats named down the left,
// staying there as the cards scroll sideways on phones. Its meta page has them as chips (`SpreadChips`); kept for a
// place with the room, not shown anywhere for now.
const props = defineProps<{ pokemon: PokemonId; spreads: readonly Spread[] }>()
const shown = computed(() => props.spreads.map((s) => ({ ...s, stats: spreadStats(props.pokemon, s) })))
</script>

<template>
  <div class="spreads-scroll">
    <div class="spreads" role="table">
      <div class="spread-labels" aria-hidden="true">
        <span></span>
        <span>{{ t('usageMon.nature') }}</span>
        <span v-for="stat in STATS" :key="stat">{{ t(`stat.${stat}`) }}</span>
      </div>
      <div v-for="(s, i) in shown" :key="i" class="spread-card" :class="{ main: i === 0 }" role="row">
        <span role="cell" class="spread-head meter" :style="{ '--share': s.share ?? 0 }"
          ><strong>#{{ i + 1 }}</strong> · {{ percent(s.share ?? 0) }}</span
        >
        <!-- The tooltip on its name alone, the cell being as wide as its column. -->
        <span role="cell" class="spread-nature"
          ><span v-tip:group.right="natureTip(s.nature)">{{ natureName(s.nature) }}</span></span
        >
        <span
          v-for="x in s.stats"
          :key="x.stat"
          role="cell"
          class="invest"
          :class="x.effect"
          :aria-label="t('usageMon.spreadStat', { stat: t(`stat.${x.stat}`), points: x.points, value: x.value })"
        >
          <span class="invest-bar" :style="{ '--share': x.points / MAX_POINTS }"></span>
          <span class="invest-text" aria-hidden="true"
            ><span class="invest-pts" :class="{ none: !x.points }">{{ x.points }}</span
            ><span class="invest-val"
              ><component
                :is="x.effect === 'up' ? ChevronsUp : ChevronsDown"
                v-if="x.effect !== 'neutral'"
                :size="12"
                :stroke-width="3"
              />{{ x.value }}</span
            ></span
          >
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The share, as the usage list's: its number, its bar under it, out of all of its sets. */
.meter {
  position: relative;
  padding-bottom: 5px;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
}
.meter::before {
  right: 0;
  height: 1px;
  background: var(--border);
}
.meter::after {
  width: calc(100% * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
/* The spreads: the stats' names down the left, then a card per spread, side by side, each the same rows (its head,
   its nature, a stat each) at the same heights as the names, so they line up across. The most used outlined. */
.spreads-scroll {
  overflow-x: auto;
}
.spreads {
  --spread-rows: 36px 24px repeat(6, 26px);
  display: flex;
  gap: 8px;
}
.spread-labels,
.spread-card {
  display: grid;
  grid-template-rows: var(--spread-rows);
  row-gap: 6px;
  align-items: center;
}
/* The stats' names: past the cards' border and padding at their top, so they're level with their rows; scrolling
   sideways (phones), they stay at the left, on the panel's color, the cards passing under them. */
.spread-labels {
  position: sticky;
  left: 0;
  z-index: 1;
  flex: none;
  width: 3em;
  padding: 9px 0;
  font-size: 0.85em;
  color: var(--muted);
  background: var(--panel);
  box-shadow: 8px 0 0 var(--panel);
}
.spread-card {
  flex: 1 0 110px;
  min-width: 110px;
  padding: 8px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
}
.spread-card.main {
  border-color: var(--accent);
}
/* Its rank and share of its sets, its bar under them, out of all of them. */
.spread-head {
  align-self: stretch;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.85em;
  white-space: nowrap;
}
.spread-nature {
  font-weight: bold;
  white-space: nowrap;
}
/* A stat of a spread: a bar of its points, on a faint track, with over it the points at its start and the stat
   they give at its end, the nature's mark after it: the bar the good color under the stat the nature raises, the cell
   outlined in the bad around the one it lowers. */
.invest {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  height: 22px;
  background: color-mix(in srgb, var(--border) 40%, transparent);
}
.invest-bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(100% * var(--share, 0));
  background: color-mix(in srgb, var(--accent) 45%, transparent);
}
.invest.up .invest-bar {
  background: color-mix(in srgb, var(--good) 55%, transparent);
}
.invest.down {
  box-shadow: inset 0 0 0 1px var(--bad);
}
.invest-text {
  position: relative;
  display: flex;
  flex: 1;
  justify-content: space-between;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 0 5px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
/* Its points: those put in it set off a little, in the text's color; none, faded back. */
.invest-pts {
  font-weight: 500;
}
.invest-pts.none {
  font-weight: normal;
  color: var(--muted);
  opacity: 0.5;
}
.invest-val {
  display: inline-flex;
  align-items: center;
  font-weight: bold;
}
.invest.down .invest-val {
  color: var(--bad);
}
</style>
