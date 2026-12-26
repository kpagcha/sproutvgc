<script setup lang="ts" generic="S extends Side | 'speed' = Side">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { Info } from '@lucide/vue'
import { move, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Plotted, Shape, Side } from '@/lib/teamBalance'
import CategoryIcon from '@/components/CategoryIcon'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's Defense or Offense chart (`TeamBalance`'s chart card): a lane per side, physical and special,
// each labeled by its category's badge and drawn in its color, along one axis of the value they share (an attacking
// stat, or bulk), weaker to the left. In each, the meta's values as a soft ridge (how many of the meta are at each
// value), the middle half of it a band and its median a line, and over them the team's Pokémon at their own values,
// stacked a row up where they'd overlap (up to `ROWS`, the plots' height fixed, so every panel's look alike), a
// diamond on the line at their average; attacking with moves, a line from each to what it hits for at its peak, and
// the meta's at theirs a dashed curve (`peakShape`). Narrow, each lane's label over its plot. What each mark is in a tooltip
// (`tip`, `meanTip`); the legend an icon's tooltip at the first plot's top right (tapped on phones). While the meta's
// side is worked out (`state` 'pending') the plots are placeholders, and with no meta (`state` 'none') they say so.
// The Speed panel's lane is `speed`, with no badge, in the accent's color.
export type Lane = Side | 'speed'
export interface LaneView<S extends Lane = Side> {
  side: S
  label: string
  /** A caption under its name, if any. */
  sub?: string
  /** What its name says on hover, if anything (its name then underlined, dotted). */
  tip?: string
  shape: Shape | null
  /** Attacking with moves, the meta's values at their peak, a second curve. */
  peakShape?: Shape | null
  points: Plotted[]
  mean: number | null
}
const props = defineProps<{
  lanes: LaneView<S>[]
  /** The axis' ends: the weaker side's, then the stronger's. */
  ends: [string, string]
  tip: (p: Plotted, side: S) => string
  meanTip: (lane: LaneView<S>) => string
  state?: 'pending' | 'none'
  /** The rows of icons a plot has room for, `ROWS` unless fewer (a compact chart). */
  rows?: number
  /** No label before the plot: the plot alone, its lane said elsewhere (the bulk and power tiers' chart). */
  noLabel?: boolean
  /** The reader's picks (the rankings' overview): placed first, on the lowest rows, outlined in their lane's color with
   * the rest faded. */
  found?: readonly PokemonId[]
}>()

// One axis for both lanes: the meta's range on either (its rare extremes left out) and the team's values, a little
// room each side.
const domain = computed(() => {
  const values = props.lanes.flatMap((l) => [
    ...(l.shape ? [l.shape.lo, l.shape.hi] : []),
    ...(l.peakShape ? [l.peakShape.lo, l.peakShape.hi] : []),
    ...l.points.flatMap((p) => [p.value, p.peak ?? p.value]),
    ...(props.noLabel && l.mean !== null ? [l.mean] : []),
  ])
  if (!values.length) return { lo: 0, hi: 1 }
  const lo = Math.min(...values)
  const hi = Math.max(...values)
  const pad = (hi - lo || 1) * 0.04
  return { lo: lo - pad, hi: hi + pad }
})
const at = (v: number) => (v - domain.value.lo) / (domain.value.hi - domain.value.lo)
const pct = (x: number) => `${(x * 100).toFixed(2)}%`

/** A mark's tooltip: what the page says of it, and, where it hits harder at its peak, how it stands among the meta's
 * at theirs (or, with no meta, how much more it hits for). */
function tipOf(p: Plotted, side: S): string {
  if (!p.peak) return props.tip(p, side)
  const mv = p.peakMove && refName(move(p.peakMove))
  let peak: string
  if (p.peakRank != null && side !== 'speed') {
    const pct = `${Math.round(p.peakRank * 100)}%`
    const phys = side === 'physical'
    peak = mv
      ? t(phys ? 'builder.balance.peakPhysMove' : 'builder.balance.peakSpecMove', { pct, move: mv })
      : t(phys ? 'builder.balance.peakPhys' : 'builder.balance.peakSpec', { pct })
  } else {
    const more = `${Math.round((p.peak / p.value - 1) * 100)}%`
    peak = mv ? t('builder.balance.peakTipMove', { pct: more, move: mv }) : t('builder.balance.peakTip', { pct: more })
  }
  return `${props.tip(p, side)} · ${peak}`
}
const hasPeaks = computed(() => props.lanes.some((l) => l.points.some((p) => p.peak)))
const hasPeakShapes = computed(() => props.lanes.some((l) => l.peakShape))

/** A lane's ridge, as an area path in a 1000 × 100 box (stretched to the plot): its height the share at each value;
 * open, its outline alone (the peak's). */
