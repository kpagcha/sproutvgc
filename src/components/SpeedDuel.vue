<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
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
/** A side's build to work from: at one build its own; at its sets its most run one, with its modifiers. */
function buildOf(m: VersusMon): SpeedBuild {
  if (!m.sets) return m.build
  const top = m.spread.flatMap((p) => p.builds).reduce((x, y) => (y.share > x.share ? y : x))
  return { ...m.build, effect: top.effect, points: top.points }
}
/**
 * What it takes, a ticket chip each. By default your Pokémon's: to outspeed the opponent's most common Speed and its
 * fastest (its slowest under Trick Room) when it's at its sets, else its one Speed. A Speed read on either half of the
 * map (hovered or pinned) turns them to what the other Pokémon needs to outspeed it, a chip each side read. Each's stub
 * the Pokémon to outspeed (its sprite and color) at the Speed to beat and what that Speed is, then what the other needs
 * at its nature (its sets' most run, at its sets): the points (what's to spare), else the nature that would, else out
 * of reach and how far. Your Pokémon's sprite shows on one only when a Speed of its is read, the opponent's to beat.
 */
const chips = computed(() => {
  const b = props.b
  const readA = hovered.value.a ?? pinned.value.a
  const readB = hovered.value.b ?? pinned.value.b
  type Want = { who: Side; speed: number; what: 'common' | 'fastest' | 'slowest' | 'read' | null }
  let wants: Want[] = []
  if (readA !== undefined || readB !== undefined) {
    if (readB !== undefined) wants.push({ who: 'a', speed: readB, what: 'read' })
    if (readA !== undefined) wants.push({ who: 'b', speed: readA, what: 'read' })
  } else if (b.sets) {
    wants = [{ who: 'a', speed: b.speed, what: 'common' }]
    const edge = toBeatAll(b.spread, props.trickRoom)
    if (edge !== b.speed) wants.push({ who: 'a', speed: edge, what: props.trickRoom ? 'slowest' : 'fastest' })
  } else wants = [{ who: 'a', speed: b.speed, what: null }]
  return wants.map((w) => {
    const m = monOf(w.who)
    const plan = moveFirstPlan(m.id, buildOf(m), w.speed, props.trickRoom)
    const c = plan.current
    const way = works(c.result)
      ? { effect: c.effect, text: pointsText(c.result), note: c.spare ? t('speed.spare', { n: c.spare }) : null }
      : plan.other
        ? { effect: plan.other.effect, text: pointsText(plan.other.result), note: null }
        : null
    return {
      key: `${w.who}${w.what}${w.speed}`,
      who: w.who,
      /** The Pokémon to outspeed, whose sprite and color the stub has. */
      target: otherOf(w.who),
      id: monOf(otherOf(w.who)).id,
      speed: w.speed,
      what: w.what && w.what !== 'read' ? t(`compare.chips.${w.what}`) : null,
      way,
      short: way ? null : t(props.trickRoom ? 'speed.over' : 'speed.short', { n: c.off }),
      mods: way ? null : plan.mods,
      effect: buildOf(m).effect,
    }
  })
})
/** The modifiers that would do it, once for the chips out of reach: a row per modifier, a column per chip. */
const modRows = computed(() => {
  const cols = chips.value.filter((g) => g.mods?.length)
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
// A chip hovered lights the Speed it's against on the map (on the other's half), tapped pins it there (again lets it
// go). Lit once the pointer has rested on it a moment, and let go a moment after it leaves unless it's on another chip
// by then: crossing chips, or sliding from one to the next, doesn't flicker the map and the footnote.
const lit = ref<Partial<Record<Side, number>>>({})
const LIT_DELAY = 140
let litTimer: ReturnType<typeof setTimeout> | undefined
const chipLit = (who: Side, speed: number | null) => {
  clearTimeout(litTimer)
  litTimer = setTimeout(() => (lit.value = speed === null ? {} : { [otherOf(who)]: speed }), LIT_DELAY)
}
onBeforeUnmount(() => clearTimeout(litTimer))
const chipPin = (who: Side, speed: number) => {
  const s = otherOf(who)
  set('pinned', s, pinned.value[s] === speed ? null : speed)
}
/** A line's message, its Trick Room wording when there is one. */
type ReadKey = 'now' | 'nowSets' | 'nowBoth' | 'atMeta' | 'atFirst' | 'atTie' | 'atAfter'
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
           at the Speed read on its half (or lit by a chip), else at its most common, each with its share; one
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
      <!-- What it takes to outspeed, as ticket chips: a stub saying whose it is and the Speed to beat, a perforated
           edge, then the answer. Linked with the map: a chip hovered lights its Speed there, tapped pins it. -->
      <div class="read-body">
        <div class="tickets">
          <span class="tickets-lead muted">{{ t('compare.chips.lead') }}</span>
          <button
            v-for="g in chips"
            :key="g.key"
            type="button"
            class="ticket"
            :class="[g.target, { out: !g.way, pinned: pinned[g.target] === g.speed }]"
            :aria-label="`${monOf(g.who).name}: ${t('compare.chips.lead')} ${monOf(g.target).name} ${g.speed}${g.what ? ` (${g.what})` : ''}: ${
              g.way ? `${g.way.text}` : `${t('compare.read.outOfReach')}, ${g.short}`
            }`"
            @mouseenter="chipLit(g.who, g.speed)"
            @mouseleave="chipLit(g.who, null)"
            @focus="chipLit(g.who, g.speed)"
            @blur="chipLit(g.who, null)"
            @click="chipPin(g.who, g.speed)"
          >
            <span class="t-stub" aria-hidden="true"
              ><PokemonIcon :id="g.id" class="t-icon" /><span class="t-target"
                ><b>{{ g.speed }}</b
                ><span v-if="g.what" class="t-what">{{ g.what }}</span></span
              ></span
            ><span class="t-answer" aria-hidden="true"
              ><template v-if="g.way"
                ><EffectTag :effect="g.way.effect" /><b>{{ g.way.text }}</b
                ><span v-if="g.way.note" class="t-note">{{ g.way.note }}</span></template
              ><template v-else
                ><span class="t-x">✕</span><span class="t-note">{{ g.short }}</span></template
              ></span
            >
          </button>
        </div>
        <p class="tickets-hint">{{ t('compare.chips.hint') }}</p>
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
/* The tickets: "To outspeed" then a chip each, on one row where they fit. */
.tickets {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
}
.tickets-lead {
  font-size: 0.875em;
}
/* A ticket: a stub (whose, in its side's color on its edge, and the Speed to beat), a perforated edge, the answer;
   quiet (a soft fill, no hard shadow: it changes nothing on the page). */
.ticket {
  --side: var(--accent);
  display: inline-flex;
  align-items: stretch;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: color-mix(in srgb, var(--text) 6%, transparent);
  border: none;
  border-left: 3px solid var(--side);
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.ticket.b {
  --side: var(--opponent);
}
.ticket:hover {
  background: color-mix(in srgb, var(--text) 10%, transparent);
}
.ticket:focus-visible {
  outline: 2px solid var(--side);
  outline-offset: 1px;
}
/* Pinned on the map: outlined in ink. */
.ticket.pinned {
  box-shadow: inset 0 0 0 1px var(--ink);
}
.t-stub {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px 10px 2px 2px;
  border-right: 2px dashed color-mix(in srgb, var(--text) 25%, transparent);
}
.t-icon {
  margin: -4px -2px;
}
.t-target {
  display: inline-flex;
  flex-direction: column;
  line-height: 1.1;
}
.t-target b {
  font-size: 1.0625em;
}
.t-what {
  font-size: 0.6875em;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.t-answer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px 4px 10px;
  font-size: 0.9375em;
  white-space: nowrap;
}
.t-note {
  margin-left: 2px;
  font-size: 0.875em;
  color: var(--muted);
}
/* Out of reach: a cross in the bad's color, how far muted; the stub as it is. */
.t-x {
  font-weight: bold;
  color: var(--bad);
}
.ticket.out .t-answer {
  color: var(--muted);
}
/* How to read other Speeds: small and faint, under them, a help text rather than something to read. */
.tickets-hint {
  margin: -6px 0 0;
  font-size: 0.75em;
  color: color-mix(in srgb, var(--muted) 70%, transparent);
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
