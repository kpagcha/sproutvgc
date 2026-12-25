<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { MAX_POINTS } from '@/lib/stats'
import { CELL as C, PLANE_N, PLANE_SIZE as SIZE, type PlaneAt, type PlaneName } from '@/lib/heatPlane'

// Two stats' points against each other on the damage solver, the opponent's (`FitGrid`) and yours (`PointGrid`): the
// first stat up and the second across, a square per pair of their points, as green as how often it works (`value`, 0 to
// 1; the same green as the strips' and the tiles', `--fit`). What each draws over it is its own: `under` the lines
// (`lines`, along the squares' edges), `over` them. A square's picked with the mouse, held down and dragged too, with
// the arrow keys, or with a finger: the one under it, then sliding square by square as it moves, as a square is too small
// to hit. `tap`, a square pressed; `pick`, one dragged or stepped to; `hover`, the one under the pointer.
const props = defineProps<{
  value: (p: number, q: number) => number
  picked: PlaneAt | null
  /** The lines, each a path (`edgePath`) and `sure` dashed, `thin` a lighter one. */
  lines: readonly { d: string; sure?: boolean; thin?: boolean }[]
  /** The lines' names, outside the plane. */
  names?: readonly PlaneName[]
  label: string
  valueText?: string
}>()
const emit = defineEmits<{ tap: [at: PlaneAt]; pick: [at: PlaneAt]; hover: [at: PlaneAt | null]; escape: [] }>()

/** Room round the squares, so what's drawn on the edges shows whole. */
const PAD = 6
const BOX = SIZE + 2 * PAD
/** A point's place along the box, in percent, at its square's middle. */
const along = (n: number) => ((PAD + (n + 0.5) * C) / BOX) * 100
/** A line's place across from the left, or down from the top, in percent. */
const lineAt = (n: PlaneName) => ((PAD + (n.side === 'top' ? n.pos : PLANE_N - n.pos) * C) / BOX) * 100
const TICKS = [0, 8, 16, 24, 32]

const cells = computed(() => {
  const out: { x: number; y: number; o: number }[] = []
  for (let p = 0; p < PLANE_N; p++)
    for (let q = 0; q < PLANE_N; q++) {
      const v = props.value(p, q)
      if (v > 0) out.push({ x: q * C, y: (MAX_POINTS - p) * C, o: 0.16 + 0.69 * v })
    }
  return out
})

const clamp = (n: number) => Math.min(MAX_POINTS, Math.max(0, n))
function cellAt(e: PointerEvent): PlaneAt {
  const r = (e.currentTarget as SVGElement).getBoundingClientRect()
  const cell = (v: number) => clamp(Math.floor((v * BOX - PAD) / C))
  return { q: cell((e.clientX - r.left) / r.width), p: MAX_POINTS - cell((e.clientY - r.top) / r.height) }
}
const same = (a: PlaneAt | null, b: PlaneAt | null) => !!a && !!b && a.p === b.p && a.q === b.q

/** How far a finger moves for a square. */
const SLIDE_PX = 14
let slide: { x: number; y: number; at: PlaneAt } | null = null
/** The square last pressed or dragged to with the mouse: moving within it picks nothing again. */
let last: PlaneAt | null = null
const hovered = shallowRef<PlaneAt | null>(null)
const sliding = shallowRef(false)
function setHover(at: PlaneAt | null) {
  if (same(hovered.value, at)) return
  hovered.value = at
  emit('hover', at)
}
function move(e: PointerEvent) {
  if (e.pointerType === 'mouse') {
    const at = cellAt(e)
    setHover(at)
    if (e.buttons && last && !same(last, at)) emit('pick', (last = at))
    return
  }
  if (!slide) return
  const at = {
    p: clamp(slide.at.p - Math.round((e.clientY - slide.y) / SLIDE_PX)),
    q: clamp(slide.at.q + Math.round((e.clientX - slide.x) / SLIDE_PX)),
  }
  if (!same(last, at)) emit('pick', (last = at))
}
function down(e: PointerEvent) {
  if (e.button !== 0) return
  last = cellAt(e)
  emit('tap', last)
  if (e.pointerType === 'mouse') return
  slide = { x: e.clientX, y: e.clientY, at: last }
  sliding.value = true
  ;(e.currentTarget as SVGElement).setPointerCapture?.(e.pointerId)
}
function up() {
  slide = last = null
  sliding.value = false
}
function key(e: KeyboardEvent) {
  if (e.key === 'Escape') return emit('escape')
  const step = e.shiftKey ? 4 : 1
  const moves: Record<string, [number, number]> = {
    ArrowRight: [0, step],
    ArrowLeft: [0, -step],
    ArrowUp: [step, 0],
    ArrowDown: [-step, 0],
  }
  const m = moves[e.key]
  if (!m) return
  e.preventDefault()
  const at = props.picked ?? { p: 0, q: 0 }
  emit('pick', { p: clamp(at.p + m[0]), q: clamp(at.q + m[1]) })
}
/** The cross: at the square hovered, or, while a finger slides the pick, at the pick. */
const cross = computed(() => hovered.value ?? (sliding.value ? props.picked : null))
</script>

