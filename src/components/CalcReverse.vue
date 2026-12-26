<script setup lang="ts">
import { computed, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { createReusableTemplate, watchDebounced } from '@vueuse/core'
import { Eraser, ArrowUpRight, Info } from '@lucide/vue'
import { item, pokemon, type ItemId } from '@/data/dex'
import { percent, type MetaData } from '@/data/meta'
import { POKEMON, STATS } from '@/data/pokemon'
import { natureName } from '@/data/natures'
import { locale, t, tSlots, tSplit } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { TournamentBuilds } from '@/lib/commonSet'
import { battlerOf, type Battlefield, type Fighter } from '@/lib/damage'
import {
  countedFor,
  goalDamage,
  THRESHOLDS,
  type GoalBuild,
  type GoalResult,
  type GoalRow,
  type GoalShape,
} from '@/lib/damageGoal'
import {
  reverseDamage,
  type Observation,
  type OpponentUnknowns,
  type Partner,
  type ReverseResult,
  type TheirBuild,
  type ReverseRow,
  type StatRange,
} from '@/lib/damageReverse'
import { runSliced } from '@/lib/slices'
import { MAX_POINTS } from '@/lib/stats'
import { waysTo, type StatAxis } from '@/lib/statAxis'
import { setsAs, stoneMega, type Points } from '@/lib/team'
import ItemIcon from '@/components/ItemIcon.vue'
import SpreadText from '@/components/SpreadText.vue'
import { confirmBuild, spreadParts } from '@/components/solverText'
import PokemonIcon from '@/components/PokemonIcon'
import FitTiles from '@/components/FitTiles.vue'
import FitGrid from '@/components/FitGrid.vue'
import PointStrip from '@/components/PointStrip.vue'
import PointGrid from '@/components/PointGrid.vue'
import { battleChanges } from '@/components/battleChanges'
import ResultBar from '@/components/ResultBar.vue'

// The inverse damage calc's "What fits": from what was seen (`obs`: the hits and which moved first, `CalcHits`), what
// the opponent's set could then be (`damageReverse.ts`): each stat in play's points where some build fits, how
// likely what was seen was at its sets, and its common spreads against its common items, each pair marked as fitting
// (on what share of the damage rolls) or ruled out; joined by the nearest that fits when none of them does. What's
// worked out of it is the opponent's card's Work out (`work`: its nature, item and points, each given or not; its
// points given, a row per nature it could have at them). A build used (`use`) sets the opponent to what was worked out
// of it, with the item likeliest to go with it. Worked out a slice at a time once the sides have
// settled, what it showed kept, faded, until the new one's in. It's the readout of Hits (in its slot, both picked): a
// sunken tray across that panel's foot, the answer under what it's worked out from. With something of yours worked out
// too (`workYours`, `damageGoal.ts`), two answers side by side: yours, for each of your items the fewest points getting
// what the hits say against half, nine in ten and all of the opponent's sets (or rolls, it being one set), and the most
// it gets, each a build to use (`useYours`); and, something of it worked out, the opponent's common builds against your
// sets.
const props = defineProps<{
  yours: Fighter
  theirs: Fighter
  field: Battlefield
  data: MetaData | null
  /** The tournaments' whole sets: yours' natures from them where the data has none. */
  builds?: TournamentBuilds | null
  obs: readonly Observation[]
  /** The partners on the field, those picked: what was seen with one (`with`) is against it rather than yours. */
  partners?: Partial<Record<Partner, Fighter>>
  work: OpponentUnknowns
  /** What of yours is worked out; null with nothing. */
  workYours: OpponentUnknowns | null
  /** No title of its own: the last of the solver's steps, its bar naming it. */
  headless?: boolean
}>()
const emit = defineEmits<{
  use: [build: { nature: string | null; points: Points; item?: ItemId | null }]
  useYours: [build: { nature: string | null; points: Points; item: ItemId | null }]
}>()

const [DefinePicks, ReusePicks] = createReusableTemplate<{ r: GoalRow; hidden?: boolean }>()

const theirId = computed(() => battlerOf(props.theirs))
const theirName = computed(() => (theirId.value ? refName(pokemon(theirId.value)) : ''))
const yourId = computed(() => battlerOf(props.yours))
const yourName = computed(() => (yourId.value ? refName(pokemon(yourId.value)) : ''))
/** The opponent's answer's heading: "[icon] Kingambit against your [icon] Rillaboom". */
const theirsHead = computed(() => tSlots('calc.goal.theirsHead'))
/** The natures yours is run with at the tournaments, the most common first, as one text so only a change counts. */
const tournamentNatures = computed(() => {
  const id = setsAs(props.yours.member) ?? yourId.value
  const shares = new Map<string, number>()
  for (const b of (id && props.builds?.[id]?.builds) || [])
    if (b.nature) shares.set(b.nature, (shares.get(b.nature) ?? 0) + (b.share ?? 0))
  return [...shares]
    .sort((x, y) => y[1] - x[1])
    .map(([n]) => n)
    .join()
})
const canHover = window.matchMedia('(hover: hover)').matches

const result = shallowRef<ReverseResult | null>(null)
const goal = shallowRef<GoalResult | null>(null)
const progress = shallowRef<number | null>(null)
/** Past `SLOW_MS`, its progress shown and what's there faded, so a quick one swaps in one step. */
const slow = shallowRef(false)
const SLOW_MS = 300
let slowTimer = 0
let stop: (() => void) | null = null
onUnmounted(() => {
  stop?.()
  clearTimeout(slowTimer)
})
function start() {
  stop?.()
  stop = null
  const id = theirId.value
  if (!id || !yourId.value || !props.obs.length) {
    result.value = null
    goal.value = null
    progress.value = null
    return
  }
  const entryTheirs = props.data?.[setsAs(props.theirs.member) ?? id] ?? undefined
  // A stone holder's own sets, standing in for its Mega's where the meta has none.
  const holder = props.theirs.member.pokemon
  const baseEntry = (stoneMega(props.theirs.member) && holder && props.data?.[holder]) || undefined
  const job = props.workYours
    ? goalDamage({
        yours: props.yours,
        theirs: props.theirs,
        field: props.field,
        entryYours: props.data?.[setsAs(props.yours.member) ?? yourId.value] ?? undefined,
        entryTheirs,
        tournamentNatures: tournamentNatures.value.split(','),
        baseEntryTheirs: baseEntry,
        partners: props.partners,
        workYours: props.workYours,
        workTheirs: props.work,
        obs: props.obs,
      })
    : reverseDamage({
        yours: props.yours,
        theirs: props.theirs,
        field: props.field,
        entry: entryTheirs,
        baseEntry,
        partners: props.partners,
        work: props.work,
        obs: props.obs,
      })
  const { total } = job
  const steps = job.steps as Generator<unknown, ReverseResult | GoalResult | null>
  progress.value = 0
  clearTimeout(slowTimer)
  slowTimer = window.setTimeout(() => (slow.value = true), SLOW_MS)
  stop = runSliced(
    steps,
    total,
    (p) => (progress.value = p),
    (r) => {
      const g = r && 'ours' in r ? r : null
      goal.value = g
      result.value = g ? g.theirs : (r as ReverseResult | null)
      progress.value = null
      clearTimeout(slowTimer)
      slow.value = false
      stop = null
    },
  )
}
watch(() => [props.work, props.workYours, props.obs, props.data, tournamentNatures.value] as const, start, {
  immediate: true,
})
watchDebounced(() => [props.yours, props.theirs, props.partners, props.field] as const, start, { debounce: 150 })
/** Something of yours worked out, what was seen with a partner isn't counted but in a row with a hit of yours
 * (`countedFor`): said under what it works out. */
const partnersLeftOut = computed(() => !!props.workYours && countedFor(props.obs).flat().length < props.obs.length)

/** What's being answered, in a line: the parts of each set worked out, or none (whether what's set fits). */
const partsOf = (w: OpponentUnknowns | null) => {
  const parts = (['nature', 'item', 'points'] as const)
    .filter((k) => w?.[k])
    .map((k) => t(k === 'nature' ? 'builder.nature' : k === 'item' ? 'builder.item' : 'builder.points').toLowerCase())
  return parts.length ? new Intl.ListFormat(locale.value).format(parts) : null
}
const asks = computed(() => {
  const mine = partsOf(props.workYours)
  const theirs = partsOf(props.work)
  if (mine && theirs) return t('calc.reverse.asksBoth', { mine, theirs })
  if (mine) return t('calc.reverse.asksYours', { parts: mine })
  return theirs ? t('calc.reverse.asks', { parts: theirs }) : t('calc.reverse.asksNone')
})
const statName = (s: number) => t(`stat.${STATS[s]!}`)
/** A build's spread in the stats in play, its nature's effect on each (`SpreadText`): "32 HP / 20⏶⏶ Def". */
const spreadOf = (r: { nature: string | null; points: readonly number[] }, stats: readonly number[]) =>
  spreadParts(r.nature, r.points, stats)
/** What else the battle changes of each side, as set in its panel: the totals shown aren't all of it (`SpreadText`). */
const myMods = computed(() => battleChanges(props.yours))
const theirMods = computed(() => battleChanges(props.theirs))
/** The same with the stat each gives: yours', or the opponent's. */
const spreadMine = (r: { nature: string | null; points: readonly number[] }, stats: readonly number[]) =>
  spreadParts(r.nature, r.points, stats, yourId.value ? POKEMON[yourId.value]!.stats : undefined)
const spreadTheirs = (r: { nature: string | null; points: readonly number[] }, stats: readonly number[]) =>
  spreadParts(r.nature, r.points, stats, theirId.value ? POKEMON[theirId.value]!.stats : undefined)
/** A stat's points where something fits, but for one that can be anything (the table says as much). */
const shownRanges = computed(() =>
  (result.value?.ranges ?? []).filter(
    (r) => !(r.from === 0 && r.to === MAX_POINTS && (r.stat === 0 || !props.work.nature || r.effects.length === 3)),
  ),
)
const rangeText = (r: StatRange) => {
  const pts =
    r.from === r.to
      ? t('calc.reverse.exactly', { n: r.from })
      : r.from === 0
        ? t('calc.reverse.atMost', { n: r.to })
        : r.to === MAX_POINTS
          ? t('calc.reverse.atLeast', { n: r.from })
          : t('calc.reverse.between', { from: r.from, to: r.to })
  // Its nature worked out, one it must have for it, when only one effect fits.
  const e = r.effects.length === 1 ? r.effects[0]! : 'neutral'
  return props.work.nature && r.stat && e !== 'neutral' ? `${pts}, ${t(`calc.reverse.nature.${e}`)}` : pts
}
/** A threshold's label: how often the hits come out as entered ("Half the time with"). */
const thresholdLabel = (th: (typeof THRESHOLDS)[number]) =>
  t(`calc.goal.sets.${th === 0.5 ? '50' : th === 0.9 ? '90' : '100'}` as const)
/**
 * A strip's goals, each at the first of its bars reaching it (the fewest of its stat's points that can, the other stat
 * at its best for it): where the strip itself shows it, so the marks read off the bars and come in order. The fewest
 * points in all for each, which can put more in the other stat and fewer in this one, are the line under the strips.
 * The best only short of always: at the first bar reaching the strip's most.
 */
function goalsOn(r: GoalRow, k: number): { p: number; name: string }[] {
  const curve = curvesOf(r)?.[k]
  if (!curve) return []
  const first = (min: number) => curve.findIndex((c) => !!c && c.coverage >= min - 1e-9)
  const out = THRESHOLDS.flatMap((th, ci) => {
    const p = first(th)
    return p < 0 ? [] : [{ p, name: t(`calc.goal.tag.${ci === 0 ? '50' : ci === 1 ? '90' : '100'}` as const) }]
  })
  const top = Math.max(...curve.map((c) => c?.coverage ?? 0))
  if (top < 1 - 1e-9 && top > 0) out.push({ p: first(top), name: t('calc.goal.tag.best', { pct: percent(top) }) })
  return out
}
/**
 * A strip's goals as tags over their cells ("50%", "90%", "Always", "Best"), those at one number of points as one
 * ("50% · 90%"). How they're stacked so none overlap is `vStackTicks`', measured as drawn.
 */
function marksOf(r: GoalRow, k: number) {
  const named = goalsOn(r, k)
  const byP = new Map<number, { p: number; names: string[] }>()
  for (const { p, name } of named) {
    const was = byP.get(p)
    if (was) was.names.push(name)
    else byP.set(p, { p, names: [name] })
  }
  return [...byP.values()].sort((x, y) => x.p - y.p).map((m) => ({ ...m, label: m.names.join(' · ') }))
}
/** Only your item worked out, its points and nature as set: each item's row how often it gives what was entered, the
 * likeliest first, rather than the points it needs. */
const itemOnly = computed(() => !!props.workYours?.item && !props.workYours.points && !props.workYours.nature)
const goalRows = computed(() => {
  const rows = goal.value?.rows ?? []
  if (itemOnly.value) return [...rows].sort((x, y) => (y.best?.coverage ?? 0) - (x.best?.coverage ?? 0))
  // Those no build of yours gets it with are named in a line instead (`neverYours`), unless they're all there is.
  const some = rows.filter((r) => r.best)
  return some.length ? some : rows
})
/** Your items no build gets what was entered with, while others do. */
const neverYours = computed(() =>
  itemOnly.value || !goalRows.value.some((r) => r.best)
    ? []
    : (goal.value?.rows ?? []).filter((r) => !r.best).flatMap((r) => r.items),
)
/** Your points don't change it: as likely at every number of them, with every item. Nothing to chart nor pick then. */
const flat = computed(() => {
  if (!props.workYours?.points || neverYours.value.length) return false
  const all = goalRows.value.flatMap((r) => (r.curves ?? []).flat().filter((b): b is GoalBuild => !!b))
  return !!all.length && all.every((b) => Math.abs(b.coverage - all[0]!.coverage) <= 1e-9)
})
const sameBuild = (x: GoalBuild, y: GoalBuild) =>
  x.nature === y.nature && x.item === y.item && x.points.every((p, i) => p === y.points[i])
/** A row's builds to pick, each once: what reaches each goal, under the highest one it reaches, and short of always, the
 * most. With one row, not the one its answer leads with. */
function picksOf(r: GoalRow) {
  const all = r.cells.flatMap((b, ci) => (b ? [{ b, label: thresholdLabel(THRESHOLDS[ci]!) }] : []))
  if (r.best && !r.cells.at(-1))
    all.push({ b: r.best, label: t('calc.goal.mostAt', { pct: percent(r.best.coverage) }) })
  const lead = oneRow.value ? yourLead.value?.build : null
  return all.filter(({ b }, i) => !all.slice(i + 1).some((x) => sameBuild(x.b, b)) && !(lead && sameBuild(lead, b)))
}
/** The stone holder's name: the Pokémon whose spreads stand in for its Mega's. */
const baseName = computed(() => {
  const id = props.theirs.member.pokemon
  return id ? refName(pokemon(id)) : ''
})
/** What the opponent's builds are, by where its spreads came from: the meta's, its base forme's, its extremes; or, with
 * nothing of it worked out, its set. */
const againstText = computed(() => {
  const source = goal.value?.theirs?.source
  const mon = theirName.value
  if (!goal.value?.againstSets || !source) return t('calc.goal.against.set', { mon })
  return t(`calc.goal.against.${source}`, { mon, base: baseName.value })
})
/** How likely what was entered is, by where the opponent's spreads came from. */
function chanceLine(r: ReverseResult) {
  const vals = { pct: percent(r.chance ?? 0), mon: theirName.value, base: baseName.value }
  if (r.source === 'extremes') return t(r.chance ? 'calc.reverse.chanceExtremes' : 'calc.reverse.noneRunExtremes', vals)
  if (r.source === 'base') {
    if (!r.chance) return t('calc.reverse.noneRunBase', vals)
    return t(props.work.nature ? 'calc.reverse.chanceBase' : 'calc.reverse.chanceBaseSheet', vals)
  }
  if (!r.chance) return t('calc.reverse.noneRun', vals)
  return t(props.work.nature ? 'calc.reverse.chance' : 'calc.reverse.chanceSheet', vals)
}
/** None of what was tried gives what was entered, by what that was: with yours worked out, the builds players run on yours
 * (your answer says whether another would); its points as set, those alone; else any spread of it. */
const impossibleText = computed(() =>
  goal.value
    ? t('calc.reverse.impossibleYours', { yours: yourName.value })
    : t(props.work.points ? 'calc.reverse.impossible' : 'calc.reverse.impossibleSet'),
)
/** With no spreads of it in the meta, what it's worked out against instead. */
const sourceNote = computed(() => {
  const r = result.value
  if (!r || r.source === 'meta') return null
  const vals = { mon: theirName.value, base: baseName.value }
  if (r.source === 'base') return t('calc.reverse.sourceBase', vals)
  // Its extremes: the table's rows say it, nothing more needed.
  return props.work.points ? null : t('calc.reverse.sourceSet', vals)
})
/** What the rows say, a sentence before them, naming the opponent. */
/** One row alone: your item as set (its Mega Stone, or one it holds), or none of them changing the hits; then the item
 * has nothing to do with the answer, and goes unsaid. */
const oneRow = computed(() => !itemOnly.value && goal.value?.rows.length === 1)
const goalNote = computed(() => {
  if (itemOnly.value) return t('calc.goal.noteItemSets')
  // Its points as set: nothing charted, the line under it says what it's against.
  if (!props.workYours?.points) return ''
  const mon = theirName.value
  // With strips (your points worked out, a stat in play but Speed), their bars said; else the fewest points alone.
  const strip = goalRows.value.find((r) => r.curves) && stripStats.value.length
  if (!strip) return t(oneRow.value ? 'calc.goal.noteFlat' : 'calc.goal.noteFlatItems', { against: againstText.value })
  const [s0, s1] = stripStats.value.map((k) => statName(goal.value!.ours[k]!))
  // Two of them, a grid in their place.
  if (s1 && goalRows.value.some((r) => r.grid))
    return t(oneRow.value ? 'calc.goal.noteGrid' : 'calc.goal.noteGridItems', { mon, a: s0!, b: s1 })
  if (s1) return t(oneRow.value ? 'calc.goal.noteSetsTwo' : 'calc.goal.noteSetsTwoItems', { mon, a: s0!, b: s1 })
  return t(oneRow.value ? 'calc.goal.noteSetsOne' : 'calc.goal.noteSets', { mon, stat: s0! })
})
/** The stats in play drawn as strips, by their place in `ours`: all but Speed, which only matters at the opponent's
 * Speeds, a few cut-offs rather than a scale, said in a line instead (`speedLine`). */
const stripStats = computed(() => (goal.value?.ours ?? []).flatMap((s, k) => (s === 5 ? [] : [k])))
/**
 * Speed, when it's in play: whether it changes the chance at all, and if so the points the best chance needs (at
 * least so many, at most so many, or between), with the share of the opponent's sets the order holds against there.
 */
function speedLine(r: GoalRow) {
  const k = goal.value!.ours.indexOf(5)
  const curve = k >= 0 ? curvesOf(r)?.[k] : null
  if (!curve || !r.best) return null
  const top = Math.max(...curve.map((c) => c?.coverage ?? 0))
  const at = curve.flatMap((c, p) => (c && c.coverage >= top - 1e-9 ? [p] : []))
  const lo = at[0]!
  const hi = at.at(-1)!
  if (lo === 0 && hi === MAX_POINTS) return { kind: 'any' as const }
  // Said of the best build itself (the one Best chance under it uses), at its nature: at least so many points where
  // more never hurt, at most where fewer never do, else its own.
  // At the strip's end ("at most 0"), its own.
  const own = r.best.points[5]!
  const kind =
    lo === 0 && own > 0
      ? ('most' as const)
      : hi === MAX_POINTS && own < MAX_POINTS
        ? ('least' as const)
        : ('exact' as const)
  return { kind, b: r.best, pct: percent(r.best.order ?? 0) }
}
const speedText = computed(() => ({
  least: tSplit('calc.goal.speed.least', 'build'),
  most: tSplit('calc.goal.speed.most', 'build'),
  exact: tSplit('calc.goal.speed.exact', 'build'),
}))
/** A strip's bar tapped (its row, its strip and points), or a grid's cell (its row, `k` -1, and `p` and `q`, its
 * points in the two stats): its chance said under it, with the way to use it, rather than used at once, so a phone,
 * with no tooltips, can read one. One at a time; gone with a new answer. */
type Picked = { ri: number; k: number; p: number; q?: number }
const pickedBar = shallowRef<Picked | null>(null)
watch(goal, () => (pickedBar.value = null))
// Each side read against one of the other's alone, as the speed solver's map and tiles: a bar picked on your strips,
// the opponent's tiles against that build of yours; a tile tapped (again, let go), your strips against its builds.
// Each pin its own, both at once; gone with a new answer.
const pinTile = shallowRef<{ r: number; c: number } | null>(null)
watch(goal, () => (pinTile.value = null))
const pinnedShapes = computed(() =>
  pinTile.value && goal.value?.link ? goal.value.link.shapesAgainst(pinTile.value.r, pinTile.value.c) : null,
)
const shapeOf = (r: GoalRow): GoalShape | null =>
  pinnedShapes.value
    ? (pinnedShapes.value[goal.value!.rows.indexOf(r)] ?? null)
    : r.curves && { curves: r.curves, grid: r.grid }
/** A row's strips: against the tile pinned, else the opponent's sets. */
const curvesOf = (r: GoalRow) => shapeOf(r)?.curves ?? null
/** A row's grid, two of your stats in play (neither Speed): drawn in place of their strips. */
const gridOf = (r: GoalRow) => shapeOf(r)?.grid ?? null
/** The build at what's picked of a row: a strip's bar or a grid's cell. */
const buildAt = (r: GoalRow, pb: Picked) =>
  (pb.q !== undefined ? gridOf(r)?.[pb.p]?.[pb.q] : curvesOf(r)?.[pb.k]?.[pb.p]) ?? null
/** A row's first build on its strips, holding the line under them its room before anything's picked. */
const firstBuild = (curves: readonly (readonly (GoalBuild | null)[])[]) => curves.flat().find(Boolean)!
/** Every way to a strip's bar's value, for its reading under it (`waysTo`). */
const waysOn = (id: keyof typeof POKEMON | null | undefined, axis: StatAxis | null | undefined, bar: number) =>
  id && axis ? waysTo(POKEMON[id].stats[axis.stat]!, axis, axis.from + bar) : []
/** A row's bar or cell picked. */
const rowPicked = (ri: number) => {
  const pb = pickedBar.value
  const r = goalRows.value[ri]
  return pb?.ri === ri && r ? buildAt(r, pb) : null
}
/** The build of yours picked on a strip or a grid. */
const pickedBuild = computed(() => {
  const pb = pickedBar.value
  const r = pb && goalRows.value[pb.ri]
  return r ? buildAt(r, pb) : null
})
/** A grid's cell picked, for the grid to outline. */
const gridPicked = (ri: number): [number, number] | null => {
  const pb = pickedBar.value
  return pb?.ri === ri && pb.q !== undefined ? [pb.p, pb.q] : null
}
/** The cell a grid opens at, its best build's: its row's cheapest that always does it, else the likeliest; against a tile
 * pinned, the same of its own. Shown alone, not picked: the opponent's tiles stay against your sets. */
function gridStart(r: GoalRow): [number, number] | null {
  const best = pinnedShapes.value ? null : (r.cells.at(-1) ?? r.best)
  if (best && goal.value) return [best.points[goal.value.ours[0]!]!, best.points[goal.value.ours[1]!]!]
  const at = gridMarks(gridOf(r)!).at(-1)
  return at ? [at.p, at.q] : null
}
/** A grid's goal lines, named by their chance. */
const gridLines = THRESHOLDS.map((th) => ({ at: th, label: `${Math.round(th * 100)}%` }))
/**
 * A grid's goals, as a strip's (`goalsOn`): the cheapest cell reaching each (the fewest points in all, the most chance
 * on a tie), and short of always, where the most is first reached; each outlined on the grid.
 */
function gridMarks(grid: readonly GoalBuild[][]) {
  const cheapest = (ok: (b: GoalBuild) => boolean) => {
    let at: { p: number; q: number; b: GoalBuild } | null = null
    grid.forEach((row, p) =>
      row.forEach((b, q) => {
        if (!ok(b)) return
        if (!at || p + q < at.p + at.q || (p + q === at.p + at.q && b.coverage > at.b.coverage)) at = { p, q, b }
      }),
    )
    return at as { p: number; q: number; b: GoalBuild } | null
  }
  const out = THRESHOLDS.flatMap((th, ci) => {
    const at = cheapest((b) => b.coverage >= th - 1e-9)
    return at
      ? [{ p: at.p, q: at.q, label: t(`calc.goal.tag.${ci === 0 ? '50' : ci === 1 ? '90' : '100'}` as const) }]
      : []
  })
  const top = Math.max(...grid.flat().map((b) => b.coverage))
  if (top < 1 - 1e-9 && top > 0) {
    const at = cheapest((b) => b.coverage >= top - 1e-9)
    if (at) out.push({ p: at.p, q: at.q, label: t('calc.goal.tag.best', { pct: percent(top) }) })
  }
  return out
}
/** The opponent's tiles: against the build of yours picked, else your sets. */
const tileRows = computed(() => {
  const res = result.value
  if (!res) return []
  const b = pickedBuild.value
  const fits = b && goal.value?.link ? goal.value.link.theirsAgainst(b) : null
  return fits ? res.rows.map((r, i) => ({ ...r, fits: fits[i] ?? r.fits })) : res.rows
})
const pinnedTileText = computed(() => {
  const p = pinTile.value
  const res = result.value
  const row = p && res?.rows[p.r]
  const col = p && res?.columns[p.c]
  return row && col ? { row, items: col.items } : null
})
const againstTheirs = computed(() => tSplit('calc.goal.againstTheirs', 'build'))
// Each side changes the other as it's picked, but the two are rarely on screen at once: while the other is off it, the
// band at the screen's bottom says what it's now against, and leads to it (down to the tiles, or up to the strips).
const yoursEl = useTemplateRef<HTMLElement>('yoursEl')
const theirsEl = useTemplateRef<HTMLElement>('theirsEl')
const againstBuild = computed(() => tSplit('calc.goal.bar.againstYours', 'build'))
const againstSets = computed(() =>
  tSplit(
    goal.value?.theirs && goal.value.theirs.source !== 'meta' ? 'calc.goal.againstAny' : 'calc.goal.againstSets',
    'mon',
  ),
)
const againstSet = computed(() => tSplit('calc.goal.againstSet', 'mon'))
/**
 * Your answer's headline, the largest thing in it: how likely what was entered is at your best build (its chance at
 * the build reaching the most, against the opponent's sets or its set as entered, or a tile pinned), and whether your
 * points change it at all. None while there's nothing to say (too many stats, or never: said apart).
 */
const headline = computed(() => {
  const g = goal.value
  if (!g || g.tooMany) return null
  const rows = goalRows.value.filter((r) => r.best)
  if (!rows.length) return null
  const all = rows.flatMap((r) => (curvesOf(r) ?? []).flat().filter((b): b is GoalBuild => !!b))
  const builds = all.length ? all : rows.map((r) => r.best!)
  const best = builds.reduce((x, y) =>
    y.coverage > x.coverage + 1e-9 || (Math.abs(y.coverage - x.coverage) <= 1e-9 && y.cost < x.cost) ? y : x,
  )
  return { best, flat: flat.value }
})
const pickedText = computed(() => tSplit('calc.goal.picked', 'build'))
/** An item's row's tooltip: those alike merged into it, and its share of your sets. */
const itemTip = (r: GoalRow) =>
  [
    r.items.length > 1 ? r.items.map(itemName).join(', ') : '',
    r.share ? t('calc.goal.itemTip', { pct: percent(r.share) }) : '',
  ]
    .filter(Boolean)
    .join(' · ') || undefined
/** The opponent's strips (its points worked out, your Pokémon known): a row per item, alike ones merged. */
const theirRows = computed(() => (result.value?.curves ?? []).filter(fitsSome))
const fitsSome = (r: { curves: readonly (readonly (TheirBuild | null)[])[] }) =>
  stripKs.value.some((k) => r.curves[k]!.some((b) => !!b?.fit))
/** The items nothing fits with: named in a line rather than a track each. */
const neverTheirs = computed(() => (result.value?.curves ?? []).filter((r) => !fitsSome(r)).flatMap((r) => r.items))
/** The stats its grids show (HP and the defenses hit), which its strips then leave out; the strips' left, by place. */
const gridStats = computed(() => {
  const g = result.value?.grids?.groups[0]?.natures[0]
  return g ? [0, ...g.grids.map((x) => x.stat)] : []
})
/** A part of the opponent's answer, headed by whose stats it is and the hits they come from: its grid (HP and the
 * defenses your hits are on) and its strips (its attacks, from its hits on yours; its Speed, from who moved first). */
const statList = (ss: readonly number[]) => ss.map(statName).join(' · ')
const gridHead = computed(() => t('calc.reverse.partHead', { mon: theirName.value, stats: statList(gridStats.value) }))
const stripHead = computed(() => {
  const ss = stripKs.value.map((k) => result.value!.stats[k]!)
  const attacks = ss.some((s) => s !== 5)
  const order = ss.includes(5)
  return {
    title: t('calc.reverse.partHead', { mon: theirName.value, stats: statList(ss) }),
    from: t(
      attacks && order ? 'calc.reverse.fromBoth' : order ? 'calc.reverse.fromOrder' : 'calc.reverse.fromItsHits',
      { yours: yourName.value },
    ),
  }
})
const stripKs = computed(() => (result.value?.stats ?? []).flatMap((s, k) => (gridStats.value.includes(s) ? [] : [k])))
/** A bar of the opponent's picked, its row, strip and points; gone with a new answer. */
const theirPicked = shallowRef<{ ri: number; k: number; p: number } | null>(null)
watch(result, () => (theirPicked.value = null))
const theirPickedAt = (ri: number) => {
  const pb = theirPicked.value
  return pb?.ri === ri ? (theirRows.value[ri]?.curves[pb.k]?.[pb.p] ?? null) : null
}
/** The bar picked on any of the tracks, its build; with none, any one's, unseen, holding the line's room. */
const theirPick = computed(() => (theirPicked.value ? theirPickedAt(theirPicked.value.ri) : null))
const theirLine = computed(
  () => theirPick.value ?? theirRows.value.flatMap((r) => r.curves.flat()).find((b) => !!b) ?? null,
)
const theirLineRow = computed(() => theirRows.value[theirPicked.value?.ri ?? 0])
const theirPickedText = computed(() => tSplit('calc.reverse.picked', 'build'))
/**
 * An opponent's strip's tags: where it starts fitting and stops (but at the strip's ends, said by the strip itself),
 * and where it fits every time, from its first such bar; those at one number of points as one ("Fits from · 100%").
 */
function theirMarks(curve: readonly (TheirBuild | null)[]) {
  const fits = curve.map((b) => b?.fit ?? 0)
  const from = fits.findIndex((f) => f > 0)
  if (from < 0) return []
  const end = fits.length - 1
  const to = end - [...fits].reverse().findIndex((f) => f > 0)
  const always = fits.findIndex((f) => f >= 1 - 1e-9)
  const named: { p: number; name: string }[] = []
  if (from > 0) named.push({ p: from, name: t('calc.reverse.tag.from') })
  if (always >= 0) named.push({ p: always, name: t('calc.reverse.tag.always') })
  if (to < end) named.push({ p: to, name: t('calc.reverse.tag.to') })
  const byP = new Map<number, string[]>()
  for (const { p, name } of named) byP.set(p, [...(byP.get(p) ?? []), name])
  return [...byP.entries()].sort((x, y) => x[0] - y[0]).map(([p, names]) => ({ p, label: names.join(' · ') }))
}
/** An opponent's build from its strips used: its item said only where it's worked out. */
const useTheirs = (b: TheirBuild) =>
  emit('use', { nature: b.nature, points: b.points, ...(result.value?.itemsVary && { item: b.item }) })
const useYours = (b: GoalBuild) => emit('useYours', { nature: b.nature, points: b.points, item: b.item })
/** A build used once confirmed. */
async function confirmYours(b: GoalBuild) {
  if (await confirmBuild('yours', yourName.value, b)) useYours(b)
}
async function confirmTheirs(b: TheirBuild) {
  const build = { nature: b.nature, points: b.points, ...(result.value?.itemsVary && { item: b.item }) }
  if (await confirmBuild('theirs', theirName.value, build)) useTheirs(b)
}
/** Your answer's lead, the one build to use: the cheapest that always gets what was entered, or, none doing, the one
 * getting it most often (the cheapest of those). */
const yourLead = computed(() => {
  const g = goal.value
  if (!g || g.tooMany) return null
  const sureAt = THRESHOLDS.indexOf(1)
  const sure = goalRows.value.flatMap((r) => (r.cells[sureAt] ? [r.cells[sureAt]] : []))
  if (sure.length) return { build: sure.reduce((x, y) => (y.cost < x.cost ? y : x)), sure: true }
  const bests = goalRows.value.flatMap((r) => (r.best ? [r.best] : []))
  if (!bests.length) return null
  const build = bests.reduce((x, y) =>
    y.coverage > x.coverage + 1e-9 || (Math.abs(y.coverage - x.coverage) <= 1e-9 && y.cost < x.cost) ? y : x,
  )
  return { build, sure: false }
})
/** The opponent's answer's lead, the one build to use: of the table's, the spread and item likeliest to have given
 * what was seen (how often each is run, times how often it gives it), and how likely among them; with no usage data
 * (every spread alike), the one fitting most of its rolls. None when nothing in the table fits. */
const theirLead = computed(() => {
  const r = result.value
  if (!r || !r.possible || !r.rows.length) return null
  let best: { row: ReverseRow; ci: number; p: number } | null = null
  let total = 0
  for (const row of r.rows)
    for (let ci = 0; ci < r.columns.length; ci++) {
      const p = (row.share ?? 1) * (r.columns[ci]!.share ?? 1) * (row.fits[ci] ?? 0)
      total += p
      if (!best || p > best.p) best = { row, ci, p }
    }
  if (!best || best.p <= 0) return null
  return {
    row: best.row,
    item: r.itemsVary ? (r.columns[best.ci]!.items[0] ?? null) : undefined,
    likely: r.source === 'extremes' ? null : best.p / total,
    fit: best.row.fits[best.ci]!,
  }
})
async function useLead() {
  const l = theirLead.value
  if (!l) return
  const build = { nature: l.row.nature, points: l.row.points, ...(l.item !== undefined && { item: l.item }) }
  if (await confirmBuild('theirs', theirName.value, build)) emit('use', build)
}
const itemName = (id: ItemId | null) => (id ? refName(item(id)) : t('builder.noItem'))
const fitTip = (f: number) => t('calc.reverse.fitTip', { pct: percent(f) })
/** A build used: its nature and points, and its item worked out, the item likeliest to go with it (its fit by the
 * item's share), else its most run. */
async function use(r: ReverseRow) {
  const res = result.value
  if (!res) return
  let item: ItemId | null | undefined
  if (res.itemsVary) {
    const score = res.columns.map((c, ci) => r.fits[ci]! * (c.share ?? 0))
    const best = score.indexOf(Math.max(...score))
    item = res.columns[Math.max(0, best)]!.items[0]
  }
  const build = { nature: r.nature, points: r.points, ...(item !== undefined && { item }) }
  if (await confirmBuild('theirs', theirName.value, build)) emit('use', build)
}
</script>

<template>
  <section class="reverse">
    <!-- What reaches each goal, and the most: a build each. -->
    <DefinePicks v-slot="{ r, hidden }">
      <span class="goal-picks" :class="{ curved: r.curves, unseen: hidden }">
        <span v-for="x in picksOf(r)" :key="x.label" class="goal-pick">
          <span class="muted">{{ x.label }}</span>
          <button
            v-tip="t('calc.goal.useTip', { pct: percent(x.b.coverage) })"
            type="button"
            class="btn quiet small pick"
            @click="confirmYours(x.b)"
          >
            <SpreadText :parts="spreadOf(x.b, goal!.ours)" />
          </button>
        </span>
        <span v-if="!r.best" class="muted">{{ t('calc.goal.none') }}</span>
      </span>
    </DefinePicks>
    <!-- A bar of yours picked, the tiles below: what they're now against, and the way down to them. -->
    <ResultBar
      name="damageSolverTiles"
      :target="theirsEl"
      :shown="!!(goal?.link && pickedBuild && result)"
      :label="t('calc.goal.bar.theirs', { mon: theirName })"
    >
      <span v-if="pickedBuild && goal" class="bar-line"
        ><PokemonIcon :id="theirId!" :scale="0.75" />{{ againstBuild[0]
        }}<PokemonIcon :id="yourId!" :scale="0.75" /><template v-if="pickedBuild.nature"
          >{{ natureName(pickedBuild.nature) }} · </template
        ><SpreadText :mods="myMods" :parts="spreadMine(pickedBuild, goal.ours)" />{{ againstBuild[1] }}</span
      >
      <template #actions>
        <button
          v-tip="t('calc.goal.bar.clearBar')"
          type="button"
          class="bar-clear"
          :aria-label="t('calc.goal.bar.clearBar')"
          @click="pickedBar = null"
        >
          <Eraser :size="16" aria-hidden="true" />
        </button>
      </template>
    </ResultBar>
    <!-- A tile pinned, the strips above: what they're now against, and the way up to them. -->
    <ResultBar
      name="damageSolverStrips"
      above
      :target="yoursEl"
      :shown="!!(goal?.link && pinnedTileText)"
      :label="t('calc.goal.yoursHead')"
    >
      <span v-if="pinnedTileText && result" class="bar-line"
        ><PokemonIcon :id="yourId!" :scale="0.75" />{{ againstTheirs[0]
        }}<PokemonIcon :id="theirId!" :scale="0.75" /><SpreadText
          :mods="theirMods"
          :parts="spreadTheirs(pinnedTileText.row, result.stats)"
        /><template v-for="it in pinnedTileText.items.slice(0, 1)" :key="it ?? '-'"
          ><ItemIcon v-if="it" :id="it" /></template
        >{{ againstTheirs[1] }}</span
      >
      <template #actions>
        <button
          v-tip="t('calc.goal.bar.clearTile')"
          type="button"
          class="bar-clear"
          :aria-label="t('calc.goal.bar.clearTile')"
          @click="pinTile = null"
        >
          <Eraser :size="16" aria-hidden="true" />
        </button>
      </template>
    </ResultBar>
    <div class="reverse-head">
      <!-- How it works, the method behind every answer, on hover of the ⓘ by the heading, so the lines under it can just
           say what they show. -->
      <h3 v-if="!headless" class="title">
        {{ t('calc.reverse.title')
        }}<span
          v-tip="goal ? `${t('calc.reverse.how')} ${t('calc.reverse.howYours')}` : t('calc.reverse.how')"
          class="how"
          tabindex="0"
          role="img"
          :aria-label="t('calc.reverse.howLabel')"
          ><Info :size="14" aria-hidden="true"
        /></span>
      </h3>
      <!-- Working it out, past a moment: how far it's got, a line over the row's top, moving nothing. -->
      <div
        v-if="slow && progress !== null"
        class="progress"
        role="progressbar"
        :aria-valuenow="Math.round(progress * 100)"
      >
        <span :style="{ width: `${progress * 100}%` }"></span>
      </div>
    </div>
    <!-- What it works out, a choice its page gives it, and what that finds: a rule under them, apart from the answers. -->
    <div class="choice">
      <slot />
      <p class="muted small asks">{{ asks }}</p>
      <p v-if="partnersLeftOut" class="muted small asks">{{ t('calc.reverse.partnersLeftOut') }}</p>
    </div>
    <template v-if="theirId && yourId && obs.length && (result || goal)">
      <div class="body answers" :class="{ stale: slow, two: goal && result }">
        <!-- Yours: for each of your items, the fewest points getting what the hits say against half, nine in ten and all
             of the opponent, and the most it gets; each a build to use. -->
        <div v-if="goal" ref="yoursEl" class="answer yours">
          <h4 class="answer-head">
            <span class="head-mon"><PokemonIcon :id="yourId!" />{{ t('calc.goal.yoursHead') }}</span>
          </h4>
          <!-- The verdict first: how likely what was entered is at your best, or that your points don't change it. -->
          <!-- Never: the headline, in the bad color. -->
          <p v-if="!goal.tooMany && !goal.rows.some((r) => r.best)" class="headline never" role="status">
            {{ t('calc.goal.headline.never') }}
          </p>
          <!-- Your points don't change it: said so. -->
          <p v-else-if="headline?.flat" class="headline" role="status">
            {{
              headline.best.coverage >= 1 - 1e-9
                ? t('calc.goal.headline.always')
                : t('calc.goal.headline.flat', { pct: percent(headline.best.coverage) })
            }}
          </p>
          <!-- The one build to use, first: the cheapest that always works, or the best chance. -->
          <div v-if="yourLead && !headline?.flat" class="lead" role="status">
            <span class="lead-label">{{
              yourLead.sure
                ? t('calc.goal.lead.sure')
                : t('calc.goal.lead.best', { pct: percent(yourLead.build.coverage) })
            }}</span>
            <span class="lead-build"
              ><template v-if="yourLead.build.nature">{{ natureName(yourLead.build.nature) }} · </template
              ><SpreadText :mods="myMods" :parts="spreadMine(yourLead.build, goal.ours)" /><template
                v-if="goal.itemsVary"
              >
                · <ItemIcon v-if="yourLead.build.item" :id="yourLead.build.item" />{{
                  itemName(yourLead.build.item)
                }}</template
              ></span
            >
            <button
              v-tip="t('calc.goal.useTip', { pct: percent(yourLead.build.coverage) })"
              type="button"
              class="use-icon"
              :aria-label="t('calc.reverse.use')"
              @click="confirmYours(yourLead.build)"
            >
              <ArrowUpRight :size="16" aria-hidden="true" />
            </button>
          </div>
          <!-- What its rows say, before them. -->
          <p v-if="goalNote && !goal.tooMany && !flat && goal.rows.some((r) => r.best)" class="muted small">
            {{ goalNote }}
          </p>
          <!-- What the strips are against: the opponent's sets, its set as entered, or a tile of its pinned (tapped
               again, let go); none when there are no strips to read. -->
          <p v-if="!goal.tooMany && !flat && goal.rows.some((r) => r.best)" class="against" role="status">
            <template v-if="pinnedTileText"
              >{{ againstTheirs[0] }}<PokemonIcon :id="theirId!" class="against-icon" /><SpreadText
                :mods="theirMods"
                :parts="spreadTheirs(pinnedTileText.row, result!.stats)"
              /><template v-for="it in pinnedTileText.items.slice(0, 1)" :key="it ?? '-'"
                ><ItemIcon v-if="it" :id="it" class="against-item" /></template
              >{{ againstTheirs[1] }}</template
            >
            <!-- Nothing of it worked out: its set as entered, not the meta's. -->
            <template v-else-if="!goal.againstSets"
              >{{ againstSet[0] }}<PokemonIcon :id="theirId!" class="against-icon" /><span
                ><span
                  v-tip="theirMods.length ? theirMods.join(' · ') : undefined"
                  :class="{ modded: theirMods.length }"
                  :tabindex="theirMods.length ? 0 : undefined"
                  >{{ theirName }}<template v-if="theirMods.length">*</template></span
                >{{ againstSet[1] }}</span
              ></template
            >
            <template v-else
              >{{ againstSets[0] }}<PokemonIcon :id="theirId!" class="against-icon" /><span
                ><span
                  v-tip="theirMods.length ? theirMods.join(' · ') : undefined"
                  :class="{ modded: theirMods.length }"
                  :tabindex="theirMods.length ? 0 : undefined"
                  >{{ theirName }}<template v-if="theirMods.length">*</template></span
                >{{ againstSets[1] }}</span
              ></template
            >
          </p>
          <p v-if="goal.tooMany" role="status">{{ t('calc.goal.tooMany') }}</p>
          <template v-else-if="flat || !goal.rows.some((r) => r.best)" />
          <!-- A line per item: what it reaches of the thresholds and the most, each a build to use. -->
          <ul v-else class="goal-list">
            <li v-for="(r, ri) in goalRows" :key="ri" class="goal-row" :class="{ curved: r.curves }">
              <span v-if="!oneRow" class="goal-item">
                <ItemIcon v-if="r.items[0]" :id="r.items[0]" />
                <span v-else class="no-icon" aria-hidden="true"></span>
                <!-- Its share of your sets, and those alike merged into it, on hover. -->
                <span v-tip="itemTip(r)" class="goal-item-name"
                  >{{ itemName(r.items[0] ?? null)
                  }}<template v-if="r.items.length > 1"> +{{ r.items.length - 1 }}</template></span
                >
              </span>
              <!-- Only the item worked out: how likely what was entered is with it, and the way to hold it. -->
              <span v-if="itemOnly" class="goal-picks">
                <span class="goal-chance" :class="{ muted: !r.best }">{{ percent(r.best?.coverage ?? 0) }}</span>
                <button v-if="r.best" type="button" class="btn quiet small pick" @click="confirmYours(r.best)">
                  {{ t('calc.goal.useItem') }}
                </button>
              </span>
              <span v-else class="goal-main" :class="{ whole: oneRow }">
                <!-- Your points worked out: a strip per stat of yours in play, a cell per number of its points, none to
                   all, filled to the best chance there (the other stat at its best for it); tapped or slid to, that
                   build said under it with its Use; the goals' outlined. -->
                <!-- Two of them, neither Speed: the plane of both, a cell per pair of their points, in their place. -->
                <PointGrid
                  v-if="gridOf(r)"
                  :id="yourId!"
                  :grid="gridOf(r)!"
                  :marks="gridMarks(gridOf(r)!)"
                  :lines="gridLines"
                  :picked="gridPicked(ri) ?? gridStart(r)"
                  :pinned="!!gridPicked(ri)"
                  :label="t('calc.goal.gridLabel', { a: statName(goal.ours[0]!), b: statName(goal.ours[1]!) })"
                  :row-stat="statName(goal.ours[0]!)"
                  :col-stat="statName(goal.ours[1]!)"
                  :parts="(b: GoalBuild) => spreadMine(b, goal!.ours)"
                  :mods="myMods"
                  :items="goal.itemsVary ? r.items : undefined"
                  :use-tip="(b: GoalBuild) => t('calc.goal.useTip', { pct: percent(b.coverage) })"
                  @pick="(at: [number, number] | null) => (pickedBar = at ? { ri, k: -1, p: at[0], q: at[1] } : null)"
                  @use="confirmYours"
                  ><ReusePicks :r
                /></PointGrid>
                <template v-for="(curve, k) in gridOf(r) ? [] : (curvesOf(r) ?? [])" :key="k">
                  <PointStrip
                    v-if="stripStats.includes(k)"
                    :cells="curve.map((c) => c?.coverage ?? null)"
                    :marks="marksOf(r, k)"
                    :picked="pickedBar?.ri === ri && pickedBar.k === k ? pickedBar.p : null"
                    :label="t('calc.goal.stripLabel', { stat: statName(goal.ours[k]!) })"
                    :stat="statName(goal.ours[k]!)"
                    :from="goal.axes?.[k]?.from ?? 0"
                    :ways="(bar: number) => waysOn(yourId, goal!.axes?.[k], bar)"
                    :stat-id="STATS[goal.ours[k]!]"
                    side="a"
                    :cell-label="
                      (n: number, c: number | null) =>
                        t('calc.goal.stripTip', { stat: statName(goal!.ours[k]!), n, pct: percent(c ?? 0) })
                    "
                    @pick="(p: number | null) => (pickedBar = p === null ? null : { ri, k, p })"
                  />
                </template>
                <!-- Speed in play: not a strip but a line, what the best chance needs of it, if anything. -->
                <template v-if="speedLine(r)">
                  <span v-if="speedLine(r)!.kind === 'any'" class="speed-line muted">{{
                    t('calc.goal.speed.any')
                  }}</span>
                  <span v-else class="speed-line"
                    >{{ speedText[speedLine(r)!.kind as 'least'][0]
                    }}<SpreadText :parts="spreadOf(speedLine(r)!.b!, [5])" />{{
                      speedText[speedLine(r)!.kind as 'least']
                        [1]!.replace('{pct}', speedLine(r)!.pct!)
                        .replace('{mon}', theirName)
                    }}</span
                  >
                </template>
                <!-- Under the chart, one slot: what reaches each goal, or, a bar picked, its chance and the way to use
                     it in their place; as tall as the taller, so picking one moves nothing. -->
                <span v-if="!gridOf(r)" class="pick-slot">
                  <span
                    v-if="r.curves"
                    class="picked-line"
                    :class="{ unseen: !rowPicked(ri) }"
                    role="status"
                    :aria-hidden="!rowPicked(ri)"
                    >{{ pickedText[0]
                    }}<SpreadText
                      :mods="myMods"
                      :parts="spreadMine(rowPicked(ri) ?? r.best ?? firstBuild(r.curves), goal.ours)" /><span
                      class="nowrap"
                      >{{
                        pickedText[1].replace(
                          '{pct}',
                          percent((rowPicked(ri) ?? r.best ?? firstBuild(r.curves)).coverage),
                        )
                      }}<button
                        v-tip="
                          rowPicked(ri) ? t('calc.goal.useTip', { pct: percent(rowPicked(ri)!.coverage) }) : undefined
                        "
                        type="button"
                        class="use-icon"
                        :aria-label="t('calc.reverse.use')"
                        :tabindex="rowPicked(ri) ? undefined : -1"
                        @click="rowPicked(ri) && confirmYours(rowPicked(ri)!)"
                      >
                        <ArrowUpRight :size="16" aria-hidden="true" /></button></span
                  ></span>
                  <ReusePicks :r :hidden="!!rowPicked(ri)" />
                </span>
              </span>
            </li>
          </ul>
          <p v-if="neverYours.length && !goal.tooMany" class="never-line">
            <span class="muted">{{ t('calc.reverse.neverFits') }}</span>
            <span v-for="(it, i) in neverYours" :key="it ?? '-'" class="never-item"
              ><ItemIcon v-if="it" :id="it" />{{ itemName(it) }}{{ i < neverYours.length - 1 ? ',' : '' }}</span
            >
          </p>
        </div>
        <div v-if="result" ref="theirsEl" class="answer theirs">
          <h4 v-if="goal" class="answer-head">
            <template v-for="(p, pi) in theirsHead" :key="pi"
              ><template v-if="typeof p === 'string'">{{ p }}</template
              ><span v-else class="head-mon"
                ><PokemonIcon :id="p.slot === 'theirs' ? theirId! : yourId!" />{{
                  p.slot === 'theirs' ? theirName : yourName
                }}</span
              ></template
            ><span v-if="pickedBuild && goal.link" class="head-build"
              ><template v-if="pickedBuild.nature">{{ natureName(pickedBuild.nature) }} · </template
              ><SpreadText :mods="myMods" :parts="spreadMine(pickedBuild, goal.ours)"
            /></span>
          </h4>
          <p v-if="!result.possible" :class="goal ? 'muted small' : 'warn'" role="status">{{ impossibleText }}</p>
          <template v-else>
            <!-- The one build to use, first: its likeliest, or with no usage data the one fitting best. Not under yours, which
                 is what was asked: its table alone then. -->
            <div v-if="theirLead && !goal" class="lead" role="status">
              <span class="lead-label">{{
                theirLead.likely !== null
                  ? t('calc.reverse.lead.likely', { pct: percent(theirLead.likely) })
                  : t('calc.reverse.lead.fits', { pct: percent(theirLead.fit) })
              }}</span>
              <span class="lead-build"
                ><template v-if="theirLead.row.nature">{{ natureName(theirLead.row.nature) }} · </template
                ><SpreadText :mods="theirMods" :parts="spreadTheirs(theirLead.row, result.stats)" /><template
                  v-if="theirLead.item !== undefined"
                >
                  · <ItemIcon v-if="theirLead.item" :id="theirLead.item" />{{ itemName(theirLead.item) }}</template
                ></span
              >
              <button
                v-tip="t('calc.reverse.useTip')"
                type="button"
                class="use-icon"
                :aria-label="t('calc.reverse.use')"
                @click="useLead"
              >
                <ArrowUpRight :size="16" aria-hidden="true" />
              </button>
            </div>
            <!-- What its points can be, where the hits bind them (none bound, the table says which fit). -->
            <p v-if="shownRanges.length" class="lines" role="status">
              <PokemonIcon :id="theirId" class="who" />
              <span v-for="r in shownRanges" :key="r.stat" class="line">
                <b>{{ statName(r.stat) }}</b> {{ rangeText(r) }}
              </span>
            </p>
            <p v-if="result.chance !== null" class="muted small">{{ chanceLine(result) }}</p>
            <!-- Its points worked out (your Pokémon known): a strip per stat in play, a bar per number of its points,
                 filled to how often what you entered happens there, the rest at their best; tapped, that build. -->
            <!-- Its HP and the defenses your hits are on: a grid of what fits, per item group and nature. -->
            <h5 v-if="!goal && result.grids" class="part-head">
              <PokemonIcon :id="theirId!" />{{ gridHead
              }}<span class="part-from muted">{{ t('calc.reverse.fromYourHits', { yours: yourName }) }}</span>
            </h5>
            <FitGrid
              v-if="!goal && result.grids"
              :grids="result.grids"
              :id="theirId!"
              :items-vary="result.itemsVary"
              @use="(b) => emit('use', b)"
            />
            <!-- Any other stat in play (its attacks, its Speed): a strip each. -->
            <template v-if="!goal && theirRows.length && stripKs.length">
              <h5 class="part-head">
                <PokemonIcon :id="theirId!" />{{ stripHead.title
                }}<span class="part-from muted">{{ stripHead.from }}</span>
              </h5>
              <p class="muted small">{{ t('calc.reverse.stripNote') }}</p>
              <ul class="goal-list">
                <li v-for="(r, ri) in theirRows" :key="ri" class="goal-row curved">
                  <span v-if="theirRows.length > 1" class="goal-item">
                    <ItemIcon v-if="r.items[0]" :id="r.items[0]" />
                    <span v-else class="no-icon" aria-hidden="true"></span>
                    <span class="goal-item-name"
                      >{{ itemName(r.items[0] ?? null)
                      }}<template v-if="r.items.length > 1"> +{{ r.items.length - 1 }}</template></span
                    >
                  </span>
                  <span class="goal-main" :class="{ whole: theirRows.length === 1 }">
                    <PointStrip
                      v-for="k in stripKs"
                      :key="k"
                      heat
                      :cells="r.curves[k]!.map((b) => b?.fit ?? null)"
                      :marks="theirMarks(r.curves[k]!)"
                      :picked="theirPicked?.ri === ri && theirPicked.k === k ? theirPicked.p : null"
                      :label="t('calc.reverse.stripLabel', { stat: statName(result.stats[k]!) })"
                      :stat="statName(result.stats[k]!)"
                      :from="result.axes?.[k]?.from ?? 0"
                      :ways="(bar: number) => waysOn(theirId, result!.axes?.[k], bar)"
                      :shares="result.shares?.[k]"
                      :stat-id="STATS[result.stats[k]!]"
                      :cell-label="
                        (n: number, c: number | null) =>
                          t('calc.reverse.stripTip', { stat: statName(result!.stats[k]!), n, pct: percent(c ?? 0) })
                      "
                      @pick="(p: number | null) => (theirPicked = p === null ? null : { ri, k, p })"
                    />
                  </span>
                </li>
              </ul>
              <!-- The bar picked, on whichever track, its chance and its Use: one line for them all. -->
              <p
                v-if="theirLine"
                class="picked-line"
                :class="{ unseen: !theirPick }"
                :aria-hidden="!theirPick"
                role="status"
              >
                <span v-if="theirRows.length > 1" class="never-item"
                  ><ItemIcon v-if="theirLineRow?.items[0]" :id="theirLineRow.items[0]" />{{
                    itemName(theirLineRow?.items[0] ?? null)
                  }}:</span
                >
                {{ theirPickedText[0]
                }}<SpreadText
                  :mods="theirMods"
                  :parts="spreadTheirs(theirLine, [result.stats[theirPicked?.k ?? stripKs[0]!]!])"
                /><span class="nowrap"
                  >{{ theirPickedText[1].replace('{pct}', percent(theirLine.fit))
                  }}<button
                    v-tip="t('calc.reverse.useBuildTip')"
                    type="button"
                    class="use-icon"
                    :aria-label="t('calc.reverse.use')"
                    :tabindex="theirPick ? undefined : -1"
                    @click="theirPick && confirmTheirs(theirPick)"
                  >
                    <ArrowUpRight :size="16" aria-hidden="true" /></button
                ></span>
              </p>
              <p v-if="neverTheirs.length" class="never-line">
                <span class="muted">{{ t('calc.reverse.neverFits') }}</span>
                <span v-for="(it, i) in neverTheirs" :key="it ?? '-'" class="never-item"
                  ><ItemIcon v-if="it" :id="it" />{{ itemName(it) }}{{ i < neverTheirs.length - 1 ? ',' : '' }}</span
                >
              </p>
            </template>
          </template>

          <!-- No spreads of it in the meta: what it's worked out against instead, said once over the table. -->
          <p v-if="sourceNote && result.rows.length" class="muted small">{{ sourceNote }}</p>
          <!-- Its common spreads down, its items across (merged where alike), each pair a tile, fitting or not; not
               with its grid, which has them all (each row a dot on it, each column an item group). -->
          <p v-if="goal?.link && !flat && result.rows.length" class="muted small">{{ t('calc.goal.tilesHint') }}</p>
          <FitTiles
            v-if="result.rows.length && !(result.grids && !goal)"
            :id="theirId!"
            :source="result.source"
            :base-name="baseName"
            :name="theirName"
            :stats="result.stats"
            :rows="tileRows"
            :pinned="pinTile"
            :pinnable="!!goal?.link && !flat"
            @pin="(at: { r: number; c: number } | null) => (pinTile = at)"
            :columns="result.columns"
            :items-vary="result.itemsVary"
            :fit-tip="(f: number) => (goal ? t('calc.goal.theirTip', { pct: percent(f) }) : fitTip(f))"
            :can-hover="canHover"
            @use="use"
          />
          <p v-if="!goal" class="muted small">{{ t('calc.reverse.note') }}</p>
        </div>
      </div>
    </template>
    <p v-else-if="theirId && yourId && obs.length" class="muted intro">{{ t('calc.reverse.working') }}</p>
  </section>
