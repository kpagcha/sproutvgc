<script setup lang="ts">
import { computed, ref, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { Info, Play, Undo2 } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { natureName } from '@/data/natures'
import { t, tSlots } from '@/i18n'
import { buildSpeed, moveFirstPlan, type SpeedBuild } from '@/lib/speedBuild'
import { NATURE_EFFECTS, NATURES_BY_EFFECT, type SpeedBuildShare } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import { reverse, workedOut, type Fit, type Unknowns } from '@/lib/speedReverse'
import { movesBefore } from '@/lib/speedLineup'
import { confirmDialog } from '@/composables/useConfirm'
import { needOf } from '@/lib/speedDial'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import ResultBar from '@/components/ResultBar.vue'
import SpeedGoal from '@/components/SpeedGoal.vue'
import SpeedModChips from '@/components/SpeedModChips.vue'
import SpeedMap, { type MapCandidate, type MapRow, type MapSide } from '@/components/SpeedMap.vue'
import SpeedPairs, { type PairBuild } from '@/components/SpeedPairs.vue'

// The comparison read backwards: the two picked with their modifiers and what's given of them, and which of them moves
// first, seen or wanted; what's worked out of one (its points, its nature, or both) could then be. One panel, a part a step
// of the page's bar: the goal (`SpeedGoal`), the order, and the results: the Speed it needs in a sentence, its points at each
// nature effect it could have on lanes of the Speed map, with the other's, and its common builds. One is worked out at a time (yours, where
// anything of yours is): the other, at every build it's run at, is read at its most common Speed, or at one picked on the map.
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
  work: [w: { a: Unknowns; b: Unknowns }]
  first: [s: Side]
  use: [s: Side, build: { effect: NatureEffect; points: number }]
  /** The Speed needed in short, and whose, for the bands stuck to the top. */
  answer: [a: { s: Side; short: string } | null]
}>()

const [sideA, sideB] = [computed(() => props.sides[0]!), computed(() => props.sides[1]!)]
const sideOf = (s: Side) => (s === 'a' ? sideA.value : sideB.value)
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
const candidatesOf = (s: Side) => (s === 'a' ? result.value!.candA : result.value!.candB)
/** The one worked out, none with nothing unknown; and the other. */
const asked = computed<Side | null>(() =>
  workedOut(sideA.value.work) ? 'a' : workedOut(sideB.value.work) ? 'b' : null,
)
const other = computed<Side>(() => (asked.value === 'a' ? 'b' : 'a'))

/** The Speeds the builds light on the map, the ones pinned on it, and the ones under the mouse there, by side. */
type Speeds = Partial<Record<Side, number>>
const lit = ref<Speeds>({})
const pinned = ref<Speeds>({})
const hovered = ref<Speeds>({})
const set = (of: Speeds, s: Side, speed: number | null): Speeds => {
  const next = { ...of }
  if (speed === null) delete next[s]
  else next[s] = speed
  return next
}
const readOf = (s: Side) => hovered.value[s] ?? pinned.value[s] ?? lit.value[s] ?? null
/** The nature's lane a Speed of the one worked out was selected or is hovered on, if it was on one. */
const rowPinned = ref<NatureEffect | null>(null)
const rowHovered = ref<NatureEffect | null>(null)
watch(result, () => {
  pinned.value = {}
  hovered.value = {}
  rowPinned.value = null
  rowHovered.value = null
})
function pin(s: Side, speed: number | null, row: NatureEffect | null = null) {
  pinned.value = set(pinned.value, s, speed)
  if (s === asked.value) rowPinned.value = row
}
function hover(s: Side, speed: number | null, row: NatureEffect | null) {
  hovered.value = set(hovered.value, s, speed)
  rowHovered.value = row
}
/** The lane of the Speed read on the one worked out; none where it's read whatever its nature. */
const rowRead = computed(() => {
  const s = asked.value
  if (!s) return null
  return hovered.value[s] !== undefined ? rowHovered.value : pinned.value[s] !== undefined ? rowPinned.value : null
})
/** A pair of builds tapped: their Speeds pinned on the map; tapped again, let go. */
function pinCell(at: Speeds) {
  const sides = Object.keys(at) as Side[]
  const same = sides.every((s) => pinned.value[s] === at[s])
  rowPinned.value = null
  pinned.value = sides.reduce((next, s) => set(next, s, same ? null : at[s]!), pinned.value)
}

