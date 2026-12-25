<script setup lang="ts">
import { computed, shallowRef, type Directive } from 'vue'
import SpeedDialChip from '@/components/SpeedDialChip.vue'
import { percent } from '@/data/meta'
import type { StatId } from '@/data/pokemon'
import { t } from '@/i18n'
import { probeDial } from '@/lib/speedDial'
import type { NatureEffect } from '@/lib/stats'

// One stat's strip on the damage solver: a bar per value of the stat, its lowest to its highest (`from` the first), so
// a bar is one total whatever nature and points give it, filled with the fits' green up to its chance there (none
// where nothing's known of it); a value no nature and points can give hatched (`ways` none). Tags over the bars mark
// what's worth reading (`marks`); tapped, or dragged along (a finger can't land on a cell a few px wide), a bar is
// picked (`pick`, null tapped again), said by the page under it. The bar hovered, else the one picked, read under the
// strip as the speed solver's map reads a Speed: the value, a compact chip per nature effect reaching it with the
// points giving it, and the share of the meta's sets at it, where some run it (`shares`). The line there whether or not
// a bar's read, so reading one moves nothing.
const props = defineProps<{
  /** Each value's chance, 0 to 1, the lowest first; null where nothing's known of it. */
  cells: readonly (number | null)[]
  marks: readonly { p: number; label: string }[]
  picked: number | null
  /** The strip's name, for a screen reader. */
  label: string
  /** The stat's short name, under the strip between its ends. */
  stat: string
  /** The stat's value at the first bar. */
  from: number
  cellLabel: (value: number, chance: number | null) => string
  /** Every way to a bar's value: at each nature effect, the points giving it (none where it can't). */
  ways: (bar: number) => readonly { effect: NatureEffect; points: readonly number[] }[]
  /** Per bar, the share of the sets at its value; null where none run it. */
  shares?: readonly (number | null)[]
  /** The stat, for the chips' nature effects. */
  statId?: StatId
  /** Whose stat it is, for the chips' color: yours (`a`) or the opponent's (`b`, the default). */
  side?: 'a' | 'b'
  /** Drawn as the opponent's grid (`FitGrid`) is, a row of it: each number of points a square as green as its share
   * fits, no 50% and 90% lines (what fits, not thresholds to reach). */
  heat?: boolean
}>()
const emit = defineEmits<{ pick: [p: number | null] }>()
const last = computed(() => props.cells.length - 1)

function tap(p: number) {
  // A drag along the strip just ended on it: picked already, not unpicked by the click that follows.
  if (dragged) return void (dragged = false)
  emit('pick', props.picked === p ? null : p)
}
/** It takes over once it's moved sideways a few px; a tap alone is the cell's click, a vertical move the page's scroll
 * (`touch-action: pan-y`). */
let drag: { x: number; id: number; on: boolean } | null = null
let dragged = false
function down(e: PointerEvent) {
  if (e.button !== 0) return
  dragged = false
  drag = { x: e.clientX, id: e.pointerId, on: false }
}
function move(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  const strip = e.currentTarget as HTMLElement
  if (!drag.on) {
    if (Math.abs(e.clientX - drag.x) < 4) return
    drag.on = dragged = true
    strip.setPointerCapture(e.pointerId)
  }
  const r = strip.getBoundingClientRect()
  const n = props.cells.length
  const p = Math.max(0, Math.min(n - 1, Math.floor(((e.clientX - r.left) / r.width) * n)))
  if (props.picked !== p) emit('pick', p)
}
function up() {
  // Its click lands on the strip, not a cell, once captured: nothing to swallow then.
  if (drag?.on) setTimeout(() => (dragged = false))
  drag = null
}

/** The bar under the pointer, read in place of the one picked while it's there. */
const hovered = shallowRef<number | null>(null)
function hover(e: PointerEvent, p: number | null) {
  if (e.pointerType === 'mouse') hovered.value = p
}
/** Each bar's ways, worked out once per strip. */
const waysAt = computed(() => props.cells.map((_, p) => props.ways(p)))
const unreachable = (p: number) => waysAt.value[p]!.every((w) => !w.points.length)
/** What's read under the strip: the bar read (hovered, else picked), else the last bar, unseen, holding its room. */
const read = computed(() => {
  const p = hovered.value ?? props.picked
  const at = p ?? last.value
  // Only the nature effects reaching it, a compact chip each; none reaching it, said so.
  const chips = waysAt.value[at]!.filter((w) => w.points.length).map(({ effect, points }) => {
    const text =
      points.length > 1
        ? t('reverse.map.pts', { from: Math.min(...points), to: Math.max(...points) })
        : t(points[0] === 1 ? 'reverse.map.pt' : 'reverse.map.ptsN', { n: points[0]! })
    return probeDial(effect, [...points], 'fits', text, false)
  })
  return { shown: p !== null, value: props.from + at, chips, share: props.shares?.[at] ?? null }
})

