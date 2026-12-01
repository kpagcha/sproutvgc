<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { ArrowUpRight, Check, ChevronsDown, ChevronsUp, Equal, Info, Pencil, Play, X } from '@lucide/vue'
import { createReusableTemplate } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { buildSpeed, type SpeedBuild } from '@/lib/speedBuild'
import type { SpeedBuildShare } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import { NATURE_EFFECTS } from '@/lib/speed'
import {
  reverse,
  SPEED_GOAL_OPTIONS,
  speedGoalOf,
  SPEED_GOALS,
  type SpeedGoal,
  type PointsRange,
  type SpeedRange,
  type Fit,
  type TableBuild,
  type Unknowns,
} from '@/lib/speedReverse'
import PokemonIcon from '@/components/PokemonIcon'
import ResultBar from '@/components/ResultBar.vue'
import SpeedTrack, { type TrackRow } from '@/components/SpeedTrack.vue'

// The comparison read backwards ("Who moves first"): the two picked with their modifiers and what's given of them, and
// which of them moves first, seen or wanted; what's worked out of them (their points, their natures, or both) could
// then be. Each one's points as a range at each nature effect it could have, and a table of their common builds, one's
// against the other's, each pair marked as fitting, a tie or ruled out. A short intro over it says what to do.
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly {
    s: Side
    id: PokemonId | null
    name: string | null
    build: SpeedBuild
    work: Unknowns
    builds: SpeedBuildShare[]
  }[]
  first: Side | null
  trickRoom: boolean
}>()
const emit = defineEmits<{
  goal: [g: SpeedGoal]
  first: [s: Side]
  use: [s: Side, build: { effect: NatureEffect; points: number }]
}>()

const [sideA, sideB] = [computed(() => props.sides[0]!), computed(() => props.sides[1]!)]
const ready = computed(() => !!sideA.value.id && !!sideB.value.id)
const result = computed(() =>
  ready.value && props.first
    ? reverse(
        { id: sideA.value.id!, build: sideA.value.build, work: sideA.value.work, builds: sideA.value.builds },
        { id: sideB.value.id!, build: sideB.value.build, work: sideB.value.work, builds: sideB.value.builds },
        props.first,
        props.trickRoom,
      )
    : null,
)
const sideOf = (s: Side) => (s === 'a' ? sideA.value : sideB.value)

/** A side's points at one nature effect, in short: any, a stretch, or one number. */
function pointsText(r: PointsRange) {
  if (r.from === 0 && r.to === MAX_POINTS) return t('reverse.pts.any')
  if (r.from === r.to) return t('reverse.pts.exactly', { n: r.from })
  if (r.from === 0) return t('reverse.pts.upTo', { n: r.to })
  if (r.to === MAX_POINTS) return t('reverse.pts.from', { n: r.from })
  return t('reverse.pts.between', { from: r.from, to: r.to })
}
/** A side's Speed where the order puts it, an end it could be at anyway left open. */
function speedText(r: SpeedRange) {
  if (r.from === r.to) return t('reverse.speed.exactly', { n: r.from })
  if (r.from === r.min) return t('reverse.speed.atMost', { n: r.to })
  if (r.to === r.max) return t('reverse.speed.atLeast', { n: r.from })
  return t('reverse.speed.between', { from: r.from, to: r.to })
}
/** An end of it reached only as a speed tie, said so. */
const tieText = (r: SpeedRange) =>
  r.tieTo && r.to < r.max
    ? t('reverse.speed.tie', { n: r.to })
    : r.tieFrom && r.from > r.min
      ? t('reverse.speed.tie', { n: r.from })
      : null
/**
 * What each one could have, but for one with nothing worked out, or one the order doesn't bind: its Speed where the
 * order puts it, then, its nature worked out, a row per nature effect with its points there (its points given, whether
 * it fits), else its points after its Speed.
 */
const lines = computed(() => {
  const r = result.value
  if (!r) return []
  return (['a', 'b'] as const).flatMap((s) => {
    const { id, work } = sideOf(s)
    const speed = s === 'a' ? r.speedA : r.speedB
    const ranges = s === 'a' ? r.rangesA : r.rangesB
    if (!speed || !(work.nature || work.points)) return []
    if (speed.from === speed.min && speed.to === speed.max && !tieText(speed)) return []
    const textOf = (x: PointsRange | undefined) =>
      !x ? t('reverse.fit.no') : work.points ? pointsText(x) : t('reverse.fit.fits')
    return [
      {
        s,
        id: id!,
        speed: speedText(speed),
        tie: tieText(speed),
        // Its nature given, its points after its Speed.
        points: work.nature ? null : textOf(ranges[0]),
        natures: work.nature
          ? NATURE_EFFECTS.map((e) => {
              const x = ranges.find((y) => y.effect === e)
              return { effect: e, text: textOf(x), out: !x }
            })
          : [],
        known: r.known[s],
      },
    ]
  })
})
/**
 * The two on the speed track: each one's whole range at its modifiers whatever's worked out, the Speeds what's set of
 * it leaves, and where the order puts it (none when it can't be).
 */