/** A side's sets at what's given of it, by Speed: how common each is; at one nature effect, of all of them. */
function spreadOf(s: Side, effect?: NatureEffect) {
  const { builds } = sideOf(s)
  const shares = new Map<number, number>()
  let total = 0
  for (const c of candidatesOf(s)) {
    const n = builds.filter((b) => b.effect === c.effect && b.points === c.points).reduce((x, b) => x + b.share, 0)
    total += n
    if (n && (!effect || c.effect === effect)) shares.set(c.speed, (shares.get(c.speed) ?? 0) + n)
  }
  return [...shares].map(([speed, n]) => ({ speed, share: n / total })).sort((x, y) => x.speed - y.speed)
}
const speedsOf = (s: Side) => candidatesOf(s).map((c) => c.speed)
/** The most common Speed of a side at what's given of it; with no sets to go by, its fastest. */
function commonOf(s: Side) {
  const spread = spreadOf(s)
  return spread.length ? spread.reduce((x, y) => (y.share > x.share ? y : x)).speed : Math.max(...speedsOf(s))
}

/** What the one worked out needs, against the other's Speed: the one selected on its lane, else its most common, or its own. A
 * Speed only hovered is read under the track, so nothing moves with the pointer. */
const answer = computed(() => {
  const r = result.value
  const s = asked.value
  if (!r || !s) return null
  const o = other.value
  const many = workedOut(sideOf(o).work)
  const target = (many ? pinned.value[o] : undefined) ?? commonOf(o)
  return { ...against(s, target), s, o, many, common: many && pinned.value[o] === undefined }
})
/** What a side needs for the order against a Speed of the other's. */
function against(s: Side, target: number) {
  const fit = (v: number): Fit => {
    const d = movesBefore(v, target, props.trickRoom) * (props.first === s ? 1 : -1)
    return d > 0 ? 'fits' : d === 0 ? 'tie' : 'no'
  }
  const candidates: MapCandidate[] = candidatesOf(s).map((c) => ({ ...c, fit: fit(c.speed) }))
  const does = candidates.filter((c) => c.fit === 'fits')
  const ok = (does.length ? does : candidates.filter((c) => c.fit === 'tie')).map((c) => c.speed)
  const all = candidates.map((c) => c.speed)
  // Moving first takes a high Speed, or a low one under Trick Room; the other way round for moving second.
  const high = (props.first === s) !== props.trickRoom
  const edge = high
    ? Math.min(...(ok.length ? ok : [Math.max(...all)]))
    : Math.max(...(ok.length ? ok : [Math.min(...all)]))
  const need = needOf(candidates)
  return {
    target,
    fit,
    candidates,
    /** The Speed that does it nearest the other's; with none, the nearest it gets. */
    edge,
    high,
    holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
    kind: !ok.length ? ('cant' as const) : need ? ('needs' as const) : ('any' as const),
    short: need?.short ?? '',
    note: need?.shortNote ?? null,
  }
}
const role = computed(
  () => `${props.first === asked.value ? 'first' : 'second'}${props.trickRoom ? 'Tr' : ''}` as const,
)
/** The answer as a sentence, its Speed a slot of its own. */
const sentence = computed(() => {
  const a = answer.value
  if (!a) return null
  const speed = t(a.common ? 'reverse.ans.commonSpeed' : 'reverse.ans.speed', {
    mon: sideOf(a.o).name ?? '',
    n: a.target,
  })
  const text = { mon: sideOf(a.s).name ?? '', other: speed }
  return tSlots(`reverse.ans.${a.kind}.${role.value}`).map((p) =>
    typeof p === 'string' ? p : p.slot === 'need' ? { need: a.short } : text[p.slot as 'mon' | 'other'],
  )
})
/** Yours out of reach of moving first: the modifiers that would, each on its own. */
const help = computed(() => {
  const a = answer.value
  if (a?.kind !== 'cant' || a.s !== 'a' || props.first !== 'a') return null
  return moveFirstPlan(sideA.value.id!, sideA.value.build, a.target, props.trickRoom).mods
})
/** The answer as tall as it's been for these two, so the track under it stays put while a Speed is dragged along it. */
const said = useTemplateRef<HTMLElement>('said')
const tallest = ref(0)
const { height: saidHeight, width: saidWidth } = useElementSize(said)
watch([result, saidWidth], () => (tallest.value = 0))
watch(saidHeight, (h) => h > tallest.value && answer.value?.many && (tallest.value = Math.ceil(h)))
/** The one worked out's lanes on the map, one a nature effect it could have: the points that do it, or, at a Speed selected,
 * those giving it. */
