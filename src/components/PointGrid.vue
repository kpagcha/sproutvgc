<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { MAX_POINTS } from '@/lib/stats'

// Two stats' plane on the damage solver, in place of their two strips (`PointStrip`) when two of yours are in play,
// neither Speed: a cell per pair of their points, the first stat up and the second across, none to all, washed in the
// fits' green as deep as its chance there; a line along every edge where the chance crosses 50%, 90% or 100%, so each
// goal's frontier reads as a staircase (as the speed solver's Head to head); the cheapest build reaching each goal
// outlined in the accent (`marks`). Tapped, or dragged across with a mouse (a finger's vertical drag scrolls the page),
// a cell is picked (`pick`, null tapped again), said by the page under it; the arrow keys move it, Escape lets it go.
const props = defineProps<{
  /** Each pair of points' chance, 0 to 1: `cells[p][q]`, `p` points in the first stat and `q` in the second. */
  cells: readonly (readonly number[])[]
  marks: readonly { p: number; q: number; label: string }[]
  picked: readonly [number, number] | null
  /** The grid's name, for a screen reader. */
  label: string
  /** The stats' short names: the first up the side, the second along the foot. */
  rowStat: string
  colStat: string
  cellLabel: (p: number, q: number, chance: number) => string
}>()
const emit = defineEmits<{ pick: [at: [number, number] | null] }>()

const N = MAX_POINTS + 1
/** The goals a cell reaches, a line where it changes from a neighbour's. */
const LEVELS = [0.5, 0.9, 1 - 1e-9]
const levelOf = (c: number) => LEVELS.filter((th) => c >= th).length

/** The cells drawn, top row first (the most points in the first stat up): each its wash and its frontier edges. */
const drawn = computed(() => {
  const out: { key: number; style: string }[] = []
  for (let p = MAX_POINTS; p >= 0; p--)
    for (let q = 0; q <= MAX_POINTS; q++) {
      const c = props.cells[p]?.[q] ?? 0
      const lv = levelOf(c)
      const edges: string[] = []
      if (q > 0 && levelOf(props.cells[p]?.[q - 1] ?? 0) !== lv) edges.push('inset 2px 0 0 var(--ink)')
      if (p > 0 && levelOf(props.cells[p - 1]?.[q] ?? 0) !== lv) edges.push('inset 0 -2px 0 var(--ink)')
      out.push({
        key: p * N + q,
        style: `--cov:${Math.round(c * 100)}%${edges.length ? `;box-shadow:${edges.join(',')}` : ''}`,
      })
    }
  return out
})
/** The marks merged by cell, one ring each. */
const rings = computed(() => {
  const by = new Map<number, { p: number; q: number; labels: string[] }>()
  for (const m of props.marks) {
    const k = m.p * N + m.q
    const was = by.get(k)
    if (was) was.labels.push(m.label)
    else by.set(k, { p: m.p, q: m.q, labels: [m.label] })
  }
  return [...by.values()]
})
const ringAt = (p: number, q: number) => rings.value.find((r) => r.p === p && r.q === q)

/** The cell under the pointer, where it hovers: outlined, and said under the grid (what's picked the page's to say,
 * with its Use). */
const hovered = shallowRef<[number, number] | null>(null)
const canHover = window.matchMedia('(hover: hover)').matches
const readout = computed(() => {
  const at = hovered.value
  if (!at) return null
  const [p, q] = at
  const ring = ringAt(p, q)
  return { p, q, c: props.cells[p]?.[q] ?? 0, tag: ring?.labels.join(' · ') ?? '' }
})

function cellAt(e: PointerEvent, el: HTMLElement): [number, number] {
  const r = el.getBoundingClientRect()
  const clamp = (n: number) => Math.max(0, Math.min(MAX_POINTS, n))
  const q = clamp(Math.floor(((e.clientX - r.left) / r.width) * N))
  const p = clamp(MAX_POINTS - Math.floor(((e.clientY - r.top) / r.height) * N))
  return [p, q]
}
const same = (a: readonly [number, number] | null, b: readonly [number, number] | null) =>
  !!a && !!b && a[0] === b[0] && a[1] === b[1]

/** It takes over once it's moved a few px; a tap alone picks (or lets go of) the cell, a touch's vertical move the
 * page's scroll (`touch-action: pan-y`). */
let drag: { x: number; y: number; id: number; on: boolean } | null = null
function down(e: PointerEvent) {
  if (e.button !== 0) return
  drag = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false }
}
function move(e: PointerEvent) {
  const el = e.currentTarget as HTMLElement
  if (canHover && e.pointerType === 'mouse') hovered.value = cellAt(e, el)
  if (!drag || e.pointerId !== drag.id) return
  if (!drag.on) {
    if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return
    drag.on = true
    el.setPointerCapture(e.pointerId)
  }
  const at = cellAt(e, el)
  if (!same(props.picked, at)) emit('pick', at)
}
function up(e: PointerEvent) {
  if (drag && e.pointerId === drag.id && !drag.on) {
    const at = cellAt(e, e.currentTarget as HTMLElement)
    emit('pick', same(props.picked, at) ? null : at)
  }
  drag = null
}
function cancel() {
  drag = null
}
function key(e: KeyboardEvent) {
  const step = e.shiftKey ? 5 : 1
  const [p, q] = props.picked ?? [0, 0]
  const clamp = (n: number) => Math.max(0, Math.min(MAX_POINTS, n))
  const to: Record<string, [number, number]> = {
    ArrowUp: [clamp(p + step), q],
    ArrowDown: [clamp(p - step), q],
    ArrowRight: [p, clamp(q + step)],
    ArrowLeft: [p, clamp(q - step)],
    Home: [p, 0],
    End: [p, MAX_POINTS],
  }
  if (e.key === 'Escape' && props.picked) emit('pick', null)
  else if (to[e.key]) emit('pick', props.picked ? to[e.key]! : [p, q])
  else return
  e.preventDefault()
}
const ariaNow = computed(() => {
  const at = props.picked
  return at ? props.cellLabel(at[0], at[1], props.cells[at[0]]?.[at[1]] ?? 0) : undefined
})
</script>