const trackRows = computed<TrackRow[]>(() => {
  const r = result.value
  if (!r) return []
  return (['a', 'b'] as const).map((s) => {
    const { id, build, name } = sideOf(s)
    const cands = (s === 'a' ? r.candA : r.candB).map((c) => c.speed)
    const fit = s === 'a' ? r.speedA : r.speedB
    return {
      s,
      id: id!,
      name: name ?? '',
      whole: [
        buildSpeed(id!, { ...build, effect: 'down', points: 0 }),
        buildSpeed(id!, { ...build, effect: 'up', points: MAX_POINTS }),
      ] as const,
      span: [Math.min(...cands), Math.max(...cands)] as const,
      fit: fit ? ([fit.from, fit.to] as const) : null,
    }
  })
})
/** The nature effects as icons, up and down, neutral none, as the Speed editor's common builds have them; only where
 * its nature is worked out. */
const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
const effectIcon = (s: Side, e: NatureEffect) => (sideOf(s).work.nature ? EFFECT_ICONS[e] : undefined)
/** How a pair goes with the order, as a mark alone (fits, a tie, ruled out), its word read out and on hover. */
const [DefineFitMark, FitMark] = createReusableTemplate<{ fit: Fit }>()
const FIT_ICONS = { fits: Check, tie: Equal, no: X }
const buildLabel = (b: TableBuild) => t('reverse.build', { n: b.points, speed: b.speed })

// Its answer in short at the bottom of the screen while it's below (`ResultBar`), once both are picked: the order to
// say, or what each one worked out could be (its Speed, its points, or the nature effects that fit with their points),
// and how often it happens at their sets.
const root = useTemplateRef<HTMLElement>('root')

// The steps: the order, what to work out, what fits. One open at a time (or none, the answer read): at first the order,
// or none when the page came with it; the order said, on to what to work out; a goal picked, folded, the answer in
// front; the order unsaid (or another Pokémon picked), back to it.
type Step = 'order' | 'goal' | 'fits'
const openStep = ref<Step | null>(props.first ? null : 'order')
watch(
  () => props.first,
  (f, old) => {
    if (!f) openStep.value = 'order'
    else if (f !== old) openStep.value = 'goal'
  },
)
/** The order said on its step; the one already said tapped again unsays it (its step staying open). */
const chooseFirst = (s: Side) => emit('first', s)
// A step folding and opening: what it shows changes at once, and each step whose height changes slides from its old
// height to its new one (measured before and after the change), one smooth move. None with reduced motion.
const stepsEl = useTemplateRef<HTMLElement>('stepsEl')
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
watch(
  openStep,
  async () => {
    const items = [...(stepsEl.value?.children ?? [])] as HTMLElement[]
    if (!items.length || reduceMotion.matches) return
    const before = items.map((el) => el.offsetHeight)
    await nextTick()
    items.forEach((el, i) => {
      const to = el.offsetHeight
      if (!el.isConnected || to === before[i]) return
      el.style.overflow = 'hidden'
      const a = el.animate([{ height: `${before[i]}px` }, { height: `${to}px` }], {
        duration: 260,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      })
      a.onfinish = a.oncancel = () => (el.style.overflow = '')
    })
  },
  { flush: 'pre' },
)
/** Whether a step can be shown yet: the order always, the rest once it's said. */
const reached = (s: Step) => s === 'order' || (ready.value && !!props.first && (s === 'goal' || !!result.value))
/** Set and not being set: folded to its line. The order folds only once said. */
const folded = (s: Step) =>
  s !== 'fits' && reached(s) && openStep.value !== s && (s !== 'order' || (ready.value && !!props.first))
const stepClass = (s: Step) => ({ done: folded(s), ahead: !reached(s), open: reached(s) && !folded(s) })

// What to work out, a card each as the damage solver's goals: the one what's worked out is lit, else Custom; Custom
// picked stays lit until a goal is, the Work out toggles in the panels then the way to set it.
const goalId = useId()
const shownGoal = computed(() => speedGoalOf(sideA.value.work, sideB.value.work))
const customPicked = ref(false)
watch(shownGoal, (g) => {
  if (!g) customPicked.value = false
})
const goalOn = (g: SpeedGoal | 'custom') =>
  g === 'custom' ? customPicked.value || !shownGoal.value : !customPicked.value && shownGoal.value === g
/** What a goal works out of each side, as the parts its chips name (Custom: what's worked out now). */
function goalParts(g: SpeedGoal | 'custom') {
  const w = g === 'custom' ? { a: sideA.value.work, b: sideB.value.work } : SPEED_GOALS[g]
  return (['a', 'b'] as const).flatMap((s) => {
    const parts = [w[s].nature && 'nature', w[s].points && 'points'].filter((x): x is 'nature' | 'points' => !!x)
    const id = sideOf(s).id
    return parts.length && id ? [{ s, id, parts }] : []
  })
}
const [DefineGoalParts, GoalParts] = createReusableTemplate<{ g: SpeedGoal | 'custom' }>()
/** The goal picked, or Custom. */
const currentGoal = computed<SpeedGoal | 'custom'>(() =>
  customPicked.value || !shownGoal.value ? 'custom' : shownGoal.value,
)
/** Whose a goal is, for its color picked: the side it works out of, Custom (either) in ink. */
function goalTone(g: SpeedGoal | 'custom') {
  if (g === 'custom') return 'ink'
  return SPEED_GOALS[g].a.nature || SPEED_GOALS[g].a.points ? 'a' : 'b'
}
function pickGoal(g: SpeedGoal | 'custom') {
  customPicked.value = g === 'custom'
  openStep.value = null
  if (g !== 'custom') emit('goal', g)
}

