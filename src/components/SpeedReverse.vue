<script setup lang="ts">
import { computed, nextTick, ref, useId, useTemplateRef, watch } from 'vue'
import { ArrowUpRight, Check, ChevronsDown, ChevronsUp, Equal, Info, Pencil, Play, X } from '@lucide/vue'
import { createReusableTemplate, useResizeObserver } from '@vueuse/core'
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
  type Fit,
  type Unknowns,
} from '@/lib/speedReverse'
import { movesBefore } from '@/lib/speedLineup'
import PokemonIcon from '@/components/PokemonIcon'
import ResultBar from '@/components/ResultBar.vue'
import SpeedMap, { type MapSide } from '@/components/SpeedMap.vue'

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
function pointsText(r: { from: number; to: number }) {
  if (r.from === 0 && r.to === MAX_POINTS) return t('reverse.pts.any')
  if (r.from === r.to) return t('reverse.pts.exactly', { n: r.from })
  if (r.from === 0) return t('reverse.pts.upTo', { n: r.to })
  if (r.to === MAX_POINTS) return t('reverse.pts.from', { n: r.from })
  return t('reverse.pts.between', { from: r.from, to: r.to })
}
/** Each side's builds it could have, with how each goes with the order: it fits where some pair with it does, a tie
 * where only ties do. */
/** How a pair of Speeds, yours and the opponent's, goes with the order: the map reading one side against a Speed of
 * the other's. */
const pairFit = (a: number, b: number): Fit => {
  const r = movesBefore(a, b, props.trickRoom) * (props.first === 'a' ? 1 : -1)
  return r > 0 ? 'fits' : r === 0 ? 'tie' : 'no'
}
const fitted = computed(() => {
  const r = result.value
  if (!r) return null
  const of = (s: Side) =>
    (s === 'a' ? r.candA : r.candB).map((c, i) => {
      const pairs = s === 'a' ? r.grid[i]! : r.grid.map((row) => row[i]!)
      const fit: Fit = pairs.includes('fits') ? 'fits' : pairs.includes('tie') ? 'tie' : 'no'
      return { ...c, fit }
    })
  return { a: of('a'), b: of('b') }
})
/** Points in short, a stretch or one number ("19–20", "32"). */
const ptsSpan = (pts: number[]) =>
  pts.length > 1 && pts[0] !== pts[pts.length - 1] ? `${pts[0]}–${pts[pts.length - 1]}` : String(pts[0])
/**
 * What each one worked out could have, but for one the order doesn't bind: its Speed where the order puts it (where it
 * moves first, a speed tie apart: "Speed 153 or more", "ties at 152"; only a tie, said so), then, its nature worked out,
 * a row per nature effect with its points there the same way ("20 pts or more · ties at 19 pts"), else its points
 * after its Speed.
 */
