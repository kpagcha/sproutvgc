<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { useMeta } from '@/composables/useMeta'
import { pokemon, type PokemonId } from '@/data/dex'
import { refName } from '@/i18n/refName'
import { metaSpeedPoints, type SpeedEntry } from '@/lib/teamSpeed'
import PokemonIcon from '@/components/PokemonIcon'

// Dev only, by `?speed=bars` in the team builder's address: its Speed chart tried as bars, turned down for the ladder
// (`SpeedLadder`) on 2026-12-29 and kept. Speed in ranges of one size, a bar each as tall as how much of the meta is in it (every Speed its
// sets run, by usage), in it the Pokémon that make most of it up, as many as fit; the team's Pokémon standing on the bar of
// the range each is in.
const props = defineProps<{ entries: readonly SpeedEntry[] }>()
const pct = (x: number) => `${Math.round(x * 100)}%`
const { data } = useMeta()
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const step = computed(() => (width.value < 480 ? 20 : 10))
const name = (id: PokemonId) => refName(pokemon(id))

const BAR = 168
const FOE_H = 23
/** Every Speed the meta's sets run, `[speed, weight, Pokémon]`, slowest first. */
const points = computed(() =>
  (Object.keys(data.value ?? {}) as PokemonId[])
    .flatMap((id) => metaSpeedPoints({ [id]: data.value![id] }).map(([v, w]) => [v, w, id] as const))
    .sort((a, b) => a[0] - b[0]),
)
const bars = computed(() => {
  const s = step.value
  if (!points.value.length) return []
  const total = points.value.reduce((a, p) => a + p[1], 0) || 1
  // The rare extremes, 1% at each end, go in the first and last range.
  const quantile = (q: number) => {
    let sum = 0
    for (const [v, w] of points.value) if ((sum += w) >= q * total) return v
    return 0
  }
  const lo = Math.floor(quantile(0.01) / s) * s
  const n = Math.floor(quantile(0.99) / s) - lo / s + 1
  const of = (v: number) => Math.min(n - 1, Math.max(0, Math.floor((v - lo) / s)))
  const share = new Array<number>(n).fill(0)
  const by = share.map(() => new Map<PokemonId, number>())
  for (const [v, w, id] of points.value) {
    share[of(v)]! += w / total
    by[of(v)]!.set(id, (by[of(v)]!.get(id) ?? 0) + w)
  }
  const top = Math.max(...share)
  return share.map((x, i) => {
    const from = lo + i * s
    const range = i === n - 1 ? `${from} or more` : i ? `${from} to ${from + s - 1}` : `Under ${from + s}`
    const foes = [...by[i]!].sort((a, b) => b[1] - a[1]).map(([id]) => id)
    const height = Math.max(2, (x / top) * BAR)
    return {
      from,
      height,
      foes: foes.slice(0, Math.floor((height - 1) / FOE_H)),
      mine: props.entries.filter((e) => of(e.value) === i).sort((a, b) => b.value - a.value),
      tip: [`Speed ${range}: ${pct(x)} of the meta`, foes.slice(0, 5).map(name).join(', ')].filter(Boolean).join('. '),
    }
  })
})
const MON = 58
const height = computed(() => Math.max(0, ...bars.value.map((b) => b.height + b.mine.length * MON)) + 6)
</script>

<template>
  <div ref="box">
    <p class="caption muted">Your team's Speed, and the share of the meta each moves first against</p>
    <div class="bars" :style="{ height: `${height}px` }">
      <div v-for="b in bars" :key="b.from" class="col">
        <span v-for="e in b.mine" :key="e.pokemon" v-tip:group="name(e.pokemon)" class="mine">
          <PokemonIcon :id="e.pokemon" :scale="0.9" />
          <b>{{ e.value }}</b>
          <span v-if="e.rank !== null" class="muted">{{ pct(e.rank) }}</span>
        </span>
        <span v-tip:group="b.tip" class="bar" :class="{ on: b.mine.length }" :style="{ height: `${b.height}px` }"
          ><PokemonIcon v-for="id in b.foes" :id="id" :key="id" :scale="0.7"
        /></span>
      </div>
    </div>
    <div class="ticks muted" aria-hidden="true">
      <span v-for="(b, i) in bars" :key="b.from"
        ><span v-if="step === 20 || i % 2 === 0">{{ b.from }}</span></span
      >
    </div>
  </div>
</template>

<style scoped>
.caption {
  margin: 0 0 8px;
  font-size: 0.85em;
}
.bars {
  display: flex;
  align-items: flex-end;
  border-bottom: 1px solid var(--muted);
}
.col {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  align-items: center;
  min-width: 0;
}
.bar {
  display: flex;
  flex-direction: column-reverse;
  align-items: center;
  align-self: stretch;
  gap: 2px;
  padding-bottom: 1px;
  overflow: hidden;
  margin: 0 1px;
  background: var(--cell);
}
.bar:hover {
  background: var(--hover);
}
.bar.on {
  background: color-mix(in srgb, var(--accent) 45%, var(--cell));
}
.mine {
  display: flex;
  flex-direction: column;
  align-items: center;
  height: 58px;
  font-size: 0.85em;
  line-height: 1.2;
  font-variant-numeric: tabular-nums;
}
.ticks {
  display: flex;
  padding-top: 3px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
/* Each range's first Speed, at its left edge. */
.ticks > span {
  flex: 1 1 0;
  width: 0;
  white-space: nowrap;
}
.ticks > span > span {
  display: inline-block;
  transform: translateX(-50%);
}
</style>