const worked = (s: Side) => sideOf(s).work.nature || sideOf(s).work.points
/** What a side has worked out, in words: its nature, its Speed points or both. */
function partsOf(s: Side) {
  const w = sideOf(s).work
  return w.nature && w.points
    ? t('reverse.parts.both')
    : w.nature
      ? t('reverse.parts.nature')
      : t('reverse.parts.points')
}
/** What the answer finds, in a line, as the damage solver's does. */
const asksText = computed(() => {
  const [a, b] = [worked('a'), worked('b')]
  const names = { a: sideA.value.name ?? '', b: sideB.value.name ?? '' }
  if (a && b) return t('reverse.asksBoth', { a: names.a, mine: partsOf('a'), b: names.b, theirs: partsOf('b') })
  if (a) return t('reverse.asksYours', { a: names.a, parts: partsOf('a') })
  if (b) return t('reverse.asks', { b: names.b, parts: partsOf('b') })
  return t('reverse.asksNone')
})
const speedsOf = (s: Side) => (s === 'a' ? result.value!.candA : result.value!.candB).map((c) => c.speed)
/** The order out of reach, with the numbers: the one said to move first at its best against the other at its. */
const impossibleText = computed(() => {
  const r = result.value
  if (!r || r.possible || !props.first) return ''
  const s = props.first
  const o: Side = s === 'a' ? 'b' : 'a'
  const mine = speedsOf(s)
  const theirs = speedsOf(o)
  const tr = props.trickRoom
  const n = tr ? Math.min(...mine) : Math.max(...mine)
  const m = tr ? Math.max(...theirs) : Math.min(...theirs)
  const fixed = Math.min(...theirs) === Math.max(...theirs)
  return t(tr ? (fixed ? 'reverse.cant.trExact' : 'reverse.cant.tr') : fixed ? 'reverse.cant.exact' : 'reverse.cant', {
    mon: sideOf(s).name ?? '',
    other: sideOf(o).name ?? '',
    n,
    m,
  })
})
/** Nothing worked out: the order as it stands. */
const settledText = computed(() => {
  const r = result.value
  if (!r || worked('a') || worked('b') || !props.first) return null
  const [x, y] = [r.candA[0]!.speed, r.candB[0]!.speed]
  if (x === y) return t('reverse.settledTie', { n: x })
  const s = props.first
  return t('reverse.settled', {
    mon: sideOf(s).name ?? '',
    n: s === 'a' ? x : y,
    m: s === 'a' ? y : x,
  })
})
/** How often the order happens at the meta's builds of those worked out. */
const chanceLine = computed(() => {
  const r = result.value
  if (!r || !(r.known.a || r.known.b)) return null
  const one = r.known.a && r.known.b ? null : (sideOf(r.known.a ? 'a' : 'b').name ?? '')
  if (!r.chance) return one === null ? t('reverse.noneRunBoth') : t('reverse.noneRun', { mon: one })
  return one === null
    ? t('reverse.chanceBoth', { pct: percent(r.chance) })
    : t(r.known.a ? 'reverse.chanceYours' : 'reverse.chance', { mon: one, pct: percent(r.chance) })
})
/** One side's builds alone in the table, the other's being one: the side worked out. */
const listSide = computed<Side | null>(() => {
  const r = result.value
  if (!r) return null
  const [na, nb] = [r.commonA.length, r.commonB.length]
  if (worked('a') && !worked('b') && nb === 1) return 'a'
  if (worked('b') && !worked('a') && na === 1) return 'b'
  return null
})
const otherOf = (s: Side) => sideOf(s === 'a' ? 'b' : 'a')
/** The other one's Speed, the list's builds set against it. */
const otherSpeed = computed(() => {
  const r = result.value
  const s = listSide.value
  if (!r || !s) return null
  return s === 'a' ? r.commonB[0]!.speed : r.commonA[0]!.speed
})
const listBuilds = computed(() => {
  const r = result.value
  const s = listSide.value
  if (!r || !s) return []
  return s === 'a'
    ? r.commonA.map((build) => ({ build, fit: r.grid[build.i]![r.commonB[0]!.i]! }))
    : r.commonB.map((build) => ({ build, fit: r.grid[r.commonA[0]!.i]![build.i]! }))
})
/** Both worked out: their builds one against the other. */
const grid = computed(() => !!result.value && worked('a') && worked('b'))
const buildsHead = (s: Side) =>
  s === 'a'
    ? t('reverse.buildsYours', { mon: sideA.value.name ?? '' })
    : t('reverse.builds', { mon: sideB.value.name ?? '' })