const lines = computed(() => {
  const r = result.value
  const f = fitted.value
  if (!r || !f) return []
  return (['a', 'b'] as const).flatMap((s) => {
    const { id, work } = sideOf(s)
    if (!(work.nature || work.points)) return []
    const cands = f[s]
    const all = cands.map((c) => c.speed)
    const [min, max] = [Math.min(...all), Math.max(...all)]
    const wins = cands.filter((c) => c.fit === 'fits').map((c) => c.speed)
    const ties = [...new Set(cands.filter((c) => c.fit === 'tie').map((c) => c.speed))].sort((x, y) => x - y)
    if (!wins.length && !ties.length) return []
    const base = wins.length ? wins : ties
    const [lo, hi] = [Math.min(...base), Math.max(...base)]
    const tieOut = wins.length ? ties.filter((x) => x < lo || x > hi) : []
    if (lo === min && hi === max && !tieOut.length) return []
    const speed =
      lo === hi
        ? t('reverse.speed.exactly', { n: lo })
        : lo === min
          ? t('reverse.speed.atMost', { n: hi })
          : hi === max
            ? t('reverse.speed.atLeast', { n: lo })
            : t('reverse.speed.between', { from: lo, to: hi })
    // A tie just past an end it can't reach the next Speed of (a nature's bump steps by 2): said against it, so "154"
    // reads as "over 152".
    const over = ties.find((x) => x < lo && lo - x > 1 && x === Math.max(...ties.filter((y) => y < lo)))
    const under = ties.find((x) => x > hi && x - hi > 1 && x === Math.min(...ties.filter((y) => y > hi)))
    const bound =
      wins.length && hi === max && over !== undefined
        ? t('reverse.speed.over', { n: over })
        : wins.length && lo === min && under !== undefined
          ? t('reverse.speed.under', { n: under })
          : null
    const tie = !wins.length
      ? t('reverse.speed.tieOnly')
      : tieOut.length
        ? t('reverse.speed.tie', { n: tieOut.join(', ') })
        : null
    const effects = work.nature ? NATURE_EFFECTS : [sideOf(s).build.effect]
    const natures = effects.map((effect) => {
      const at = cands.filter((c) => c.effect === effect)
      const w = at.filter((c) => c.fit === 'fits').map((c) => c.points)
      const tp = at.filter((c) => c.fit === 'tie').map((c) => c.points)
      const tieNote = tp.length ? t('reverse.pts.ties', { n: ptsSpan(tp) }) : null
      let text: string
      if (w.length) text = work.points ? pointsText({ from: w[0]!, to: w[w.length - 1]! }) : t('reverse.fit.fits')
      else text = tieNote ?? t('reverse.fit.no')
      return {
        effect,
        text,
        tie: w.length ? tieNote : null,
        out: !w.length && !tp.length,
        tieOnly: !w.length && !!tp.length,
      }
    })
    return [
      {
        s,
        id: id!,
        // Only a tie: said with its Speed; else its ties are its points' (each nature effect's), not said twice.
        speed: !wins.length ? `${speed}, ${t('reverse.speed.tieOnly')}` : bound ? `${speed} ${bound}` : speed,
        // The same in short, for the map's line: "≤ 148", "≥ 154", "109–148", "= 152"; and what's said after it, muted.
        short: lo === hi ? `= ${lo}` : lo === min ? `≤ ${hi}` : hi === max ? `≥ ${lo}` : `${lo}–${hi}`,
        // Only a tie said by its chips ("=152"), not after it: the column would be as wide for good.
        shortNote: wins.length ? bound : null,
        tie,
        // Its nature given, its points after its Speed.
        points: work.nature ? null : natures[0]!,
        natures: work.nature ? natures : [],
        known: r.known[s],
      },
    ]
  })
})
/**
 * The two on the Speed map, on one axis: each one's whole range at its modifiers (any nature, any points); one with
 * nothing worked out at its one Speed; else every build it could have with how it goes with the order, the Speeds
 * where the order holds, and its sets at what's given of it by Speed (its builds at each).
 */
const mapSides = computed<MapSide[]>(() => {
  const r = result.value
  const f = fitted.value
  if (!r || !f) return []
  return (['a', 'b'] as const).map((s) => {
    const side = sideOf(s)
    const candidates = f[s]
    const speed = s === 'a' ? r.speedA : r.speedB
    const w = side.work
    const worked = w.nature || w.points
    // Its sets at what's given of it, by Speed: each Speed's share, its builds there, and the best fit among them.
    const weights = candidates.map((c) =>
      side.builds.filter((b) => b.effect === c.effect && b.points === c.points).reduce((n, b) => n + b.share, 0),
    )
    const total = weights.reduce((n, x) => n + x, 0)
    const RANK: Record<Fit, number> = { fits: 2, tie: 1, no: 0 }
    const bySpeed = new Map<number, MapSide['bars'][number]>()
    if (worked && total)
      candidates.forEach((c, i) => {
        if (!weights[i]) return
        const share = weights[i]! / total
        const bar = bySpeed.get(c.speed) ?? { speed: c.speed, share: 0, fit: c.fit, builds: [] }
        bar.share += share
        if (RANK[c.fit] > RANK[bar.fit]) bar.fit = c.fit
        bar.builds.push({ effect: c.effect, points: c.points, share })
        bySpeed.set(c.speed, bar)
      })
    const at = (effect: NatureEffect, points: number) => buildSpeed(side.id!, { ...side.build, effect, points })
    return {
      s,
      id: side.id!,
      name: side.name ?? '',
      range: [at('down', 0), at('up', MAX_POINTS)] as const,
      benchmarks: [at('down', 0), at('neutral', 0), at('neutral', MAX_POINTS), at('up', MAX_POINTS)] as const,
      known: worked ? null : { speed: candidates[0]!.speed, fit: candidates[0]!.fit },
      holds: worked && speed ? ([speed.from, speed.to] as const) : null,
      natures: w.nature,
      need: lines.value.find((l) => l.s === s) ?? null,
      candidates: worked ? candidates : [],
      bars: [...bySpeed.values()].sort((x, y) => x.speed - y.speed),
    }
  })
})
/** The Speeds lit on the map, by side: a table's row, column or cell hovered (a cell lighting both). */
const lit = ref<Partial<Record<Side, number>>>({})
/** The Speed pinned on the map, by side, each apart: the table's builds at it highlighted, its row (yours) or column
 * (the opponent's). */
