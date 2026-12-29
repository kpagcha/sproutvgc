<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { item, pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { MetaFoe, SpeedEntry } from '@/lib/teamSpeed'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's Speed chart (`TeamSpeed`'s), a ladder lying down: on it the meta's most used, each at its most
// common Speed, one over another where they'd overlap; under it the team's Pokémon in one row, each with its Speed and
// the share of the meta it moves first against, a line from it up through the meta at its Speed. One faster than all of
// them stands at the ladder's end, its Speed marked. Narrow, fewer of the meta. While the meta's side is worked out
// (`foes` undefined) a placeholder, and with no meta (null) a word.
const props = defineProps<{
  entries: readonly SpeedEntry[]
  foes: readonly MetaFoe[] | null | undefined
}>()
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const narrow = computed(() => width.value < 480)
const name = (id: PokemonId) => refName(pokemon(id))

const pct = (v: number) => `${Math.round(v * 100)}%`
const shown = computed(() => (props.foes ?? []).slice(0, narrow.value ? 20 : 30))
const foeTip = (f: MetaFoe) =>
  [name(f.id), `${t('stat.spe')} ${f.speed}`, f.scarf && refName(item('choicescarf'))].filter(Boolean).join(' · ')
const mineTip = (e: SpeedEntry) =>
  [name(e.pokemon), `${t('stat.spe')} ${e.value}`, e.rank !== null && t('builder.speed.first', { pct: pct(e.rank) })]
    .filter(Boolean)
    .join(' · ')
const EDGE = 20
const domain = computed(() => {
  // The meta's range, and any of the team's slower than it; one faster than it stands at its end.
  const v = shown.value.map((f) => f.speed)
  if (!v.length) return { lo: 0, hi: 1 }
  return {
    lo: Math.floor((Math.min(...v, ...props.entries.map((e) => e.value)) - 4) / 10) * 10,
    hi: Math.ceil((Math.max(...v) + 4) / 10) * 10,
  }
})
/** Where a Speed is, in pixels; past an end, at that end. */
const x = (v: number) => {
  const { lo, hi } = domain.value
  return EDGE + Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * Math.max(1, width.value - EDGE * 2)
}
const ticks = computed(() => {
  const { lo, hi } = domain.value
  const step = narrow.value ? 40 : 20
  const out: number[] = []
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) out.push(v)
  return out
})

const FOE_W = 29
const FOE_H = 25
const stacked = computed(() => {
  const ends: number[] = []
  return [...shown.value]
    .sort((a, b) => a.speed - b.speed || b.usage - a.usage)
    .map((f) => {
      const at = x(f.speed)
      let row = ends.findIndex((e) => at - e >= FOE_W)
      if (row < 0) row = ends.length
      ends[row] = at
      return { f, at, row }
    })
})
const metaHeight = computed(() => (Math.max(0, ...stacked.value.map((s) => s.row)) + 1) * FOE_H + 6)

// The team's, all in one row: each as near under its Speed as its neighbors leave room, a line leading back to it.
const MINE_W = computed(() => Math.min(54, width.value / 6))
const mine = computed(() => {
  const list = [...props.entries].sort((a, b) => a.value - b.value).map((e) => ({ e, at: x(e.value), to: 0 }))
  const w = MINE_W.value
  // Groups of neighbors that would overlap, each centered on the mean of its Speeds.
  let groups = list.map((m) => ({ ms: [m], c: m.at }))
  const half = (g: { ms: unknown[] }) => (g.ms.length * w) / 2
  const fit = (g: { ms: { at: number }[] }) =>
    Math.min(width.value - half(g), Math.max(half(g), g.ms.reduce((a, m) => a + m.at, 0) / g.ms.length))
  for (let again = true; again;) {
    again = false
    for (const g of groups) g.c = fit(g)
    for (let i = 1; i < groups.length; i++) {
      const [a, b] = [groups[i - 1]!, groups[i]!]
      if (b.c - half(b) < a.c + half(a) - 0.01) {
        groups = [...groups.slice(0, i - 1), { ms: [...a.ms, ...b.ms], c: 0 }, ...groups.slice(i + 1)]
        again = true
        break
      }
    }
  }
  for (const g of groups) g.ms.forEach((m, i) => (m.to = g.c - half(g) + (i + 0.5) * w))
  return list
})
const past = (v: number) => v > domain.value.hi
</script>

