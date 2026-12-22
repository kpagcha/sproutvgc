<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { MAX_POINTS } from '@/lib/stats'

// Two stats' plane on the damage solver, in place of their two strips (`PointStrip`) when two of yours are in play,
// neither Speed: a cell per pair of their points, the first stat up and the second across, none to all, washed in the
// fits' green as deep as its chance there; a thin line along the cells' edges where the chance crosses each goal
// (`lines`: 50%, 90%, 100%), a staircase as the speed solver's Head to head, one path per goal so its corners join, each
// named faintly where it meets the plane's edge, on the axis; the cheapest build reaching each goal outlined in the
// accent (`marks`). Tapped, or dragged across, a finger too, any way (a cell is too small to land a finger on; the
// page scrolls from outside the plane), a cell is picked (`pick`, null tapped again), said by the page under it; the arrow keys move it, Escape lets it go.
const props = defineProps<{
  /** Each pair of points' chance, 0 to 1: `cells[p][q]`, `p` points in the first stat and `q` in the second. */
  cells: readonly (readonly number[])[]
  marks: readonly { p: number; q: number; label: string }[]
  /** The goals drawn as lines, the least first: where the chance reaches `at`, named `label` on the axis. */
  lines: readonly { at: number; label: string }[]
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

/** The cells drawn, top row first (the most points in the first stat up), each washed as deep as its chance. */
const drawn = computed(() => {
  const out: { key: number; style: string }[] = []
  for (let p = MAX_POINTS; p >= 0; p--)
    for (let q = 0; q <= MAX_POINTS; q++)
      out.push({ key: p * N + q, style: `--cov:${Math.round((props.cells[p]?.[q] ?? 0) * 100)}%` })
  return out
})

type Side = 'bottom' | 'left' | 'top' | 'right'
/** The sides a line is named on, the first it meets: the axes' own first, the far sides only where it meets neither. */
const SIDES: readonly Side[] = ['bottom', 'left', 'top', 'right']
/**
 * Each goal's line: the cell edges between a cell reaching it and one that doesn't, as one path (in cells, the plane's
 * top left its origin, so a corner is two segments of one path, joined), and where it first meets the plane's edge, the
 * boundary's place along that side, for its name. None where every cell reaches it, or none does.
 */
const contours = computed(() =>
  props.lines.flatMap((line, li) => {
    const ok = (p: number, q: number) => (props.cells[p]?.[q] ?? 0) >= line.at - 1e-9
    let d = ''
    for (let p = 0; p <= MAX_POINTS; p++)
      for (let q = 0; q <= MAX_POINTS; q++) {
        const y = MAX_POINTS - p
        if (q > 0 && ok(p, q - 1) !== ok(p, q)) d += `M${q} ${y}v1`
        if (p > 0 && ok(p - 1, q) !== ok(p, q)) d += `M${q} ${y + 1}h1`
      }
    if (!d) return []
    const crossings: Record<Side, () => number> = {
      bottom: () => [...Array(MAX_POINTS).keys()].map((i) => i + 1).find((q) => ok(0, q - 1) !== ok(0, q)) ?? -1,
      top: () =>
        [...Array(MAX_POINTS).keys()].map((i) => i + 1).find((q) => ok(MAX_POINTS, q - 1) !== ok(MAX_POINTS, q)) ?? -1,
      left: () => [...Array(MAX_POINTS).keys()].map((i) => i + 1).find((p) => ok(p - 1, 0) !== ok(p, 0)) ?? -1,
      right: () =>
        [...Array(MAX_POINTS).keys()].map((i) => i + 1).find((p) => ok(p - 1, MAX_POINTS) !== ok(p, MAX_POINTS)) ?? -1,
    }
    let at: { side: Side; pos: number } | null = null
    for (const side of SIDES) {
      const pos = crossings[side]()
      if (pos >= 0) {
        at = { side, pos }
        break
      }
    }
    return [{ d, li, label: line.label, at }]
  }),
)
/** The lines' names by side, those too near each other on one side merged into one ("≥50% · ≥90%"). */
const NEAR = 3
const legend = computed(() => {
  const by: Record<Side, { pos: number; label: string; li: number }[]> = { bottom: [], left: [], top: [], right: [] }
  for (const c of contours.value) {
    if (!c.at) continue
    const list = by[c.at.side]
    const near = list.find((x) => Math.abs(x.pos - c.at!.pos) < NEAR)
    if (near) near.label += ` · ${c.label}`
    else list.push({ pos: c.at.pos, label: c.label, li: c.li })
  }
  return by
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

/** It takes over once it's moved a few px, a finger's too (`touch-action: none`); a tap alone picks (or lets go of)
 * the cell. */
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
  <span
    class="grid-wrap"
    :class="{
      'has-top': legend.top.length,
      'has-right': legend.right.length,
      'has-left': legend.left.length,
      'has-bottom': legend.bottom.length,
    }"
  >
    <!-- The lines' names where they meet the plane's edge, faint, on the axes (the far sides only when needed). -->
    <span v-for="side in SIDES" :key="side" class="legend" :class="side" aria-hidden="true"
      ><span
        v-for="l in legend[side]"
        :key="l.pos"
        class="legend-tag"
        :class="`lv${l.li}`"
        :style="{ '--at': l.pos / N }"
        >{{ l.label }}</span
      ></span
    >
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
      <!-- Each goal's line, one path so its corners join; its stroke a pixel or so whatever the plane's size. -->
      <svg class="contours" :viewBox="`0 0 ${N} ${N}`" preserveAspectRatio="none" aria-hidden="true">
        <path v-for="c in contours" :key="c.li" :d="c.d" :class="`lv${c.li}`" vector-effect="non-scaling-stroke" />
        <!-- The marks in the lines' own drawing, so a mark's edge is on the line it's at. -->
        <rect
          v-for="r in rings"
          :key="`${r.p}.${r.q}`"
          class="ring"
          :x="r.q"
          :y="MAX_POINTS - r.p"
          width="1"
          height="1"
          vector-effect="non-scaling-stroke"
        />
      </svg>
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
  grid-template-columns: auto 0 minmax(0, 22rem) 0;
  grid-template-rows: 0 auto auto auto auto;
  grid-template-areas:
    '. . top .'
    'side left plane right'
    '. . bottom .'
    '. . foot .'
    '. . readout .';
  column-gap: 4px;
  row-gap: 2px;
  justify-content: start;
  /* Each goal's line, the higher the goal the deeper its ink, its name in the same, fainter. */
  --lv0: color-mix(in srgb, var(--ink) 40%, transparent);
  --lv1: color-mix(in srgb, var(--ink) 60%, transparent);
  --lv2: color-mix(in srgb, var(--ink) 85%, transparent);
}
.grid-wrap.has-left {
  grid-template-columns: auto 2.6em minmax(0, 22rem) 0;
}
.grid-wrap.has-left.has-right {
  grid-template-columns: auto 2.6em minmax(0, 22rem) 2.6em;
}
.grid-wrap.has-right:not(.has-left) {
  grid-template-columns: auto 0 minmax(0, 22rem) 2.6em;
}
.grid-wrap.has-top {
  grid-template-rows: 1.1em auto auto auto auto;
}
.legend {
  position: relative;
  font-size: 0.68em;
  line-height: 1;
  white-space: nowrap;
}
.legend.bottom {
  grid-area: bottom;
}
.has-bottom .legend.bottom {
  height: 1.3em;
}
.legend.top {
  grid-area: top;
}
.legend.left {
  grid-area: left;
}
.legend.right {
  grid-area: right;
}
/* A name at its line's place along its side, a short tick from the plane's edge to it. */
.legend-tag {
  position: absolute;
  color: color-mix(in srgb, var(--muted) 85%, transparent);
}
.legend.bottom .legend-tag,
.legend.top .legend-tag {
  left: calc(var(--at) * 100%);
  transform: translateX(calc(var(--at) * -100%));
}
.legend.bottom .legend-tag {
  top: 0;
  padding-top: 5px;
}
.legend.top .legend-tag {
  bottom: 0;
  padding-bottom: 5px;
}
.legend.left .legend-tag,
.legend.right .legend-tag {
  bottom: calc(var(--at) * 100%);
  transform: translateY(50%);
}
.legend.left .legend-tag {
  right: 0;
  padding-right: 5px;
}
.legend.right .legend-tag {
  left: 0;
  padding-left: 5px;
}
.legend-tag::before {
  position: absolute;
  content: '';
  background: var(--tick);
}
.legend.bottom .legend-tag::before {
  top: 0;
  left: calc(var(--at) * 100%);
  width: 1px;
  height: 4px;
}
.legend.top .legend-tag::before {
  bottom: 0;
  left: calc(var(--at) * 100%);
  width: 1px;
  height: 4px;
}
.legend.left .legend-tag::before {
  top: 50%;
  right: 0;
  width: 4px;
  height: 1px;
}
.legend.right .legend-tag::before {
  top: 50%;
  left: 0;
  width: 4px;
  height: 1px;
}
.legend-tag.lv0 {
  --tick: var(--lv0);
}
.legend-tag.lv1 {
  --tick: var(--lv1);
}
.legend-tag.lv2 {
  --tick: var(--lv2);
}
.contours {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}
.contours path {
  fill: none;
  stroke-width: 1.25px;
  /* Square ends, half the stroke past each segment's end, so the two segments at a corner meet with no notch. */
  stroke-linecap: square;
}
/* The cheapest build reaching a goal: its cell's edges, over the lines. */
.contours .ring {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2px;
}
.contours .lv0 {
  stroke: var(--lv0);
}
.contours .lv1 {
  stroke: var(--lv1);
}
.contours .lv2 {
  stroke: var(--lv2);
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
  /* Dragged with a finger any way, cells are picked in turn: too small to land a finger on one. */
  touch-action: none;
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
  --guide: color-mix(in srgb, var(--text) 9%, transparent);
}
/* A cell outlined over the plane: placed by its points, `--p` up and `--q` across. */
.cursor {
  position: absolute;
  left: calc(var(--q) * 100% / 33);
  bottom: calc(var(--p) * 100% / 33);
  width: calc(100% / 33);
  height: calc(100% / 33);
  pointer-events: none;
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
