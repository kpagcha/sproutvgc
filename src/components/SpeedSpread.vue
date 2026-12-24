<script setup lang="ts">
import { computed, inject, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { useElementSize } from '@vueuse/core'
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
// sets, as tall as it's common, the most common in ink, with its Speed under it and a line up from it; the meta's most
// used Pokémon at their most common Speeds (`mons`), each its icon, piled up where they'd overlap, clear of the bars,
// the more used the lower, leading to its meta page; and behind them, dim, how many of the meta are at each Speed, as
// the team builder's chart draws it (`BalanceLanes`), its average marked. The axis is a track of who moves first
// against a Pokémon that fast, its color where it does, the other's where it doesn't, mixed between its slowest and
// fastest sets; under it, how often it's faster, ties and is slower (`odds`). The rest is in tooltips, a bar's its share
// of the sets.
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
}>()

/** How far past the next fastest a Speed is left off the axis: its Pokémon is then at the end, marked so. */
const SPEED_GAP = 40
const mine = computed(() => commonSpeed(props.spread))
const drawn = computed(() => props.spread.filter((s) => s.share >= MARK_SHARE || s.speed === mine.value))
const axis = computed(() => {
  const speeds = props.mons.map((x) => x.speed).sort((a, b) => a - b)
  const [next, last] = [speeds.at(-2), speeds.at(-1)]
  // One far faster than any other (Regieleki) would squeeze the rest.
  if (next !== undefined && last! - next > SPEED_GAP) speeds.pop()
  const all = [...speeds, ...drawn.value.map((s) => s.speed)]
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(2, (hi - lo) * 0.04)
  return { lo: lo - pad, span: hi - lo + 2 * pad }
})
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
const x = (speed: number) => ((speed - axis.value.lo) / axis.value.span) * width.value

// Its bars, each pointed at from halfway to the next one either side, up to `REACH` away.
const REACH = 12
const bars = computed(() => {
  const top = Math.max(...drawn.value.map((s) => s.share))
  const list = [...drawn.value].sort((a, b) => a.speed - b.speed).map((s) => ({ ...s, at: x(s.speed) }))
  return list.map((s, i) => ({
    ...s,
    height: 4 + (s.share / top) * 56,
    before: Math.min(REACH, i ? (s.at - list[i - 1]!.at) / 2 : REACH),
    after: Math.min(REACH, i < list.length - 1 ? (list[i + 1]!.at - s.at) / 2 : REACH),
  }))
})
const barTip = (s: SpreadPoint) => t('usageMon.speedShare', { speed: s.speed, pct: percent(s.share) })
const common = computed(() => props.spread.find((s) => s.speed === mine.value)!)

// The meta's Pokémon, piled up.
const ICON = 40
const NEAR = 34
const ROW = 41
const placed = computed(() => {
  if (!width.value) return []
  const put: { at: number; y: number }[] = []
  return props.mons.map((m) => {
    const at = Math.min(Math.max(x(m.speed), ICON / 2), width.value - ICON / 2)
    // The lowest place clear of the bars under it and of those already there.
    let y = Math.max(3, ...bars.value.filter((b) => Math.abs(b.at - at) < NEAR / 2).map((b) => b.height + 1))
    for (const o of put.filter((o) => Math.abs(o.at - at) < NEAR).sort((a, b) => a.y - b.y))
      if (y < o.y + ROW && y + ROW > o.y) y = o.y + ROW
    put.push({ at, y })
    const tone = m.speed < mine.value ? 'slower' : m.speed > mine.value ? 'faster' : 'tie'
    return { ...m, at, y, tone, past: x(m.speed) > width.value }
  })
})
const height = computed(() => Math.max(84, ...placed.value.map((p) => p.y + ROW)) + 2)
const monTip = (m: MetaSpeed) =>
  t(m.estimated ? 'usageMon.monSpeedAbout' : 'usageMon.monSpeed', { name: refName(pokemon(m.id)), speed: m.speed })

