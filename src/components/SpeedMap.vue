<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { ChevronsDown, ChevronsUp, Minus } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { NatureEffect } from '@/lib/stats'
import PokemonIcon from '@/components/PokemonIcon'

// The speed solver's answer as one picture: the two on one Speed axis, each its whole range (any nature, any points, at
// its modifiers) a dim band behind its rows; a row per nature it could have, a thin rail from its Speed at no points to
// its Speed at all of them, solid where the order puts it, its nature a chevron capping the rail's start rather than a
// label. The builds its table has of it ticks on their row, filled where they fit and hollow where they're ruled out,
// their Speed and share under them, staggered onto lines of their own where they'd overlap; a tap using one, and one lit
// as its table row, column or cell is hovered. One whose Speed is known a diamond, and a line down the map at it.
export interface MapRow {
  effect: NatureEffect
  /** Its Speeds from no points to all of them; one Speed when its points are known. */
  whole: readonly [number, number]
  /** The Speeds that fit, if any. */
  fit: readonly [number, number] | null
  /** What fits, in words: its points (or whether it fits, at one Speed). */
  text: string
}
export interface MapMark {
  effect: NatureEffect
  points: number
  speed: number
  /** Its share of the side's sets at what's given of it; null with none to go by. */
  share: number | null
  fits: boolean
}
export interface MapSide {
  s: 'a' | 'b'
  id: PokemonId
  name: string
  /** Its whole range: the slowest and fastest it could be at its modifiers. */
  range: readonly [number, number]
  /** Its Speed where the order puts it, in words; and an end of it only as a speed tie. */
  verdict: string | null
  note: string | null
  /** Its nature worked out: its rows capped by their nature. */
  natures: boolean
  rows: MapRow[]
  marks: MapMark[]
}
const props = defineProps<{
  sides: readonly MapSide[]
  /** The builds lit, by side, as `effect:points`. */
  lit?: Partial<Record<'a' | 'b', string>>
  /** The mark picked, by side, as `effect:points`: its table row or column highlighted. */
  picked?: Partial<Record<'a' | 'b', string>>
}>()
const emit = defineEmits<{ pick: [s: 'a' | 'b', key: string] }>()
/** The mark under the pointer: a line down the map at its Speed, as the one picked has. */
const hovered = ref<{ s: 'a' | 'b'; speed: number } | null>(null)
const probe = computed(() => {
  if (hovered.value) return hovered.value
  for (const x of props.sides) {
    const k = props.picked?.[x.s]
    const m = k && x.marks.find((y) => keyOf(y) === k)
    if (m) return { s: x.s, speed: m.speed }
  }
  return null
})

const EFFECT_ICONS = { up: ChevronsUp, neutral: Minus, down: ChevronsDown }

const axis = computed(() => {
  const all = props.sides.flatMap((x) => [...x.range, ...x.rows.flatMap((r) => [...r.whole])])
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(1, (hi - lo) * 0.02)
  return { from: lo - pad, to: hi + pad }
})
const frac = (v: number) => (v - axis.value.from) / (axis.value.to - axis.value.from)
const pos = (v: number) => `${frac(v) * 100}%`
const span = (r: readonly [number, number]) => `${(frac(r[1]) - frac(r[0])) * 100}%`
const point = (r: MapRow) => r.whole[0] === r.whole[1]
const keyOf = (m: { effect: NatureEffect; points: number }) => `${m.effect}:${m.points}`

/** A side known at one Speed (one row, one Speed): a line down the map at it. */
const guides = computed(() =>
  props.sides.flatMap((x) =>
    x.rows.length === 1 && point(x.rows[0]!) ? [{ s: x.s, speed: x.rows[0]!.whole[0] }] : [],
  ),
)

// The marks' labels, never overlapping: each placed on the first line under its row where it clears the one before it
// there, by its width as drawn (estimated from its characters, as measured at the label's size) at the lanes' width in
// pixels.
const lanes = useTemplateRef<HTMLElement>('lanes')
const { width: laneWidth } = useElementSize(lanes)
const LABEL_GAP = 6
const labelText = (m: MapMark) => ({
  speed: String(m.speed),
  share: [t('speed.points', { n: m.points }), m.share !== null ? percent(m.share) : ''].filter(Boolean).join(' · '),
})
const labelWidth = (m: MapMark) => {
  const l = labelText(m)
  return l.speed.length * 8.5 + 4 + l.share.length * 7 + 2
}
function placed(x: MapSide, r: MapRow) {
  const marks = x.marks.filter((m) => m.effect === r.effect).sort((p, q) => p.speed - q.speed)
  const ends: number[] = []
  return marks.map((m) => {
    const w = labelWidth(m)
    // Kept within the lane: one near an end shifted inwards.
    const left = Math.max(0, Math.min(laneWidth.value - w, frac(m.speed) * laneWidth.value - w / 2))
    let line = ends.findIndex((end) => left >= end + LABEL_GAP)
    if (line < 0) line = ends.length
    ends[line] = left + w
    return { m, line, center: left + w / 2 }
  })
}
const layout = computed(() =>
  props.sides.map((x) => ({
    x,
    rows: x.rows.map((r) => {
      const marks = placed(x, r)
      return { r, marks, lines: marks.length ? Math.max(...marks.map((p) => p.line)) + 1 : 0 }
    }),
  })),
)
</script>