<template>
  <span class="grid-wrap">
    <span class="side muted" aria-hidden="true"
      ><span>{{ MAX_POINTS }}</span
      ><span class="side-stat">{{ rowStat }}</span
      ><span>0</span></span
    >
    <span
      class="plane"
      role="slider"
      tabindex="0"
      :aria-label="label"
      :aria-valuetext="ariaNow"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="cancel"
      @pointerleave="hovered = null"
      @keydown="key"
    >
      <span v-memo="[drawn]" class="cells" aria-hidden="true">
        <span v-for="c in drawn" :key="c.key" class="cell" :style="c.style"></span>
      </span>
      <!-- Faint quarter lines, so a cell's points can be read off the axes. -->
      <span class="guides" aria-hidden="true"></span>
      <span
        v-for="r in rings"
        :key="`${r.p}.${r.q}`"
        class="ring"
        :style="{ '--p': r.p, '--q': r.q }"
        aria-hidden="true"
      ></span>
      <span
        v-if="hovered && !same(hovered, picked)"
        class="cursor hover"
        :style="{ '--p': hovered[0], '--q': hovered[1] }"
        aria-hidden="true"
      ></span>
      <span v-if="picked" class="cursor" :style="{ '--p': picked[0], '--q': picked[1] }" aria-hidden="true"></span>
    </span>
    <span class="foot muted" aria-hidden="true"
      ><span>0</span><span>{{ colStat }}</span
      ><span>{{ MAX_POINTS }}</span></span
    >
    <!-- What's under the pointer, where it hovers: its points and chance, a line kept so nothing moves. -->
    <span v-if="canHover" class="readout" aria-hidden="true"
      ><template v-if="readout"
        >{{ readout.p }} {{ rowStat }} / {{ readout.q }} {{ colStat }} ·
        <strong>{{ Math.round(readout.c * 1000) / 10 }}%</strong
        ><span v-if="readout.tag" class="readout-tag"> {{ readout.tag }}</span></template
      ><template v-else>&nbsp;</template></span
    >
  </span>
</template>

<style scoped>
.grid-wrap {
  display: grid;
  grid-template-columns: auto minmax(0, 22rem);
  grid-template-areas:
    'side plane'
    '. foot'
    '. readout';
  column-gap: 6px;
  row-gap: 2px;
  justify-content: start;
}
.side {
  grid-area: side;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  font-size: 0.75em;
}
.side-stat {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
}
.plane {
  grid-area: plane;
  position: relative;
  display: block;
  aspect-ratio: 1;
  border: 1px solid var(--border);
  cursor: crosshair;
  /* Dragged with a finger, the page scrolls up and down; sideways, cells are picked in turn. */
  touch-action: pan-y;
  user-select: none;
}
.plane:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
.cells {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template-columns: repeat(33, minmax(0, 1fr));
  grid-template-rows: repeat(33, minmax(0, 1fr));
}
/* Each cell washed in the fits' green as deep as its chance, so the chance is seen rising with the points. */
.cell {
  background: color-mix(in srgb, var(--m2-bg) var(--cov), var(--panel-alt));
}
.guides {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    linear-gradient(
      to right,
      transparent calc(25% - 0.5px),
      var(--guide) calc(25% - 0.5px) calc(25% + 0.5px),
      transparent calc(25% + 0.5px)
    ),
    linear-gradient(
      to right,
      transparent calc(50% - 0.5px),
      var(--guide) calc(50% - 0.5px) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(
      to right,
      transparent calc(75% - 0.5px),
      var(--guide) calc(75% - 0.5px) calc(75% + 0.5px),
      transparent calc(75% + 0.5px)
    ),
    linear-gradient(
      to top,
      transparent calc(25% - 0.5px),
      var(--guide) calc(25% - 0.5px) calc(25% + 0.5px),
      transparent calc(25% + 0.5px)
    ),
    linear-gradient(
      to top,
      transparent calc(50% - 0.5px),
      var(--guide) calc(50% - 0.5px) calc(50% + 0.5px),
      transparent calc(50% + 0.5px)
    ),
    linear-gradient(
      to top,
      transparent calc(75% - 0.5px),
      var(--guide) calc(75% - 0.5px) calc(75% + 0.5px),
      transparent calc(75% + 0.5px)
    );
  --guide: color-mix(in srgb, var(--text) 18%, transparent);
}
/* A cell outlined over the plane: placed by its points, `--p` up and `--q` across. */
.ring,
.cursor {
  position: absolute;
  left: calc(var(--q) * 100% / 33);
  bottom: calc(var(--p) * 100% / 33);
  width: calc(100% / 33);
  height: calc(100% / 33);
  pointer-events: none;
}
.ring {
  box-shadow: 0 0 0 2px var(--accent);
}
.cursor {
  z-index: 1;
  outline: 2px solid var(--ink);
  outline-offset: 1px;
}
.cursor.hover {
  outline-color: color-mix(in srgb, var(--ink) 55%, transparent);
}
.foot {
  grid-area: foot;
  display: flex;
  justify-content: space-between;
  font-size: 0.75em;
}
.readout {
  grid-area: readout;
  font-size: 0.8em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.readout-tag {
  font-weight: bold;
  color: var(--accent);
}
</style>
