<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { loadHistory, standInOf, type MetaData, type MetaHistory, type MetaSnapshot } from '@/data/meta'
import { locale, t } from '@/i18n'

// A Pokémon's rank over the last months, a line among everyone else's: the top's lines faint behind it, so a climb reads
// as one past others. A rank past the top runs off the foot, its number at the edge. One month per calendar month, the
// latest regulation's where two share it. Nothing with fewer than two months to draw.
const props = defineProps<{ id: PokemonId; snapshot: MetaSnapshot | undefined; data: MetaData | null }>()

const MONTHS = 5
const TOP = 20
const HEIGHT = 112
const PAD = { x: 16, top: 20, bottom: 14 }

const history = shallowRef<MetaHistory | null>(null)
watch(
  () => props.snapshot,
  async (s) => {
    const h = s ? await loadHistory(s) : null
    if (props.snapshot === s) history.value = h
  },
  { immediate: true },
)

/** The months drawn, up to the one shown, each its index in the history. */
const months = computed(() => {
  const h = history.value
  const s = props.snapshot
  if (!h || !s) return []
  const byMonth = new Map<string, number>()
  h.snapshots.forEach((x, i) => x.to <= s.to && byMonth.set(x.from.slice(0, 7), i))
  return [...byMonth]
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-MONTHS)
    .map(([month, i]) => ({
      i,
      id: h.snapshots[i]!.id,
      label: new Date(`${month}-01T00:00:00Z`).toLocaleDateString(locale.value, { month: 'short', timeZone: 'UTC' }),
    }))
})
/** Its rank in a month: the page's own for the month shown, and for the one before, a stand-in's being ranked anew. */
function rankIn(id: PokemonId, m: { i: number; id: string }): number | undefined {
  const shown = standInOf(props.snapshot) ?? props.snapshot
  if (m.id === shown?.id) return props.data?.[id]?.rank
  if (m.id === shown?.previous && props.data?.[id]) return props.data[id]!.prev?.rank
  return history.value?.pokemon[id]?.[m.i]?.[0]
}

const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const x = (i: number) => PAD.x + (i * (width.value - 2 * PAD.x)) / Math.max(1, months.value.length - 1)
const y = (rank: number) => PAD.top + ((Math.min(rank, TOP + 4) - 1) * (HEIGHT - PAD.top - PAD.bottom)) / (TOP - 1)
/** A line through its months, broken where it wasn't there. */
function path(ranks: (number | undefined)[]) {
  let d = ''
  ranks.forEach((r, i) => {
    if (r === undefined) return
    const before = ranks[i - 1]
    if (i === 0 || before === undefined) d += `M${x(i)},${y(r)}`
    else {
      const mid = (x(i - 1) + x(i)) / 2
      d += `C${mid},${y(before)} ${mid},${y(r)} ${x(i)},${y(r)}`
    }
  })
  return d
}
const ranksOf = (id: PokemonId) => months.value.map((m) => rankIn(id, m))
const field = computed(() =>
  width.value
    ? (Object.keys(props.data ?? {}) as PokemonId[])
        .filter((id) => props.data![id]!.rank <= TOP)
        .map((id) => path(ranksOf(id)))
        .join('')
    : '',
)
const own = computed(() => ranksOf(props.id))
const known = computed(() => own.value.filter((r) => r !== undefined).length)
</script>

<template>
  <div v-if="known > 1" class="race">
    <h3>{{ t('stage.ranks') }}</h3>
    <div ref="box" class="plot" :style="{ height: `${HEIGHT}px` }">
      <svg v-if="width" :width="width" :height="HEIGHT" aria-hidden="true">
        <path class="field" :d="field" />
        <path class="own" :d="path(own)" />
        <template v-for="(r, i) in own" :key="i">
          <circle v-if="r !== undefined && r <= TOP + 1" class="dot" :cx="x(i)" :cy="y(r)" r="4" />
        </template>
      </svg>
      <template v-for="(r, i) in own" :key="i">
        <span
          v-if="r !== undefined"
          class="rank"
          aria-hidden="true"
          :style="{ left: `${x(i)}px`, top: `${Math.min(y(r), HEIGHT - 4) - 23}px` }"
          >#{{ r }}</span
        >
      </template>
    </div>
    <ol class="months">
      <li v-for="(m, i) in months" :key="m.id" :style="{ left: `${x(i)}px` }">
        <span aria-hidden="true">{{ m.label }}</span>
        <span class="sr-only">{{ t('stage.rankIn', { month: m.label, rank: own[i] ?? '—' }) }}</span>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.race {
  min-width: 0;
}
h3 {
  margin: 0 0 2px;
}
.plot {
  position: relative;
  overflow: hidden;
}
svg {
  display: block;
}
path {
  fill: none;
  stroke: currentColor;
}
.field {
  stroke-width: 1.5;
  opacity: 0.26;
}
.own {
  stroke-width: 4;
}
.dot {
  fill: currentColor;
}
.rank {
  position: absolute;
  padding: 0 3px;
  font-size: 13px;
  font-weight: 700;
  line-height: 16px;
  background: var(--tc, var(--panel));
  transform: translateX(-50%);
}
.months {
  position: relative;
  height: 18px;
  margin: 0;
  padding: 0;
  font-size: 13px;
  list-style: none;
}
.months li {
  position: absolute;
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