<template>
  <figure class="map" :aria-label="t('reverse.map.title')">
    <figcaption class="title">{{ t('reverse.map.title') }}</figcaption>
    <div class="grid">
      <!-- A line down the map at each Speed known, its number at the top; the lanes' width measured here. -->
      <div ref="lanes" class="overlay" aria-hidden="true">
        <span v-for="g in guides" :key="g.s" class="guide" :class="g.s" :style="{ left: pos(g.speed) }"
          ><span class="guide-label">{{ g.speed }}</span></span
        ><span v-if="probe" class="guide probe" :class="probe.s" :style="{ left: pos(probe.speed) }"
          ><span class="guide-label">{{ probe.speed }}</span></span
        >
      </div>
      <section v-for="{ x, rows } in layout" :key="x.s" class="side" :class="x.s" :aria-label="x.name">
        <header class="side-head">
          <PokemonIcon :id="x.id" class="head-icon" /><span class="side-name">{{ x.name }}</span
          ><span v-if="x.verdict" class="verdict">{{ x.verdict }}</span
          ><span v-if="x.note" class="note">{{ x.note }}</span>
        </header>
        <div class="rows">
          <!-- Its whole range, dim behind its rows. -->
          <div class="band" aria-hidden="true">
            <span class="range" :style="{ left: pos(x.range[0]), width: span(x.range) }" />
          </div>
          <div v-for="{ r, marks, lines } in rows" :key="r.effect" class="row" :class="{ out: !r.fit }">
            <div class="lane" :style="{ '--lines': lines }">
              <template v-if="!point(r)">
                <!-- Its nature, capping the rail's start. -->
                <span
                  v-if="x.natures"
                  class="cap"
                  :style="{ left: pos(r.whole[0]) }"
                  :aria-label="t(`speed.effect.${r.effect}`)"
                  role="img"
                  ><component :is="EFFECT_ICONS[r.effect]" :size="14" aria-hidden="true"
                /></span>
                <span class="rail" :style="{ left: pos(r.whole[0]), width: span(r.whole) }" />
                <span v-if="r.fit" class="fit" :style="{ left: pos(r.fit[0]), width: span(r.fit) }" />
              </template>
              <span v-else class="diamond" :class="{ hollow: !r.fit }" :style="{ left: pos(r.whole[0]) }" />
              <!-- Its table's builds: a tick each, its Speed and share under it on the first line it clears. -->
              <template v-for="{ m, line, center } in marks" :key="keyOf(m)">
                <button
                  type="button"
                  class="tick"
                  :class="{ fits: m.fits, lit: lit?.[x.s] === keyOf(m) || picked?.[x.s] === keyOf(m) }"
                  :style="{ left: pos(m.speed) }"
                  :aria-label="t('reverse.map.mark', { n: m.points, speed: m.speed })"
                  :aria-pressed="picked?.[x.s] === keyOf(m)"
                  @pointerenter="
                    (e: PointerEvent) => e.pointerType === 'mouse' && (hovered = { s: x.s, speed: m.speed })
                  "
                  @pointerleave="hovered = null"
                  @click="emit('pick', x.s, keyOf(m))"
                />
                <span
                  class="mark-label"
                  :class="{ lit: lit?.[x.s] === keyOf(m), out: !m.fits }"
                  :style="{ left: laneWidth ? `${center}px` : pos(m.speed), '--line': line }"
                  aria-hidden="true"
                  ><b>{{ labelText(m).speed }}</b
                  ><span v-if="labelText(m).share" class="share">{{ labelText(m).share }}</span></span
                >
              </template>
            </div>
            <span class="row-text"
              ><span class="fit-pts">{{ r.text }}</span
              ><span v-if="r.fit && r.fit[0] !== r.fit[1]" class="fit-speeds">{{ r.fit[0] }}–{{ r.fit[1] }}</span></span
            >
          </div>
        </div>
      </section>
    </div>
  </figure>
</template>

<style scoped>
.map {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}
.title {
  font-size: 1.125em;
  font-weight: bold;
}
/* Two columns, the same for every row: its lane (room at its start for the nature's cap), then what fits; the lines
   down the map and each side's band over the lanes' column alone. */
