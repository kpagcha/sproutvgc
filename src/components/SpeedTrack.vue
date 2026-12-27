<script setup lang="ts">
import { computed, onBeforeUnmount, useTemplateRef } from 'vue'
import { t } from '@/i18n'
import { buildSpeed } from '@/lib/speedBuild'
import { POINTS } from '@/lib/speedReverse'
import { LANE_END, type SpeedLane, type SpeedLanesState } from '@/composables/useSpeedLanes'
import PokemonIcon from '@/components/PokemonIcon'

// One lane of several Pokémon's track (`useSpeedLanes`), drawn as the pair's race (`SpeedRace`), its icon the runner: it
// stands at its Speed on its ground, the rail along it every Speed it could be at, its benchmarks ticks; at its sets, over
// a crowd of the Speeds they run, a block each as tall as it's common. A Speed is read under the mouse; selected, by a tap,
// a finger moved along it or the arrow keys, it's pinned, selected again or Escape letting go. What's said beside the
// runner goes in the slot, on the side with room. Where it can be moved, its runner dragged sets its points, the others'
// Speeds lines on its lane meanwhile; a finger moved along the lane then reads nothing, a tap still does.
const props = defineProps<{ lane: SpeedLane; state: SpeedLanesState; movable?: boolean }>()
const emit = defineEmits<{
  /** Dragged to these points. */
  points: [points: number]
}>()
const key = computed(() => props.lane.m.key)
const read = computed(() => props.state.read.value)
const own = computed(() => read.value?.key === key.value)
const at = (speed: number) => ({ '--at': props.state.at(speed) })
const rail = computed(() => {
  const [x, y] = props.lane.range.map(props.state.at) as [number, number]
  return { '--at': Math.min(x, y), '--to': Math.max(x, y) }
})
/** How a mark goes against the Speed read on another's lane. */
const against = (speed: number) => (read.value && !own.value ? props.state.kindOf(speed, read.value.speed) : '')
const ahead = computed(() => props.state.at(props.lane.m.speed) > 0.5)

const track = useTemplateRef<HTMLElement>('track')
const nearest = (v: number) => props.lane.speeds.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))
function under(e: PointerEvent) {
  const r = track.value!.getBoundingClientRect()
  return {
    key: key.value,
    speed: nearest(props.state.speedAt((e.clientX - r.left - LANE_END) / (r.width - 2 * LANE_END))),
  }
}
const { hovered, hover, pinned, dragging } = props.state
// A finger takes over only once it's moved sideways a few px, then reads along the lane; a tap alone pins, and up and
// down is the page's scroll (`touch-action: pan-y`).
let touch: { x: number; id: number; on: boolean } | null = null
function toggle(e: PointerEvent) {
  const to = under(e)
  pinned.value = pinned.value?.key === to.key && pinned.value.speed === to.speed ? null : to
}
function onDown(e: PointerEvent) {
  if (e.button) return
  if (e.pointerType === 'mouse') toggle(e)
  else touch = { x: e.clientX, id: e.pointerId, on: false }
}
function onMove(e: PointerEvent) {
  if (dragging.value) return
  // Over a runner that can be moved there's nothing to read.
  const grip = props.movable && !!(e.target as Element).closest('.runner')
  if (e.pointerType === 'mouse') return hover(grip ? null : under(e))
  if (props.movable) return
  if (!touch || e.pointerId !== touch.id) return
  if (!touch.on) {
    if (Math.abs(e.clientX - touch.x) < 4) return
    touch.on = true
    track.value!.setPointerCapture(e.pointerId)
  }
  pinned.value = under(e)
}
function onUp(e: PointerEvent) {
  if (touch && !touch.on && e.type === 'pointerup' && e.pointerId === touch.id) toggle(e)
  touch = null
}
// Dragged: listened for on the window, as its row changes places under the pointer.
const DRAG_FROM = 5
let grab: { x: number; id: number } | null = null
function onGrab(e: PointerEvent) {
  if (!props.movable || e.button) return
  e.stopPropagation()
  grab = { x: e.clientX, id: e.pointerId }
  window.addEventListener('pointermove', onDrag)
  window.addEventListener('pointerup', onDrop)
  window.addEventListener('pointercancel', onDrop)
}
function onDrag(e: PointerEvent) {
  if (e.pointerId !== grab?.id) return
  if (!dragging.value) {
    if (Math.abs(e.clientX - grab.x) < DRAG_FROM) return
    hovered.value = pinned.value = null
    dragging.value = key.value
  }
  const r = track.value!.getBoundingClientRect()
  const speed = props.state.speedAt((e.clientX - r.left - LANE_END) / (r.width - 2 * LANE_END))
  const { id, build } = props.lane.m
  const off = (points: number) => Math.abs(buildSpeed(id, { ...build, points }) - speed)
  const points = POINTS.reduce((best, p) => (off(p) < off(best) ? p : best))
  if (points !== build.points) emit('points', points)
}
function drop() {
  grab = null
  window.removeEventListener('pointermove', onDrag)
  window.removeEventListener('pointerup', onDrop)
  window.removeEventListener('pointercancel', onDrop)
  if (dragging.value === key.value) dragging.value = null
}
const onDrop = (e: PointerEvent) => e.pointerId === grab?.id && drop()
onBeforeUnmount(drop)
const held = computed(() => dragging.value === key.value)
const others = computed(() => (held.value ? props.state.lanes.value.filter((l) => l.m.key !== key.value) : []))
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape') return void (pinned.value = null)
  // Right is always toward moving first.
  const side = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!side) return
  e.preventDefault()
  const step = props.state.at(1) > props.state.at(0) ? side : -side
  const { speeds, m } = props.lane
  const now = pinned.value?.key === m.key ? pinned.value.speed : m.speed
  const i = speeds.indexOf(nearest(now)) + step
  pinned.value = { key: m.key, speed: speeds[Math.max(0, Math.min(speeds.length - 1, i))]! }
}
</script>