const rows = computed<MapRow[]>(() => {
  const a = answer.value
  if (!a) return []
  const picked = pinned.value[a.s]
  return NATURE_EFFECTS.flatMap((effect) => {
    const of = a.candidates.filter((c) => c.effect === effect)
    if (!of.length) return []
    const speeds = of.map((c) => c.speed)
    const does = of.filter((c) => c.fit === 'fits').map((c) => c.speed)
    const exact = of.filter((c) => c.speed === picked).map((c) => c.points)
    const words = pointsText(of)
    return [
      {
        effect,
        names: effect === 'neutral' ? '' : NATURES_BY_EFFECT[effect].map(natureName).join(', '),
        points: picked === undefined ? words.main : exact.length ? pointsSpan(exact) : '–',
        tie: picked === undefined ? words.tie : null,
        out: picked === undefined ? !of.some((c) => c.fit !== 'no') : !exact.length,
        range: [Math.min(...speeds), Math.max(...speeds)] as const,
        holds: does.length ? ([Math.min(...does), Math.max(...does)] as const) : null,
        bars: spreadOf(a.s, effect).map((b) => ({ ...b, fit: a.fit(b.speed) })),
      },
    ]
  })
})
/** Points giving one Speed, one number or a stretch. */
function pointsSpan(pts: readonly number[]) {
  const [from, to] = [pts[0]!, pts.at(-1)!]
  return from === to ? t('speed.points', { n: from }) : t('reverse.map.pts', { from, to })
}
function pointsText(at: readonly MapCandidate[]) {
  const pts = (fit: Fit) => at.filter((c) => c.fit === fit).map((c) => c.points)
  const [wins, ties] = [pts('fits'), pts('tie')]
  const span = (xs: number[]) => (xs[0] === xs.at(-1) ? String(xs[0]) : `${xs[0]}–${xs.at(-1)}`)
  const tie = ties.length ? t('reverse.pts.ties', { n: span(ties) }) : null
  if (!wins.length) return { main: tie ?? t('reverse.pts.cant'), tie: null }
  const [from, to] = [wins[0]!, wins.at(-1)!]
  const main =
    at.length === 1 || from === to
      ? t('reverse.pts.exactly', { n: from })
      : from === 0 && to === MAX_POINTS
        ? t('reverse.pts.any')
        : from === 0
          ? t('reverse.pts.upTo', { n: to })
          : to === MAX_POINTS
            ? t('reverse.pts.from', { n: from })
            : t('reverse.pts.between', { from, to })
  return { main, tie }
}

/** Nothing worked out: the order as it stands. */
const settledText = computed(() => {
  const r = result.value
  if (!r || asked.value || !props.first) return null
  const [x, y] = [r.candA[0]!.speed, r.candB[0]!.speed]
  if (x === y) return t('reverse.settledTie', { n: x })
  const s: Side = movesBefore(x, y, props.trickRoom) > 0 ? 'a' : 'b'
  return t('reverse.settled', { mon: sideOf(s).name ?? '', n: s === 'a' ? x : y, m: s === 'a' ? y : x })
})
/** Under the sentence: how often the order happens at the meta's builds, or how near it gets where it can't. */
const underText = computed(() => {
  const r = result.value
  const a = answer.value
  if (!r || !a) return null
  if (a.kind === 'cant') return t(a.high ? 'reverse.ans.atMost' : 'reverse.ans.atLeast', { n: a.edge })
  if (!(r.known.a || r.known.b)) return null
  const one = r.known.a && r.known.b ? null : (sideOf(r.known.a ? 'a' : 'b').name ?? '')
  if (!r.chance) return one === null ? t('reverse.noneRunBoth') : t('reverse.noneRun', { mon: one })
  return one === null
    ? t('reverse.chanceBoth', { pct: percent(r.chance) })
    : t(r.known.a ? 'reverse.chanceYours' : 'reverse.chance', { mon: one, pct: percent(r.chance) })
})
watch(
  () => (answer.value && answer.value.kind === 'needs' ? { s: answer.value.s, short: answer.value.short } : null),
  (a, was) => (a?.s !== was?.s || a?.short !== was?.short) && emit('answer', a),
  { immediate: true },
)

