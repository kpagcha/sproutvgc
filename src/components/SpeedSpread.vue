<script setup lang="ts">
import { computed, inject, shallowRef, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { onClickOutside, useElementSize } from '@vueuse/core'
import { pokemon } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { META_LINKS } from '@/lib/links'
import type { MetaSpeed } from '@/lib/metaSpeeds'
import { MARK_SHARE } from '@/lib/speed'
import { commonSpeed, type Odds, type SpreadPoint } from '@/lib/speedLineup'
import { shapeOf } from '@/lib/teamBalance'
import AppLink from '@/components/AppLink'
import PokemonIcon from '@/components/PokemonIcon'

// A Pokémon's Speeds at its sets among the meta's, on one axis: a bar at each Speed on at least `MARK_SHARE` of its
// sets, as tall as it's common, the most common in its color, with its Speed under it and a line up from it; and behind
// them, dim, unless hidden (`meta`), the most used Pokémon at their most common Speeds (`mons`), each its icon, piled up
// where they'd overlap, the more used the lower, leading to its meta page, and how many of the meta are at each Speed,
// as the team builder's chart draws it (`BalanceLanes`), its average marked. Pointing at the chart, or sliding a finger
// along it, moves a line to the nearest Speed with a bar or a Pokémon (else to the Speed there), read out over it: the
// Speed, its share of the sets and who's at it, those lit up. A tap on a Pokémon lights it up, another leads to it. The
// axis is a track of who moves first against a Pokémon that fast, its color where it does, the other's where it
// doesn't, mixed between its slowest and fastest sets; under it, how often it's faster, ties and is slower (`odds`).
const props = defineProps<{
  spread: readonly SpreadPoint[]
  /** Its Speeds the track and the odds count: all of them, or its most common alone. */
  counted: readonly SpreadPoint[]
  /** The meta's Speeds, as one spread. */
  field: readonly SpreadPoint[]
  odds: Odds | null
  /** What the odds are of, their tooltip. */
  oddsTip: string
  mons: readonly MetaSpeed[]
  /** Its Speeds at its slowest and fastest builds, the axis with the meta hidden. */
  reach: { min: number; max: number }
  /** Whether the meta shows behind its bars. */
  meta: boolean
}>()

/** How far past the next fastest a Speed is left off the axis: its Pokémon is then at the end, marked so. */
const SPEED_GAP = 40
const mine = computed(() => commonSpeed(props.spread))
const drawn = computed(() => props.spread.filter((s) => s.share >= MARK_SHARE || s.speed === mine.value))
const axis = computed(() => {
  const speeds = props.meta ? props.mons.map((x) => x.speed).sort((a, b) => a - b) : [props.reach.min, props.reach.max]
  const [next, last] = [speeds.at(-2), speeds.at(-1)]
  // One far faster than any other (Regieleki) would squeeze the rest.
  if (props.meta && next !== undefined && last! - next > SPEED_GAP) speeds.pop()
  const all = [...speeds, ...drawn.value.map((s) => s.speed)]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(2, (hi - lo) * 0.04)
  return { lo: lo - pad, span: hi - lo + 2 * pad }
})
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const x = (speed: number) => ((speed - axis.value.lo) / axis.value.span) * width.value

const BAR = 104
const bars = computed(() => {
  const top = Math.max(...drawn.value.map((s) => s.share))
  return drawn.value.map((s) => ({ ...s, at: x(s.speed), height: 6 + (s.share / top) * (BAR - 6) }))
})
const barTip = (s: SpreadPoint) => t('usageMon.speedShare', { speed: s.speed, pct: percent(s.share) })

// The meta's Pokémon, piled up.
const ICON = 40
const NEAR = 34
const ROW = 31
const placed = computed(() => {
  if (!width.value || !props.meta) return []
  const put: { at: number; y: number }[] = []
  return props.mons.map((m) => {
    const at = Math.min(Math.max(x(m.speed), ICON / 2), width.value - ICON / 2)
    // The lowest place clear of those already there.
    let y = 2
    for (const o of put.filter((o) => Math.abs(o.at - at) < NEAR).sort((a, b) => a.y - b.y))
      if (y < o.y + ROW && y + ROW > o.y) y = o.y + ROW
    put.push({ at, y })
    return { ...m, at, y }
  })
})
const height = computed(() => Math.max(BAR + 12, ...placed.value.map((p) => p.y + ROW + 4)))
const monTip = (m: MetaSpeed) =>
  t(m.estimated ? 'usageMon.monSpeedAbout' : 'usageMon.monSpeed', { name: refName(pokemon(m.id)), speed: m.speed })

// The meta's Speeds as a curve, and their average.
const ridge = computed(() => {
  const s = shapeOf(props.field.map((p) => [p.speed, p.share]))
  if (!s || !width.value || !props.meta) return null
  const h = height.value
  const step = (s.hi - s.lo) / s.bins.length
  const pts = s.bins.map((b, i) => `L${x(s.lo + (i + 0.5) * step).toFixed(1)} ${(h - b * h * 0.85).toFixed(1)}`)
  return `M${x(s.lo).toFixed(1)} ${h}${pts.join('')}L${x(s.hi).toFixed(1)} ${h}`
})
const average = computed(() => {
  const total = props.field.reduce((n, p) => n + p.share, 0)
  return total && props.meta ? Math.round(props.field.reduce((n, p) => n + p.speed * p.share, 0) / total) : null
})
/** Where the average's label goes: under its mark, or beside the most common Speed's where they'd overlap. */
const APART = 58
const averageAt = computed(() => {
  if (average.value === null) return 0
  const [at, own] = [x(average.value), x(mine.value)]
  const side = at < own ? -1 : 1
  const clear = Math.abs(at - own) < APART ? own + side * APART : at
  return Math.min(Math.max(clear, 36), width.value - 36)
})

/** The track: at each Speed, its color by how many of its sets are faster than it, a step at each of its Speeds. */
const track = computed(() => {
  const list = [...props.counted].sort((a, b) => a.speed - b.speed)
  const total = list.reduce((n, s) => n + s.share, 0) || 1
  const color = (p: number) => `color-mix(in srgb, var(--accent) ${(p * 100).toFixed(1)}%, var(--opponent))`
  let left = 1
  let from = '0%'
  const stops = list.map((s) => {
    const to = `${(((s.speed - axis.value.lo) / axis.value.span) * 100).toFixed(2)}%`
    const stop = `${color(left)} ${from} ${to}`
    left = Math.max(0, left - s.share / total)
    from = to
    return stop
  })
  return `linear-gradient(to right, ${[...stops, `${color(0)} ${from} 100%`].join(', ')})`
})

// The line that follows the pointer: the Speed it's at, and where that is.
const SNAP = 12
const plot = useTemplateRef<HTMLElement>('plot')
const active = shallowRef<{ speed: number; at: number } | null>(null)
const lit = computed(() => placed.value.filter((m) => m.speed === active.value?.speed))
const activeShare = computed(() => bars.value.find((b) => b.speed === active.value?.speed)?.share)
let dragging = false
/** The Pokémon lit up as a finger went down on it, if it was: a tap on it then leads to its page. */
let tapped: number | undefined
function point(e: PointerEvent) {
  const box = plot.value!.getBoundingClientRect()
  const px = Math.min(Math.max(e.clientX - box.left, 0), width.value)
  // On a bar, its Speed, though a Pokémon is behind it; on a Pokémon, its own, whatever else is as near.
  const bar = bars.value.find((b) => Math.abs(b.at - px) <= 5 && box.bottom - e.clientY <= b.height)
  const on = (e.target as HTMLElement).closest<HTMLElement>('[data-speed]')?.dataset.speed
  const mon = dragging ? undefined : placed.value.find((m) => String(m.speed) === on)
  let best: { speed: number; at: number } | undefined = bar ?? mon
  if (!best)
    for (const c of [...bars.value, ...placed.value])
      if (Math.abs(c.at - px) < (best ? Math.abs(best.at - px) : SNAP)) best = c
  active.value = best
    ? { speed: best.speed, at: best.at }
    : { speed: Math.round(axis.value.lo + (px / width.value) * axis.value.span), at: px }
}
function onDown(e: PointerEvent) {
  tapped = undefined
  if (e.pointerType === 'mouse') return
  tapped = active.value?.speed
  point(e)
  dragging = true
}
function onMove(e: PointerEvent) {
  if (dragging || e.pointerType === 'mouse') point(e)
}
const onUp = () => void (dragging = false)
function clear() {
  dragging = false
  active.value = null
}
function onLeave(e: PointerEvent) {
  if (e.pointerType === 'mouse') clear()
}
/** With a finger, a Pokémon's first tap lights it up. */
function onMon(e: MouseEvent, speed: number) {
  if ((e as PointerEvent).pointerType === 'touch' && tapped !== speed) {
    e.preventDefault()
    e.stopPropagation()
  }
}
onClickOutside(plot, clear, { ignore: ['.speeds .own'] })
/** Its most common Speed's label tapped: that bar read out. */
const readOwn = () => void (active.value = { speed: mine.value, at: x(mine.value) })

const route = useRoute()
const metaLinks = inject(META_LINKS, null)
const query = computed(() => metaLinks?.() ?? route.query.meta)
</script>

<template>
  <div ref="box" class="speeds" :style="{ '--mine': `${x(mine)}px` }">
    <div
      ref="plot"
      class="plot"
      :style="{ height: `${height}px` }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointerleave="onLeave"
      @pointercancel="clear"
    >
      <svg v-if="ridge" class="ridge" :width :height aria-hidden="true"><path :d="ridge" /></svg>
      <span v-if="average !== null" class="average" :style="{ left: `${x(average)}px` }" aria-hidden="true"></span>
      <ul v-if="placed.length">
        <li
          v-for="m in placed"
          :key="m.id"
          class="mon"
          :class="{ lit: active?.speed === m.speed }"
          :style="{ left: `${m.at}px`, bottom: `${m.y}px` }"
        >
          <AppLink
            :data-speed="m.speed"
            :to="{ name: 'metaPokemon', params: { id: m.id }, query: { meta: query } }"
            :aria-label="monTip(m)"
            draggable="false"
            @click.capture="onMon($event, m.speed)"
            @focus="active = { speed: m.speed, at: m.at }"
            @blur="clear"
            ><PokemonIcon :id="m.id"
          /></AppLink>
        </li>
      </ul>
      <ul>
        <li
          v-for="s in bars"
          :key="s.speed"
          class="bar"
          :class="{ common: s.speed === mine }"
          :style="{ left: `${s.at}px`, height: `${s.height}px` }"
          :aria-label="barTip(s)"
        ></li>
      </ul>
      <template v-if="active">
        <span class="cursor" :style="{ left: `${active.at}px` }" aria-hidden="true"></span>
        <p
          class="readout"
          :style="{ left: `${active.at}px`, translate: `${(-active.at / width) * 100}% 0` }"
          aria-hidden="true"
        >
          <strong>{{ lit.length && lit.every((m) => m.estimated) ? '~' : '' }}{{ active.speed }}</strong>
          <span v-if="activeShare !== undefined">{{ t('usageMon.speedSets', { pct: percent(activeShare) }) }}</span>
          <span v-if="lit.length">{{ lit.map((m) => refName(pokemon(m.id))).join(', ') }}</span>
        </p>
      </template>
    </div>
    <div class="track" :style="{ background: track }" aria-hidden="true"></div>
    <div class="ticks">
      <button type="button" class="tick own" @click="readOwn" @blur="clear">{{ mine }}</button>
      <span
        v-if="average !== null"
        v-tip:group="t('usageMon.speedAverageTip')"
        class="tick"
        :style="{ left: `${averageAt}px` }"
        >{{ t('usageMon.speedAverage', { speed: average }) }}</span
      >
    </div>
    <p v-if="odds" v-tip="oddsTip" class="odds" tabindex="0">
      <span class="first">{{ t('usageMon.oddsFaster', { pct: percent(odds.first) }) }}</span>
      <span v-if="odds.tie" class="muted">{{ t('usageMon.oddsTies', { pct: percent(odds.tie) }) }}</span>
      <span class="after">{{ t('usageMon.oddsSlower', { pct: percent(odds.after) }) }}</span>
    </p>
  </div>
</template>

<style scoped>
.speeds {
  --icon-scale: 1;
  font-variant-numeric: tabular-nums;
}
/* Behind those slower than its most common Speed its color, behind those faster the other's. */
.plot {
  position: relative;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
  background: linear-gradient(
    to right,
    color-mix(in srgb, var(--accent) 9%, transparent) var(--mine),
    color-mix(in srgb, var(--opponent) 9%, transparent) var(--mine)
  );
}
/* Its own most common Speed. */
.plot::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--mine);
  border-left: 2px dashed color-mix(in srgb, var(--accent) 60%, transparent);
  translate: -50% 0;
}
/* The meta's Speeds, dim. */
.ridge {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
}
.ridge path {
  fill: color-mix(in srgb, var(--text) 3%, transparent);
  stroke: color-mix(in srgb, var(--text) 18%, transparent);
  stroke-width: 1.5px;
  stroke-linejoin: round;
}
.average {
  position: absolute;
  top: 0;
  bottom: 0;
  border-left: 1px solid color-mix(in srgb, var(--text) 28%, transparent);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Over the meta, letting the pointer through to it. */
.bar {
  position: absolute;
  bottom: 0;
  width: 7px;
  translate: -50% 0;
  background: color-mix(in srgb, var(--text) 75%, var(--panel));
  box-shadow: 0 0 0 1px var(--panel);
  pointer-events: none;
}
.bar.common {
  z-index: 1;
  width: 10px;
  background: var(--accent);
}
@media (max-width: 720px) {
  .bar {
    width: 4px;
  }
  .bar.common {
    width: 7px;
  }
}
/* The meta's Pokémon, dim but the one pointed at. */
.mon {
  position: absolute;
  width: 40px;
  translate: -50% 0;
  opacity: 0.4;
  transition: opacity 0.12s;
}
.mon.lit {
  z-index: 2;
  opacity: 1;
}
.mon a {
  display: flex;
  justify-content: center;
}
/* The Speed pointed at: a line, and what's there over the chart. */
.cursor {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 2px;
  translate: -50% 0;
  background: var(--text);
  pointer-events: none;
}
.readout {
  position: absolute;
  bottom: 100%;
  z-index: 3;
  display: flex;
  gap: 0 8px;
  width: max-content;
  max-width: 100%;
  margin: 0;
  padding: 2px 8px;
  font-size: 0.85em;
  line-height: 1.4;
  background: var(--panel);
  border: 2px solid var(--ink);
  pointer-events: none;
}
.first {
  color: var(--accent);
}
.after {
  color: var(--bad);
}
.track {
  height: 5px;
  opacity: 0.8;
}
.ticks {
  position: relative;
  height: 24px;
  font-size: 0.8em;
}
.tick {
  position: absolute;
  top: 4px;
  translate: -50% 0;
  line-height: 1.4;
  white-space: nowrap;
  color: var(--muted);
}
.tick.own {
  top: 0;
  left: var(--mine);
  padding: 1px 6px;
  border: 0;
  font-family: inherit;
  cursor: pointer;
  font-size: 1.15em;
  font-weight: bold;
  color: var(--accent-text);
  background: var(--accent);
}
/* How often it moves first, ties and moves after, at the track's ends. */
.odds {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 6px 0 0;
  font-size: 0.875em;
}
.first,
.after {
  font-weight: bold;
}
</style>