const useTip = (s: Side) => t(s === 'a' ? 'reverse.useTipYours' : 'reverse.useTip')
const use = (s: Side, b: TableBuild) => emit('use', s, { effect: b.effect, points: b.points })
const chanceText = computed(() => {
  const r = result.value
  if (!r || !(r.known.a || r.known.b)) return null
  // Nothing worked out: the order alone, so the line says how often it holds.
  if (!lines.value.length)
    return r.chance ? t('reverse.bar.holds', { pct: percent(r.chance) }) : t('reverse.bar.holdsNone')
  return r.chance ? t('reverse.bar.likely', { pct: percent(r.chance) }) : t('reverse.bar.unusual')
})
</script>

<template>
  <!-- What a goal works out, as the bands' dashed chips: each side's icon and a chip per part. -->
  <DefineGoalParts v-slot="{ g }">
    <span class="goal-parts" aria-hidden="true">
      <template v-for="p in goalParts(g)" :key="p.s"
        ><span class="goal-side"
          ><PokemonIcon :id="p.id" :scale="0.75" /><span v-for="k in p.parts" :key="k" class="q-chip"
            ><span class="q">?</span>{{ t(`reverse.goal.${k}`) }}</span
          ></span
        ></template
      ><span v-if="!goalParts(g).length" class="muted">{{ t('reverse.goal.nothing') }}</span>
    </span>
  </DefineGoalParts>
  <DefineFitMark v-slot="{ fit }">
    <component
      :is="FIT_ICONS[fit]"
      v-tip="t(`reverse.fit.${fit}`)"
      :size="16"
      role="img"
      :aria-label="t(`reverse.fit.${fit}`)"
    />
  </DefineFitMark>
  <section ref="root" class="panel reverse" :aria-label="t('reverse.title')">
    <ResultBar
      name="speedSolver"
      :target="root"
      :shown="ready"
      :label="props.first ? t('matchups.toResults') : undefined"
    >
      <!-- The order still to say: the two, a tap saying which moved first, as the panel's choice. -->
      <template v-if="!props.first">
        <span class="cut">{{ t('reverse.question') }}</span>
        <span class="bar-choices" role="group" :aria-label="t('reverse.question')">
          <button
            v-for="side in props.sides"
            :key="side.s"
            type="button"
            class="btn choice"
            :class="side.s === 'a' ? 'yours' : 'opponent'"
            :aria-pressed="false"
            :aria-label="side.name ?? undefined"
            @click="emit('first', side.s)"
          >
            <PokemonIcon :id="side.id!" :scale="0.75" />
          </button>
        </span>
      </template>
      <span v-else-if="result && !result.possible" class="cut warn">{{ t('reverse.impossible') }}</span>
      <template v-else-if="result">
        <span v-for="l in lines" :key="l.s" class="bar-line" :class="l.s === 'a' ? 'yours' : 'opponent'"
          ><PokemonIcon :id="l.id" :scale="0.75" /><b>{{ l.speed }}</b
          ><template v-if="l.points"> · {{ l.points }}</template
          ><template v-for="n in l.natures.filter((x) => !x.out)" :key="n.effect"
            >&nbsp;·&nbsp;<component :is="EFFECT_ICONS[n.effect]" v-if="EFFECT_ICONS[n.effect]" :size="14" />{{
              EFFECT_ICONS[n.effect] ? n.text : `${t('speed.effect.neutral')} ${n.text}`
            }}</template
          ></span
        >
        <span v-if="!lines.length && chanceText" class="cut">{{ chanceText }}</span>
        <span v-else-if="!lines.length" class="cut">{{ t('reverse.bar.fits') }}</span>
        <span v-else-if="chanceText" class="cut muted">{{ chanceText }}</span>
      </template>
    </ResultBar>
    <!-- The three steps on a rail, a numbered dot each: the order, what to work out, what fits. Only the one being set
         open; one set folds to a line saying it (a tap opening it again), one not reached yet dimmed. -->
    <ol ref="stepsEl" class="steps">
      <li class="step step-order" :class="stepClass('order')">
        <span class="dot" aria-hidden="true">1</span>
        <button
          v-if="folded('order')"
          type="button"
          class="step-summary"
          :aria-label="t('reverse.step.edit', { step: t('reverse.question') })"
          @click="openStep = 'order'"
        >
          <Play class="summary-play" :size="10" aria-hidden="true" /><PokemonIcon :id="sideOf(props.first!).id!" /><span
            class="summary-text"
            >{{ t('compare.first', { name: sideOf(props.first!).name ?? '' }) }}</span
          ><Pencil class="summary-edit" :size="14" aria-hidden="true" />
        </button>
        <div v-else class="step-body">
          <h2 class="step-title">{{ t('reverse.question') }}</h2>
          <div class="step-panel">
            <p class="muted small">{{ t(ready ? 'reverse.intro' : 'reverse.introEmpty') }}</p>
            <!-- The order: which of the two moves first. -->
            <div v-if="ready" class="choices" role="group" :aria-label="t('reverse.question')">
              <button
                v-for="side in props.sides"
                :key="side.s"
                type="button"
                class="btn choice"
                :class="[side.s === 'a' ? 'yours' : 'opponent', { on: props.first === side.s }]"
                :aria-pressed="props.first === side.s"
                @click="chooseFirst(side.s)"
              >
                <Play class="play" :size="12" aria-hidden="true" /><PokemonIcon :id="side.id!" /><span
                  class="choice-name"
                  >{{ side.name }}</span
                >
              </button>
            </div>
          </div>
        </div>
      </li>
      <li class="step step-goal" :class="stepClass('goal')">
        <span class="dot" aria-hidden="true">2</span>
        <button
          v-if="folded('goal')"
          type="button"
          class="step-summary"
          :aria-label="t('reverse.step.edit', { step: t('reverse.goal.label') })"
          @click="openStep = 'goal'"
        >
          <span class="summary-text">{{ t(`reverse.goal.${currentGoal}`) }}</span
          ><GoalParts :g="currentGoal" /><Pencil class="summary-edit" :size="14" aria-hidden="true" />
        </button>
        <div v-else class="step-body">
          <h2 :id="goalId" class="step-title">{{ t('reverse.goal.label') }}</h2>
          <!-- What to work out, a card each. -->
          <div v-if="reached('goal')" class="step-panel goal" role="radiogroup" :aria-labelledby="goalId">
            <div class="goal-cards">
              <label
                v-for="g in [...SPEED_GOAL_OPTIONS, 'custom' as const]"
                :key="g"
                class="goal-card"
                :class="[`tone-${goalTone(g)}`, { on: goalOn(g) }]"
              >
                <input :checked="goalOn(g)" type="radio" :name="goalId" :value="g" class="radio" @click="pickGoal(g)" />
                <span class="goal-head"
                  ><Play class="goal-play" :size="10" aria-hidden="true" /><span class="goal-title">{{
                    t(`reverse.goal.${g}`)
                  }}</span></span
                >
                <!-- What it works out, as the bands' dashed chips: each side's icon and a chip per part. -->
                <GoalParts :g />
              </label>
            </div>
          </div>
        </div>
      </li>
      <li class="step step-fits" :class="stepClass('fits')">
        <span class="dot" aria-hidden="true">3</span>
        <div class="step-body">
          <h2 class="step-title">
            {{ t('reverse.fitsTitle')
            }}<button
              v-if="reached('fits')"
              v-tip="t('reverse.how')"
              type="button"
              class="how"
              :aria-label="t('calc.reverse.howLabel')"
            >
              <Info :size="14" aria-hidden="true" />
            </button>
          </h2>
          <template v-if="reached('fits') && result">
            <!-- The answer: what each one could have. -->
            <div class="step-panel answer">
              <p class="muted small">{{ asksText }}</p>
              <p v-if="!result.possible" class="warn" role="status">{{ impossibleText }}</p>
              <template v-else>
                <!-- Nothing worked out: the order as it stands, the two's Speeds. -->
                <p v-if="settledText" class="settled" role="status">{{ settledText }}</p>
                <!-- What each one could have, at each nature effect where its nature is worked out. -->
                <ul v-if="lines.length" class="lines" role="status">
                  <li v-for="l in lines" :key="l.s" class="line" :class="l.s === 'a' ? 'yours' : 'opponent'">
                    <!-- Its Speed where the order puts it, the headline; its points after it, its nature given. -->
                    <p class="line-head">
                      <span class="who"><PokemonIcon :id="l.id" />{{ sideOf(l.s).name }}</span>
                      <span class="verdict"
                        >{{ l.speed }}<template v-if="l.points"> · {{ l.points }}</template></span
                      >
                      <span v-if="l.tie" class="muted small">{{ l.tie }}</span>
                      <span v-if="!l.known" class="muted small">{{ t('reverse.noSets') }}</span>
                    </p>
                    <!-- Its nature worked out: what that Speed takes at each, a row each. -->
                    <dl v-if="l.natures.length" class="natures">
                      <div v-for="n in l.natures" :key="n.effect" class="nature" :class="{ out: n.out }">
                        <dt>
                          <component :is="EFFECT_ICONS[n.effect]" v-if="EFFECT_ICONS[n.effect]" :size="14" />{{
                            t(`speed.effect.${n.effect}`)
                          }}
                        </dt>
                        <dd>{{ n.text }}</dd>
                      </div>
                    </dl>
                  </li>
                </ul>
                <p v-if="chanceLine" class="muted small">{{ chanceLine }}</p>
              </template>
            </div>
            <!-- Their common builds, one's against the other's, under the answer. -->
            <div v-if="listSide || grid" class="step-panel">
              <!-- One side's builds alone (the other's set): a row each, whether it fits against the other's one; a build tapped, used. -->
              <div v-if="listSide" class="table-wrap">
                <table class="builds">
                  <thead>
                    <tr>
                      <th scope="col" :class="listSide === 'a' ? 'yours' : 'opponent'">
                        <span class="col-head"
                          ><PokemonIcon :id="sideOf(listSide).id!" />{{ buildsHead(listSide) }}</span
                        >
                      </th>
                      <th scope="col" class="muted">
                        <span v-tip="t('reverse.againstTip')" class="col-head against"
                          ><span class="against-word">{{ t('reverse.against') }}</span
                          ><PokemonIcon :id="otherOf(listSide).id!" />{{ otherSpeed }}</span
                        >
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="cb in listBuilds" :key="cb.build.i">
                      <th scope="row">
                        <button
                          v-tip="useTip(listSide)"
                          type="button"
                          class="b-build use-link"
                          @click="use(listSide, cb.build)"
                        >
                          <component
                            :is="effectIcon(listSide, cb.build.effect)"
                            v-if="effectIcon(listSide, cb.build.effect)"
                            :size="14"
                          />{{ buildLabel(cb.build) }}<ArrowUpRight class="use-hint" :size="14" aria-hidden="true" />
                        </button>
                        <span v-if="cb.build.share" v-tip="t('reverse.shareTip')" class="muted share">{{
                          percent(cb.build.share)
                        }}</span>
                      </th>
                      <td class="cell" :class="cb.fit">
                        <FitMark :fit="cb.fit" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <!-- Both worked out: yours' builds down, the opponent's across, each pair fitting, a tie or ruled out. -->
              <div v-else-if="grid" class="table-wrap">
                <table class="builds">
                  <thead>
                    <tr>
                      <th scope="col" rowspan="2" class="corner yours">
                        <span class="col-head"><PokemonIcon :id="sideA.id!" />{{ buildsHead('a') }}</span>
                      </th>
                      <th scope="colgroup" :colspan="result!.commonB.length" class="opponent group">
                        <span class="col-head"><PokemonIcon :id="sideB.id!" />{{ buildsHead('b') }}</span>
                      </th>
                    </tr>
                    <tr>
                      <th v-for="cb in result!.commonB" :key="cb.i" scope="col" class="pick">
                        <button v-tip="useTip('b')" type="button" class="b-build use-link" @click="use('b', cb)">
                          <component :is="effectIcon('b', cb.effect)" v-if="effectIcon('b', cb.effect)" :size="14" />{{
                            buildLabel(cb)
                          }}<ArrowUpRight class="use-hint" :size="14" aria-hidden="true" />
                        </button>
                        <span v-if="cb.share" v-tip="t('reverse.shareTip')" class="muted share">{{
                          percent(cb.share)
                        }}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr v-for="ca in result!.commonA" :key="ca.i">
                      <th scope="row">
                        <button v-tip="useTip('a')" type="button" class="b-build use-link" @click="use('a', ca)">
                          <component :is="effectIcon('a', ca.effect)" v-if="effectIcon('a', ca.effect)" :size="14" />{{
                            buildLabel(ca)
                          }}<ArrowUpRight class="use-hint" :size="14" aria-hidden="true" />
                        </button>
                        <span v-if="ca.share" v-tip="t('reverse.shareTip')" class="muted share">{{
                          percent(ca.share)
                        }}</span>
                      </th>
                      <td v-for="cb in result!.commonB" :key="cb.i" class="cell" :class="result!.grid[ca.i]![cb.i]">
                        <FitMark :fit="result!.grid[ca.i]![cb.i]!" />
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          </template>
        </div>
      </li>
    </ol>
  </section>
  <!-- Under the solver's panel, once there's an answer: the two on one Speed axis, a panel of its own. -->
  <template v-if="reached('fits') && result">
    <!-- The two on one Speed axis: each one's whole range, what's set of it leaves and where the order puts it. -->
    <section class="panel extra">
      <SpeedTrack :rows="trackRows" />
    </section>
  </template>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* Its other panels, under it, apart as the page's are. */
