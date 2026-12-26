<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { buildSpeed, type SpeedBuild } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { movesBefore, odds, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS } from '@/lib/speedReverse'
import { MAX_POINTS } from '@/lib/stats'
import PokemonIcon from '@/components/PokemonIcon'
import EffectTag from '@/components/EffectTag'

// The comparison's Speed map past a pair: a lane per Pokémon on one Speed axis, each as a half of the pair's map: its
// rail (Min− to Max+ at its modifiers, its benchmarks faint ticks), its sets rising from it as tall as they're common,
// or its one build a diamond with a line down its lane. With several on a side, a mark can't be colored by who moves
// first, so each lane is in its team's color (in speed order, neutral) until a Speed is read: hovered, dragged or
// tapped on a lane (snapped to the nearest that lane can be at), a line down every lane at it, every other lane's marks
// then by whether they move before it (solid), after it (faint) or tie (outlined), each lane's end saying how its sets
// or its build go against it; tapped again, or Escape, let go. The two tapped among the matchups (`lit`) stand out, the
// rest dimmed. Those at one Speed with another tagged as tied at their lane's end.
export interface LaneMon {
  key: string
  id: PokemonId
  name: string
  team: 'yours' | 'opponent' | null
  build: SpeedBuild
  /** At one build its Speed; at its sets, the most common. */
  speed: number
  spread: readonly SpreadPoint[]
  sets: boolean
}
const props = defineProps<{
  mons: readonly LaneMon[]
  trickRoom: boolean
  /** The keys of those to bring out, the rest dimmed (the two tapped among the matchups). */
  lit?: readonly string[] | null
}>()

const at = (m: LaneMon, effect: (typeof NATURE_EFFECTS)[number], points: number) =>
  buildSpeed(m.id, { ...m.build, effect, points })
const lanes = computed(() =>
  props.mons.map((m) => {
    // Every build it could have, and every Speed it could be at, for a Speed read to snap to.
    const cands = NATURE_EFFECTS.flatMap((effect) =>
      POINTS.map((points) => ({ effect, points, speed: at(m, effect, points) })),
    )
    const speeds = [...new Set([...cands.map((c) => c.speed), ...m.spread.map((p) => p.speed)])].sort((x, y) => x - y)
    const tall = Math.max(...m.spread.map((p) => p.share), 0.0001)
    return {
      m,
      range: [at(m, 'down', 0), at(m, 'up', MAX_POINTS)] as const,
      benchmarks: [at(m, 'neutral', 0), at(m, 'neutral', MAX_POINTS)],
      cands,
      speeds,
      bars: m.sets ? m.spread.map((p) => ({ speed: p.speed, tall: Math.sqrt(p.share / tall) })) : [],
    }
  }),
)
const axis = computed(() => {
  const all = lanes.value.flatMap((l) => [...l.range, l.m.speed])
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(2, (hi - lo) * 0.03)
  return { from: lo - pad, to: hi + pad }
})
const frac = (v: number) => (v - axis.value.from) / (axis.value.to - axis.value.from)
const pos = (v: number) => `${frac(v) * 100}%`
const between = (lo: number, hi: number) => ({ left: pos(lo), width: `${(frac(hi) - frac(lo)) * 100}%` })

// The Speed read: on a lane, hovered, else pinned.
type Read = { key: string; speed: number }
const hovered = ref<Read | null>(null)
const pinned = ref<Read | null>(null)
const read = computed(() => hovered.value ?? pinned.value)
const nearest = (speeds: readonly number[], v: number) =>
  speeds.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a))