/** The two on the map, yours over the opponent. */
const mapSides = computed<MapSide[]>(() => {
  const a = answer.value
  if (!result.value) return []
  return (['a', 'b'] as const).map((s) => {
    const side = sideOf(s)
    const reach = (effect: NatureEffect, points: number) => buildSpeed(side.id!, { ...side.build, effect, points })
    const base = {
      s,
      id: side.id!,
      name: side.name ?? '',
      range: [reach('down', 0), reach('up', MAX_POINTS)] as const,
      out: false,
      note: null,
      holds: null,
    }
    if (a && s === a.s) {
      // At the Speed it needs, or at one selected on its lane, to see how it does.
      const picked = pinned.value[s]
      return {
        ...base,
        at: picked ?? a.edge,
        from: a.edge,
        text:
          picked !== undefined
            ? String(picked)
            : a.kind === 'any'
              ? t('reverse.gauge.anySpeed')
              : a.kind === 'cant'
                ? String(a.edge)
                : a.short,
        out: picked !== undefined ? a.fit(picked) === 'no' : a.kind === 'cant',
        candidates: a.candidates,
        bars: spreadOf(s).map((b) => ({ ...b, fit: a.fit(b.speed) })),
        holds: a.holds,
        rows: rows.value,
      }
    }
    const many = !!a?.many
    const speed = a ? a.target : candidatesOf(s)[0]!.speed
    const r = result.value!
    /** The other's Speeds: each fits where some build of the one worked out does it. */
    const fitAt = (v: number): Fit => {
      const i = candidatesOf(s).findIndex((c) => c.speed === v)
      const col = s === 'a' ? r.grid[i]! : r.grid.map((row) => row[i]!)
      return col.includes('fits') ? 'fits' : col.includes('tie') ? 'tie' : 'no'
    }
    return {
      ...base,
      at: speed,
      text: String(speed),
      note: a?.common ? t('compare.chips.common') : null,
      candidates: many ? candidatesOf(s).map((c) => ({ ...c, fit: fitAt(c.speed) })) : [],
      bars: many ? spreadOf(s).map((b) => ({ ...b, fit: fitAt(b.speed) })) : [],
    }
  })
})
/** The Speed read on the map, in a line under it: on the one worked out, whether it does it; on either, the builds giving it. */
const reading = computed(() => {
  const a = answer.value
  if (!a) return null
  const s = readOf(a.s) !== null ? a.s : a.many && readOf(a.o) !== null ? a.o : null
  if (!s) return null
  const speed = readOf(s)!
  const row = s === a.s ? rowRead.value : null
  const at = candidatesOf(s).filter((c) => c.speed === speed && (!row || c.effect === row))
  if (!at.length) return null
  const fit = s === a.s ? a.fit(speed) : null
  // On the other's lane, what it takes against that Speed, unless the answer says it already.
  const n = s === a.o && speed !== a.target ? against(a.s, speed) : null
  const builds = [...new Set(at.map((c) => c.effect))].map((effect) => {
    return { effect, text: pointsSpan(at.filter((c) => c.effect === effect).map((c) => c.points)) }
  })
  return {
    s,
    speed,
    fit,
    says:
      fit && t(fit === 'tie' ? 'reverse.map.read.tie' : `reverse.map.read.${fit}.${role.value}`, { other: a.target }),
    needs: n && t(`reverse.map.need.${n.kind}`, { mon: sideOf(a.s).name ?? '', need: n.short }),
    builds,
    share: spreadOf(s, row ?? undefined).find((b) => b.speed === speed)?.share ?? null,
  }
})
/** The way back for each with a Speed selected, as the comparison's race has: yours or the opponent to where it stood, the
 * Speed it needs or its most common. */
const backs = computed(() => {
  const a = answer.value
  if (!a) return []
  return (['a', 'b'] as const).flatMap((s) =>
    pinned.value[s] === undefined
      ? []
      : [
          {
            s,
            id: sideOf(s).id!,
            name: sideOf(s).name ?? '',
            text: t('compare.race.back', {
              to: s === a.s ? (a.kind === 'needs' ? a.short : String(a.edge)) : String(commonOf(s)),
            }),
          },
        ],
  )
})
const trackPart = useTemplateRef<HTMLElement>('trackPart')
/** Let go, the focus to its lane, as its button goes. */
function goBack(s: Side) {
  pin(s, null)
  trackPart.value?.querySelector<HTMLElement>(`.lane.${s}`)?.focus({ preventScroll: true })
}
const readHint = computed(() =>
  answer.value?.many
    ? t('reverse.map.readOther', { name: sideOf(answer.value.s).name ?? '', other: sideOf(answer.value.o).name ?? '' })
    : t('reverse.map.readOne'),
)