.extra {
  margin-top: 12px;
}
/* The steps on a rail: a numbered square dot each down the left, joined by a line, solid past a step set and dashed
   on to one not reached. Each step's title level with its dot, its content under it, all in the solver's panel. */
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
}
.step {
  --dot: 30px;
  position: relative;
  display: grid;
  grid-template-columns: var(--dot) minmax(0, 1fr);
  column-gap: 14px;
  padding-bottom: 20px;
}
.step:last-child {
  padding-bottom: 0;
}
.step:not(:last-child)::before {
  content: '';
  position: absolute;
  top: var(--dot);
  bottom: 0;
  left: calc(var(--dot) / 2 - 1px);
  border-left: 2px solid var(--ink);
}
/* The last step's line, once reached, runs on down beside its answer, ending in a small square: the answer hangs off
   the rail as the steps before it do. */
.step:last-child.open::before {
  content: '';
  position: absolute;
  top: var(--dot);
  bottom: 4px;
  left: calc(var(--dot) / 2 - 1px);
  border-left: 2px solid var(--ink);
}
.step:last-child.open::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: calc(var(--dot) / 2 - 4px);
  width: 8px;
  height: 8px;
  background: var(--ink);
}
.step:has(+ .step.ahead)::before {
  border-left: 2px dashed var(--border);
}
.dot {
  display: grid;
  place-items: center;
  width: var(--dot);
  height: var(--dot);
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: 2px 2px 0 var(--ink);
}
/* Set: filled in ink. Being set (or read, the last): outlined in ink, as the rest. Not reached: faint. No colors of
   their own: the numbers say where you are, not whose. */