const markedAt = (p: number) => props.marks.some((m) => m.p === p)
/**
 * The tags stacked as drawn: each on the lowest level where it clears, by a few pixels, those already there, left to
 * right; their widths (a "Best, 98.4%" far wider than a "50%") and how far each is shifted back by its own width being
 * what a count of cells can't tell. Again as the tags change and as the strip is resized.
 */
const TICK_GAP = 6
function stackTicks(el: HTMLElement) {
  const tags = [...el.children] as HTMLElement[]
  for (const tag of tags) tag.style.setProperty('--lv', '0')
  const spans = tags
    .map((tag) => ({ tag, rect: tag.getBoundingClientRect() }))
    .sort((a, b) => a.rect.left - b.rect.left)
  const rights: number[] = []
  for (const { tag, rect } of spans) {
    let lv = rights.findIndex((right) => rect.left >= right + TICK_GAP)
    if (lv < 0) lv = rights.length
    rights[lv] = rect.right
    tag.style.setProperty('--lv', String(lv))
  }
  el.style.setProperty('--levels', String(Math.max(1, rights.length)))
}
const tickObservers = new WeakMap<HTMLElement, ResizeObserver>()
const vStackTicks: Directive<HTMLElement> = {
  mounted(el) {
    stackTicks(el)
    const ro = new ResizeObserver(() => stackTicks(el))
    ro.observe(el)
    tickObservers.set(el, ro)
  },
  updated: stackTicks,
  unmounted(el) {
    tickObservers.get(el)?.disconnect()
  },
}
</script>

<template>
  <span class="strip-wrap" :class="[side ?? 'b', { heat }]">
    <!-- Its tags over their bars. -->
    <span v-stack-ticks class="ticks" aria-hidden="true">
      <span v-for="m in marks" :key="m.p" class="tick" :style="{ '--at': (m.p + 0.5) / cells.length }">{{
        m.label
      }}</span>
    </span>
    <span
      class="strip"
      :style="{ '--n': cells.length }"
      role="group"
      :aria-label="label"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @pointerleave="hover($event, null)"
    >
      <button
        v-for="(c, p) in cells"
        :key="p"
        type="button"
        class="strip-cell"
        :class="{ mark: markedAt(p), picked: picked === p, unreachable: unreachable(p) }"
        :style="{
          '--cov': `${Math.round((c ?? 0) * 100)}%`,
          '--heat': c ? `${Math.round(16 + 69 * c)}%` : '0%',
        }"
        :aria-label="unreachable(p) ? t('calc.reverse.unreachable', { stat, n: from + p }) : cellLabel(from + p, c)"
        :aria-pressed="picked === p"
        @click="tap(p)"
        @pointerenter="hover($event, p)"
      ></button>
      <!-- The 50% and 90% lines named at their right end, past the strip. -->
      <template v-if="!heat">
        <span class="guide-label" style="top: 10%" aria-hidden="true">90%</span>
        <span class="guide-label" style="top: 50%" aria-hidden="true">50%</span>
      </template>
    </span>
    <span class="strip-ends muted"
      ><span>{{ from }}</span
      ><span>{{ stat }}</span
      ><span>{{ from + last }}</span></span
    >
    <!-- The bar read: its value, a chip per nature effect with the points giving it, and the sets at it. -->
    <span class="read" :class="[side ?? 'b', { unseen: !read.shown }]" role="status" :aria-hidden="!read.shown"
      ><b class="read-value">{{ read.value }}</b
      ><SpeedDialChip v-for="d in read.chips" :key="d.effect" :d="d" :stat="statId" compact /><span
        v-if="!read.chips.length"
        class="muted"
        >{{ t('calc.reverse.readNone') }}</span
      ><span v-if="read.share !== null" class="read-share muted">{{
        t('calc.reverse.readSets', { pct: percent(read.share) })
      }}</span></span
    >
  </span>
</template>

<style scoped>
/* Its marks in its side's color. */
.strip-wrap {
  --side-text: var(--theirs-text);
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* Room at the right for the lines' names. */
  padding-right: 2.8em;
}
.strip-wrap.a {
  --side-text: var(--yours-text);
}
/* A second strip (two stats in play) set apart from the first's line under it. */
.strip-wrap + .strip-wrap {
  margin-top: 10px;
}
.strip {
  position: relative;
  display: grid;
  background: var(--panel-alt);
  grid-template-columns: repeat(var(--n), minmax(0, 1fr));
  height: 40px;
  border: 1px solid var(--line);
  /* Dragged sideways, the bars picked in turn; vertically, the page scrolls. */
  touch-action: pan-y;
  user-select: none;
}
/* Each cell a bar filled up to its chance, so the chance is seen rising with the stat; over the lines, which show
   only where a bar doesn't reach. */