function ridge(s: Shape, open = false): string {
  const step = (s.hi - s.lo) / s.bins.length
  const pts = s.bins.map((b, i) => `L${(at(s.lo + (i + 0.5) * step) * 1000).toFixed(1)} ${(100 - b * 88).toFixed(1)}`)
  return `M${(at(s.lo) * 1000).toFixed(1)} 100${pts.join('')}L${(at(s.hi) * 1000).toFixed(1)} 100${open ? '' : 'Z'}`
}

// The plot's width, to stack the icons that would overlap: each a row up from the first that has room, up to `ROWS`
// (past them, on the row whose last is farthest back).
const plots = useTemplateRef<HTMLElement[]>('plots')
const { width } = useElementSize(() => plots.value?.[0])
const ROOM = 28
const ROWS = 3
const rows = computed(() => props.rows ?? ROWS)
const legendBody = useTemplateRef<HTMLElement>('legendBody')
const foundSet = computed(() => new Set(props.found ?? []))
const dimmed = computed(() => props.lanes.some((l) => l.points.some((p) => foundSet.value.has(p.pokemon))))
const placed = computed(() =>
  props.lanes.map((l) => {
    const byValue = [...l.points].sort((a, b) => a.value - b.value)
    const isFound = (p: Plotted) => foundSet.value.has(p.pokemon)
    if (!byValue.some(isFound)) {
      const ends: number[] = []
      return byValue.map((p) => {
        const x = at(p.value) * (width.value || 1)
        let row = ends.findIndex((end) => x - end >= ROOM)
        if (row < 0) row = ends.length < rows.value ? ends.length : ends.indexOf(Math.min(...ends))
        ends[row] = x
        return { p, row, found: false }
      })
    }
    // With picks, they go first, out of order: a row has room where every icon on it is far enough either way.
    const taken: number[][] = []
    return [...byValue.filter(isFound), ...byValue.filter((p) => !isFound(p))].map((p) => {
      const x = at(p.value) * (width.value || 1)
      let row = taken.findIndex((xs) => xs.every((o) => Math.abs(x - o) >= ROOM))
      if (row < 0 && taken.length < rows.value) row = taken.push([]) - 1
      if (row < 0) {
        const gap = (xs: number[]) => Math.min(...xs.map((o) => Math.abs(x - o)))
        row = taken.reduce((best, xs, r) => (gap(xs) > gap(taken[best]!) ? r : best), 0)
      }
      taken[row]!.push(x)
      return { p, row, found: isFound(p) }
    })
  }),
)
</script>