/**
 * Their common builds for the tiles, yours the fastest first and the opponent's the slowest first, each with the share
 * of the other's sets it holds against: every build the other could have, weighed by the meta's sets at what's given of
 * it (alike with none), a tie counting half; none where the other is one build, the tile saying it all.
 */
const pairs = computed(() => {
  const r = result.value
  if (!r || !(listSide.value || grid.value)) return null
  const prior = (s: Side) => {
    const cands = s === 'a' ? r.candA : r.candB
    const builds = sideOf(s).builds
    const w = cands.map((c) =>
      builds.filter((b) => b.effect === c.effect && b.points === c.points).reduce((n, b) => n + b.share, 0),
    )
    const total = w.reduce((n, x) => n + x, 0)
    return total ? w.map((x) => x / total) : w.map(() => 1 / w.length)
  }
  const [wA, wB] = [prior('a'), prior('b')]
  const LIKELIHOOD: Record<Fit, number> = { fits: 1, tie: 0.5, no: 0 }
  // Rounded off, so shares adding up to all of them are all.
  const sum = (xs: number[]) => Math.round(xs.reduce((n, x) => n + x, 0) * 1e9) / 1e9
  const rowOdds = (i: number) => sum(r.grid[i]!.map((f, j) => wB[j]! * LIKELIHOOD[f]))
  const colOdds = (j: number) => sum(r.grid.map((row, i) => wA[i]! * LIKELIHOOD[row[j]!]))
  const rows: PairBuild[] = r.commonA.map((b) => ({ ...b, odds: r.candB.length > 1 ? rowOdds(b.i) : null }))
  const cols: PairBuild[] = [...r.commonB]
    .reverse()
    .map((b) => ({ ...b, odds: r.candA.length > 1 ? colOdds(b.i) : null }))
  return { rows, cols, fit: (i: number, j: number) => r.grid[i]![j]! }
})
/** One side's builds alone in the table, the other's being one: the side worked out. */
const listSide = computed<Side | null>(() => {
  const r = result.value
  if (!r) return null
  const [na, nb] = [r.commonA.length, r.commonB.length]
  if (workedOut(sideA.value.work) && !workedOut(sideB.value.work) && nb === 1) return 'a'
  if (workedOut(sideB.value.work) && !workedOut(sideA.value.work) && na === 1) return 'b'
  return null
})
/** Both worked out: their builds one against the other. */
const grid = computed(() => !!result.value && workedOut(sideA.value.work) && workedOut(sideB.value.work))
/** Tooltips only where there's hover: on a touch screen a tap does what it says. */
const canHover = window.matchMedia('(hover: hover)').matches
/** A build of Head to head used, confirmed first, as the damage solver's: it's no longer worked out then. */
async function use(s: Side, b: PairBuild) {
  const ok = await confirmDialog({
    message: t(s === 'a' ? 'reverse.useConfirmYours' : 'reverse.useConfirm', { name: sideOf(s).name ?? '' }),
    details: [
      `${t('speed.natureLabel')}: ${t(`speed.effect.${b.effect}`)}`,
      `${t('speed.pointsLabel')}: ${b.points}`,
      `${t('stat.spe')}: ${b.speed}`,
    ],
    confirm: t('calc.reverse.useConfirmButton'),
  })
  if (ok) emit('use', s, { effect: b.effect, points: b.points })
}
const root = useTemplateRef<HTMLElement>('root')
const results = useTemplateRef<HTMLElement>('results')
</script>

