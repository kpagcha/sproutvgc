<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t, tSlots, type MessageKey } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { buildSpeed, moveFirstPlan, pointsText, works, type SpeedBuild } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { movesBefore, odds, toBeatAll, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS, type Fit } from '@/lib/speedReverse'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import AppLink from '@/components/AppLink'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedMap, { type MapSide } from '@/components/SpeedMap.vue'

// Two of the comparison's Pokémon head on, the speed solver's map read forwards (`SpeedMap`'s `whose`): yours above the
// axis and the other below, each at one build a diamond with a line through the chart, at its sets its Speeds rising
// from its rail as tall as they're common (its most common named, their Speed alone), every mark in the color of
// whoever moves first at it; none of the solver's dial lines under it. Either at its sets, a photo finish on the map (a
// chequered line at your Pokémon's Speed, its share stamped over it, `finish`). Under it who moves first, a badge (a
// share, or one Speed against one a word), and what it takes to outspeed as tickets, a row per side: your Pokémon's,
// and the opponent's while it's at one build, each against the other's Speed (at its sets its most common and its
// fastest), or the one read on the other's half; the modifiers that would where no nature can. Then the way to the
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
/** Either at its sets: who moves first a share, the map's finish line on. */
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
    return {
      s,
      id: m.id,
      name: m.name,
      range: [at('down', 0), at('up', MAX_POINTS)] as const,
      benchmarks: [at('down', 0), at('neutral', 0), at('neutral', MAX_POINTS), at('up', MAX_POINTS)] as const,
      known: m.sets ? null : { speed: m.speed, fit: fit(m.speed) },
      holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
      // What it needs said by the tickets under the map, not the map's dial lines.
      need: null,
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
            .map((p) => ({ speed: p.speed, text: `${p.speed}` }))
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
  return { speed: v, odds: share(v) }
})
/** A side's build to work from: at one build its own; at its sets its most run one, with its modifiers. */
function buildOf(m: VersusMon): SpeedBuild {
  if (!m.sets) return m.build
  const top = m.spread.flatMap((p) => p.builds).reduce((x, y) => (y.share > x.share ? y : x))
  return { ...m.build, effect: top.effect, points: top.points }
}
/**
 * What each needs to outspeed the other, a ticket chip each, a row per side: your Pokémon's always, the opponent's
 * while it's at one build (at its sets it's many builds, the badge's share saying how it does). Against the other's
 * most common Speed and its fastest (its slowest under Trick Room) when it's at its sets, else its one Speed; a Speed
 * read on the other's half of the map (hovered or pinned), that one. Each's stub the one to outspeed (its sprite and
 * color) at the Speed to beat and what that Speed is, then what the side needs at its nature (its sets' most run, at
 * its sets): the points (what's to spare), else the nature that would, else out of reach and how far.
 */
