<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t, tSlots, type MessageKey } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { buildSpeed, moveFirstKind, moveFirstPlan, pointsText, works, type SpeedBuild } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { needOf } from '@/lib/speedDial'
import { movesBefore, odds, toBeatAll, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS, type Fit } from '@/lib/speedReverse'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import AppLink from '@/components/AppLink'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedMap, { type MapSide } from '@/components/SpeedMap.vue'

// Two of the comparison's Pokémon head on, the speed solver's map read forwards (`SpeedMap`'s `whose`): yours above the
// axis and the other below, each at one build a diamond with a line through the chart, at its sets its Speeds rising
// from its rail as tall as they're common (its most common named with their share), every mark in the color of
// whoever moves first at it. Both at one build, a line each under it: what it needs at each nature effect to move first
// against the other, as the solver's dial chips. Either at its sets, a photo finish on the map (a chequered line at your
// Pokémon's Speed, its share stamped over it, `finish`), and your Pokémon's reading, said once: a headline of how often
// it outspeeds the opponent now, its build at the line's end (a Speed hovered or dragged along its half read the same
// way, with the points giving it, the finish line and stamp gliding there); a tile each for the opponent's common Speed
// and its fastest,
// what it takes and a gauge of how far its nature reaches (hovered, lighting that Speed on the map; tapped, pinning
// it); and, folded, the modifiers that would where no nature can, a row each, a column per target. Then the way to the
// solver with both Pokémon as they are. The pair's, and the matchups' pair tapped.
export interface VersusMon {
  id: PokemonId
  name: string
  build: SpeedBuild
  /** At one build its Speed; at its sets, the most common. */
  speed: number
  spread: readonly SpreadPoint[]
  sets: boolean
}
type Side = 'a' | 'b'
const props = defineProps<{
  a: VersusMon
  b: VersusMon
  trickRoom: boolean
  /** The way to the solver with the two, if any. */
  solver?: NamedLocation
  /** Inside another panel: none of its own. */
  bare?: boolean
}>()

const monOf = (s: Side) => (s === 'a' ? props.a : props.b)
const otherOf = (s: Side): Side => (s === 'a' ? 'b' : 'a')
/** Whether a Speed moves first against another: it does, a tie, or the other does. */
const firstFit = (mine: number, theirs: number): Fit => {
  const r = movesBefore(mine, theirs, props.trickRoom)
  return r > 0 ? 'fits' : r === 0 ? 'tie' : 'no'
}
/** Either at its sets: yours' one line in place of the dial chips. */
const atSets = computed(() => props.a.sets || props.b.sets)
/** The most common Speeds of one at its sets named on the map: the `MARKS` most, on `MARK_MIN` of its sets or more. */
const MARKS = 3
const MARK_MIN = 0.05

/**
 * How a Speed goes against the other: at one build, against its Speed; at its sets, against all of its builds, as the
 * headline counts them: it moves first against more than half, the other moves first against more than half, or
 * neither (a tie between them).
 */
function fitAgainst(speed: number, o: VersusMon): Fit {
  if (!o.sets) return firstFit(speed, o.speed)
  const r = odds([{ speed, share: 1, builds: [] }], o.spread, props.trickRoom)
  return r.first > 0.5 ? 'fits' : r.after > 0.5 ? 'no' : 'tie'
}