.grid {
  --cap: 24px;
  --text-w: 104px;
  --gap: 12px;
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 14px;
}
.overlay,
.band {
  position: absolute;
  left: var(--cap);
  right: calc(var(--text-w) + var(--gap));
  pointer-events: none;
}
.overlay {
  top: 0;
  bottom: 0;
  z-index: 1;
}
.guide {
  position: absolute;
  top: 14px;
  bottom: 0;
  border-left: 1px solid var(--accent);
}
.guide.b {
  border-left: 1px dashed var(--opponent);
}
/* A mark hovered or picked: a stronger line down the map at its Speed, to read it against the other one. */
.guide.probe {
  top: 14px;
  border-left: 2px solid var(--text);
}
.guide-label {
  position: absolute;
  bottom: 100%;
  left: 0;
  font-size: 0.75em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
}
.side {
  --side: var(--accent);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.side.b {
  --side: var(--opponent);
}
/* Over the lines down the map, which pass behind its text. */
.side-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-self: flex-start;
  gap: 2px 8px;
  padding: 0 6px 0 8px;
  background: var(--panel);
  border-left: 4px solid var(--side);
}
.head-icon {
  margin: -6px -4px;
}
.side-name,
.verdict {
  font-weight: bold;
}
.note {
  color: var(--muted);
  font-size: 0.875em;
}
.rows {
  position: relative;
  display: flex;
  flex-direction: column;
}
/* Its whole range: a dim band in its color behind its rows. */
.band {
  top: 2px;
  bottom: 2px;
}
.range {
  position: absolute;
  top: 0;
  bottom: 0;
  background: color-mix(in srgb, var(--side) 9%, transparent);
  border-inline: 1px solid color-mix(in srgb, var(--side) 30%, transparent);
}
.row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--text-w);
  align-items: start;
  column-gap: var(--gap);
}
/* Its lane: the rail in its top 24px, then a line of 15px for each line its marks' labels take. */
.lane {
  --bar: 24px;
  --label-h: 15px;
  position: relative;
  height: calc(var(--bar) + var(--lines) * var(--label-h) + 4px);
  margin-left: var(--cap);
}
.rail,
.fit,
.diamond,
.tick,
.cap {
  position: absolute;
  top: calc(var(--bar) / 2);
}
.rail {
  height: 2px;
  background: color-mix(in srgb, var(--text) 35%, transparent);
  transform: translateY(-50%);
}
.fit {
  height: 10px;
  background: var(--side);
  border: 2px solid var(--ink);
  transform: translateY(-50%);
}
/* Its nature, a chevron (or a dash, neutral) just before the rail's start. */
.cap {
  display: flex;
  color: var(--muted);
  transform: translate(calc(-100% - 4px), -50%);
}
.row:not(.out) .cap {
  color: var(--text);
}
.diamond {
  width: 14px;
  height: 14px;
  background: var(--side);
  border: 2px solid var(--ink);
  transform: translate(-50%, -50%) rotate(45deg);
}
.diamond.hollow {
  background: var(--panel);
}
/* A build: a tick across the rail, filled where it fits, hollow where it's ruled out; a wider target than it looks. */
.tick {
  z-index: 1;
  width: 6px;
  height: 18px;
  padding: 0;
  background: var(--panel);
  border: 2px solid color-mix(in srgb, var(--text) 55%, transparent);
  cursor: pointer;
  transform: translate(-50%, -50%);
  transition:
    transform 0.15s ease-out,
    box-shadow 0.15s ease-out;
}
.tick::before {
  content: '';
  position: absolute;
  inset: -6px -8px;
}
.tick.fits {
  background: var(--text);
  border-color: var(--ink);
}
.tick:hover,
.tick.lit {
  z-index: 2;
  transform: translate(-50%, -50%) scaleY(1.25);
  box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 70%, transparent);
}
.tick:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
/* Its Speed and share under it, on its line. */
.mark-label {
  position: absolute;
  top: calc(var(--bar) + var(--line) * var(--label-h));
  display: inline-flex;
  gap: 4px;
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
  line-height: var(--label-h);
  white-space: nowrap;
  transform: translateX(-50%);
  pointer-events: none;
}
.mark-label.out b {
  color: var(--muted);
}
.mark-label .share {
  color: var(--muted);
}
.mark-label.lit b {
  color: var(--accent);
}
.row-text {
  display: flex;
  flex-direction: column;
  padding-top: 3px;
  font-size: 0.875em;
  line-height: 1.2;
}
.fit-pts {
  font-weight: bold;
}
.row.out .fit-pts {
  color: var(--muted);
  font-weight: normal;
}
.fit-speeds {
  color: var(--muted);
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
}
@media (prefers-reduced-motion: reduce) {
  .tick {
    transition: none;
  }
}
/* On phones the lanes the whole width: what fits a line under each, its points and Speeds side by side. */
@media (max-width: 720px) {
  .grid {
    --text-w: 0px;
    --gap: 0px;
  }
  .row {
    grid-template-columns: minmax(0, 1fr);
  }
  .row-text {
    flex-direction: row;
    gap: 6px;
    margin: 0 0 4px var(--cap);
    padding-top: 0;
    font-size: 0.8125em;
  }
}
</style>