.strip-cell {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding: 0;
  background: linear-gradient(to top, var(--fit) var(--cov), transparent var(--cov));
  border: 0;
  cursor: pointer;
}
/* A value no nature and points give: hatched, nothing to fill. */
.strip-cell.unreachable {
  background: repeating-linear-gradient(
    -45deg,
    transparent 0 3px,
    color-mix(in srgb, var(--text) 14%, transparent) 3px 4px
  );
}
.strip-cell + .strip-cell {
  border-left: 1px solid color-mix(in srgb, var(--border) 40%, transparent);
}
/* Faint dashed lines across at 50% and 90%, behind the bars, named at their right end, so a tag's bar is seen as the
   first to cross its line. */
.strip::before,
.strip::after {
  position: absolute;
  right: 0;
  left: 0;
  pointer-events: none;
  content: '';
  border-top: 1px dashed color-mix(in srgb, var(--text) 35%, transparent);
}
.strip::before {
  top: 10%;
}
.strip::after {
  top: 50%;
}
.guide-label {
  position: absolute;
  left: 100%;
  padding-left: 4px;
  font-size: 0.81em;
  line-height: 1;
  color: var(--muted);
  white-space: nowrap;
  translate: 0 -50%;
  pointer-events: none;
}
/* Picked, hovered or focused: an outline around the cell, over its neighbours, so a tag's mark inside it stays whole,
   the two nested rather than drawn over each other. */
.strip-cell.picked {
  position: relative;
  z-index: 2;
  outline: 2px solid var(--text);
}
/* Hover only where there's a pointer that hovers: a tap's would stay on the cell once it's unpicked. */
@media (hover: hover) {
  .strip-cell:hover {
    position: relative;
    z-index: 2;
    outline: 2px solid var(--text);
  }
}
.strip-cell:focus-visible {
  position: relative;
  z-index: 2;
  outline: 2px solid var(--text);
}
/* Over the whole cell, its divider with the previous one too, so the outline picked around it is even on every side. */
.strip-cell.mark::after {
  position: absolute;
  inset: 0;
  pointer-events: none;
  content: '';
  box-shadow: inset 0 0 0 2px var(--side-text);
}
.strip-cell + .strip-cell.mark::after {
  left: -1px;
}
/* The bar read: its values a line each, the value, its chips and the sets at it, columns lined up; unseen with none
   read, holding its room. */
.read {
  --side: var(--opponent);
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  align-items: center;
  /* As tall with no chips as with them, so reading a bar moves nothing. */
  min-height: 1.75em;
  margin-top: 6px;
  font-size: 0.875em;
}
.read.a {
  --side: var(--accent);
}
.read.unseen {
  visibility: hidden;
}
.read-value {
  min-width: 3ch;
  font-variant-numeric: tabular-nums;
}
.read-share {
  white-space: nowrap;
}
.strip-ends {
  display: flex;
  justify-content: space-between;
  font-size: 0.81em;
}
/* Its tags over the strip, each over its cell: its place along the strip both where it's anchored and how far it's
   shifted back by its own width, so the first is flush left, the last flush right, and none past the edges; a tag that
   would overlap one a level up (`vStackTicks`). */
.ticks {
  position: relative;
  height: calc(var(--levels, 1) * 1.5em);
  font-size: 0.81em;
}
.tick {
  position: absolute;
  bottom: calc(var(--lv, 0) * 1.5em);
  left: calc(var(--at) * 100%);
  padding-bottom: 4px;
  line-height: 1.2;
  font-weight: bold;
  white-space: nowrap;
  color: var(--side-text);
  transform: translateX(calc(var(--at) * -100%));
}
/* As the grid: each square full height, green as far as it fits, on the grid's ground and frame; no threshold lines,
   nor room for their names. */
.strip-wrap.heat {
  padding-right: 0;
}
.heat .strip {
  height: 26px;
  border: 2px solid var(--border);
}
.heat .strip::before,
.heat .strip::after {
  display: none;
}
.heat .strip-cell {
  background: color-mix(in srgb, var(--good) var(--heat), var(--panel-alt));
}
.heat .strip-cell + .strip-cell {
  border-left-color: color-mix(in srgb, var(--text) 6%, transparent);
}
</style>