<template>
  <div
    ref="track"
    :data-lane="key"
    class="speed-track"
    :class="[lane.m.team ?? 'neutral', { crowded: lane.crowd.length, movable, held }]"
    :style="{ '--end': `${LANE_END}px` }"
    tabindex="0"
    role="slider"
    :aria-label="t('compare.lanes.pick', { name: lane.m.name })"
    :aria-valuemin="lane.range[0]"
    :aria-valuemax="lane.range[1]"
    :aria-valuenow="own ? read!.speed : lane.m.speed"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
    @pointerleave="hover(null)"
    @keydown="onKey"
  >
    <span class="rail" :style="rail" />
    <span v-for="b in lane.benchmarks" :key="b" class="bench" :style="at(b)" />
    <span
      v-for="c in lane.crowd"
      :key="c.speed"
      class="block"
      :class="against(c.speed)"
      :style="{ ...at(c.speed), '--tall': c.tall }"
    />
    <span v-for="o in others" :key="o.m.key" class="read-line" :style="at(o.m.speed)" />
    <span v-if="read" class="read-line" :class="{ own }" :style="at(read.speed)" />
    <span class="runner" :class="against(lane.m.speed)" :style="at(lane.m.speed)" @pointerdown="onGrab"
      ><PokemonIcon :id="lane.m.id"
    /></span>
    <span v-if="$slots.default" class="says" :class="{ ahead }" :style="at(lane.m.speed)"><slot /></span>
    <b v-if="own" class="read-num" :style="at(read!.speed)">{{ read!.speed }}</b>
  </div>
</template>

<style scoped>
.speed-track {
  --side: color-mix(in srgb, var(--text) 45%, var(--panel));
  --runner: 30px;
  --crowd: 14px;
  --ground: 5px;
  position: relative;
  height: calc(var(--runner) + var(--ground) + 5px);
  overflow: hidden;
  outline: none;
  cursor: pointer;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.speed-track.crowded {
  height: calc(var(--runner) + var(--crowd) + var(--ground) + 3px);
}
.speed-track.yours {
  --side: var(--accent);
}
.speed-track.opponent {
  --side: var(--opponent);
}
.speed-track:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.speed-track > span,
.read-num {
  position: absolute;
  left: calc(var(--end) + (100% - 2 * var(--end)) * var(--at));
}
/* Its ground: every Speed it could be at. */
.speed-track > .rail {
  bottom: 0;
  width: calc((100% - 2 * var(--end)) * (var(--to) - var(--at)));
  height: var(--ground);
  background: var(--groove);
}
.speed-track > .bench {
  bottom: 0;
  width: 1px;
  height: var(--ground);
  margin-left: -0.5px;
  background: color-mix(in srgb, var(--text) 55%, transparent);
}
.block {
  bottom: var(--ground);
  width: 5px;
  height: calc(2px + var(--tall) * (var(--crowd) - 2px));
  margin-left: -2.5px;
  background: color-mix(in srgb, var(--side) 60%, var(--panel));
  transition: background-color 0.15s;
}
.block.after {
  background: color-mix(in srgb, var(--text) 24%, var(--panel));
}
.block.tie {
  background: var(--panel);
  box-shadow: inset 0 0 0 1px var(--text);
}
.runner {
  bottom: calc(var(--ground) - 1px);
  z-index: 2;
  width: 40px;
  height: var(--runner);
  margin-left: -20px;
  /* The icons look left: turned to run right. */
  transform: scaleX(-1);
  transition: left 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
/* Moved sideways by the pointer; up and down still scrolls the page. */
.movable .runner {
  cursor: grab;
  touch-action: pan-y;
  -webkit-touch-callout: none;
}
.held .runner {
  cursor: grabbing;
}
.held :is(.runner, .says) {
  transition: none;
}
.crowded .runner {
  bottom: calc(var(--ground) + var(--crowd) - 2px);
}
.runner.after {
  opacity: 0.75;
  filter: grayscale(1) contrast(0.6) brightness(1.3);
}
/* Said beside it, on the side with room. */
.says {
  bottom: var(--ground);
  z-index: 1;
  display: flex;
  align-items: center;
  height: var(--runner);
  margin-left: 24px;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  pointer-events: none;
  transition: left 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.crowded .says {
  bottom: calc(var(--ground) + var(--crowd));
}
.says.ahead {
  margin-left: -24px;
  transform: translateX(-100%);
}
/* The Speed read, a line up every lane; solid on its own, its number over it. */
.read-line {
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 0;
  border-left: 1px dashed var(--text);
}
.read-line.own {
  margin-left: -1px;
  border-left: 2px solid var(--text);
}
.read-num {
  top: 1px;
  z-index: 3;
  padding: 0 4px;
  font-size: 0.82em;
  line-height: 16px;
  font-variant-numeric: tabular-nums;
  color: var(--panel);
  background: var(--text);
  transform: translateX(-50%);
  pointer-events: none;
}
@media (prefers-reduced-motion: reduce) {
  .runner,
  .says,
  .block {
    transition: none;
  }
}
</style>