function speedAt(l: (typeof lanes.value)[number], e: PointerEvent) {
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  const v = axis.value.from + ((e.clientX - r.left) / r.width) * (axis.value.to - axis.value.from)
  return nearest(l.speeds, v)
}
// A click pins the Speed under it (again, unpins it). A finger takes over only once it's moved sideways a few px
// (as `PointStrip`), then reads along the lane; a tap alone pins, and a vertical move is the page's scroll, reading
// nothing (`touch-action: pan-y`).
let touch: { x: number; id: number; on: boolean } | null = null
function onDown(l: (typeof lanes.value)[number], e: PointerEvent) {
  if (e.pointerType !== 'mouse') return void (touch = { x: e.clientX, id: e.pointerId, on: false })
  const speed = speedAt(l, e)
  const same = pinned.value?.key === l.m.key && pinned.value.speed === speed
  pinned.value = same ? null : { key: l.m.key, speed }
}
function onMove(l: (typeof lanes.value)[number], e: PointerEvent) {
  if (e.pointerType === 'mouse') return void (hovered.value = { key: l.m.key, speed: speedAt(l, e) })
  if (!touch || e.pointerId !== touch.id) return
  if (!touch.on) {
    if (Math.abs(e.clientX - touch.x) < 4) return
    touch.on = true
    ;(e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
  }
  pinned.value = { key: l.m.key, speed: speedAt(l, e) }
}
function onUp(l: (typeof lanes.value)[number], e: PointerEvent) {
  if (touch && !touch.on && e.type === 'pointerup' && e.pointerId === touch.id)
    pinned.value = { key: l.m.key, speed: speedAt(l, e) }
  touch = null
}
const onLeave = () => (hovered.value = null)
function onKey(l: (typeof lanes.value)[number], e: KeyboardEvent) {
  if (e.key === 'Escape') return void (pinned.value = null)
  const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!step) return
  e.preventDefault()
  const now = pinned.value?.key === l.m.key ? pinned.value.speed : l.m.speed
  const i = l.speeds.indexOf(nearest(l.speeds, now))
  pinned.value = { key: l.m.key, speed: l.speeds[Math.max(0, Math.min(l.speeds.length - 1, i + step))]! }
}

/** How a Speed goes against the one read: moving before it, tying, or after it. */
const kindOf = (speed: number, against: number) => {
  const r = movesBefore(speed, against, props.trickRoom)
  return r > 0 ? 'before' : r < 0 ? 'after' : 'tie'
}
/**
 * The builds giving a Speed read on a lane, at its end: every nature effect reaching it with its points there (a
 * stretch where several give it, a nature's rounding), those its sets run first with their share of its sets, then the
 * rest, its own nature first among them; whether it's its most common Speed.
 */
function readBuilds(l: (typeof lanes.value)[number], speed: number) {
  const known = l.m.sets ? (l.m.spread.find((p) => p.speed === speed)?.builds ?? []) : []
  const own = l.m.build.effect
  return [own, ...NATURE_EFFECTS.filter((e) => e !== own)]
    .flatMap((effect) => {
      const pts = l.cands.filter((c) => c.effect === effect && c.speed === speed).map((c) => c.points)
      if (!pts.length) return []
      const lo = Math.min(...pts)
      const hi = Math.max(...pts)
      const run = known.filter((k) => k.effect === effect).reduce((n, k) => n + k.share, 0)
      return [
        {
          effect,
          points: lo === hi ? t('speed.points', { n: lo }) : t('reverse.map.pts', { from: lo, to: hi }),
          run,
          share: run ? percent(run) : null,
        },
      ]
    })
    .sort((x, y) => y.run - x.run)
}
/** A lane's end: against the Speed read, how its sets or its build go; else its Speed, and a tie with another. */
function endOf(l: (typeof lanes.value)[number]) {
  const r = read.value
  if (r && r.key === l.m.key)
    return {
      text: t('compare.lanes.read', { speed: r.speed }),
      kind: 'read',
    }
  if (r) {
    if (!l.m.sets) {
      const k = kindOf(l.m.speed, r.speed)
      return { text: t(`compare.lanes.${k}`), kind: k }
    }
    const o = odds(l.m.spread, [{ speed: r.speed, share: 1, builds: [] }], props.trickRoom)
    return {
      text: t('compare.lanes.share', { pct: percent(o.first) }),
      kind: o.first > 0.5 ? 'before' : o.after > 0.5 ? 'after' : 'tie',
    }
  }
  const tied = !l.m.sets && props.mons.some((o) => o !== l.m && !o.sets && o.speed === l.m.speed)
  return {
    text: tied
      ? t('compare.lanes.tied', { speed: l.m.speed })
      : l.m.sets
        ? t('compare.lanes.common', { speed: l.m.speed })
        : String(l.m.speed),
    kind: tied ? 'tied' : 'own',
  }
}
/** The widest a lane's end can say, unseen under it, so reading a Speed moves nothing. */
const END_SIZERS = computed(() => [
  t('compare.lanes.share', { pct: '99.9%' }),
  t('compare.lanes.before'),
  t('compare.lanes.after'),
  t('compare.lanes.tie'),
  t('compare.lanes.common', { speed: 888 }),
  t('compare.lanes.tied', { speed: 888 }),
  t('compare.lanes.read', { speed: 888 }),
])
/** The Speed read and the lane it's read on, for the line under the lanes. */
const readOut = computed(() => {
  const r = read.value
  const l = r && lanes.value.find((x) => x.m.key === r.key)
  if (!r || !l) return null
  return { id: l.m.id, speed: r.speed, common: l.m.sets && r.speed === l.m.speed, builds: readBuilds(l, r.speed) }
})
const dim = (key: string) => !!props.lit?.length && !props.lit.includes(key)
</script>