const pinned = ref<Partial<Record<Side, number>>>({})
const pin = (s: Side, speed: number | null) => {
  const next = { ...pinned.value }
  if (speed === null) delete next[s]
  else next[s] = speed
  pinned.value = next
}
/** A table cell tapped: its builds' Speeds pinned on the map (both sides' for a pair, its side's alone in a list);
 * tapped again, let go. */
function pinCell(at: Partial<Record<Side, number>>) {
  const sides = Object.keys(at) as Side[]
  const same = sides.every((s) => pinned.value[s] === at[s])
  const next = { ...pinned.value }
  for (const s of sides) {
    if (same) delete next[s]
    else next[s] = at[s]!
  }
  pinned.value = next
}
/** The Speed under the mouse on the map, by side: the table's builds at it lit faintly, under a pin's. */
const hovered = ref<Partial<Record<Side, number>>>({})
const hover = (s: Side, speed: number | null) => {
  const next = { ...hovered.value }
  if (speed === null) delete next[s]
  else next[s] = speed
  hovered.value = next
}
watch(result, () => {
  pinned.value = {}
  hovered.value = {}
})
/** The nature effects as icons, up and down, neutral none, as the Speed editor's common builds have them; only where
 * its nature is worked out. */
const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
const effectIcon = (s: Side, e: NatureEffect) => (sideOf(s).work.nature ? EFFECT_ICONS[e] : undefined)
/** How a pair goes with the order, as a mark alone (fits, a tie, ruled out), its word read out and on hover. */
const [DefineFitMark, FitMark] = createReusableTemplate<{ fit: Fit }>()
const FIT_ICONS = { fits: Check, tie: Equal, no: X }
const buildLabel = (b: { points: number; speed: number }) => t('reverse.build', { n: b.points, speed: b.speed })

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
/** A step's tab on the bar tapped: its choices opened under it, or, open and set, folded again. */
function toggleStep(s: Step) {
  if (!reached(s)) return
  openStep.value = openStep.value === s && (s !== 'order' || (ready.value && !!props.first)) ? null : s
}
// A step opening and folding: what shows changes at once, and the part under the bar slides from its old height to its
// new one (measured before and after the change), one smooth move. None with reduced motion.
const dropEl = useTemplateRef<HTMLElement>('dropEl')
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
watch(
  openStep,
  async () => {
    const el = dropEl.value
    if (!el || reduceMotion.matches) return
    const from = el.offsetHeight
    await nextTick()
    const to = el.offsetHeight
    if (!el.isConnected || to === from) return
    el.style.overflow = 'hidden'
    const a = el.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: 260,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
    })
    a.onfinish = a.oncancel = () => (el.style.overflow = '')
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
const [DefineGoalParts, GoalParts] = createReusableTemplate<{ g: SpeedGoal | 'custom'; compact?: boolean }>()
/** The goal picked, or Custom. */
const currentGoal = computed<SpeedGoal | 'custom'>(() =>
  customPicked.value || !shownGoal.value ? 'custom' : shownGoal.value,
)
// The bar on one line while its three steps fit, else stacked: measured as it's drawn and as its panel changes width,
// by what the steps take on one line (each tab's own width and the lines between them) against its width.
const barEl = useTemplateRef<HTMLElement>('barEl')
const stacked = ref(false)
/** The line between two steps, and its margins, as the styles draw it. */
const LINK = 48
function measure() {
  const bar = barEl.value
  if (!bar) return
  // Measured as the one line lays them out (stacked, the tabs take the whole width), then put back as it was.
  const was = bar.classList.contains('stacked')
  bar.classList.remove('stacked')
  const tabs = [...bar.querySelectorAll<HTMLElement>('.step-tab')]
  const need = tabs.reduce((n, el) => n + el.scrollWidth, 0) + LINK * (tabs.length - 1)
  const css = getComputedStyle(bar)
  const room = bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
  if (was) bar.classList.add('stacked')
  stacked.value = need > room
}
useResizeObserver(barEl, measure)
watch([() => props.first, currentGoal, () => sideA.value.work, () => sideB.value.work, ready], () => nextTick(measure))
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
/** Tooltips only where there's hover: on a touch screen a tap does what it says. */
const canHover = window.matchMedia('(hover: hover)').matches
const useTip = (s: Side) => t(s === 'a' ? 'reverse.useTipYours' : 'reverse.useTip')
const use = (s: Side, b: { effect: NatureEffect; points: number }) =>
  emit('use', s, { effect: b.effect, points: b.points })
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
  <!-- What a goal works out, as the bands' dashed chips: each side's icon and a chip per part; `compact` (the steps'
       bar), a side's two parts one chip, "? Both". -->
  <DefineGoalParts v-slot="{ g, compact }">
    <span class="goal-parts" aria-hidden="true">
      <template v-for="p in goalParts(g)" :key="p.s"
        ><span class="goal-side"
          ><PokemonIcon :id="p.id" :scale="0.75" /><span v-if="compact && p.parts.length > 1" class="q-chip"
            ><span class="q">?</span>{{ t('reverse.goal.both') }}</span
          ><span v-for="k in p.parts" v-else :key="k" class="q-chip"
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
  <section ref="root" class="panel banded grey reverse" :aria-label="t('reverse.title')">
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
          ><template v-if="l.points"> · {{ l.points.text }}</template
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
    <!-- The three steps as a bar across the panel's band, a numbered dot each joined by a line: the order, what to
         work out, what fits. A step set says what it settled, a tap opening its choices under the bar (and again
         folding them); one not reached yet faint. Under it, the step open, then the answer: the panel is the answer,
         its setup its header. -->
    <ol ref="barEl" class="band steps" :class="{ stacked }">
      <li class="step step-order" :class="stepClass('order')">
        <button
          type="button"
          class="step-tab"
          :aria-expanded="openStep === 'order'"
          :aria-label="folded('order') ? t('reverse.step.edit', { step: t('reverse.question') }) : undefined"
          @click="toggleStep('order')"
        >
          <span class="dot" aria-hidden="true">1</span>
          <span class="tab-body">
            <template v-if="props.first && ready"
              ><Play class="summary-play" :size="10" aria-hidden="true" /><PokemonIcon
                :id="sideOf(props.first).id!"
                class="tab-icon"
              /><span class="tab-text">{{
                t('compare.first', { name: sideOf(props.first).name ?? '' })
              }}</span></template
            >
            <span v-else class="tab-text">{{ t('reverse.question') }}</span>
          </span>
          <Pencil v-if="folded('order')" class="tab-edit" :size="14" aria-hidden="true" />
        </button>
      </li>
      <li class="step step-goal" :class="stepClass('goal')">
        <button
          type="button"
          class="step-tab"
          :disabled="!reached('goal')"
          :aria-expanded="openStep === 'goal'"
          :aria-label="folded('goal') ? t('reverse.step.edit', { step: t('reverse.goal.label') }) : undefined"
          @click="toggleStep('goal')"
        >
          <span class="dot" aria-hidden="true">2</span>
          <span class="tab-body">
            <template v-if="reached('goal')"
              ><span class="tab-text">{{ t(`reverse.goal.${currentGoal}`) }}</span
              ><GoalParts :g="currentGoal" :compact="true"
            /></template>
            <span v-else class="tab-text">{{ t('reverse.goal.label') }}</span>
          </span>
          <Pencil v-if="folded('goal')" class="tab-edit" :size="14" aria-hidden="true" />
        </button>
      </li>
      <li class="step step-fits" :class="stepClass('fits')">
        <span class="step-tab">
          <span class="dot" aria-hidden="true">3</span
          ><span class="tab-body"
            ><span class="tab-text">{{ t('reverse.fitsTitle') }}</span></span
          ><button
            v-if="reached('fits')"
            v-tip="t('reverse.how')"
            type="button"
            class="how"
            :aria-label="t('calc.reverse.howLabel')"
          >
            <Info :size="14" aria-hidden="true" />
          </button>
        </span>
      </li>
    </ol>
    <!-- The step open, under the bar, its height sliding as it opens and folds. -->
    <div ref="dropEl" class="drop">
      <div v-if="openStep === 'order'" class="step-panel step-drop">
        <h2 class="drop-title">{{ t('reverse.question') }}</h2>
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
      <div v-else-if="openStep === 'goal' && reached('goal')" class="step-panel step-drop">
        <h2 :id="goalId" class="drop-title">{{ t('reverse.goal.label') }}</h2>
        <!-- What to work out, a card each. -->
        <div v-if="reached('goal')" class="goal" role="radiogroup" :aria-labelledby="goalId">
          <div class="goal-cards">
            <label
              v-for="g in [...SPEED_GOAL_OPTIONS, 'custom' as const]"
              :key="g"
              class="goal-card"
              :class="{ on: goalOn(g) }"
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
    </div>
    <!-- The answer: the headline, the Speed map and their common builds against each other. -->
    <template v-if="reached('fits') && result">
      <!-- The answer: how often the order happens, the headline; then the two on the Speed map, where each one can be;
           then their common builds against each other. -->
      <div class="step-panel answer">
        <p v-if="!result.possible" class="warn" role="status">{{ impossibleText }}</p>
        <p v-else-if="chanceLine" class="headline" role="status">{{ chanceLine }}</p>
        <p v-if="result.possible && settledText" class="settled" role="status">{{ settledText }}</p>
        <p class="muted small">{{ asksText }}</p>
        <SpeedMap :sides="mapSides" :lit="lit" :pinned="pinned" :pair-fit="pairFit" @pin="pin" @hover="hover" />
      </div>
      <!-- Their common builds, one's against the other's, under the answer. -->
      <div v-if="listSide || grid" class="step-panel">
        <!-- One side's builds alone (the other's set): a row each, whether it fits against the other's one; a build tapped, used. -->
        <div v-if="listSide" class="table-wrap">
          <table class="builds">
            <thead>
              <tr>
                <th scope="col" :class="listSide === 'a' ? 'yours' : 'opponent'">
                  <span class="col-head"><PokemonIcon :id="sideOf(listSide).id!" />{{ buildsHead(listSide) }}</span>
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
              <tr
                v-for="cb in listBuilds"
                :key="cb.build.i"
                :class="{ picked: pinned[listSide] === cb.build.speed, hovered: hovered[listSide] === cb.build.speed }"
                @pointerenter="lit = { [listSide]: cb.build.speed }"
                @pointerleave="lit = {}"
              >
                <th scope="row">
                  <button
                    v-tip="canHover && useTip(listSide)"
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
                  <span v-if="cb.build.share" class="muted share">{{ percent(cb.build.share) }}</span>
                </th>
                <td class="cell" :class="cb.fit" @click="pinCell({ [listSide]: cb.build.speed })">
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
                <th
                  v-for="cb in result!.commonB"
                  :key="cb.i"
                  scope="col"
                  class="pick"
                  :class="{ picked: pinned.b === cb.speed, hovered: hovered.b === cb.speed }"
                  @pointerenter="lit = { b: cb.speed }"
                  @pointerleave="lit = {}"
                >
                  <button v-tip="canHover && useTip('b')" type="button" class="b-build use-link" @click="use('b', cb)">
                    <component :is="effectIcon('b', cb.effect)" v-if="effectIcon('b', cb.effect)" :size="14" />{{
                      buildLabel(cb)
                    }}<ArrowUpRight class="use-hint" :size="14" aria-hidden="true" />
                  </button>
                  <span v-if="cb.share" class="muted share">{{ percent(cb.share) }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="ca in result!.commonA"
                :key="ca.i"
                :class="{ picked: pinned.a === ca.speed, hovered: hovered.a === ca.speed }"
              >
                <th scope="row" @pointerenter="lit = { a: ca.speed }" @pointerleave="lit = {}">
                  <button v-tip="canHover && useTip('a')" type="button" class="b-build use-link" @click="use('a', ca)">
                    <component :is="effectIcon('a', ca.effect)" v-if="effectIcon('a', ca.effect)" :size="14" />{{
                      buildLabel(ca)
                    }}<ArrowUpRight class="use-hint" :size="14" aria-hidden="true" />
                  </button>
                  <span v-if="ca.share" class="muted share">{{ percent(ca.share) }}</span>
                </th>
                <td
                  v-for="cb in result!.commonB"
                  :key="cb.i"
                  class="cell"
                  :class="[
                    result!.grid[ca.i]![cb.i],
                    { picked: pinned.b === cb.speed, hovered: hovered.b === cb.speed },
                  ]"
                  @pointerenter="lit = { a: ca.speed, b: cb.speed }"
                  @pointerleave="lit = {}"
                  @click="pinCell({ a: ca.speed, b: cb.speed })"
                >
                  <FitMark :fit="result!.grid[ca.i]![cb.i]!" />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </template>
  </section>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* The steps as a bar across the panel's band (its grey one): a numbered square dot each, joined by a line, solid to a
   step reached and dashed to one not; each a tab saying what it settled, a tap opening its choices under the bar. */