const sides = computed<MapSide[]>(() =>
  (['a', 'b'] as const).map((s) => {
    const m = monOf(s)
    const o = monOf(otherOf(s))
    const at = (effect: NatureEffect, points: number) => buildSpeed(m.id, { ...m.build, effect, points })
    // Against the other's sets, each Speed counted once (several builds share one).
    const memo = new Map<number, Fit>()
    const fit = (speed: number) => {
      let f = memo.get(speed)
      if (f === undefined) memo.set(speed, (f = fitAgainst(speed, o)))
      return f
    }
    const candidates = NATURE_EFFECTS.flatMap((effect) =>
      POINTS.map((points) => {
        const speed = at(effect, points)
        return { effect, points, speed, fit: fit(speed) }
      }),
    )
    const wins = candidates.filter((c) => c.fit === 'fits').map((c) => c.speed)
    const ok = wins.length ? wins : candidates.filter((c) => c.fit === 'tie').map((c) => c.speed)
    const need = needOf(candidates)
    return {
      s,
      id: m.id,
      name: m.name,
      range: [at('down', 0), at('up', MAX_POINTS)] as const,
      benchmarks: [at('down', 0), at('neutral', 0), at('neutral', MAX_POINTS), at('up', MAX_POINTS)] as const,
      known: m.sets ? null : { speed: m.speed, fit: fit(m.speed) },
      holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
      need: need && { speed: '', ...need, tie: null, points: null, natures: [] },
      natures: true,
      candidates,
      bars: m.sets
        ? [...m.spread]
            .map((p) => ({ speed: p.speed, share: p.share, fit: fit(p.speed), builds: p.builds }))
            .sort((x, y) => x.speed - y.speed)
        : [],
      target: { speed: o.speed, note: o.sets ? t('compare.map.common') : null },
      marks: m.sets
        ? [...m.spread]
            .filter((p) => p.share >= MARK_MIN)
            .sort((x, y) => y.share - x.share)
            .slice(0, MARKS)
            .map((p) => ({ speed: p.speed, text: `${p.speed} · ${percent(p.share)}` }))
        : [],
    }
  }),
)
const pairFit = (a: number, b: number) => firstFit(a, b)

// What's read on the map, by side: as the solver's.
const pinned = ref<Partial<Record<Side, number>>>({})
const hovered = ref<Partial<Record<Side, number>>>({})
const REFS = { pinned, hovered }
const set = (which: keyof typeof REFS, s: Side, speed: number | null) => {
  const r = REFS[which]
  const next = { ...r.value }
  if (speed === null) delete next[s]
  else next[s] = speed
  r.value = next
}
watch(
  () => [props.a, props.b, props.trickRoom],
  () => {
    pinned.value = {}
    hovered.value = {}
    lit.value = {}
  },
)

// Yours' line, either at its sets. How much of the other a Speed of yours outspeeds (a tie apart); yours now, at its
// build or its sets; and a Speed read on its half, with the points giving it at its nature (else at another).
const share = (speed: number) => odds([{ speed, share: 1, builds: [] }], props.b.spread, props.trickRoom)
const now = computed(() => odds(props.a.spread, props.b.spread, props.trickRoom))
const probe = computed(() => {
  const v = hovered.value.a ?? pinned.value.a
  if (v === undefined) return null
  const cands = sides.value[0]!.candidates.filter((c) => c.speed === v)
  // Every nature effect reaching it, your Pokémon's own first, each with its points there (a stretch where several
  // give it, a nature's rounding).
  const own = props.a.build.effect
  const effects = [own, ...NATURE_EFFECTS.filter((e) => e !== own)]
  const builds = effects.flatMap((effect) => {
    const pts = cands.filter((c) => c.effect === effect).map((c) => c.points)
    if (!pts.length) return []
    const lo = Math.min(...pts)
    const hi = Math.max(...pts)
    return [{ effect, points: lo === hi ? t('speed.points', { n: lo }) : t('reverse.map.pts', { from: lo, to: hi }) }]
  })
  return { speed: v, odds: share(v), builds }
})
/**
 * What it takes your Pokémon, at one build, to outspeed the opponent's common Speed and its fastest (its slowest under
 * Trick Room), a tile each: at its nature the points (what's to spare), else the nature that would, else out of reach;
 * and a gauge, both tiles on one Speed scale (your Pokémon's whole range, as its rail on the map, and the targets):
 * its range a faint track, solid to its Speed now, striped on to the most its nature (or the nature that would)
 * reaches, then, out of reach, the gap to the target hatched in the opponent's color; the target a tick.
 */