.step.done > .dot {
  color: var(--panel);
  background: var(--text);
}
.step.ahead > .dot {
  color: var(--muted);
  border-color: var(--border);
  box-shadow: none;
}
.step-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}
.step-title {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: var(--dot);
  margin: 0;
  font-size: 1.125em;
}
.step.ahead .step-title {
  color: var(--muted);
}
/* A step's content, straight on the solver's panel under its title. */
.step-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.step-panel > p {
  margin: 0;
}
/* A step set, its line: what it settled, level with its dot, a tap opening it again; a pencil at its end. */
.step-summary {
  justify-self: start;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-self: flex-start;
  gap: 4px 8px;
  min-height: var(--dot);
  padding: 0 6px 0 0;
  color: var(--text);
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.step-summary :deep(.sheet-icon) {
  margin-block: -6px;
}
.summary-play {
  flex: none;
  color: var(--text);
  fill: currentColor;
}
.summary-text {
  font-size: 1.0625em;
  font-weight: bold;
}
.summary-edit {
  flex: none;
  color: var(--muted);
}
.step-summary:hover .summary-text {
  text-decoration: underline;
}
.step-summary:hover .summary-edit {
  color: var(--text);
}
.step-summary:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
/* The order, two large buttons side by side, the one said filled in its side's color with a play mark before it (its
   room kept on the other, so they line up). */
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
.choices > .choice {
  justify-content: flex-start;
  gap: 8px;
  min-width: 0;
  min-height: 52px;
  padding: 8px 14px;
  font-size: 1.0625em;
}
:root:root .choices > .choice:not(.on):hover {
  border-color: var(--accent);
}
:root:root .choices > .choice.opponent:not(.on):hover {
  border-color: var(--opponent);
}
.play {
  flex: none;
  fill: currentColor;
  visibility: hidden;
}
.choice.on .play {
  visibility: visible;
}
.choice-name {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.choice.on.yours {
  color: var(--accent-text);
  background: var(--accent);
}
.choice.on.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
/* The goals: a setting rather than a second big choice, one joined bar under its question, as What fits'. Each
   cell its name and what it works out as the bands' dashed chips; the one picked tinted and outlined in the color of
   whose it is (Custom, either, in ink), a play mark before it as the order's. */
.goal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.goal-cards {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--border);
}
.goal-card {
  --tone: var(--opponent);
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 6px 10px;
  font-size: 0.9375em;
  background: var(--panel-alt);
  cursor: pointer;
}
.goal-card + .goal-card {
  border-left: 1px solid var(--border);
}
.goal-card.tone-a {
  --tone: var(--accent);
}
.goal-card.tone-ink {
  --tone: var(--ink);
}
.goal-card:hover {
  background: color-mix(in srgb, var(--text) 6%, var(--panel-alt));
}
.goal-card.on {
  background: color-mix(in srgb, var(--tone) 16%, var(--panel));
  box-shadow: inset 0 0 0 2px var(--tone);
}
.goal-card.tone-ink.on {
  background: color-mix(in srgb, var(--text) 10%, var(--panel));
  box-shadow: inset 0 0 0 2px var(--text);
}
.goal-card:focus-within {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  z-index: 1;
}
/* Two rows always: its name, then what it works out. */
.goal-head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.goal-play {
  display: none;
  flex: none;
  color: var(--tone);
  fill: currentColor;
}
.goal-card.tone-ink .goal-play {
  color: var(--text);
}
.goal-card.on .goal-play {
  display: block;
}
.goal-parts {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
  font-size: 0.8125em;
}
.goal-side {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.goal-side :deep(.sheet-icon) {
  margin-block: -6px;
}
/* Worked out, as the bands' chips: dashed, a question mark before it. */
.q-chip {
  display: inline-flex;
  gap: 3px;
  padding: 0 5px;
  line-height: 18px;
  white-space: nowrap;
  border: 1px dashed currentColor;
}
.radio {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.goal-title {
  font-weight: bold;
}
/* The answer, a part of its own under the question, a rule over it. */
.answer {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.answer > p {
  margin: 0;
}
.how {
  display: inline-flex;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: help;
}
.settled {
  font-weight: bold;
}
.col-head {
  display: flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
}
.builds thead th.group {
  border-top: 3px solid var(--opponent);
}
.builds thead th.yours,
.builds thead th.corner.yours {
  border-left: 3px solid var(--accent);
}
.builds thead th.opponent:not(.group) {
  border-top: 3px solid var(--opponent);
}
.against {
  font-weight: normal;
}
/* The answer in short, on the band at the screen's bottom: each one's a chip in its side's color. */
.bar-line {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px 0 2px;
  font-size: 0.875em;
  background: color-mix(in srgb, var(--accent) 14%, var(--panel));
  border: 1px solid color-mix(in srgb, var(--accent) 70%, transparent);
}
.bar-line.opponent {
  background: color-mix(in srgb, var(--opponent) 14%, var(--panel));
  border-color: color-mix(in srgb, var(--opponent) 70%, transparent);
}
.bar-line :deep(.sheet-icon) {
  margin: 0 -3px;
}
/* Its text as large as the chips'. */
.cut {
  font-size: 0.875em;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.bar-choices {
  display: flex;
  flex: none;
  gap: 6px;
}
/* On the band, outlined in their side's color, no shadow (the band's line clips what spills out). */
:root:root .bar-choices .choice {
  min-height: 26px;
  padding: 0 4px;
  border-color: var(--accent);
  box-shadow: none;
}
:root:root .bar-choices .choice.opponent {
  border-color: var(--opponent);
}
/* In the bad color alone: bold, it shifts what's around it as it comes and goes. */
.warn {
  color: var(--bad);
}
.lines {
  display: flex;
  flex-direction: column;
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.line {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 2px 0 2px 12px;
  border-left: 4px solid var(--accent);
}
.line.opponent {
  border-left-color: var(--opponent);
}
.line-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  margin: 0;
}
.who {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
}
.verdict {
  font-weight: bold;
}
/* A row per nature effect: its name, then its points, in two columns lined up; one ruled out faded. */
.natures {
  display: grid;
  grid-template-columns: max-content auto;
  gap: 6px 20px;
  margin: 0;
  font-size: 0.875em;
}
.nature {
  display: contents;
}
/* On wide screens the two side by side, a column each. */
@media (min-width: 721px) {
  .lines {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px 24px;
  }
}
.nature dt {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  color: var(--muted);
}
.nature dd {
  margin: 0;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.nature.out dd {
  color: var(--muted);
  font-weight: normal;
}
/* Scrolling sideways where it doesn't fit, rather than the page. */
.table-wrap {
  max-width: 100%;
  overflow-x: auto;
}
/* Its left column stuck as it scrolls sideways: borders drawn per cell (collapsed ones would scroll away from it), its
   cells opaque over those passing under them. */
.builds {
  border-collapse: separate;
  border-spacing: 0;
  font-size: 0.875em;
}
.builds th,
.builds td {
  padding: 4px 8px;
  border: 0 solid var(--border);
  border-right-width: 1px;
  border-bottom-width: 1px;
}
.builds thead th {
  border-top-width: 1px;
}
.builds tr > :first-child {
  position: sticky;
  left: 0;
  z-index: 1;
  background: var(--panel);
  border-left-width: 1px;
}
.builds th {
  font-weight: normal;
  white-space: nowrap;
  text-align: left;
}
/* A build, the way to use it: plain white text and a faint arrow after it; its whole cell the target (the button
   stretched over it), tinted on hover. */
.use-link {
  padding: 0;
  color: var(--text);
  font: inherit;
  font-weight: bold;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.use-link::after {
  content: '';
  position: absolute;
  inset: 0;
}
.builds th:has(> .use-link):hover,
.builds th:has(> .use-link:focus-visible) {
  background: color-mix(in srgb, var(--text) 6%, var(--panel));
}
.use-link:focus-visible {
  outline: none;
}
.builds th.pick {
  position: relative;
}
/* Its share over the stretched button, so its tooltip still shows. */
.builds th:has(> .use-link) .share {
  position: relative;
}
.use-hint {
  margin-left: 4px;
  color: var(--muted);
  opacity: 0.6;
}
.builds th:has(> .use-link):hover .use-hint,
.use-link:focus-visible .use-hint {
  color: var(--text);
  opacity: 1;
}
.b-build {
  display: flex;
  align-items: center;
  gap: 2px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.share {
  display: block;
  font-size: 0.875em;
}
.corner {
  vertical-align: bottom;
}
.corner-mon {
  display: flex;
  align-items: center;
  gap: 2px;
}
.cell {
  min-width: 56px;
  text-align: center;
  vertical-align: middle;
  font-weight: bold;
}
.cell .lucide {
  display: block;
  margin-inline: auto;
}
.cell.fits {
  color: var(--m2-fg);
  background: var(--m2-bg);
}
.cell.tie {
  background: var(--panel-alt);
}
/* Ruled out: just muted, no color of its own. */
.cell.no {
  color: var(--muted);
  opacity: 0.6;
}
/* On phones the other's Speed without its word, so the row keeps to the screen. */
@media (max-width: 720px) {
  .step {
    --dot: 26px;
    column-gap: 10px;
  }
  .goal-cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .goal-card + .goal-card {
    border-left: 0;
  }
  .goal-card:nth-child(even) {
    border-left: 1px solid var(--border);
  }
  .goal-card:nth-child(n + 3) {
    border-top: 1px solid var(--border);
  }
  .against-word {
    display: none;
  }
  .builds .group .col-head,
  .builds .corner .col-head {
    white-space: normal;
  }
}
</style>
