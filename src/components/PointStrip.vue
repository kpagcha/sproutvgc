<script setup lang="ts">
import type { Directive } from 'vue'
import { MAX_POINTS } from '@/lib/stats'

// One stat's strip on the damage solver: a bar per number of its points, none to all, filled with the fits' green up
// to its chance there; tags over the bars marking what's worth reading (`marks`); tapped, or dragged along (a finger
// can't land on a cell a few px wide), a bar is picked (`pick`, null tapped again), said by the page under it.
const props = defineProps<{
  /** Each number of points' chance, 0 to 1, none to all. */
  cells: readonly number[]
  marks: readonly { p: number; label: string }[]
  picked: number | null
  /** The strip's name, for a screen reader. */
  label: string
  /** The stat's short name, under the strip between its ends. */
  stat: string
  cellLabel: (p: number, chance: number) => string
  /** Drawn as the opponent's grid (`FitGrid`) is, a row of it: each number of points a square as green as its share
   * fits, no 50% and 90% lines (what fits, not thresholds to reach). */
  heat?: boolean
}>()
const emit = defineEmits<{ pick: [p: number | null] }>()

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
  const p = Math.max(0, Math.min(MAX_POINTS, Math.floor(((e.clientX - r.left) / r.width) * (MAX_POINTS + 1))))
  if (props.picked !== p) emit('pick', p)
}
function up() {
  // Its click lands on the strip, not a cell, once captured: nothing to swallow then.
  if (drag?.on) setTimeout(() => (dragged = false))
  drag = null
}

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
  <span class="strip-wrap" :class="{ heat }">
    <!-- Its tags over their bars. -->
    <span v-stack-ticks class="ticks" aria-hidden="true">
      <span v-for="m in marks" :key="m.p" class="tick" :style="{ '--at': (m.p + 0.5) / (MAX_POINTS + 1) }">{{
        m.label
      }}</span>
    </span>
    <span
      class="strip"
      role="group"
      :aria-label="label"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
    >
      <button
        v-for="(c, p) in cells"
        :key="p"
        type="button"
        class="strip-cell"
        :class="{ mark: markedAt(p), picked: picked === p }"
        :style="{ '--cov': `${Math.round(c * 100)}%`, '--heat': c > 0 ? `${Math.round(16 + 64 * c)}%` : '0%' }"
        :aria-label="cellLabel(p, c)"
        :aria-pressed="picked === p"
        @click="tap(p)"
      ></button>
      <!-- The 50% and 90% lines named at their right end, past the strip. -->
      <template v-if="!heat">
        <span class="guide-label" style="top: 10%" aria-hidden="true">90%</span>
        <span class="guide-label" style="top: 50%" aria-hidden="true">50%</span>
      </template>
    </span>
    <span class="strip-ends muted"
      ><span>0</span><span>{{ stat }}</span
      ><span>{{ MAX_POINTS }}</span></span
    >
  </span>
</template>

<style scoped>
.strip-wrap {
  display: flex;
  flex-direction: column;
  gap: 2px;
  /* Room at the right for the lines' names. */
  padding-right: 2.4em;
}
/* A second strip (two stats in play) set apart from the first's line under it. */
.strip-wrap + .strip-wrap {
  margin-top: 10px;
}
.strip {
  position: relative;
  display: grid;
  background: var(--panel-alt);
  grid-template-columns: repeat(33, minmax(0, 1fr));
  height: 40px;
  border: 1px solid var(--border);
  /* Dragged sideways, the bars picked in turn; vertically, the page scrolls. */
  touch-action: pan-y;
  user-select: none;
}
/* Each cell a bar filled up to its chance, so the chance is seen rising with the points; over the lines, which show
   only where a bar doesn't reach. */
.strip-cell {
  position: relative;
  z-index: 1;
  min-width: 0;
  padding: 0;
  background: linear-gradient(to top, var(--m2-bg) var(--cov), transparent var(--cov));
  border: 0;
  cursor: pointer;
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
  font-size: 0.6875em;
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
  outline: 2px solid var(--ink);
}
/* Hover only where there's a pointer that hovers: a tap's would stay on the cell once it's unpicked. */
@media (hover: hover) {
  .strip-cell:hover {
    position: relative;
    z-index: 2;
    outline: 2px solid var(--ink);
  }
}
.strip-cell:focus-visible {
  position: relative;
  z-index: 2;
  outline: 2px solid var(--ink);
}
.strip-cell.mark {
  box-shadow: inset 0 0 0 2px var(--accent);
}
.strip-ends {
  display: flex;
  justify-content: space-between;
  font-size: 0.75em;
}
/* Its tags over the strip, each over its cell: its place along the strip both where it's anchored and how far it's
   shifted back by its own width, so the first is flush left, the last flush right, and none past the edges; a tag that
   would overlap one a level up (`vStackTicks`). */
.ticks {
  position: relative;
  height: calc(var(--levels, 1) * 1.5em);
  font-size: 0.75em;
}
.tick {
  position: absolute;
  bottom: calc(var(--lv, 0) * 1.5em);
  left: calc(var(--at) * 100%);
  padding-bottom: 4px;
  line-height: 1.2;
  font-weight: bold;
  white-space: nowrap;
  color: var(--accent);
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