const targets = computed(() => {
  const a = props.a
  const b = props.b
  if (a.sets || !b.sets) return []
  const list: { key: 'common' | 'all'; speed: number }[] = [{ key: 'common', speed: b.speed }]
  const edge = toBeatAll(b.spread, props.trickRoom)
  if (edge !== b.speed) list.push({ key: 'all', speed: edge })
  const best: NatureEffect = props.trickRoom ? 'down' : 'up'
  const [min, max] = sides.value[0]!.range
  const lo = Math.min(min, ...list.map((x) => x.speed))
  const hi = Math.max(max, ...list.map((x) => x.speed))
  const pad = Math.max(2, (hi - lo) * 0.02)
  const from = lo - pad
  const span = hi + pad - from
  const pos = (v: number) => ((v - from) / span) * 100
  const seg = (x: number, y: number) => ({
    left: `${pos(Math.min(x, y))}%`,
    width: `${Math.abs(pos(y) - pos(x))}%`,
  })
  return list.map(({ key, speed }) => {
    const plan = moveFirstPlan(a.id, a.build, speed, props.trickRoom)
    const c = plan.current
    const way = works(c.result)
      ? { effect: c.effect, text: pointsText(c.result), note: c.spare ? t('speed.spare', { n: c.spare }) : null }
      : plan.other
        ? { effect: plan.other.effect, text: pointsText(plan.other.result), note: null }
        : null
    // The most it can reach: at its own nature, or at the one that would.
    const effect = plan.other && !works(c.result) ? best : c.effect
    const reach = buildSpeed(a.id, { ...a.build, effect, points: props.trickRoom ? 0 : MAX_POINTS })
    return {
      key,
      speed,
      head: t(tr(key), { other: b.name, speed }),
      way,
      gap: way ? null : t(props.trickRoom ? 'speed.over' : 'speed.short', { n: c.off }),
      mods: way ? null : plan.mods,
      gauge: {
        range: seg(min, max),
        now: seg(min, a.speed),
        reach: seg(a.speed, reach),
        gap: way ? null : seg(reach, speed),
        target: `${pos(speed)}%`,
      },
    }
  })
})
/** The modifiers that would do it, once for the targets out of reach: a row per modifier, a column per target. */
const modRows = computed(() => {
  const cols = targets.value.filter((g) => g.mods?.length)
  const labels = [...new Set(cols.flatMap((g) => g.mods!.map((m) => m.label)))]
  return {
    cols,
    rows: labels.map((label) => ({
      label,
      effect: cols.flatMap((g) => g.mods!.filter((m) => m.label === label))[0]?.effect ?? null,
      cells: cols.map((g) => g.mods!.find((m) => m.label === label)?.result ?? null),
    })),
  }
})
/** The share at the Speed read, else now. */
const shown = computed(() => probe.value?.odds ?? now.value)
/**
 * Either at its sets, the photo finish on the map: a finish line at your Pokémon's Speed (the one read, else its own,
 * its most common at its sets), its share stamped over it.
 */
const finish = computed(() => {
  if (!atSets.value) return null
  const speed = probe.value?.speed ?? props.a.speed
  return { s: 'a' as const, speed, text: t('compare.map.stamp', { speed, pct: percent(shown.value.first) }) }
})
/** Under the bar: the points giving a Speed read, else your Pokémon's build (none at its sets, many builds). */
const legendBuilds = computed(() => {
  const p = probe.value
  if (p) return p.builds
  if (props.a.sets) return []
  return [{ effect: props.a.build.effect, points: t('speed.points', { n: props.a.build.points }) }]
})
/** The most builds named on the opponent's row; past them, how many more. */
const OPP_BUILDS = 3
/**
 * The opponent at its sets, its row under the map: the builds its sets run at the Speed read on its half (hovered,
 * pinned, or lit by a target tile), else at its most common Speed, the most run first, each with its share of all its
 * builds; a Speed none run said so.
 */