:root:root .reverse > .steps.band {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 0;
  padding-block: 8px;
  list-style: none;
}
.step {
  --dot: 26px;
  display: flex;
  align-items: center;
  min-width: 0;
}
.step + .step::before {
  content: '';
  flex: none;
  width: 28px;
  margin: 0 10px;
  border-top: 2px solid var(--ink);
}
.step.ahead::before {
  border-top-style: dashed;
  border-top-color: color-mix(in srgb, var(--text) 30%, transparent);
}
.step-tab {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  color: var(--text);
  font: inherit;
  font-weight: bold;
  text-align: left;
  background: none;
  border: 0;
}
button.step-tab {
  cursor: pointer;
}
button.step-tab:disabled {
  cursor: default;
}
button.step-tab:not(:disabled):hover .tab-text {
  text-decoration: underline;
}
button.step-tab:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
/* What a step says, between its dot and its pencil. */
.tab-body {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tab-text {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tab-icon {
  margin: -6px -4px;
}
.tab-edit {
  flex: none;
  color: var(--muted);
}
.step-tab :deep(.goal-parts) {
  font-weight: normal;
}
.dot {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--dot);
  height: var(--dot);
  font-size: 0.875em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-xs);
}
/* Set: filled in ink. Being set, or read (the last): outlined in ink. Not reached: faint. No colors of their own: the
   numbers say where you are, not whose. */