<template>
  <section ref="root" class="panel reverse" :class="{ idle: !ready }" :inert="!ready" :aria-label="t('reverse.title')">
    <!-- The answer in short at the bottom of the screen while it's below; until the order's said, the two to tap. -->
    <ResultBar
      name="speedSolver"
      :target="props.first ? results : root"
      :shown="ready"
      :label="props.first ? t('matchups.toResults') : undefined"
    >
      <template v-if="!props.first">
        <span class="cut">{{ t('reverse.question') }}</span>
        <span class="bar-choices" role="group" :aria-label="t('reverse.question')">
          <button
            v-for="side in props.sides"
            :key="side.s"
            type="button"
            class="btn bar-choice"
            :aria-label="side.name ?? undefined"
            @click="emit('first', side.s)"
          >
            <PokemonIcon :id="side.id!" :scale="0.75" />
          </button>
        </span>
      </template>
      <span v-else-if="sentence" class="cut"
        ><template v-for="(p, i) in sentence" :key="i"
          ><b v-if="typeof p !== 'string'">{{ p.need }}</b
          ><template v-else>{{ p }}</template></template
        ></span
      >
      <span v-else class="cut">{{ settledText }}</span>
    </ResultBar>

    <div id="speed-goal" class="part goal-part">
      <h3 class="part-strip first"><span class="step-n">2</span>{{ t('reverse.goal.label') }}</h3>
      <SpeedGoal
        :ids="{ a: sideA.id, b: sideB.id }"
        :work="{ a: sideA.work, b: sideB.work }"
        @work="emit('work', $event)"
      />
    </div>

    <div id="speed-order" class="part order-part">
      <h3 class="part-strip"><span class="step-n">3</span>{{ t('reverse.question') }}</h3>
      <div class="choices" role="group" :aria-label="t('reverse.question')">
        <button
          v-for="side in props.sides"
          :key="side.s"
          type="button"
          class="choice"
          :class="{ on: props.first === side.s }"
          :aria-pressed="props.first === side.s"
          @click="emit('first', side.s)"
        >
          <Play class="play" :size="12" aria-hidden="true" /><PokemonIcon v-if="side.id" :id="side.id" /><span
            class="choice-name"
            >{{ side.name ?? t(side.s === 'a' ? 'speed.yours' : 'compare.opponent') }}</span
          >
        </button>
      </div>
    </div>

    <div v-if="result" id="speed-results" ref="results" class="part results">
      <h3 class="part-strip">
        <span class="step-n">4</span>{{ t('calc.reverse.title')
        }}<span v-tip="t('reverse.how')" class="how" tabindex="0" role="img" :aria-label="t('reverse.how')"
          ><Info :size="14" aria-hidden="true"
        /></span>
      </h3>
      <!-- The answer: the Speed needed, in a sentence. -->
      <div
        ref="said"
        class="answer"
        :class="{ many: answer?.many }"
        role="status"
        :style="tallest ? { minHeight: `max(${tallest}px, var(--room, 0px))` } : undefined"
      >
        <p v-if="sentence" class="says">
          <template v-for="(p, i) in sentence" :key="i"
            ><span v-if="typeof p !== 'string'" class="needed" :class="answer!.s">{{ p.need }}</span
            ><template v-else>{{ p }}</template></template
          ><span v-if="answer!.note" class="over">{{ ' ' + answer!.note }}</span>
        </p>
        <p v-else class="says">{{ settledText }}</p>
        <p class="under">{{ underText ?? (asked ? '' : t('reverse.asksNone')) }}</p>
      </div>
      <div ref="trackPart" class="track-part">
        <SpeedMap
          :sides="mapSides"
          :line="mapSides[asked === 'a' ? 1 : 0]!.at"
          :lit
          :pinned
          :row="rowRead"
          :trick-room
          @pin="pin"
          @hover="hover"
        />
        <p v-if="answer" class="reading" :class="{ many: answer.many }">
          <template v-if="reading"
            ><PokemonIcon :id="sideOf(reading.s).id!" :scale="0.75" class="reading-icon" /><b>{{ reading.speed }}</b
            ><span v-if="reading.fit" :class="reading.fit">{{ reading.says }}</span
            ><span v-for="b in reading.builds" :key="b.effect" class="reading-build"
              ><EffectTag :effect="b.effect" /> {{ b.text }}</span
            ><span v-if="reading.share !== null" class="reading-build">{{
              t('reverse.map.read.share', { pct: percent(reading.share) })
            }}</span
            ><b v-if="reading.needs">{{ reading.needs }}</b></template
          >
          <template v-else>{{ readHint }}</template>
        </p>
        <!-- Its room there with none, so selecting a Speed moves nothing. -->
        <div v-if="answer" class="backs">
          <button
            v-for="x in backs"
            :key="x.s"
            type="button"
            class="back"
            :aria-label="`${x.name}: ${x.text}`"
            @click="goBack(x.s)"
          >
            <Undo2 :size="14" aria-hidden="true" /><PokemonIcon :id="x.id" :scale="0.75" />{{ x.text }}
          </button>
        </div>
      </div>

      <!-- Out of reach: what in battle would do it. -->
      <div v-if="help?.length" class="help">
        <span class="help-lead">{{ t('reverse.help') }}</span>
        <SpeedModChips :mods="help" :effect="sideA.work.nature ? undefined : sideA.build.effect" />
      </div>

      <!-- Its common builds against the other's. -->
      <div v-if="pairs && (answer?.many || answer?.kind !== 'cant')" class="part">
        <h3 class="part-strip">{{ t('reverse.pairs.title') }}</h3>
        <SpeedPairs
          :a="{ id: sideA.id!, name: sideA.name ?? '' }"
          :b="{ id: sideB.id!, name: sideB.name ?? '' }"
          :rows="pairs.rows"
          :cols="pairs.cols"
          :fit="pairs.fit"
          :pinned="pinned"
          :hovered="hovered"
          :can-hover="canHover"
          @use="use"
          @pin="pinCell"
          @lit="(at) => (lit = at)"
        />
      </div>
    </div>
  </section>