// The meta's Speeds as a curve, and their average.
const ridge = computed(() => {
  const s = shapeOf(props.field.map((p) => [p.speed, p.share]))
  if (!s || !width.value) return null
  const h = height.value
  const step = (s.hi - s.lo) / s.bins.length
  const pts = s.bins.map((b, i) => `L${x(s.lo + (i + 0.5) * step).toFixed(1)} ${(h - b * h * 0.85).toFixed(1)}`)
  return `M${x(s.lo).toFixed(1)} ${h}${pts.join('')}L${x(s.hi).toFixed(1)} ${h}`
})
const average = computed(() => {
  const total = props.field.reduce((n, p) => n + p.share, 0)
  return total ? Math.round(props.field.reduce((n, p) => n + p.speed * p.share, 0) / total) : null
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

const route = useRoute()
const metaLinks = inject(META_LINKS, null)
const meta = computed(() => metaLinks?.() ?? route.query.meta)
</script>

<template>
  <div ref="box" class="speeds" :style="{ '--mine': `${x(mine)}px` }">
    <div class="plot" :style="{ height: `${height}px` }">
      <svg v-if="ridge" class="ridge" :width :height aria-hidden="true"><path :d="ridge" /></svg>
      <span v-if="average !== null" class="average" :style="{ left: `${x(average)}px` }" aria-hidden="true"></span>
      <ul>
        <li
          v-for="s in bars"
          :key="s.speed"
          v-tip:group="barTip(s)"
          class="bar"
          :class="{ common: s.speed === mine }"
          :style="{
            left: `${s.at - s.before}px`,
            width: `${s.before + s.after}px`,
            height: `${s.height}px`,
            '--at': `${s.before}px`,
          }"
          tabindex="0"
          :aria-label="barTip(s)"
        ></li>
      </ul>
      <ul>
        <li
          v-for="m in placed"
          :key="m.id"
          class="mon"
          :class="m.tone"
          :style="{ left: `${m.at}px`, bottom: `${m.y}px` }"
        >
          <AppLink
            v-tip:group="monTip(m)"
            :to="{ name: 'metaPokemon', params: { id: m.id }, query: { meta } }"
            :aria-label="monTip(m)"
            ><PokemonIcon :id="m.id" /><span class="speed"
              >{{ m.estimated ? '~' : '' }}{{ m.speed }}{{ m.past ? ' ▸' : '' }}</span
            ></AppLink
          >
        </li>
      </ul>
    </div>
    <div class="track" :style="{ background: track }" aria-hidden="true"></div>
    <div class="ticks">
      <span v-tip:group="barTip(common)" class="tick own">{{ mine }}</span>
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
  border-left: 2px dashed color-mix(in srgb, var(--text) 45%, transparent);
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
.bar {
  position: absolute;
  bottom: 0;
}
.bar::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: var(--at);
  width: 5px;
  translate: -50% 0;
  background: color-mix(in srgb, var(--text) 42%, var(--panel));
}
.bar:hover::before,
.bar.common::before {
  background: var(--text);
}
.bar.common {
  z-index: 1;
}
.bar.common::before {
  width: 7px;
}
/* A short one easier to tap: down to the Speeds under the track. */
.bar::after {
  content: '';
  position: absolute;
  inset: -2px 0 -10px;
}
@media (max-width: 720px) {
  .bar::before {
    width: 3px;
  }
  .bar.common::before {
    width: 5px;
  }
}
.mon {
  position: absolute;
  z-index: 1;
  width: 40px;
  translate: -50% 0;
}
.mon:hover {
  z-index: 2;
}
.mon a {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-decoration: none;
  color: inherit;
}
.speed {
  font-size: 0.7em;
  font-weight: bold;
  line-height: 1.1;
  white-space: nowrap;
}
.slower .speed,
.first {
  color: var(--accent);
}
.faster .speed,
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
  font-size: 1.15em;
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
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