.step.done .dot {
  color: var(--panel);
  background: var(--text);
}
.step.ahead .dot {
  color: var(--muted);
  border-color: color-mix(in srgb, var(--text) 30%, transparent);
  box-shadow: none;
}
.step.ahead .tab-text {
  color: var(--muted);
  font-weight: normal;
}
/* On phones the steps one under another, joined by short lines down from dot to dot, their text wrapping rather than
   cut short. */
/* Stacked, when the three don't fit on one line (measured, `stacked`; phones' always): one under another, joined by
   short lines down from dot to dot. */
:root:root .reverse > .steps.band.stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 0;
}
.stacked .step {
  position: relative;
}
.stacked .step + .step {
  margin-top: 10px;
}
/* The line runs from under each dot down to the next one, however tall the step is. */
.stacked .step + .step::before {
  display: none;
}
.stacked .step:not(:last-child)::after {
  content: '';
  position: absolute;
  top: var(--dot);
  bottom: -10px;
  left: calc(var(--dot) / 2 - 1px);
  border-left: 2px solid var(--ink);
}
.stacked .step:has(+ .step.ahead)::after {
  border-left-style: dashed;
  border-left-color: color-mix(in srgb, var(--text) 30%, transparent);
}
/* Stacked, each step two columns: its dot, then what it says, wrapping within its column, never under the dot; its
   pencil pinned at the end of its first line, so every step's is in the same place; a goal's chips on a line of their
   own under its name. */