<template>
  <div class="frame" :class="{ 'right-names': names?.some((n) => n.side === 'right') }">
    <!-- The first stat's points up its side. -->
    <span class="axis y" aria-hidden="true"
      ><span v-for="n in TICKS" :key="n" :style="{ bottom: `${along(n)}%` }">{{ n }}</span></span
    >
    <svg
      class="svg"
      :viewBox="`${-PAD} ${-PAD} ${BOX} ${BOX}`"
      role="slider"
      tabindex="0"
      :aria-label="label"
      :aria-valuetext="valueText"
      @pointermove="move"
      @pointerleave="setHover(null)"
      @pointerdown="down"
      @pointerup="up"
      @pointercancel="up"
      @keydown="key"
    >
      <rect class="bg" x="0" y="0" :width="SIZE" :height="SIZE" />
      <!-- Quarters of the points, faint. -->
      <path
        class="guides"
        :d="[8, 16, 24].map((n) => `M${(n + 0.5) * C} 0v${SIZE}M0 ${(MAX_POINTS - n + 0.5) * C}h${SIZE}`).join('')"
      />
      <g v-memo="[cells]">
        <rect
          v-for="(c, i) in cells"
          :key="i"
          class="cell"
          :x="c.x"
          :y="c.y"
          :width="C"
          :height="C"
          :fill-opacity="c.o"
        />
      </g>
      <slot name="under" />
      <!-- Each line on a wider one of the plane's color, so it reads on the green too. -->
      <template v-for="(l, i) in lines" :key="i">
        <path class="halo" :class="{ thin: l.thin }" :d="l.d" />
        <path class="edge" :class="{ sure: l.sure, thin: l.thin }" :d="l.d" />
      </template>
      <rect class="border" x="0" y="0" :width="SIZE" :height="SIZE" />
      <slot name="over" />
      <g v-if="cross" class="cross">
        <rect x="0" :y="(MAX_POINTS - cross.p) * C" :width="SIZE" :height="C" />
        <rect :x="cross.q * C" y="0" :width="C" :height="SIZE" />
      </g>
      <template v-if="picked">
        <rect class="picked-halo" :x="picked.q * C" :y="(MAX_POINTS - picked.p) * C" :width="C" :height="C" />
        <rect class="picked" :x="picked.q * C" :y="(MAX_POINTS - picked.p) * C" :width="C" :height="C" />
      </template>
    </svg>
    <span v-if="names?.length" class="names" aria-hidden="true"
      ><span
        v-for="n in names"
        :key="n.label"
        class="name"
        :class="[n.side, { last: n.side === 'top' && n.pos > PLANE_N - 2 }]"
        :style="{ '--at': `${lineAt(n)}%` }"
        >{{ n.label }}</span
      ></span
    >
    <!-- The second's along its foot. -->
    <span class="axis x" aria-hidden="true"
      ><span v-for="n in TICKS" :key="n" :style="{ left: `${along(n)}%` }">{{ n }}</span></span
    >
  </div>
</template>

<style scoped>
.frame {
  /* The plane's width (`--w`), which its axes share. */
  display: grid;
  grid-template-columns: 18px var(--w, 330px);
  grid-template-rows: auto 16px;
  column-gap: 4px;
}
.svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  /* A finger on it slides the pick, never the page: its squares are too small to tap one by one. */
  touch-action: none;
  cursor: crosshair;
  user-select: none;
}
.svg:focus {
  outline: none;
}
.svg:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.axis {
  position: relative;
  font-size: 0.81em;
  line-height: 1;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.axis.y > span {
  position: absolute;
  right: 0;
  translate: 0 50%;
}
.axis.x {
  grid-column: 2;
}
.axis.x > span {
  position: absolute;
  top: 4px;
  translate: -50% 0;
}
.bg {
  fill: var(--panel-alt);
}
.guides {
  stroke: color-mix(in srgb, var(--text) 10%, transparent);
  stroke-width: 1;
}
.cell {
  fill: var(--good);
  /* Edge to edge, no seams between neighbours. */
  shape-rendering: crispEdges;
}
.edge,
.halo {
  fill: none;
  stroke-linecap: square;
}
.edge {
  stroke: var(--text);
  stroke-width: 1.6;
}
.edge.sure {
  stroke-width: 1.4;
  stroke-dasharray: 3 2.5;
}
.halo {
  stroke: var(--panel-alt);
  stroke-width: 3.6;
}
.edge.thin {
  stroke-width: 1.2;
}
.halo.thin {
  stroke-width: 2.8;
}
/* The lines' names, over the plane's place but written past its edges. */
.svg,
.names {
  grid-area: 1 / 2;
}
.names {
  position: relative;
  pointer-events: none;
}
.name {
  position: absolute;
  font-size: 10.5px;
  line-height: 1;
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.name.top {
  bottom: calc(100% - 1px);
  left: var(--at);
  translate: -50% 0;
}
/* Its line at the plane's far edge: ending there rather than past it. */
.name.top.last {
  right: 0;
  left: auto;
  translate: none;
}
.name.right {
  top: var(--at);
  left: 100%;
  translate: 0 -50%;
}
.cross rect {
  fill: color-mix(in srgb, var(--text) 14%, transparent);
}
/* The square picked, in the text's color on the plane's: nobody's side, and seen on any green. */
.picked,
.picked-halo {
  fill: none;
}
.picked {
  stroke: var(--text);
  stroke-width: 2.4;
}
.picked-halo {
  stroke: var(--panel-alt);
  stroke-width: 5.6;
}
.border {
  fill: none;
  stroke: var(--border);
  stroke-width: 2;
}
.svg :deep(*) {
  pointer-events: none;
}
.svg .bg {
  pointer-events: all;
}
@media (max-width: 640px) {
  .frame {
    grid-template-columns: var(--axis-w, 18px) minmax(0, 1fr);
  }
  /* Room for the names past its right edge. */
  .frame.right-names {
    padding-right: 38px;
  }
}
</style>
