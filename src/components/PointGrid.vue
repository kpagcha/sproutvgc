<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import type { ItemId, PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { GoalBuild } from '@/lib/damageGoal'
import { MAX_POINTS } from '@/lib/stats'
import { CELL as C, edgePath, type PlaneAt, type PlaneName } from '@/lib/heatPlane'
import type { SpreadPart } from '@/components/solverText'
import GridCard from '@/components/GridCard.vue'
import HeatPlane from '@/components/HeatPlane.vue'

// Two of your stats' plane on the damage solver, in place of their two strips (`PointStrip`) when two are in play,
// neither Speed, drawn as the opponent's (`FitGrid`): a square per pair of their points as green as its chance, and
// beside it the square read (hovered, or picked) with its Use. Its own: a line where the chance reaches each goal
// (`lines`: 50%, 90%, 100%), named at its end outside the plane, and the cheapest build reaching each outlined in
// your side's color (`marks`). A square tapped again, or Escape, lets go of it, back to the one it opened at. `default`: what the card says besides.
const props = defineProps<{
  /** Each pair of points' build: `grid[p][q]`, `p` points in the first stat and `q` in the second. */
  grid: readonly (readonly GoalBuild[])[]
  marks: readonly { p: number; q: number }[]
  /** The goals drawn as lines, the least first: where the chance reaches `at`, named `label`. */
  lines: readonly { at: number; label: string }[]
  /** The square outlined and read: the reader's (`pinned`), or the one it opens at. */
  picked: readonly [number, number] | null
  pinned?: boolean
  /** The grid's name, for a screen reader. */
  label: string
  /** The stats' short names: the first up the side, the second along the foot. */
  rowStat: string
  colStat: string
  id: PokemonId
  parts: (b: GoalBuild) => SpreadPart[]
  mods?: readonly string[]
  /** Its row's items, where they're worked out. */
  items?: readonly (ItemId | null)[]
  useTip: (b: GoalBuild) => string
}>()
const emit = defineEmits<{ pick: [at: [number, number] | null]; use: [b: GoalBuild] }>()

const value = (p: number, q: number) => props.grid[p]?.[q]?.coverage ?? 0
const pickedAt = computed<PlaneAt | null>(() => props.picked && { p: props.picked[0], q: props.picked[1] })
const hovered = shallowRef<PlaneAt | null>(null)
watch(
  () => props.grid,
  () => (hovered.value = null),
)
const buildAt = (at: PlaneAt | null) => (at && props.grid[at.p]?.[at.q]) || null
const pickedBuild = computed(() => buildAt(pickedAt.value))
const read = computed(() => buildAt(hovered.value) ?? pickedBuild.value)

function tap(at: PlaneAt) {
  const was = pickedAt.value
  emit('pick', props.pinned && was && was.p === at.p && was.q === at.q ? null : [at.p, at.q])
}

const phone = useMediaQuery('(max-width: 640px)')
/** The goals' lines, and their names outside the plane, each at its line's end: over its top edge, else past its right one
 * (a line reaching neither, a goal easy to reach, has none: the card has them all). Two whose names would touch share
 * one between them ("90 · 100%"). */
const drawn = computed(() => {
  const lines: { d: string; thin: true }[] = []
  const ends: Record<PlaneName['side'], { pos: number; label: string }[]> = { top: [], right: [] }
  const steps = [...Array(MAX_POINTS).keys()].map((i) => i + 1)
  for (const line of props.lines) {
    const ok = (v: number) => v >= line.at - 1e-9
    const d = edgePath(value, ok)
    if (!d) continue
    lines.push({ d, thin: true })
    const top = steps.find((q) => ok(value(MAX_POINTS, q - 1)) !== ok(value(MAX_POINTS, q)))
    const right = steps.find((p) => ok(value(p - 1, MAX_POINTS)) !== ok(value(p, MAX_POINTS)))
    if (top !== undefined) ends.top.push({ pos: top, label: line.label })
    else if (right !== undefined) ends.right.push({ pos: right, label: line.label })
  }
  /** Squares apart for two names not to touch: a name's width across, its height up. */
  const near = { top: phone.value ? 5 : 4, right: 2 }
  const names = (['top', 'right'] as const).flatMap((side) => {
    const groups: { pos: number; label: string }[][] = []
    for (const e of ends[side].sort((x, y) => x.pos - y.pos)) {
      const last = groups.at(-1)
      if (last && e.pos - last.at(-1)!.pos < near[side]) last.push(e)
      else groups.push([e])
    }
    return groups.map((g): PlaneName => {
      const labels = g.map((e) => e.label).sort((x, y) => parseInt(x) - parseInt(y))
      return {
        side,
        pos: (g[0]!.pos + g.at(-1)!.pos) / 2,
        label: labels.map((l, k) => (k < labels.length - 1 ? l.replace('%', '') : l)).join(' · '),
      }
    })
  })
  return { lines, names }
})
/** The marks, one a square. */
const rings = computed(() => [...new Map(props.marks.map((m) => [`${m.p}.${m.q}`, m])).values()])
</script>

<template>
  <div class="point-grid">
    <figure class="plot">
      <figcaption class="plot-cap">
        <span>{{ rowStat }}</span
        ><span class="cap-x" aria-hidden="true">×</span><span>{{ colStat }}</span>
      </figcaption>
      <HeatPlane
        :value
        :picked="pickedAt"
        :lines="drawn.lines"
        :names="drawn.names"
        :label
        :value-text="
          pickedBuild && picked
            ? t('calc.goal.gridTip', {
                p: picked[0],
                q: picked[1],
                a: rowStat,
                b: colStat,
                pct: `${Math.round(pickedBuild.coverage * 1000) / 10}%`,
              })
            : undefined
        "
        @tap="tap"
        @pick="emit('pick', [$event.p, $event.q])"
        @hover="hovered = $event"
        @escape="pinned && emit('pick', null)"
      >
        <template #over>
          <rect
            v-for="r in rings"
            :key="`${r.p}.${r.q}`"
            class="ring"
            :x="r.q * C"
            :y="(MAX_POINTS - r.p) * C"
            :width="C"
            :height="C"
          />
        </template>
      </HeatPlane>
    </figure>
    <GridCard
      class="card"
      :chance="read && read.coverage"
      :of="t('calc.grid.chance')"
      :id
      :parts="read ? parts(read) : []"
      :mods
      :nature="read?.nature ?? null"
      :items
      :hovering="!!hovered && (!picked || hovered.p !== picked[0] || hovered.q !== picked[1])"
      :usable="pickedBuild ? true : null"
      :use-tip="pickedBuild ? useTip(pickedBuild) : ''"
      @use="pickedBuild && emit('use', pickedBuild)"
    >
      <slot />
      <template #legend>
        <li v-if="drawn.lines.length">
          <span class="key k-line" aria-hidden="true"></span>{{ t('calc.grid.legendGoals') }}
        </li>
        <li v-if="rings.length">
          <span class="key k-ring" aria-hidden="true"></span>{{ t('calc.grid.legendCheapest') }}
        </li>
      </template>
    </GridCard>
  </div>
</template>

<style scoped>
/* The grid, and beside it (under it on phones) what's read, as the opponent's. */
.point-grid {
  display: grid;
  grid-template-columns: max-content minmax(16em, 24em);
  gap: 16px 44px;
  align-items: start;
  justify-content: start;
}
.plot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
  margin: 0;
}
.plot-cap {
  display: flex;
  gap: 5px;
  align-items: baseline;
  /* Under it, the lines' names. */
  margin-bottom: 14px;
  /* Level with the plane's edge: past its numbers, and 5px into its box. */
  padding-left: 27px;
  font-size: 0.8125em;
  font-weight: bold;
}
.cap-x {
  font-weight: normal;
  color: var(--muted);
}
/* Side by side, the caption a row over both, so the card's top is level with the plane's (its edge 5px into its box). */
@media (min-width: 900px) {
  .point-grid {
    grid-template-rows: auto auto;
    row-gap: 6px;
  }
  .plot {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: 1 / 3;
  }
  .point-grid > .card {
    grid-row: 2;
    grid-column: 2;
    margin-top: 5px;
  }
}
.ring {
  fill: none;
  stroke: var(--yours-text);
  stroke-width: 2.4;
  paint-order: stroke;
}
.k-line {
  height: 0 !important;
  border-top: 2px solid var(--text);
}
.k-ring {
  width: 10px !important;
  margin: 0 2px;
  border: 2px solid var(--yours-text);
}
@media (max-width: 899px) {
  .point-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