.stacked .step-tab {
  display: grid;
  grid-template-columns: var(--dot) minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 8px;
  width: 100%;
}
.stacked .dot,
.stacked .tab-edit,
.stacked .how {
  align-self: start;
}
.stacked .tab-edit {
  margin-top: calc((var(--dot) - 14px) / 2);
}
.stacked .tab-body {
  flex-wrap: wrap;
  row-gap: 4px;
  min-height: var(--dot);
}
.stacked .tab-body > :deep(.goal-parts) {
  flex-basis: 100%;
}
/* Its text wrapping in place beside its icon, rather than dropping under it whole. */
.stacked .tab-text {
  flex: 1 1 0;
  min-width: 0;
  white-space: normal;
}
.summary-play {
  flex: none;
  color: var(--text);
  fill: currentColor;
}
/* The step open, under the bar, and the answer under it: the panel's own content. */
.drop:not(:empty) {
  margin-bottom: 20px;
  padding-bottom: 20px;
  border-bottom: 1px solid var(--border);
}
.drop-title {
  margin: 0 0 -6px;
  font-size: 1.125em;
}
.step-panel {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.step-panel > p {
  margin: 0;
}
/* The table under the answer, apart from it. */
.reverse > .step-panel + .step-panel {
  margin-top: 20px;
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
/* Its play mark: there on the one picked; on another hovered, sliding in faintly from the left, saying a tap picks it. */
.play {
  flex: none;
  fill: currentColor;
  opacity: 0;
  transform: translateX(-4px);
  transition:
    opacity 0.18s ease-out,
    transform 0.18s cubic-bezier(0.22, 1, 0.36, 1);
}
.choice.on .play {
  opacity: 1;
  transform: none;
}
.choice:not(.on):hover .play {
  opacity: 0.45;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .play {
    transition: none;
  }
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
.goal-card:hover {
  background: color-mix(in srgb, var(--text) 6%, var(--panel-alt));
}
/* The one picked: a wash of the text's color, outlined in it; no side colors. */
.goal-card.on {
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
  color: var(--text);
  fill: currentColor;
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
/* The answer's headline: how often the order happens. */
.headline {
  margin: 0;
  font-size: 1.25em;
  font-weight: bold;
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
  cursor: pointer;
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
/* The builds at a Speed hovered on the map: a fainter wash, no outline, so a pin's stands apart (a pin's drawn over it
   where both are). */
.builds tr.hovered > th,
.builds tr.hovered > td,
.builds th.hovered,
.builds td.hovered {
  box-shadow: inset 0 0 0 9999px color-mix(in srgb, var(--accent) 6%, transparent);
}
/* The builds at a Speed pinned on the map: their row or column in the table washed, its head outlined in the accent. */
.builds tr.picked > th,
.builds tr.picked > td,
.builds th.picked,
.builds td.picked {
  box-shadow: inset 0 0 0 9999px color-mix(in srgb, var(--accent) 14%, transparent);
}
.builds tr.picked > th:first-child,
.builds th.picked {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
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