const oppRow = computed(() => {
  const b = props.b
  if (!b.sets) return null
  const read = hovered.value.b ?? pinned.value.b ?? lit.value.b
  const speed = read ?? b.speed
  const point = b.spread.find((p) => p.speed === speed)
  const builds = [...(point?.builds ?? [])].sort((x, y) => y.share - x.share)
  const head = !point
    ? t('compare.opp.none', { speed })
    : read === undefined
      ? t('compare.opp.common', { speed })
      : t('compare.opp.at', { speed })
  return {
    head,
    builds: builds.slice(0, OPP_BUILDS).map((x) => ({
      effect: x.effect,
      points: t('speed.points', { n: x.points }),
    })),
    more: Math.max(0, builds.length - OPP_BUILDS),
  }
})
// A tile hovered lights its Speed on the map, tapped pins it there (again lets it go).
const lit = ref<Partial<Record<Side, number>>>({})
const tileLit = (speed: number | null) => (lit.value = speed === null ? {} : { b: speed })
const tilePin = (speed: number) => set('pinned', 'b', pinned.value.b === speed ? null : speed)
/** A line's message, its Trick Room wording when there is one. */
type ReadKey = 'now' | 'nowSets' | 'nowBoth' | 'atMeta' | 'atFirst' | 'atTie' | 'atAfter' | 'common' | 'all'
const TR_LESS = new Set<ReadKey>(['atTie'])
const tr = (key: ReadKey) =>
  (props.trickRoom && !TR_LESS.has(key) ? `compare.read.${key}Tr` : `compare.read.${key}`) as MessageKey
/** A message in parts, its share bold: each slot filled, `pct` apart so it can be drawn bold. */
function said(key: ReadKey, vals: Record<string, string | number>) {
  return tSlots(tr(key)).map((p) =>
    typeof p === 'string' ? { text: p, bold: false } : { text: String(vals[p.slot] ?? ''), bold: p.slot === 'pct' },
  )
}
/** What yours outspeeds now: at one build against a meta opponent; at its sets against the other's build or sets. */
const nowSaid = computed(() => {
  const vals = { name: props.a.name, other: props.b.name, pct: percent(now.value.first) }
  return said(!props.a.sets ? 'now' : props.b.sets ? 'nowBoth' : 'nowSets', vals)
})
/** A Speed read on yours' half: against a meta opponent, the share; against one build, who moves first. */
const probeSaid = computed(() => {
  const p = probe.value
  if (!p) return []
  const vals = { name: props.a.name, other: props.b.name, speed: p.speed, pct: percent(p.odds.first) }
  if (props.b.sets) return said('atMeta', vals)
  return said(p.odds.first ? 'atFirst' : p.odds.tie ? 'atTie' : 'atAfter', vals)
})
/** The badge's two sides' numbers: your Pokémon's Speed (the one read, else its own; none at its sets), the
 * opponent's (none at its sets). */
const badgeYou = computed(() => probe.value?.speed ?? (props.a.sets ? null : props.a.speed))
const badgeThem = computed(() => (props.b.sets ? null : props.b.speed))
/** Both at one build: who moves first, your Pokémon at its Speed (or the one read) against the opponent's. */
const order = computed(() => firstFit(probe.value?.speed ?? props.a.speed, props.b.speed))
const ORDER_WORDS = { fits: 'compare.map.first', tie: 'compare.map.tie', no: 'compare.map.after' } as const
/** The badge read out, as the sentence it stands for. */
const headlineSaid = computed(() => {
  if (atSets.value) return (probe.value ? probeSaid.value : nowSaid.value).map((w) => w.text).join('')
  const vals = { name: props.a.name, other: props.b.name, speed: probe.value?.speed ?? props.a.speed }
  const key = order.value === 'fits' ? 'atFirst' : order.value === 'tie' ? 'atTie' : 'atAfter'
  return said(key, vals)
    .map((w) => w.text)
    .join('')
})
// The footnote starts under the badge's opponent segment, its hook under the segment's notch: past your Pokémon's
// segment whole (its padding counted, the arrow's room in it), less the overlap they're joined by, plus the notch.
const youSeg = useTemplateRef<HTMLElement>('youSeg')
const { width: youWidth } = useElementSize(youSeg, undefined, { box: 'border-box' })
const footIndent = computed(() => Math.max(0, youWidth.value - 8 + 12))
</script>

