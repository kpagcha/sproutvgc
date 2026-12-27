<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { Undo2 } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t, tSlots } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import { buildSpeed, moveFirstPlan, pointsText, works, type SpeedBuild } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { baseBuild, toBeatAll, type Odds, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import { firstOf } from '@/lib/speedVerdict'
import AppLink from '@/components/AppLink'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import OptionsMenu from '@/components/OptionsMenu.vue'
import SpeedRace from '@/components/SpeedRace.vue'

// Two of the comparison's Pokémon against each other, one panel, lined in the color of the one that moves first: who does, as
// a race on one Speed axis (`SpeedRace`); a Speed read on a lane, the builds giving it and who moves first at it, in the room
// of how to read one, so nothing moves; what it takes to outspeed, a row per side: your Pokémon's, and the opponent's while
// it's at one build, each against the other's Speed (at its sets its most common and its fastest), or the one read on its
// lane; the modifiers that would where no nature can. Then the way to the solver with both Pokémon as they are.
export interface VersusMon {
  id: PokemonId
  name: string
  build: SpeedBuild
  /** At one build its Speed; at its sets, the most common. */
  speed: number
  spread: readonly SpreadPoint[]
  /** Its Speeds at its sets, whichever it's at; none when the meta has none. */
  common?: readonly SpreadPoint[]
  sets: boolean
}
type Side = 'a' | 'b'
type Mon = VersusMon & { range?: readonly [number, number] | null }
const props = defineProps<{
  a: Mon
  b: Mon
  /** Who moves first, in words, and the shares (`firstOf`). */
  first: Side | null
  text: string
  shares: Odds | null
  trickRoom: boolean
  /** The way to the solver with the two, if any. */
  solver?: NamedLocation
}>()
type Pick = { effect: NatureEffect; points: number }
const emit = defineEmits<{
  /** Dragged on the track to a build, at it from then on. */
  build: [side: Side, build: Pick]
  /** Put back as it was before it was dragged, at every set if it was. */
  restore: [side: Side, build: Pick, sets: boolean]
}>()

const monOf = (s: Side) => (s === 'a' ? props.a : props.b)
const otherOf = (s: Side): Side => (s === 'a' ? 'b' : 'a')

// What's read on the track, by side.
const pinned = ref<Partial<Record<Side, number>>>({})
const hovered = ref<Partial<Record<Side, number>>>({})
const REFS = { pinned, hovered }
const set = (which: keyof typeof REFS, s: Side, speed: number | null) => {
  const r = REFS[which]
  if ((r.value[s] ?? null) === speed) return
  const next = { ...r.value }
  if (speed === null) delete next[s]
  else next[s] = speed
  r.value = next
}
/** A Pokémon's builds and modifiers, so what's read is let go when it's another, not as the other side's is dragged. */
const keyOf = (m: Mon) => `${m.id}${m.sets}${m.build.toggles}${m.build.stage}`
watch(
  () => [keyOf(props.a), keyOf(props.b), props.trickRoom].join(),
  () => {
    pinned.value = {}
    hovered.value = {}
    lit.value = {}
  },
)
/**
 * What each needs to outspeed the other, a ticket chip each, a row per side: your Pokémon's always, the opponent's
 * while it's at one build (at its sets it's many builds, the badge's share saying how it does). Against the other's
 * most common Speed and its fastest (its slowest under Trick Room) when it's at its sets, else its one Speed; a Speed
 * read on the other's lane (hovered or pinned), that one. Each's stub the one to outspeed (its sprite and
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
    const plan = moveFirstPlan(m.id, baseBuild(m), w.speed, props.trickRoom)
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
      effect: baseBuild(m).effect,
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
// What it takes keeps the tallest room it has had for this matchup: reading a Speed on the track changes how much there is to
// say, and a page getting shorter while scrolled to its end moves the lane out from under the pointer, back and forth.
const needs = useTemplateRef<HTMLElement>('needs')
const { width: needsWidth, height: needsHeight } = useElementSize(needs)
const needsRoom = ref(0)
watch([needsHeight, needsWidth], ([h, w], [, was]) => {
  needsRoom.value = w === was ? Math.max(needsRoom.value, h) : h
})
watch(
  () => [keyOf(props.a), keyOf(props.b), props.trickRoom].join(),
  () => (needsRoom.value = 0),
)
/** Every build a Pokémon could have, at its modifiers, and its Speed. */
const candidatesOf = (m: Mon) =>
  NATURE_EFFECTS.flatMap((effect) =>
    POINTS.map((points) => ({ effect, points, speed: buildSpeed(m.id, { ...m.build, effect, points }) })),
  )
/** The Speed read on each lane: hovered, else pinned, else lit by a row. */
const read = computed(() => ({ ...lit.value, ...pinned.value, ...hovered.value }))
/**
 * A lane read: its Speed, then a chip per nature effect reaching it, with the points there (a stretch where several give
 * it, a nature's rounding). At its sets, those its sets run there first, the most run first, each with its share of its
 * sets, then the rest; at one build its own nature first; a Speed it can't reach said so.
 */
function buildRow(who: Side) {
  const m = monOf(who)
  const speed = read.value[who] ?? m.speed
  const head = t('compare.opp.at', { speed })
  if (!m.sets && speed === m.speed)
    return {
      who,
      head,
      builds: [{ effect: m.build.effect, points: t('speed.points', { n: m.build.points }), share: null }],
    }
  const own = baseBuild(m).effect
  const cands = candidatesOf(m).filter((c) => c.speed === speed)
  const known = m.common?.find((p) => p.speed === speed)?.builds ?? []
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
/** The lane whose builds are said: the one hovered, else lit, else pinned. */
const said = computed(() => {
  const on = (r: Partial<Record<Side, number>>) => (['b', 'a'] as const).find((k) => r[k] !== undefined)
  return on(hovered.value) ?? on(lit.value) ?? on(pinned.value) ?? null
})
const reading = computed(() => said.value !== null)
const readRows = computed(() => (['a', 'b'] as const).map((k) => ({ ...buildRow(k), on: said.value === k })))
/** Who moves first at what's read, the other as it is. */
const readSaid = computed(() => {
  if (!reading.value) return ''
  const at = (k: Side) => {
    const m = monOf(k)
    const speed = read.value[k]
    return speed === undefined ? m : { ...m, sets: false, speed, spread: [{ speed, share: 1, builds: [] }] }
  }
  return firstOf(at('a'), at('b'), props.trickRoom).text
})
// The Speeds players run, on a side at one build too: an option, off until asked for, remembered.
const COMMON_STORE = 'sproutvgc.compare.common'
const common = ref(false)
try {
  common.value = localStorage.getItem(COMMON_STORE) === '1'
} catch {
  // Off, as it starts.
}
watch(common, (on) => {
  try {
    localStorage.setItem(COMMON_STORE, on ? '1' : '0')
  } catch {
    // Not remembered: off next time.
  }
})
/** How to use the track: a side at one build with its common ones showing is set by them; any other lane is read. */
const howTo = computed(() => {
  const ms = [props.a, props.b]
  const picks = ms.map((m) => common.value && !m.sets && !!m.common?.length)
  if (!picks.includes(true)) return `${t('compare.race.drag')} ${t('compare.race.read')}`
  return ms.some((m) => m.sets) ? `${t('compare.race.set')} ${t('compare.race.readSets')}` : t('compare.race.set')
})

// The way back from the track: what a side was before it was first dragged or a build selected there, offered until it's back there, it's another
// Pokémon, or its build is set some other way (`set`: every build its drags gave).
interface Dragged {
  id: PokemonId
  was: Pick & { sets: boolean }
  set: Set<string>
}
const drags = ref<Partial<Record<Side, Dragged>>>({})
const pickKey = (b: Pick) => `${b.effect}${b.points}`
const backOf = (k: Side) => {
  const d = drags.value[k]
  const m = monOf(k)
  if (!d || d.id !== m.id || m.sets || !d.set.has(pickKey(m.build))) return null
  return d.was.sets || pickKey(d.was) !== pickKey(m.build) ? d : null
}
function onDrag(k: Side, b: Pick) {
  const m = monOf(k)
  const { effect, points } = m.build
  // Still where a drag left it: what it was before the first is kept.
  const d = drags.value[k]
  const going = d && d.id === m.id && !m.sets && d.set.has(pickKey(m.build)) ? d : null
  drags.value = {
    ...drags.value,
    [k]: going ?? { id: m.id, was: { effect, points, sets: m.sets }, set: new Set() },
  }
  drags.value[k]!.set.add(pickKey(b))
  emit('build', k, b)
}
const race = useTemplateRef<InstanceType<typeof SpeedRace>>('race')
function goBack(k: Side, d: Dragged) {
  drags.value = { ...drags.value, [k]: undefined }
  emit('restore', k, { effect: d.was.effect, points: d.was.points }, d.was.sets)
  // The button goes with it: the focus to the sentence it changed.
  race.value?.focus()
}
const backs = computed(() =>
  (['a', 'b'] as const).flatMap((k) => {
    const d = backOf(k)
    if (!d) return []
    const effect = !d.was.sets && d.was.effect !== monOf(k).build.effect ? d.was.effect : null
    const points = d.was.sets ? t('compare.atSets') : t('speed.points', { n: d.was.points })
    const to = effect ? `${t(`speed.effect.${effect}`)} ${points}` : points
    return [
      {
        k,
        d,
        id: d.id,
        effect,
        points,
        said: `${monOf(k).name}: ${t('compare.race.back', { to })}`,
      },
    ]
  }),
)
// A chip hovered lights the Speed it's against on the track (on the other's lane), tapped pins it there (again lets it
// go). Lit once the pointer has rested on it a moment, and let go a moment after it leaves unless it's on another chip
// by then: crossing chips, or sliding from one to the next, doesn't flicker the track.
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
</script>

<template>
  <section class="verdict head-on panel" :class="{ yours: first === 'a', theirs: first === 'b' }">
    <OptionsMenu class="track-menu" :title="t('compare.race.options')">
      <label><input v-model="common" type="checkbox" />{{ t('compare.race.common') }}</label>
    </OptionsMenu>
    <SpeedRace
      ref="race"
      :common
      :a
      :b
      :first
      :text
      :shares
      :trick-room
      :read
      :pinned
      @build="onDrag"
      @hover="(s, v) => set('hovered', s, v)"
      @pin="(s, v) => set('pinned', s, v)"
    >
      <button v-for="x in backs" :key="x.k" type="button" class="back" :aria-label="x.said" @click="goBack(x.k, x.d)">
        <Undo2 :size="14" aria-hidden="true" /><PokemonIcon :id="x.id" :scale="0.75" /><template
          v-for="(w, i) in tSlots('compare.race.back')"
          :key="i"
          ><template v-if="typeof w === 'string'">{{ w }}</template
          ><template v-else><EffectTag v-if="x.effect" :effect="x.effect" />{{ x.points }}</template></template
        >
      </button>
    </SpeedRace>
    <div class="read">
      <section class="part">
        <!-- With nothing read, how to; in the room of what's read, so reading moves nothing. -->
        <div class="reading">
          <p class="hint" :class="{ away: reading }">{{ howTo }}</p>
          <div class="build-rows" :class="{ away: !reading }">
            <!-- One lane's at a time, in the same place. -->
            <div class="row-stack">
              <p v-for="r in readRows" :key="r.who" class="build-row" :class="[r.who, { away: !r.on }]">
                <PokemonIcon :id="monOf(r.who).id" :scale="0.75" class="row-icon" /><span class="row-head">{{
                  r.head
                }}</span
                ><span v-for="(x, i) in r.builds" :key="i" class="build-chip"
                  ><EffectTag :effect="x.effect" />{{ x.points
                  }}<span v-if="x.share" class="chip-share">{{ x.share }}</span></span
                >
              </p>
            </div>
            <p class="read-said" role="status">{{ readSaid }}</p>
          </div>
        </div>
      </section>
      <!-- What it takes to outspeed, a row each: the Pokémon to outspeed at the Speed to beat, then the answer. Linked with
           the track: a row hovered lights its Speed there, tapped pins it. -->
      <section class="part read-body">
        <h3 class="part-strip">{{ t('compare.chips.lead') }}</h3>
        <div :style="{ minHeight: `${needsRoom}px` }">
          <div ref="needs" class="needs">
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
          </div>
        </div>
      </section>
    </div>
    <AppLink v-if="solver" :to="solver" class="to-solver">{{ t('compare.map.toSolver') }} ›</AppLink>
  </section>
</template>

<style scoped>
.head-on {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
/* Lined inside its frame in the color of the one that moves first, plain at a tie. */
:root:root .head-on:is(.yours, .theirs) {
  box-shadow:
    inset 0 0 0 3px var(--won),
    var(--hard);
}
.head-on.yours {
  --won: var(--accent);
}
.head-on.theirs {
  --won: var(--opponent);
}
/* Its strip inside the line. */
.head-on .part {
  --panel-pad: 9px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
}
/* Its options, in its corner. */
.track-menu {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 5;
}
/* The way back from a drag, a box on the track's foot. */
.back {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px 0 7px;
  font: inherit;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.back:hover {
  background: var(--hover);
}
.back:active {
  box-shadow: var(--sunk);
}
.back:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* Under the track, what's read on it, then what it takes to outspeed. */
.read {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}
.part {
  --strip-gap: 4px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
/* Each side's builds, a row each: its icon, the Speed muted, then its chips; one line, what doesn't fit cut off rather
   than wrapping, so nothing moves. */
.reading {
  display: grid;
  align-items: center;
}
.reading > * {
  grid-area: 1 / 1;
}
.away {
  visibility: hidden;
}
/* On one line where it fits: what gives the Speed, then who moves first at it. */
.build-rows {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 16px;
}
.row-stack {
  display: grid;
  min-width: 0;
}
.row-stack > * {
  grid-area: 1 / 1;
}
.build-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 24px;
  margin: 0;
  overflow-x: clip;
  font-size: 0.875em;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.row-icon {
  flex: none;
  margin: 0 -2px;
}
.row-head {
  color: var(--yours-text);
}
.build-row.b .row-head {
  color: var(--theirs-text);
}
.read-said {
  margin: 0;
  min-height: 24px;
  font-size: 0.95em;
  line-height: 24px;
  font-weight: bold;
}
.foot-sep {
  margin: 0 6px;
  opacity: 0.6;
}
.chip-share {
  margin-left: 2px;
  color: var(--muted);
}
/* A quiet tag, plain on a soft background, . */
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
/* Its rows apart as the part's own. */
.needs {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.tickets,
.ticket-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.ticket-row {
  flex-direction: column;
}
/* A row: the Pokémon to outspeed at the Speed to beat, then, what it takes, as wide as it needs. */
.ticket {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 18px;
  min-height: 36px;
  padding: 4px 9px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: var(--cell);
  border: none;
  cursor: pointer;
  font-variant-numeric: tabular-nums;
}
.ticket:hover {
  background: var(--hover);
}
.ticket:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* Pinned on the track: held, outlined. */
.ticket.pinned {
  background: var(--hover);
  box-shadow: inset 0 0 0 2px var(--text);
}
.t-stub,
.t-answer {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
}
.t-icon {
  margin: 0 -2px;
}
.t-target {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  white-space: nowrap;
}
.t-what,
.t-note {
  font-size: 0.875em;
  color: var(--muted);
}
.t-needs {
  color: var(--muted);
}
.t-answer {
  flex-wrap: wrap;
}
/* Out of reach: a cross in the bad's color, how far muted. */
.t-x {
  font-weight: bold;
  color: var(--bad);
}
.hint {
  margin: 0;
  font-size: 0.85em;
  color: var(--muted);
}
/* A row out of reach's modifiers: a muted line, each modifier's name, the nature it'd take when not the Pokémon's own, and
   its points in the text's color. */
.mod-line {
  margin: -2px 0 0;
  padding-inline: 9px;
  font-size: 0.875em;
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
/* On phones each side's builds wrap rather than being cut off; a row's answer under the Speed to beat. */
@media (max-width: 720px) {
  /* Room for a finger. */
  .track-menu {
    top: 4px;
    right: 4px;
  }
  .track-menu :deep(.toggle) {
    padding: 9px;
  }
  .back {
    height: 34px;
    padding: 0 6px 0 4px;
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
    align-items: flex-start;
    width: 100%;
    padding-block: 6px;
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