<template>
  <!-- The size container the narrow layout asks: a container query never matches its own element. -->
  <div class="lanes-box">
    <div class="lanes" :class="{ dimmed, 'no-label': noLabel }" :style="{ '--rows': rows }">
      <template v-for="(l, i) in lanes" :key="l.side">
        <div v-if="!noLabel" class="lane-label" :data-side="l.side">
          <CategoryIcon v-if="l.side !== 'speed'" :category="l.side as Side" :tip="false" />
          <span class="lane-text">
            <span v-tip="l.tip" class="lane-name" :class="{ tipped: l.tip }" :tabindex="l.tip ? 0 : undefined">{{
              l.label
            }}</span>
            <span v-if="l.sub" class="lane-sub">{{ l.sub }}</span>
          </span>
        </div>
        <div v-if="state" class="plot" :class="state" :data-side="l.side">
          <span v-if="state === 'none' && !i" class="plot-note muted">{{ t('builder.balance.noMeta') }}</span>
        </div>
        <div v-else ref="plots" class="plot" :data-side="l.side">
          <svg v-if="l.shape" class="meta" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
            <rect
              class="band"
              :x="at(l.shape.q1) * 1000"
              y="0"
              :width="(at(l.shape.q3) - at(l.shape.q1)) * 1000"
              height="100"
            />
            <path class="ridge" :d="ridge(l.shape)" />
            <path v-if="l.peakShape" class="ridge-peak" :d="ridge(l.peakShape, true)" />
          </svg>
          <span v-if="l.shape" class="median" :style="{ left: pct(at(l.shape.median)) }" aria-hidden="true"></span>
          <template v-for="{ p, row } in placed[i]" :key="`peak:${p.pokemon}`">
            <span
              v-if="p.peak"
              class="peak"
              :style="{ left: pct(at(p.value)), width: pct(at(p.peak) - at(p.value)), '--row': row }"
              aria-hidden="true"
            ></span>
          </template>
          <span
            v-for="{ p, row, found } in placed[i]"
            :key="p.pokemon"
            v-tip:group="tipOf(p, l.side)"
            class="mon"
            :class="{ mixed: p.mixed, found }"
            :style="{ left: `clamp(20px, ${pct(at(p.value))}, calc(100% - 20px))`, '--row': row }"
            :aria-label="tipOf(p, l.side)"
            ><PokemonIcon :id="p.pokemon"
          /></span>
          <span
            v-if="noLabel && l.mean !== null"
            class="mean-line"
            :style="{ left: pct(at(l.mean)) }"
            aria-hidden="true"
            ><span v-if="$slots.mean" class="mean-tag" :class="{ before: at(l.mean) > 0.5 }"><slot name="mean" /></span
          ></span>
          <span
            v-if="l.mean !== null"
            v-tip:group="meanTip(l)"
            class="mean"
            :style="{ left: pct(at(l.mean)) }"
            :aria-label="meanTip(l)"
          ></span>
          <span
            v-if="!i"
            v-tip="legendBody"
            class="info"
            tabindex="0"
            role="img"
            :aria-label="legendBody?.textContent ?? undefined"
          >
            <Info :size="14" aria-hidden="true" />
          </span>
        </div>
      </template>
      <div v-if="!state" class="axis" aria-hidden="true">
        <span>← {{ ends[0] }}</span>
        <span>{{ ends[1] }} →</span>
      </div>
      <div hidden>
        <div ref="legendBody" class="legend">
          <span
            ><svg class="key key-ridge" viewBox="0 0 20 12" aria-hidden="true">
              <path d="M0 12C4 12 6 2 10 2S16 12 20 12Z" /></svg
            >{{ t('builder.balance.legendMeta') }}</span
          >
          <span v-if="hasPeakShapes"
            ><svg class="key key-ridge key-ridge-peak" viewBox="0 0 20 12" aria-hidden="true">
              <path d="M0 12C4 12 6 2 10 2S16 12 20 12" /></svg
            >{{ t('builder.balance.legendPeakMeta') }}</span
          >
          <span><span class="key key-band"></span>{{ t('builder.balance.legendBand') }}</span>
          <span><span class="key key-median"></span>{{ t('builder.balance.legendMedian') }}</span>
          <span v-if="hasPeaks"><span class="key key-peak"></span>{{ t('builder.balance.legendPeak') }}</span>
          <span v-if="lanes.some((l) => l.mean !== null)"
            ><span class="key key-mean"></span>{{ t('builder.balance.legendMean') }}</span
          >
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Label, plot. */
.lanes-box {
  container-type: inline-size;
}
.lanes {
  --row-h: 30px;
  display: grid;
  grid-template-columns: 7.5rem minmax(0, 1fr);
  align-items: end;
  gap: 10px 14px;
}
[data-side='physical'] {
  --c: var(--physical);
}
[data-side='special'] {
  --c: var(--special);
}
[data-side='speed'] {
  --c: var(--accent);
}
.lane-label {
  --icon-scale: 1.2;
  grid-column: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding-bottom: 6px;
}
.lane-text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.lane-name {
  font-weight: bold;
}
/* A name with more to it on hover. */
.lane-name.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: help;
}
/* Its caption wraps within the cell: it never runs under the plot. */
.lane-sub {
  font-size: 0.78em;
  color: var(--muted);
  overflow-wrap: anywhere;
}
.plot {
  grid-column: 2;
  position: relative;
  /* The same in every panel: room for its rows of icons, and a little over them for the ridge's peak. */
  height: calc(var(--rows) * var(--row-h) + 14px);
  background: color-mix(in srgb, var(--c) 5%, transparent);
  border-bottom: 2px solid var(--c);
}
/* Placeholders while the meta's side is worked out; with no meta, a word in the first. */
.plot.pending {
  background: var(--border);
  opacity: 0.4;
  animation: pulse 1.2s ease-in-out infinite alternate;
}
@keyframes pulse {
  to {
    opacity: 0.2;
  }
}
.plot.none {
  display: flex;
  align-items: center;
  justify-content: center;
}
.plot-note {
  font-size: 0.9em;
}
.meta {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
.ridge {
  fill: color-mix(in srgb, var(--c) 22%, transparent);
  stroke: var(--c);
  stroke-width: 2px;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.ridge-peak {
  fill: none;
  stroke: var(--c);
  stroke-width: 1.5px;
  stroke-dasharray: 5 4;
  stroke-linejoin: round;
  vector-effect: non-scaling-stroke;
}
.band {
  fill: color-mix(in srgb, var(--ink) 9%, transparent);
}
.median {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  margin-left: -1px;
  background: var(--c);
}
.mon {
  position: absolute;
  bottom: calc(var(--row) * var(--row-h) + 2px);
  transform: translateX(-50%);
  line-height: 0;
  transition: transform 0.12s ease;
}
.mon:hover {
  z-index: 2;
  transform: translateX(-50%) translateY(-2px);
}
/* A pick: on a wash of its lane's color, outlined in it, over the rest; the rest faded while there are any. */
.mon.found {
  z-index: 2;
  background: color-mix(in srgb, var(--c) 22%, var(--panel));
  outline: 2px solid var(--c);
}
.dimmed .mon:not(.found) {
  opacity: 0.45;
}
.dimmed .mon:not(.found):hover {
  opacity: 1;
}
/* Attacking with moves, a line from it to its peak, at its middle's height behind it, a tick at its end. */
.peak {
  position: absolute;
  bottom: calc(var(--row) * var(--row-h) + 14px);
  height: 2px;
  background: color-mix(in srgb, var(--text) 55%, transparent);
}
.peak::after {
  content: '';
  position: absolute;
  right: -1px;
  top: -4px;
  width: 2px;
  height: 10px;
  background: inherit;
}
/* An attacker on both sides: a dot under it, on both lanes. */
.mon.mixed::after {
  content: '';
  position: absolute;
  left: 50%;
  bottom: -1px;
  width: 6px;
  height: 6px;
  margin-left: -3px;
  background: var(--text);
  border: 2px solid var(--panel);
  border-radius: 50%;
}
/* The team's average: a diamond on the line, ringed in the panel's color. */
.mean {
  position: absolute;
  bottom: -8px;
  z-index: 3;
  width: 13px;
  height: 13px;
  margin-left: -6.5px;
  background: var(--text);
  border: 2px solid var(--panel);
  transform: rotate(45deg);
}
/* The legend's icon, at the first plot's top right, over the ridge. */
.info {
  position: absolute;
  top: 4px;
  right: 4px;
  z-index: 4;
  display: inline-flex;
  color: var(--muted);
  cursor: help;
}
.info:hover,
.info:focus-visible {
  color: var(--text);
}
.axis {
  grid-column: 2;
  display: flex;
  justify-content: space-between;
  margin-top: -4px;
  font-size: 0.8em;
  color: var(--muted);
}
/* The legend, in the icon's tooltip: a key per line, two columns, each figure centered in the first and its text
   lined up in the second. */
.legend {
  display: grid;
  grid-template-columns: 20px auto;
  align-items: center;
  gap: 5px 8px;
}
.legend > span {
  display: contents;
}
.legend .key {
  justify-self: center;
}
.key {
  display: inline-block;
  width: 14px;
  height: 10px;
}
/* The ridge's own shape, small: a hump. */
.key-ridge {
  width: 20px;
  height: 12px;
}
.key-ridge path {
  fill: color-mix(in srgb, var(--muted) 30%, transparent);
  stroke: var(--muted);
  stroke-width: 1.5px;
}
.key-band {
  background: color-mix(in srgb, var(--text) 25%, transparent);
  border: 1px solid color-mix(in srgb, var(--text) 40%, transparent);
}
.key-median {
  width: 2px;
  height: 12px;
  background: var(--muted);
}
.key-peak {
  height: 2px;
  background: color-mix(in srgb, var(--text) 55%, transparent);
  box-shadow: inset -2px 0 0 var(--text);
}
.key-mean {
  width: 8px;
  height: 8px;
  background: var(--text);
  transform: rotate(45deg);
}
.key-ridge-peak path {
  fill: none;
  stroke-dasharray: 3 2;
}
/* No label: the plot and its axis alone, across. */
.lanes.no-label {
  grid-template-columns: minmax(0, 1fr);
}
.lanes.no-label > :is(.plot, .axis) {
  grid-column: 1;
}
/* There the meta is the ground, in gray, and the reader's own is what stands out: a line in their color, its diamond at
   its foot. */
.no-label [data-side] {
  --c: var(--muted);
}
.no-label .plot {
  background: var(--cell);
  border-bottom-width: 1px;
}
.no-label .median {
  width: 0;
  background: none;
  border-left: 1px dashed var(--muted);
}
.no-label .mean {
  background: var(--yours-text);
}
.no-label .mean-line {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 2px;
  margin-left: -1px;
  background: var(--yours-text);
}
/* Who it is and its value, on a tag at the line's top, on the side with more room. */
.mean-tag {
  position: absolute;
  top: 0;
  left: 0;
  display: flex;
  align-items: center;
  height: 26px;
  padding-right: 7px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  white-space: nowrap;
  background: var(--tag);
}
.mean-tag.before {
  right: 0;
  left: auto;
}
.no-label .plot {
  margin-top: 26px;
}
.no-label .mean-line {
  top: -26px;
}
/* Narrow: each lane's label over its plot. */
@container (max-width: 480px) {
  .lanes {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
  .lane-label,
  .plot,
  .axis {
    grid-column: 1;
  }
  .lane-label {
    padding: 8px 0 0;
  }
  .lane-text {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: baseline;
    column-gap: 8px;
  }
}
</style>
