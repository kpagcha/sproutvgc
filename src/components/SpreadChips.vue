<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsDown, ChevronsUp } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent, type Spread } from '@/data/meta'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { spreadStats } from '@/lib/spreadStats'
import { MAX_POINTS } from '@/lib/stats'
import { natureTip } from '@/components/natureTip'

// A Pokémon's common exact spreads, a small chip each: its nature and share of the sets over its six stats side by
// side, each filled from its foot by the points put there (out of `MAX_POINTS`), the one its nature raises in the good
// color, the one it lowers outlined in the bad; the stat they give on hover or tapped. In full, with the stats they
// give, a tall card each: `SpreadCards`.
const props = defineProps<{ pokemon: PokemonId; spreads: readonly Spread[] }>()
const shown = computed(() => props.spreads.map((s) => ({ ...s, stats: spreadStats(props.pokemon, s) })))
</script>

<template>
  <ol class="spread-chips">
    <li v-for="(s, i) in shown" :key="i" class="spread" :class="{ main: i === 0 }">
      <span class="head"
        ><strong v-tip:group="natureTip(s.nature)">{{ natureName(s.nature) }}</strong
        ><span class="share">{{ percent(s.share ?? 0) }}</span></span
      >
      <span class="stats">
        <span
          v-for="x in s.stats"
          :key="x.stat"
          v-tip:group="t('usageMon.spreadStat', { stat: t(`stat.${x.stat}`), points: x.points, value: x.value })"
          class="stat"
          :class="[x.effect, { none: !x.points }]"
          :style="{ '--fill': x.points / MAX_POINTS }"
          role="img"
          :aria-label="t('usageMon.spreadStat', { stat: t(`stat.${x.stat}`), points: x.points, value: x.value })"
        >
          <span class="name"
            >{{ t(`stat.${x.stat}`)
            }}<component
              :is="x.effect === 'up' ? ChevronsUp : ChevronsDown"
              v-if="x.effect !== 'neutral'"
              :size="10"
              :stroke-width="3"
              aria-hidden="true"
          /></span>
          <span class="points">{{ x.points }}</span>
        </span>
      </span>
    </li>
  </ol>
</template>

<style scoped>
.spread-chips {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.spread {
  display: grid;
  gap: 4px;
  padding: 5px 6px 6px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
}
.spread.main {
  border-color: var(--accent);
}
.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 0 2px;
  font-size: 0.9em;
}
.share {
  font-variant-numeric: tabular-nums;
}
.stats {
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 3px;
}
.stat {
  --tone: color-mix(in srgb, var(--accent) 45%, transparent);
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 2px 0;
  line-height: 1.2;
  background:
    linear-gradient(var(--tone) 0 0) 0 100% / 100% calc(100% * var(--fill)) no-repeat,
    color-mix(in srgb, var(--border) 40%, transparent);
}
.stat.up {
  --tone: color-mix(in srgb, var(--good) 55%, transparent);
}
.stat.down {
  box-shadow: inset 0 0 0 1px var(--bad);
}
.name {
  display: inline-flex;
  align-items: center;
  font-size: 0.7em;
  white-space: nowrap;
}
.stat.down .name {
  color: var(--bad);
}
.points {
  font-size: 0.9em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.stat.none .points {
  font-weight: normal;
  color: var(--muted);
}
</style>