type Want = { who: Side; speed: number; what: 'common' | 'fastest' | 'slowest' | 'read' | null }
function wantsOf(who: Side): Want[] {
  const o = monOf(otherOf(who))
  const read = hovered.value[otherOf(who)] ?? pinned.value[otherOf(who)]
  if (read !== undefined) return [{ who, speed: read, what: 'read' }]
  if (!o.sets) return [{ who, speed: o.speed, what: null }]
  const wants: Want[] = [{ who, speed: o.speed, what: 'common' }]
  const edge = toBeatAll(o.spread, props.trickRoom)
  if (edge !== o.speed) wants.push({ who, speed: edge, what: props.trickRoom ? 'slowest' : 'fastest' })
  return wants
}
const chips = computed(() => {
  const wants = [...wantsOf('a'), ...(props.b.sets ? [] : wantsOf('b'))]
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
/**
 * For each chip out of reach, the modifiers that would get there, those that do (a tie isn't), each with the points it
 * takes and, when it isn't the Pokémon's own, the nature it'd take.
 */
const modLines = computed(() =>
  chips.value
    .filter((g) => g.mods)
    .map((g) => ({
      key: g.key,
      who: g.who,
      speed: g.speed,
      mods: g
        .mods!.filter((m) => works(m.result))
        .map((m) => ({
          label: m.label,
          effect: m.effect !== g.effect ? m.effect : null,
          points: pointsText(m.result),
        })),
    })),
)
/** The tickets a row per side, yours first, each with its modifiers' lines under it. */
const ticketRows = computed(() =>
  (['a', 'b'] as const)
    .map((who) => ({
      who,
      chips: chips.value.filter((g) => g.who === who),
      mods: modLines.value.filter((l) => l.who === who),
    }))
    .filter((r) => r.chips.length),
)
/** The opponent's Speed read on its half (hovered or pinned), if any. */
const readThem = computed(() => hovered.value.b ?? pinned.value.b)
/**
 * The share the badge and the stamp say: your Pokémon (at the Speed read on its half, else as it is) against the
 * opponent (at the Speed read on its half, else as it is), so they follow whatever's read on either half: against a
 * single opponent Speed, 0% or 100% first (or, your Pokémon at its sets, a share again).
 */
/** One Speed against one: the opponent's read on its half, against your Pokémon at one build or a Speed read on
 * its half, so who moves first is a word rather than 0% or 100%, as both at one build. */
const single = computed(() => readThem.value !== undefined && (!!probe.value || !props.a.sets))
const shown = computed(() => {
  const them = readThem.value
  if (them === undefined) return probe.value?.odds ?? now.value
  const one = (speed: number) => [{ speed, share: 1, builds: [] }]
  return odds(probe.value ? one(probe.value.speed) : props.a.spread, one(them), props.trickRoom)
})
/**
 * Either at its sets, the photo finish on the map: a finish line at your Pokémon's Speed (the one read, else its own,
 * its most common at its sets), its share stamped over it.
 */
const finish = computed(() => {
  if (!atSets.value) return null
  const speed = probe.value?.speed ?? props.a.speed
  const text = single.value
    ? t('compare.map.stampWord', { speed, word: t(ORDER_WORDS[order.value]) })
    : t('compare.map.stamp', { speed, pct: percent(shown.value.first) })
  return { s: 'a' as const, speed, text }
})
/**
 * Each side's builds, a row each under the badge, the same way for both: the Speed read on its half (hovered, pinned,
 * or lit by a ticket), else its own (at its sets its most common), then a chip per nature effect reaching it, with the
 * points there (a stretch where several give it, a nature's rounding). At one build, its build alone until another
 * Speed is read, its own nature first. At its sets, those its sets run there first, the most run first, each with its
 * share of its sets, then the rest; a Speed it can't reach said so.
 */
function buildRow(who: Side) {
  const m = monOf(who)
  const read = hovered.value[who] ?? pinned.value[who] ?? lit.value[who]
  const speed = read ?? m.speed
  const head = m.sets && read === undefined ? t('compare.opp.common', { speed }) : t('compare.opp.at', { speed })
  if (!m.sets && (read === undefined || read === m.speed))
    return {
      who,
      head,
      builds: [{ effect: m.build.effect, points: t('speed.points', { n: m.build.points }), share: null }],
    }
  const own = buildOf(m).effect
  const cands = sides.value.find((x) => x.s === who)!.candidates.filter((c) => c.speed === speed)
  const known = m.sets ? (m.spread.find((p) => p.speed === speed)?.builds ?? []) : []
  const builds = [own, ...NATURE_EFFECTS.filter((e) => e !== own)].flatMap((effect) => {
    const pts = cands.filter((c) => c.effect === effect).map((c) => c.points)
    if (!pts.length) return []
    const lo = Math.min(...pts)
    const hi = Math.max(...pts)
    const run = known.filter((k) => k.effect === effect).reduce((sum, k) => sum + k.share, 0)
    return [
      {
        effect,
        points: lo === hi ? t('speed.points', { n: lo }) : t('reverse.map.pts', { from: lo, to: hi }),
        run,
        share: run ? percent(run) : null,
      },
    ]
  })
  builds.sort((x, y) => y.run - x.run)
  return {
    who,
    head: builds.length ? head : t('compare.opp.cant', { speed }),
    builds: builds.map(({ effect, points, share }) => ({ effect, points, share })),
  }
}
const buildRows = computed(() => [buildRow('a'), buildRow('b')])
// A chip hovered lights the Speed it's against on the map (on the other's half), tapped pins it there (again lets it
// go). Lit once the pointer has rested on it a moment, and let go a moment after it leaves unless it's on another chip
// by then: crossing chips, or sliding from one to the next, doesn't flicker the map and the build rows.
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
const badgeThem = computed(() => readThem.value ?? (props.b.sets ? null : props.b.speed))
/** Both at one build: who moves first, your Pokémon at its Speed (or the one read) against the opponent's. */
const order = computed(() => firstFit(probe.value?.speed ?? props.a.speed, readThem.value ?? props.b.speed))
const ORDER_WORDS = { fits: 'compare.map.first', tie: 'compare.map.tie', no: 'compare.map.after' } as const
/** The badge read out, as the sentence it stands for. */
const headlineSaid = computed(() => {
  if (atSets.value && !single.value) return (probe.value ? probeSaid.value : nowSaid.value).map((w) => w.text).join('')
  const vals = { name: props.a.name, other: props.b.name, speed: probe.value?.speed ?? props.a.speed }
  const key = order.value === 'fits' ? 'atFirst' : order.value === 'tie' ? 'atTie' : 'atAfter'
  return said(key, vals)
    .map((w) => w.text)
    .join('')
})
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
      :no-readouts="true"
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
    <!-- The reading: the badge and each side's builds; then what each takes to outspeed the other, and what would. -->
    <div class="read">
      <!-- Who moves first: the badge and each side's builds; a part headed in small capitals. -->
      <section class="part">
        <h3 class="part-label">{{ t('compare.part.first') }}</h3>
        <!-- The headline as a badge, a race bib: your Pokémon's sprite, with its Speed at one build (the one read, else
           its own), in its color, pointing at the opponent's sprite (its Speed at one build) in its color, then the
           share of first moves stamped in a box (one Speed against one, who moves first, in a word). Each number over
           unseen sizers, so reading a Speed moves nothing; read out as the sentence it stands for. -->
        <div class="headline" role="status" :aria-label="headlineSaid">
          <span class="badge" aria-hidden="true">
            <span class="b-seg b-you"
              ><PokemonIcon :id="a.id" class="b-icon" /><span v-if="badgeYou !== null" class="stack b-num"
                ><span>{{ badgeYou }}</span
                ><span class="sizer">888</span></span
              ></span
            ><span class="b-seg b-them"
              ><PokemonIcon :id="b.id" class="b-icon" /><span class="stack b-num"
                ><span>{{ badgeThem ?? '' }}</span
                ><span class="sizer">888</span></span
              ></span
            ><span class="b-pct"
              ><span class="stack"
                ><span v-if="atSets && !single" class="b-share"
                  ><span class="stack"
                    ><b>{{ percent(shown.first) }}</b
                    ><b class="sizer">88.8%</b></span
                  ><span class="b-first">{{ t('compare.badge.first') }}</span></span
                ><b v-else>{{ t(ORDER_WORDS[order]) }}</b
                ><span v-if="atSets" class="b-share sizer"
                  ><b>88.8%</b><span class="b-first">{{ t('compare.badge.first') }}</span></span
                ><b v-for="w in ORDER_WORDS" :key="w" class="sizer">{{ t(w) }}</b></span
              ></span
            >
          </span>
        </div>
        <!-- Each side's builds, a row each, the same way: its icon, the Speed (read on its half, else its own), then a
           quiet chip per nature effect reaching it with its points, those its sets run with their share. One line each, always there (on a phone wrapping), what
           doesn't fit cut off, so reading a Speed moves nothing. -->
        <div class="build-rows">
          <p v-for="r in buildRows" :key="r.who" class="build-row" :class="r.who">
            <PokemonIcon :id="monOf(r.who).id" :scale="0.75" class="row-icon" /><span class="row-head">{{
              r.head
            }}</span
            ><span v-for="(x, i) in r.builds" :key="i" class="build-chip"
              ><EffectTag :effect="x.effect" />{{ x.points
              }}<span v-if="x.share" class="chip-share">{{ x.share }}</span></span
            >
          </p>
        </div>
      </section>
      <!-- What it takes to outspeed, as ticket chips: a stub of the Pokémon to outspeed at the Speed to beat, a
           perforated edge, then the answer. Linked with the map: a chip hovered lights its Speed there, tapped pins
           it. A part of its own, headed in small capitals. -->
      <section class="part read-body">
        <h3 class="part-label">{{ t('compare.chips.lead') }}</h3>
        <div v-for="row in ticketRows" :key="row.who" class="ticket-row">
          <div class="tickets">
            <button
              v-for="g in row.chips"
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
                ><PokemonIcon :id="g.id" :scale="0.75" class="t-icon" /><span class="t-target"
                  ><b>{{ g.speed }}</b
                  ><span v-if="g.what" class="t-what">({{ g.what }})</span></span
                ></span
              ><span class="t-answer" aria-hidden="true"
                ><PokemonIcon :id="monOf(g.who).id" :scale="0.75" class="t-icon" /><template v-if="g.way"
                  ><span class="t-needs">{{ t('compare.chips.needs') }}</span
                  ><EffectTag :effect="g.way.effect" /><b>{{ g.way.text }}</b
                  ><span v-if="g.way.note" class="t-note">{{ g.way.note }}</span></template
                ><template v-else
                  ><span class="t-x">✕</span><span class="t-note">{{ g.short }}</span></template
                ></span
              >
            </button>
          </div>
          <!-- For each chip out of reach, the modifiers that would get there, a line of its own saying which Speed it's
             for: always there, nothing folding. -->
          <p v-for="l in row.mods" :key="l.key" class="mod-line">
            <span>{{ t('compare.chips.withMods', { speed: l.speed }) }}</span>
            <template v-if="l.mods.length"
              ><template v-for="(m, i) in l.mods" :key="m.label"
                ><span v-if="i" class="foot-sep">·</span
                ><span class="mod"
                  >{{ m.label }}<EffectTag v-if="m.effect" :effect="m.effect" /><b>{{ m.points }}</b></span
                ></template
              ></template
            >
            <span v-else>{{ t('speed.nothingDoes') }}</span>
          </p>
        </div>
        <p class="tickets-hint">{{ t(b.sets ? 'compare.chips.hint' : 'compare.chips.hintBoth') }}</p>
      </section>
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
/* Under the map, its two parts, who moves first and what it takes to outspeed, one under the other, each under a
   divider. */
.read {
  display: flex;
  flex-direction: column;
  min-width: 0;
  /* Its width, for the badge, the build rows and the tickets to fit a phone (`@container`). */
  container-type: inline-size;
}
/* A part: a divider over it, its heading in small capitals, then what it says. */
.part {
  padding-top: 16px;
  margin-top: 16px;
  border-top: 1px solid var(--border);
}
.part:first-child {
  margin-top: 0;
}
.part {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.part-label {
  margin: 0;
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: var(--muted);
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
/* A share and "first", or (one Speed against one) a word, over the sizers of both so switching moves nothing. */
.b-share {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.b-first {
  font-size: 0.8125em;
  color: var(--muted);
}
/* Each side's builds, a row each under the badge: its icon on an edge of its side's color, the Speed muted, then its
   chips; one line, what doesn't fit cut off rather than wrapping, so nothing moves. */
.build-rows {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin-top: -4px;
}
.build-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0;
  padding-left: 6px;
  overflow-x: clip;
  font-size: 0.875em;
  white-space: nowrap;
  border-left: 3px solid var(--accent);
  font-variant-numeric: tabular-nums;
}
.build-row.b {
  border-left-color: var(--opponent);
}
.row-icon {
  flex: none;
  margin: 0 -2px;
}
.row-head {
  color: var(--muted);
}
.foot-sep {
  margin: 0 6px;
  opacity: 0.6;
}
.chip-share {
  margin-left: 2px;
  color: var(--muted);
}
/* What it takes to outspeed: its lines no wider than reads well. */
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
/* A quiet chip, plain on a soft background, as the map's chips. */
.build-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 8px;
  flex: none;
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
  padding: 1px 10px 1px 2px;
  border-right: 2px dashed color-mix(in srgb, var(--text) 25%, transparent);
}
.t-icon {
  margin: 0 -2px;
}
/* The Speed to beat, what it is after it, on one line: "154 (most common)". */
.t-target {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  white-space: nowrap;
}
.t-target b {
  font-size: 1em;
}
.t-what {
  font-size: 0.8125em;
  color: var(--muted);
}
/* "<your Pokémon> needs": whose the answer is. */
.t-needs {
  color: var(--muted);
}
.t-answer {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 12px 4px 6px;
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
.ticket-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* The rows as close as the tickets in one. */
.ticket-row + .ticket-row {
  margin-top: -4px;
}
.tickets-hint {
  margin: -6px 0 0;
  font-size: 0.75em;
  color: color-mix(in srgb, var(--muted) 70%, transparent);
}
/* A chip out of reach's modifiers: a muted line, each modifier's name, the nature it'd take when not the Pokémon's
   own, and its points in the text's color. */
.mod-line {
  margin: -4px 0 0;
  font-size: 0.8125em;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.mod-line > span:first-child {
  margin-right: 6px;
}
.mod {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  white-space: nowrap;
}
.mod b {
  color: var(--text);
}
/* Narrow (a phone): the badge tighter, its text a size down; each side's build row wrapping rather than cut off; a
   ticket two rows, the stub over the answer with the perforation between them, the answer wrapping if it must. */
@container (max-width: 480px) {
  .badge {
    --arrow: 8px;
    height: 32px;
    max-width: 100%;
  }
  .b-seg {
    padding-right: calc(var(--arrow) + 4px);
  }
  .b-them {
    padding-left: calc(var(--arrow) + 2px);
  }
  .b-icon {
    margin: -6px -4px;
  }
  .b-num {
    font-size: 0.9375em;
  }
  .b-pct {
    gap: 4px;
    padding: 0 8px 0 calc(var(--arrow) + 4px);
  }
  .b-pct b {
    font-size: 1.125em;
  }
  .b-share {
    gap: 4px;
  }
  .b-first {
    font-size: 0.75em;
  }
  .build-row {
    flex-wrap: wrap;
    row-gap: 4px;
    overflow-x: visible;
    white-space: normal;
  }
  .row-head {
    white-space: nowrap;
  }
  .ticket {
    flex-direction: column;
    max-width: 100%;
  }
  .t-stub {
    padding: 2px 10px 2px 2px;
    border-right: none;
    border-bottom: 2px dashed color-mix(in srgb, var(--text) 25%, transparent);
  }
  .t-answer {
    flex-wrap: wrap;
    white-space: normal;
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