<template>
  <p v-if="foes === null" class="none muted">{{ t('builder.balance.noMeta') }}</p>
  <div v-else-if="!foes" class="pending" aria-hidden="true"></div>
  <div v-else ref="box">
    <p class="caption muted">{{ t('builder.speed.foes', { n: shown.length }) }}</p>
    <div class="axis" aria-hidden="true">
      <span v-for="v in ticks" :key="v" class="tick" :style="{ left: `${x(v)}px` }">{{ v }}</span>
    </div>
    <div class="meta" :style="{ height: `${metaHeight}px` }">
      <span
        v-for="(m, i) in mine"
        :key="i"
        class="rule"
        :class="{ 'left-out': m.e.out }"
        :style="{ left: `${m.at}px` }"
      ></span>
      <span
        v-for="{ f, at, row } in stacked"
        :key="f.id"
        v-tip:group="foeTip(f)"
        class="foe"
        role="img"
        :aria-label="foeTip(f)"
        :style="{ left: `${at}px`, bottom: `${row * FOE_H + 3}px` }"
        ><PokemonIcon :id="f.id" :scale="0.75"
      /></span>
    </div>
    <svg v-if="mine.length" class="leads" :width="width" height="18" aria-hidden="true">
      <path v-for="(m, i) in mine" :key="i" :class="{ 'left-out': m.e.out }" :d="`M${m.at} 0V4L${m.to} 14V18`" />
    </svg>
    <div v-if="mine.length" class="team">
      <span
        v-for="(m, i) in mine"
        :key="i"
        v-tip:group="mineTip(m.e)"
        class="mine"
        :class="{ 'left-out': m.e.out }"
        :style="{ left: `${m.to}px`, width: `${MINE_W}px` }"
      >
        <span class="sr-only">{{ name(m.e.pokemon) }}</span>
        <PokemonIcon :id="m.e.pokemon" />
        <b :class="{ past: past(m.e.value) }">{{ m.e.value }}</b>
        <span v-if="m.e.rank !== null" class="muted">{{ pct(m.e.rank) }}</span>
      </span>
    </div>
    <p v-if="mine.length" class="caption muted foot">{{ t('builder.speed.shares') }}</p>
  </div>
</template>

<style scoped>
.none {
  margin: 0;
}
/* The meta's side being worked out: about as tall as it'll be. */
.pending {
  height: 220px;
  background: var(--cell);
  opacity: 0.5;
}
.caption {
  margin: 0 0 8px;
  font-size: 0.85em;
}
.foot {
  margin: 8px 0 0;
}
.meta {
  position: relative;
  background: var(--cell);
}
.foe {
  position: absolute;
  z-index: 1;
  line-height: 0;
  transform: translateX(-50%);
}
.rule {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: var(--yours-text);
}
.axis {
  position: relative;
  height: 20px;
}
.tick {
  position: absolute;
  top: 1px;
  font-size: 0.85em;
  line-height: 14px;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  transform: translateX(-50%);
}
.past {
  position: relative;
}
.past::after {
  content: '▸';
  position: absolute;
  left: calc(100% + 2px);
}
.leads {
  display: block;
}
.leads path {
  fill: none;
  stroke: var(--yours-text);
  stroke-width: 2px;
}
.team {
  position: relative;
  height: 66px;
}
.mine {
  position: absolute;
  top: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.92em;
  line-height: 1.3;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  transform: translateX(-50%);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
</style>