<template>
  <section class="head-on" :class="{ panel: !bare }">
    <SpeedMap
      :sides
      :pinned
      :lit
      :finish
      :pair-fit
      :title="t('compare.map.title')"
      :no-readouts="atSets"
      whose
      @pin="(s: Side, v: number | null) => set('pinned', s, v)"
      @hover="(s: Side, v: number | null) => set('hovered', s, v)"
    >
      <template #info>
        <p>{{ t('compare.map.halves') }}</p>
        <p>{{ t('compare.map.colors') }}</p>
        <p v-if="atSets">{{ t('compare.map.finish') }}</p>
        <p>{{ t('compare.read.hint') }}</p>
      </template>
    </SpeedMap>
    <!-- Your Pokémon's reading: the badge, then, the opponent at its sets, what its segment stands for; then what it
         takes to outspeed the opponent's common Speed and its fastest, and what would. -->
    <div class="read">
      <!-- The headline as a badge, a race bib: your Pokémon's sprite, with its Speed at one build (the one read, else
           its own), in its color, pointing at the opponent's sprite (its Speed at one build) in its color, then the
           share of first moves stamped in a box (both at one build, who moves first, in a word). Then your Pokémon's
           build, a chip per nature effect reaching a Speed read, on the same row. Each number over unseen sizers, so
           reading a Speed moves nothing; read out as the sentence it stands for. -->
      <div class="headline" role="status" :aria-label="headlineSaid">
        <span class="badge" aria-hidden="true">
          <span ref="youSeg" class="b-seg b-you"
            ><PokemonIcon :id="a.id" class="b-icon" /><span v-if="badgeYou !== null" class="stack b-num"
              ><span>{{ badgeYou }}</span
              ><span class="sizer">888</span></span
            ></span
          ><span class="b-seg b-them"
            ><PokemonIcon :id="b.id" class="b-icon" /><span v-if="badgeThem !== null" class="b-num">{{
              badgeThem
            }}</span></span
          ><span class="b-pct"
            ><template v-if="atSets"
              ><span class="stack"
                ><b>{{ percent(shown.first) }}</b
                ><b class="sizer">88.8%</b></span
              ><span class="b-first">{{ t('compare.badge.first') }}</span></template
            ><span v-else class="stack"
              ><b>{{ t(ORDER_WORDS[order]) }}</b
              ><b v-for="w in ORDER_WORDS" :key="w" class="sizer">{{ t(w) }}</b></span
            ></span
          >
        </span>
        <span v-if="legendBuilds.length" class="build-chips">
          <span v-for="x in legendBuilds" :key="x.effect" class="build-chip"
            ><EffectTag :effect="x.effect" />{{ x.points }}</span
          >
        </span>
      </div>
      <!-- The opponent at its sets, a footnote under its segment of the badge, saying what it stands for: its builds
           at the Speed read on its half (or lit by a target tile), else at its most common, each with its share; one
           muted line, always there, so reading a Speed moves nothing. -->
      <p v-if="oppRow" class="footnote" :style="{ paddingLeft: `${footIndent}px` }">
        <span>{{ oppRow.head }}</span
        ><template v-for="(x, i) in oppRow.builds" :key="i"
          ><span class="foot-sep">·</span
          ><span class="foot-build"><EffectTag :effect="x.effect" />{{ x.points }}</span></template
        ><template v-if="oppRow.more"
          ><span class="foot-sep">·</span>{{ t('compare.opp.more', { n: oppRow.more }) }}</template
        >
      </p>
      <!-- Under the headline's text, lined up with it: what it takes to outspeed the opponent's common Speed and its
           fastest, a tile each, linked with the map; then what would do it. -->
      <div class="read-body">
        <div v-if="targets.length" class="tiles">
          <button
            v-for="g in targets"
            :key="g.key"
            type="button"
            class="tile"
            :class="{ pinned: pinned.b === g.speed }"
            :aria-pressed="pinned.b === g.speed"
            @mouseenter="tileLit(g.speed)"
            @mouseleave="tileLit(null)"
            @focus="tileLit(g.speed)"
            @blur="tileLit(null)"
            @click="tilePin(g.speed)"
          >
            <span class="tile-head">{{ g.head }}</span>
            <span class="tile-answer">
              <template v-if="g.way"
                ><EffectTag :effect="g.way.effect" /><b>{{ g.way.text }}</b
                ><span v-if="g.way.note" class="muted small">{{ g.way.note }}</span></template
              >
              <template v-else
                ><b>{{ t('compare.read.outOfReach') }}</b
                ><span class="muted small">{{ g.gap }}</span></template
              >
            </span>
            <span class="gauge" aria-hidden="true">
              <span class="g-range" :style="g.gauge.range" />
              <span class="g-now" :style="g.gauge.now" />
              <span class="g-reach" :style="g.gauge.reach" />
              <span v-if="g.gauge.gap" class="g-gap" :style="g.gauge.gap" />
              <span class="g-target" :style="{ left: g.gauge.target }" />
            </span>
          </button>
        </div>
        <!-- What would do it, once for both: folded, a row per modifier, a column per target out of reach. -->
        <details v-if="modRows.rows.length" class="would">
          <summary class="muted">
            {{ t('speed.wouldDo') }} ({{ modRows.rows.length }})<ChevronDown
              :size="14"
              class="chevron"
              aria-hidden="true"
            />
          </summary>
          <table class="mods">
            <thead v-if="modRows.cols.length > 1">
              <tr>
                <th />
                <th v-for="g in modRows.cols" :key="g.key" class="muted">{{ g.speed }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in modRows.rows" :key="r.label">
                <th scope="row">
                  {{ r.label
                  }}<EffectTag v-if="r.effect && r.effect !== a.build.effect" :effect="r.effect" class="mod-effect" />
                </th>
                <td v-for="(c, j) in r.cells" :key="j" :class="c ? moveFirstKind(c) : 'never'">
                  {{ c ? pointsText(c) : '—' }}
                </td>
              </tr>
            </tbody>
          </table>
        </details>
      </div>
    </div>
    <AppLink v-if="solver" :to="solver" class="to-solver">{{ t('compare.map.toSolver') }} ›</AppLink>
  </section>
</template>

<style scoped>
.head-on {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}
.small {
  font-size: 0.875em;
}
/* Your Pokémon's reading: the headline, the target tiles, what would do it. */
.read {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
/* The headline: the badge, then your Pokémon's build on the same row (under it where there's no room). */
.headline {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
/* The badge, a race bib: your Pokémon's segment in its color pointing into the opponent's (an arrow, notched into the
   next), then the share, stamped in a soft box the arrow points into. Each part's sprite and number one line. */
.badge {
  --arrow: 10px;
  display: inline-flex;
  align-items: stretch;
  height: 34px;
  font-variant-numeric: tabular-nums;
}
.b-seg,
.b-pct {
  display: inline-flex;
  align-items: center;
  white-space: nowrap;
}
.b-seg {
  gap: 2px;
  padding: 0 calc(var(--arrow) + 8px) 0 4px;
  font-weight: bold;
}
.b-you {
  position: relative;
  z-index: 1;
  color: var(--accent-text);
  background: var(--accent);
  clip-path: polygon(0 0, calc(100% - var(--arrow)) 0, 100% 50%, calc(100% - var(--arrow)) 100%, 0 100%);
}
.b-them {
  margin-left: calc(-1 * var(--arrow) + 2px);
  padding-left: calc(var(--arrow) + 4px);
  color: var(--opponent-text);
  background: color-mix(in srgb, var(--opponent) 85%, var(--panel));
  clip-path: polygon(
    0 0,
    calc(100% - var(--arrow)) 0,
    100% 50%,
    calc(100% - var(--arrow)) 100%,
    0 100%,
    var(--arrow) 50%
  );
}
.b-icon {
  margin: -6px -2px;
}
.b-num {
  font-size: 1.0625em;
}
/* What a segment's number can be, its widest unseen under it: its width never changes. */
.b-num.stack {
  justify-items: start;
}
.b-pct {
  gap: 6px;
  margin-left: calc(-1 * var(--arrow) + 2px);
  padding: 0 12px 0 calc(var(--arrow) + 8px);
  background: color-mix(in srgb, var(--text) 8%, transparent);
  clip-path: polygon(0 0, 100% 0, 100% 100%, 0 100%, var(--arrow) 50%);
}
.b-pct b {
  font-size: 1.25em;
}
.b-pct .stack {
  justify-items: end;
}
.b-first {
  font-size: 0.8125em;
  color: var(--muted);
}
/* The opponent's footnote, under its segment of the badge: small and muted, a hook from the segment down to it; one
   line, what doesn't fit cut off rather than wrapping, so nothing moves. */
.footnote {
  position: relative;
  margin: -8px 0 0;
  overflow: hidden;
  font-size: 0.8125em;
  white-space: nowrap;
  text-overflow: ellipsis;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.footnote::before {
  content: '└';
  margin-right: 6px;
  color: color-mix(in srgb, var(--opponent) 70%, var(--panel));
}
.foot-sep {
  margin: 0 6px;
  opacity: 0.6;
}
.foot-build {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  color: var(--text);
}
/* Under the headline, as wide at most as the tiles need. */
.read-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.read-body > * {
  max-width: 660px;
}
/* A number over its sizers, one over the other: as wide as the widest, so nothing moves. */
.stack {
  display: inline-grid;
}
.stack > * {
  grid-area: 1 / 1;
}
/* Its build, or each nature effect reaching a Speed read, its own first: quiet chips on one row. */
.build-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
/* A quiet chip, plain on a soft background, as the map's chips. */
.build-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: color-mix(in srgb, var(--text) 7%, transparent);
}
.sizer {
  visibility: hidden;
}
/* The targets side by side (stacked where narrow): quiet boxes (no hard shadow; they change nothing on the page), each
   a button lighting its Speed on the map. */
.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}
.tile {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 8px 10px 10px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 1px solid color-mix(in srgb, var(--text) 22%, transparent);
  cursor: pointer;
}
.tile:hover {
  background: color-mix(in srgb, var(--text) 4%, transparent);
}
.tile:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
/* Pinned on the map: outlined in ink, inside its border so nothing moves. */
.tile.pinned {
  border-color: var(--ink);
  box-shadow: inset 0 0 0 1px var(--ink);
}
.tile-head {
  font-size: 0.8125em;
  color: var(--muted);
}
.tile-answer {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  font-size: 1.0625em;
  font-variant-numeric: tabular-nums;
}
/* Its gauge, both tiles on one scale: your Pokémon's range a faint track (as its rail on the map), its Speed now
   solid, what its nature reaches striped in its color, the gap out of reach striped in the opponent's, the target a
   tick across in the text's color. */
.gauge {
  position: relative;
  display: block;
  height: 8px;
  margin: 3px 0;
}
.gauge > span {
  position: absolute;
  top: 0;
  bottom: 0;
}
.g-range {
  background: color-mix(in srgb, var(--text) 12%, transparent);
}
.g-now {
  background: var(--accent);
}
.g-reach {
  background: repeating-linear-gradient(-45deg, var(--accent) 0 2px, transparent 2px 5px);
}
.g-gap {
  background: repeating-linear-gradient(-45deg, var(--opponent) 0 2px, transparent 2px 5px);
}
.gauge > .g-target {
  top: -4px;
  bottom: -4px;
  width: 2px;
  translate: -50% 0;
  background: var(--text);
}
/* What would do it: folded, then a quiet table, its results colored as text, not filled. */
.would summary {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: fit-content;
  font-size: 0.875em;
  font-weight: bold;
  list-style: none;
  cursor: pointer;
}
.would summary::-webkit-details-marker {
  display: none;
}
.would[open] .chevron {
  transform: rotate(180deg);
}
.mods {
  margin-top: 6px;
  font-size: 0.875em;
  border-collapse: collapse;
  font-variant-numeric: tabular-nums;
}
.mods th,
.mods td {
  padding: 3px 16px 3px 0;
  font-weight: normal;
  text-align: left;
  border-bottom: 1px solid var(--border);
}
.mod-effect {
  margin-left: 6px;
  color: var(--muted);
}
.mods td.any,
.mods td.some {
  font-weight: bold;
}
.mods td.any {
  color: var(--good);
}
.mods td.tie,
.mods td.never {
  color: var(--muted);
}
@media (prefers-reduced-motion: reduce) {
  .split > span {
    transition: none;
  }
}
/* The way on, a bold link at its foot, as the way to the speed tiers. */
.to-solver {
  align-self: flex-start;
  font-size: 0.9em;
  font-weight: bold;
  color: var(--link);
}
.to-solver:hover {
  text-decoration: underline;
}
</style>