<template>
  <figure class="lanes" :class="{ compact: mons.length > 5 }" :aria-label="t('compare.map.title')">
    <figcaption class="title">{{ t('compare.map.title') }}</figcaption>
    <!-- The Speed read, named over the lanes at its place. -->
    <div class="top" aria-hidden="true">
      <span class="lane-icon-room" />
      <div class="top-axis">
        <span
          v-if="read"
          class="read-num"
          :class="{ tap: read === pinned }"
          :style="{ left: pos(read.speed) }"
          @click="read === pinned && (pinned = null)"
          >{{ read.speed }}</span
        >
      </div>
      <span class="end-room" />
    </div>
    <div
      v-for="l in lanes"
      :key="l.m.key"
      class="lane"
      :class="[l.m.team ?? 'neutral', { dim: dim(l.m.key), reading: read }]"
    >
      <PokemonIcon :id="l.m.id" :scale="0.75" class="lane-icon" />
      <div
        class="track"
        tabindex="0"
        role="slider"
        :aria-label="t('compare.lanes.pick', { name: l.m.name })"
        :aria-valuemin="l.range[0]"
        :aria-valuemax="l.range[1]"
        :aria-valuenow="read?.key === l.m.key ? read.speed : undefined"
        @pointerdown="onDown(l, $event)"
        @pointermove="onMove(l, $event)"
        @pointerup="onUp(l, $event)"
        @pointercancel="onUp(l, $event)"
        @pointerleave="onLeave"
        @keydown="onKey(l, $event)"
      >
        <span class="rail" :style="between(l.range[0], l.range[1])" />
        <span v-for="b in [l.range[0], ...l.benchmarks, l.range[1]]" :key="b" class="bench" :style="{ left: pos(b) }" />
        <span
          v-for="b in l.bars"
          :key="b.speed"
          class="bar"
          :class="read && read.key !== l.m.key ? kindOf(b.speed, read.speed) : ''"
          :style="{ left: pos(b.speed), '--tall': b.tall }"
        />
        <template v-if="!l.m.sets">
          <span class="guide" :style="{ left: pos(l.m.speed) }" />
          <span
            class="diamond"
            :class="read && read.key !== l.m.key ? kindOf(l.m.speed, read.speed) : ''"
            :style="{ left: pos(l.m.speed) }"
          />
        </template>
        <!-- The Speed read, a line down every lane at it (each lane's track drawing its part, on the same axis). -->
        <span v-if="read" class="read-line" :class="{ own: read.key === l.m.key }" :style="{ left: pos(read.speed) }" />
      </div>
      <!-- Its end: its Speed, or how it goes against the Speed read; over the widest it can say, so nothing moves. -->
      <span class="end stack" :class="endOf(l).kind"
        ><span>{{ endOf(l).text }}</span
        ><span v-for="w in END_SIZERS" :key="w" class="sizer" aria-hidden="true">{{ w }}</span></span
      >
    </div>
    <!-- The axis's ends under the lanes. -->
    <div class="foot" aria-hidden="true">
      <span class="lane-icon-room" />
      <div class="top-axis">
        <span class="end-num" :style="{ left: pos(Math.min(...lanes.map((l) => l.range[0]))) }">{{
          Math.min(...lanes.map((l) => l.range[0]))
        }}</span>
        <span class="end-num" :style="{ left: pos(Math.max(...lanes.map((l) => l.range[1]))) }">{{
          Math.max(...lanes.map((l) => l.range[1]))
        }}</span>
      </div>
      <span class="end-room" />
    </div>
    <!-- Under the lanes, the Speed read on a lane and the builds giving it (its icon, "most common" when it is,
         a chip per nature effect reaching it, those its sets run with their share); with none read, how to read
         one. One line, always there. -->
    <p class="readout" role="status">
      <template v-if="readOut"
        ><PokemonIcon :id="readOut.id" :scale="0.75" class="readout-icon" /><b>{{ readOut.speed }}</b
        ><span v-if="readOut.common" class="muted">{{ t('compare.lanes.mostCommon') }}</span
        ><span v-for="x in readOut.builds" :key="x.effect" class="build-chip"
          ><EffectTag :effect="x.effect" />{{ x.points
          }}<span v-if="x.share" class="chip-share">{{ x.share }}</span></span
        ></template
      >
      <span v-else class="muted">{{ t('compare.lanes.hint') }}</span>
    </p>
  </figure>
</template>

<style scoped>
/* A grid of lanes: the icon, the track (the axis), its end; one width for every lane's parts, so their axes line up. */
.lanes {
  --lane: 40px;
  --icon-w: 34px;
  display: grid;
  grid-template-columns: var(--icon-w) minmax(0, 1fr) auto;
  column-gap: 10px;
  margin: 0;
  font-variant-numeric: tabular-nums;
}
.lanes.compact {
  --lane: 28px;
}
.title {
  grid-column: 1 / -1;
  margin-bottom: 8px;
  font-size: 1.125em;
  font-weight: bold;
}
.top,
.foot,
.lane {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
}
.top-axis {
  position: relative;
  height: 18px;
}
.read-num,
.end-num {
  position: absolute;
  translate: -50% 0;
  font-size: 0.8125em;
  white-space: nowrap;
}
.read-num {
  font-weight: bold;
}
/* The Speed pinned: tapped, it lets the pin go; its target a little past it, for a finger. */
.read-num.tap {
  z-index: 1;
  cursor: pointer;
}
.read-num.tap::before {
  content: '';
  position: absolute;
  inset: -6px -8px;
}
.end-num {
  color: var(--muted);
}
.lane {
  --side: color-mix(in srgb, var(--text) 45%, var(--panel));
  position: relative;
  height: var(--lane);
  /* The Speed read's line runs up past its track, cut at the lane's top (its border in), so it's unbroken; not at
     its sides nor foot, past which a diamond can reach. */
  clip-path: inset(0 -16px -12px);
  transition: opacity 0.15s;
}
.lane.yours {
  --side: var(--accent);
}
.lane.opponent {
  --side: var(--opponent);
}
.lane.dim {
  opacity: 0.35;
}
.lane + .lane {
  border-top: 1px solid var(--line);
}
.lane-icon {
  justify-self: center;
}
.track {
  position: relative;
  height: 100%;
  outline: none;
  cursor: crosshair;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.track:focus-visible {
  box-shadow: inset 0 0 0 2px var(--side);
}
/* Its rail at its foot, its benchmarks faint ticks across it. */
.rail {
  position: absolute;
  bottom: 4px;
  height: 2px;
  background: color-mix(in srgb, var(--text) 30%, transparent);
}
.bench {
  position: absolute;
  bottom: 1px;
  width: 1px;
  height: 8px;
  translate: -50% 0;
  background: color-mix(in srgb, var(--text) 30%, transparent);
}
/* Its sets, rising from its rail as tall as they're common, in its team's color; a Speed read, by how each goes. */
.bar {
  position: absolute;
  bottom: 5px;
  width: 6px;
  height: calc(2px + var(--tall) * (var(--lane) - 12px));
  translate: -50% 0;
  background: color-mix(in srgb, var(--side) 80%, var(--panel));
  box-shadow: 0 0 0 1px var(--panel);
  transition: background-color 0.15s;
}
.bar.before {
  background: var(--text);
}
.bar.after {
  background: color-mix(in srgb, var(--text) 18%, var(--panel));
}
.bar.tie {
  background: var(--panel);
  box-shadow:
    inset 0 0 0 1px var(--text),
    0 0 0 1px var(--panel);
}
/* Its one build: a diamond on its rail, a faint line up its lane. */
.guide {
  position: absolute;
  top: 2px;
  bottom: 5px;
  width: 1px;
  translate: -50% 0;
  background: color-mix(in srgb, var(--side) 50%, transparent);
}
.diamond {
  position: absolute;
  bottom: 5px;
  width: 11px;
  height: 11px;
  translate: -50% 50%;
  rotate: 45deg;
  background: var(--side);
  border: 1.5px solid var(--ink);
}
.diamond.before {
  background: var(--text);
}
.diamond.after {
  background: color-mix(in srgb, var(--text) 18%, var(--panel));
}
.diamond.tie {
  background: var(--panel);
}
/* The Speed read: a line down every lane, solid on the lane it's read on; from the lane's top (on phones its track is
   under its name). */
.read-line {
  position: absolute;
  top: -200px;
  bottom: 0;
  width: 0;
  /* Centered on its Speed whatever its width, so the solid line and the dashed ones meet. */
  translate: -50% 0;
  border-left: 1px dashed var(--text);
  pointer-events: none;
}
.read-line.own {
  border-left-style: solid;
  border-left-width: 2px;
}
/* Its end: its Speed, or how it goes against the Speed read; over the widest it can say, so nothing moves. */
.end {
  padding-left: 4px;
  font-size: 0.875em;
  white-space: nowrap;
}
.stack {
  display: inline-grid;
}
.stack > * {
  grid-area: 1 / 1;
}
.sizer {
  visibility: hidden;
}
.end.own,
.end.read {
  font-weight: bold;
}
.lane.yours:not(.reading) .end {
  color: var(--yours-text);
}
.lane.opponent:not(.reading) .end {
  color: var(--theirs-text);
}
/* The builds giving the Speed read, as quiet chips, as the pair's rows. */
.build-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  font-weight: normal;
  background: color-mix(in srgb, var(--text) 7%, transparent);
}
.chip-share {
  margin-left: 2px;
  color: var(--muted);
}
.end.before {
  color: var(--text);
  font-weight: bold;
}
.end.after {
  color: var(--muted);
}
.end.tied {
  color: var(--text);
}
.foot .top-axis {
  height: 16px;
}
.readout {
  grid-column: 1 / -1;
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  margin: 6px 0 0;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  overflow-x: clip;
}
.readout-icon {
  margin: -4px -2px;
}
.small {
  font-size: 0.8125em;
}
/* On phones a lane in two rows: its icon and its end, then its track across the width. */
@media (max-width: 720px) {
  .lanes {
    grid-template-columns: var(--icon-w) minmax(0, 1fr);
  }
  .lane {
    height: auto;
    row-gap: 2px;
    padding-top: 4px;
  }
  .lane-icon {
    grid-row: 1;
  }
  .end {
    grid-row: 1;
    grid-column: 2;
  }
  .track {
    grid-row: 2;
    grid-column: 1 / -1;
    height: var(--lane);
  }
  .top-axis {
    grid-column: 1 / -1;
  }
  .lane-icon-room,
  .end-room {
    display: none;
  }
  .readout {
    flex-wrap: wrap;
    white-space: normal;
  }
}
@media (prefers-reduced-motion: reduce) {
  .lane,
  .bar {
    transition: none;
  }
}
</style>