</template>

<style scoped>
/* Its buttons soft, as many as there are: a thin outline, no hard shadow nor lift; one on filled. */
:root:root .reverse .btn {
  color: var(--text);
  background: var(--cell);
  border-width: 1px;
  border-color: var(--line);
  box-shadow: none;
  font-weight: normal;
}
/* On your grid's card, itself a cell. */
:root:root .reverse .point-grid .btn {
  background: var(--panel);
}
:root:root .reverse .btn:hover:not(:disabled) {
  transform: none;
  background: var(--hover);
  box-shadow: none;
}
:root:root .reverse .btn:active:not(:disabled) {
  transform: none;
  background: color-mix(in srgb, var(--hover) 88%, #000000);
  box-shadow: var(--sunk);
}
/* The readout: a tray across the panel's foot, to its edges, sunk under the hits it's worked out from. */
.reverse {
  position: relative;
  margin: var(--panel-pad) calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad));
  padding: 10px var(--panel-pad) var(--panel-pad);
  background: color-mix(in srgb, var(--ink) 6%, var(--panel));
  border-top: 2px solid var(--ink);
  box-shadow: inset 0 3px 0 color-mix(in srgb, var(--ink) 8%, transparent);
}
.reverse-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 12px;
}
.title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin: 0 auto 0 0;
  font-size: 1em;
}
.how {
  display: inline-flex;
  color: var(--muted);
  cursor: help;
}
.how:hover,
.how:focus-visible {
  color: var(--text);
}
.use {
  min-height: 0;
  padding: 0 8px;
}
.progress {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 3px;
  background: var(--groove);
}
.progress > span {
  display: block;
  height: 100%;
  background: var(--accent);
}
.asks {
  margin: 0;
}
.asks + .asks {
  margin-top: 4px;
}
.intro {
  margin: 10px 0 0;
  font-size: 0.85em;
}
.body {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin-top: 12px;
}
.body > p,
.answer > p {
  margin: 0;
}
/* Two answers, yours over the opponent's, each headed by whose it is, a rule between them. */
.answers.two {
  gap: 16px;
}
.answers.two > .answer + .answer {
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
.answer {
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
}
/* Each side read against one of the other's: what it's against, in a line over what changed. */
.against {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.875em;
}
.against-icon {
  margin-block: -6px;
}
.against .btn {
  margin-left: 6px;
}
/* Your build picked, after your Pokémon's name: quieter than the names. */
/* A band's way to clear what's picked: a quiet icon button. */
.bar-clear {
  display: inline-flex;
  flex: none;
  padding: 4px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.bar-clear:hover,
.bar-clear:focus-visible {
  color: var(--text);
}
/* What a band at the screen's bottom says, on one line. */
.bar-line {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  font-size: 0.875em;
  white-space: pre;
}
.head-build {
  margin-left: 6px;
  font-weight: normal;
}
/* A Pokémon in a heading's sentence, its icon kept with its name: plain text, so its name is on the line's baseline with
   the words around it ("against your"), the icon centered on the text (its own `vertical-align: middle`). */
.head-mon {
  white-space: nowrap;
}
.head-mon > .sheet-icon {
  margin-right: 4px;
}
/* Your answer's verdict: the largest thing in it. */
/* What it's against not as it came in (stages, status, Helping Hand...): an asterisk after its name, underlined
   dotted, those changes on hover. */
.modded {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: help;
}
.headline.never {
  color: var(--bad);
}
.headline {
  margin: 0;
  font-size: 1.4em;
  font-weight: bold;
}
/* An answer's lead, what stands out in it: the one build to use, large, under how likely it is, and Use at its end, on a
   cell over the rest. */
.lead {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 10px;
  margin: 4px 0 6px;
  padding: 9px 12px 11px;
  background: var(--cell);
}
.lead-label {
  grid-column: 1;
  font-size: 0.85em;
  color: var(--muted);
}
.lead > .use-icon {
  grid-area: 1 / 2 / span 2;
  padding: 8px;
}
.lead-build {
  grid-column: 1;
  font-size: 1.25em;
  font-weight: bold;
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  font-variant-numeric: tabular-nums;
}
/* A part of the opponent's answer (its grid, its strips): whose stats, and the hits they come from, muted after. */
.part-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  margin: 18px 0 8px;
  font-size: 0.95em;
}
.part-from {
  font-size: 0.875em;
  font-weight: normal;
}
/* Read as a sentence, wrapping between its words; each Pokémon's icon kept with its name. */
.answer-head {
  margin: 0;
  line-height: 1.6;
  font-size: 0.95em;
}
/* Yours: a line per item, its name and share, then what it reaches, each a label over its build, wrapping. */
/* One grid for all of them, each row its subgrid: the items' column as wide as the widest, so what follows lines up. */
.goal-list {
  display: grid;
  grid-template-columns: minmax(9em, max-content) minmax(0, 1fr);
  margin: 0;
  padding: 0;
  list-style: none;
}
.goal-row {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
  gap: 4px 16px;
  padding: 8px 0;
}
.goal-row + .goal-row {
  border-top: 1px solid var(--line);
}
.goal-chance {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.goal-item {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
/* With the strip, the item level with it, its top line, rather than the middle of the strip and the picks under it. */
.goal-row.curved {
  align-items: start;
}
.no-icon {
  width: 24px;
  height: 24px;
}
.goal-main {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
/* One row alone, no item named: the strips across the whole row. */
.goal-main.whole {
  grid-column: 1 / -1;
}
/* The items nothing fits with, in a line. */
.never-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  font-size: 0.875em;
}
.never-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
/* The opponent's part under yours, which is what was asked: its heading no louder than its lines. */
.answers.two > .theirs > .answer-head {
  font-weight: normal;
}
/* Phones: room for a finger. */
@media (max-width: 899px) {
  :root:root .reverse .btn.pick {
    min-height: 34px;
  }
}
/* What Speed takes, a line under the strips. */
.speed-line {
  font-size: 0.875em;
}
.picked-line {
  display: block;
  font-size: 0.875em;
}
/* A bar picked, used: its icon alone, kept with the text before it so it never wraps on its own. */
.nowrap {
  white-space: nowrap;
}
.nowrap .use-icon {
  margin-left: 4px;
}
/* The picks and a bar picked, one slot under the chart: one shown over the other, the slot as tall as the taller. */
.pick-slot {
  display: grid;
}
.pick-slot > * {
  grid-area: 1 / 1;
  align-self: center;
}
.picked-line.unseen,
.pick-slot > .unseen {
  visibility: hidden;
}
@media (max-width: 720px) {
  /* Phones: the picks under the strip a line each, what it gets beside the build that gets it. */
  .goal-picks.curved {
    display: grid;
    grid-template-columns: auto 1fr;
    align-items: center;
    gap: 6px 10px;
  }
  .goal-picks.curved .goal-pick {
    display: contents;
  }
  .goal-picks.curved .pick {
    justify-self: start;
  }
}
.goal-picks {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  font-size: 0.875em;
}
.goal-pick {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.pick {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 0;
  padding: 1px 8px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 720px) {
  .goal-list {
    grid-template-columns: minmax(0, 1fr);
  }
}
.small {
  font-size: 0.85em;
}
/* In the bad color alone: bold, it shifts what's around it as it comes and goes. */
.warn {
  color: var(--bad);
}
.stale {
  opacity: 0.5;
  transition: opacity 0.15s;
}
/* Its points where they're bound, after its icon. */
.lines {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 14px;
}
.line {
  white-space: nowrap;
}
</style>