</template>

<style scoped>
.reverse {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.idle > .part {
  opacity: 0.45;
}
.help {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 6px 8px;
}
.help-lead {
  font-size: 0.9em;
  color: var(--muted);
}
.results {
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.part-strip {
  gap: 8px;
}
.results {
  --strip-gap: 0px;
}
.results > .part {
  --strip-gap: 14px;
}
.how {
  display: inline-flex;
  padding: 6px;
  margin: -6px;
  cursor: help;
}
.how:hover {
  color: var(--text);
}
/* Which moves first: two cells joined, the one said switched on. */
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--ink);
}
.choice {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  min-height: 38px;
  padding: 2px 8px;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.choice :deep(.sheet-icon) {
  margin-block: -6px;
}
.choice:hover {
  background: var(--hover);
}
.choice.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
@media (hover: hover) {
  .choice.on:hover {
    background: var(--sel-hover);
  }
}
.choice:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* In its cell's corner, so the name keeps its place. */
.play {
  position: absolute;
  left: 8px;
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
/* The answer: the page's largest line, the Speed in the color of whose it is. */
.answer {
  text-align: center;
}
.answer > p {
  margin: 0;
}
.says {
  font-size: 1.4em;
  font-weight: bold;
  line-height: 1.25;
  text-wrap: balance;
}
.needed {
  white-space: nowrap;
  color: var(--yours-text);
}
.needed.b {
  color: var(--theirs-text);
}
.over {
  font-size: 0.7em;
  font-weight: normal;
  color: var(--muted);
}
.under {
  min-height: 1.4em;
  margin-top: 4px;
  font-size: 0.9em;
  color: var(--muted);
}
.track-part {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* The ways back, as the comparison's race has them. */
.backs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
  min-height: 30px;
}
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
/* What's read, or how to: one line's room either way. */
.reading {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 2px 8px;
  min-height: 24px;
  margin: 0;
  font-size: 0.9em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.reading b {
  color: var(--text);
}
.reading-icon {
  margin: -6px -4px;
}
.reading .fits {
  font-weight: bold;
  color: var(--good);
}
.reading .no {
  font-weight: bold;
  color: var(--bad);
}
.reading-build {
  color: var(--text);
}
.cut {
  min-width: 0;
  overflow: hidden;
  font-size: 0.875em;
  text-overflow: ellipsis;
}
.bar-choices {
  display: flex;
  flex: none;
  gap: 6px;
}
:root:root .bar-choice {
  min-height: 26px;
  padding: 0 4px;
  box-shadow: none;
}
@media (max-width: 720px) {
  .choice {
    min-height: 42px;
    font-size: 0.93em;
  }
  .play {
    display: none;
  }
  .says {
    font-size: 1.15em;
  }
  .reading {
    align-content: flex-start;
    min-height: 44px;
  }
  /* Room for all they can say, so a Speed read or dragged moves nothing. */
  .reading.many {
    min-height: 68px;
  }
  /* The two on one row, as tall as a finger. */
  .backs {
    flex-wrap: nowrap;
    min-height: 34px;
  }
  .back {
    height: 34px;
    padding-inline: 5px 7px;
    font-size: 0.86em;
  }
  .answer.many {
    --room: 116px;
    min-height: var(--room);
  }
}
</style>
