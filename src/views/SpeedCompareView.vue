<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, useTemplateRef, watch } from 'vue'
import { createReusableTemplate, useEventListener } from '@vueuse/core'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeftRight, ChevronDown, Plus, RotateCcw, Trash2 } from '@lucide/vue'
import FlatIcon from '@/components/FlatIcon'
import { pokemon, type PokemonId } from '@/data/dex'
import { POKEMON, speciesOf } from '@/data/pokemon'
import { has, percent } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { commonBuilds as common, speedBuilds, speedStat } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import { speedExample, type SpeedExample } from '@/lib/speedExample'
import { sourceOf } from '@/lib/pickData'
import { usePickData } from '@/composables/usePickData'
import { buildQuery, buildSpeed, readBuild, toggled, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import { revealBelow, toTopOf, underBand } from '@/lib/scroll'
import {
  LIST_MAX,
  commonSpeed,
  exactSpread,
  listQuery,
  movePlaces,
  odds,
  readList,
  setSpread,
  type ListEntry,
} from '@/lib/speedLineup'
import {
  COMPARE_VIEWS,
  TIERS_PICKS,
  compareMode,
  compareParams,
  lastCompareQuery,
  lastTiersQuery,
  withoutMeta,
  type CompareMode,
} from '@/lib/tiersState'
import { confirmDialog } from '@/composables/useConfirm'
import { useMeta } from '@/composables/useMeta'
import { useTour } from '@/composables/useTour'
import AppLink from '@/components/AppLink'
import BuildSummary from '@/components/BuildSummary.vue'
import MetaDialog from '@/components/MetaDialog.vue'
import FolderTabs from '@/components/FolderTabs.vue'
import PokemonIcon from '@/components/PokemonIcon'
import PickField from '@/components/PickField.vue'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'
import SetupStar from '@/components/SetupStar.vue'
import PageHistory from '@/components/PageHistory.vue'
import { RECENT_ON } from '@/composables/useRecent'
import SpeedAddSecond from '@/components/SpeedAddSecond.vue'
import SpeedEditor from '@/components/SpeedEditor.vue'
import SpeedLineup, { type LineupEntry } from '@/components/SpeedLineup.vue'
import SpeedMatchups from '@/components/SpeedMatchups.vue'
import SpeedLanes, { type LaneMon } from '@/components/SpeedLanes.vue'
import SpeedReverse from '@/components/SpeedReverse.vue'
import { SPEED_GOALS, type SpeedGoal } from '@/lib/speedReverse'
import SpeedSolverChips, { type SpeedPart } from '@/components/SpeedSolverChips.vue'
import StatPlate from '@/components/StatPlate.vue'
import type { Unknowns } from '@/lib/speedReverse'
import SpeedShare from '@/components/SpeedShare.vue'
import SpeedDuel from '@/components/SpeedDuel.vue'
import TourToggle from '@/components/TourToggle.vue'

// Pokémon's Speeds compared, each with a build of its own (its nature's effect, its stat points, its modifiers), in
// one of three views (`mode`), a page each, the view the last part of its path (the route's `view`,
// `COMPARE_VIEWS`), the rest of the URL carried from one to another. Yours against opponents (the page itself,
// `/tools/compare-speeds`): up to a team's six a side, yours `a`, `a2` to `a6`, the opponents `b` to `b6` (each build
// under its letters: `anat`, `apts`, `amods`, `astage`…); a pair side by side, which moves first and the points each
// needs to move before the other; more, one under the other in the order they move, with how each of yours does
// against each opponent, and any two of them alone (`pair`). Or the speed order (`/tools/compare-speeds/order`): any
// Pokémon, up to `LIST_MAX`, in the order they move (`list`). Everything in the URL, with `trickroom`; the speed tiers
// link here with yours and the Pokémon it's measured against, and back with either as yours. Yours against opponents,
// one can be at its sets rather than at one build (`bsets=1`, an opponent's Speed not being known): at every Speed its
// sets in the meta reach, each counting as often as it's run, with its own modifiers; an opponent picked here starts
// so, when the meta has its sets. Or read backwards (`/tools/compare-speeds/moves-first`, "Who moves first"): the two
// of `a` and `b` with their modifiers, each one's nature and points given or worked out (`awork`, `bwork`), and which
// of them moves first, seen or wanted (`first`): what each could have then, and what most likely.
const route = useRoute()
const router = useRouter()
const replace = (q: Record<string, string | undefined>) => router.replace({ query: { ...route.query, ...q } })
/** The reader's view and URL while a tour shows its example (below), to put back once it ends. */
let kept: { mode: CompareMode; query: typeof route.query } | null = null

const { snapshot, data } = useMeta()
const metaSpeeds = computed(() => !!snapshot.value && has(snapshot.value, 'speeds'))

const MODES = ['vs', 'order', 'reverse'] as const
type Mode = CompareMode
const mode = computed<Mode>(() => compareMode(route.params.view))
// The page opened bare (from the menu, nothing in its URL) comes as it was left (`lastCompareQuery`: its query, and the
// view it was left at as `mode`), put in the URL, so the URL always says what's shown and links (the speed tiers', with
// yours and an opponent) open as they were made: at the view it was left at, or, a view's own page opened bare, only
// when it was left there. Bare but for the data shown, which a link may carry: kept.
{
  const { mode: leftAt, ...left } = lastCompareQuery.value
  const leftMode = compareMode(leftAt)
  const bare = !Object.keys(withoutMeta(route.query)).length
  if (bare && Object.keys(left).length && (!route.params.view || leftMode === mode.value))
    void router.replace({
      name: 'speedCompare',
      params: compareParams(leftMode),
      query: { ...left, meta: route.query.meta },
    })
}
// Remembered as left: while it's the page shown, not as it leaves (still there, fading out, as the next page's query
// comes in). With nothing in its URL there's nothing to remember, whatever the view.
watch(
  () => [route.query, mode.value] as const,
  ([q, m]) => {
    // Nor the tour's example, the tour's rather than the reader's.
    if (route.name !== 'speedCompare' || kept) return
    const left = withoutMeta(q)
    lastCompareQuery.value = Object.keys(left).length && m !== 'vs' ? { ...left, mode: m } : left
  },
  { immediate: true },
)
const trickRoom = computed(() => route.query.trickroom === '1')
const canHover = window.matchMedia('(hover: hover)').matches
const toggleTrickRoom = () => replace({ trickroom: trickRoom.value ? undefined : '1' })

// Yours against the opponents: each team's first, and the rest once picked, up to a team's six.
const SIDES = ['a', 'b'] as const
type Side = (typeof SIDES)[number]
const TEAM_MAX = 6
type Slot = Side | `${Side}${2 | 3 | 4 | 5 | 6}`
/** A team's slots, in order: its first, then `a2` to `a6`. */
const slotsOf = (s: Side) => Array.from({ length: TEAM_MAX }, (_, i) => (i ? `${s}${i + 1}` : s) as Slot)
const SLOTS: readonly Slot[] = SIDES.flatMap(slotsOf)
const other = (s: Side): Side => (s === 'a' ? 'b' : 'a')
const teamOf = (s: string) => (s.startsWith('a') ? ('yours' as const) : ('opponent' as const))
const BUILD_KEYS = ['', 'nat', 'pts', 'mods', 'stage', 'sets', 'work'] as const

const idOf = (s: Slot) => {
  const id = route.query[s]
  return typeof id === 'string' && id in POKEMON ? (id as PokemonId) : null
}
/** A slot's team's slots. */
const teamSlots = (s: string): Slot[] => slotsOf(teamOf(s) === 'yours' ? 'a' : 'b')
/**
 * A slot's build as the URL keeps it, with Tailwind when its team has it: Tailwind is its whole side's, so one of a team
 * having it is both having it (as setting it does, `setBuild`; a link may have it on one alone).
 */
function slotBuild(s: Slot): SpeedBuild {
  const b = readBuild(route.query, s, idOf(s))
  const tailwind = teamSlots(s).some((x) => readBuild(route.query, x).toggles.includes('tailwind'))
  return tailwind && !b.toggles.includes('tailwind') ? { ...b, toggles: [...b.toggles, 'tailwind'] } : b
}
/** Each team's first, and the rest once picked (one cleared, those after it move up: they're never apart). */
const vsSlots = computed(() => SLOTS.filter((s) => s === 'a' || s === 'b' || !!idOf(s)))

/**
 * One of the comparison's Pokémon, by its key: a slot's letters, or `p` and its place in the speed order's list. At its
 * sets (`atSets`, when the meta has them), its Speed is their most common, `range` from their slowest to their fastest;
 * its spread is every Speed it can be at, with its share (at one build, that one alone).
 */
function mon(key: string, id: PokemonId | null, build: SpeedBuild, atSets = false) {
  const builds = id && atSets ? speedBuilds(metaOf(id)?.speeds ?? []) : []
  const spread = !id ? [] : builds.length ? setSpread(id, builds, build) : exactSpread(id, build)
  const sets = builds.length > 0
  return {
    key,
    id,
    build,
    name: id ? refName(pokemon(id)) : null,
    stat: id ? speedStat(POKEMON[id].stats[5], build.points, build.effect) : null,
    speed: id ? (sets ? commonSpeed(spread) : buildSpeed(id, build)) : null,
    spread,
    sets,
    range: sets ? ([spread[spread.length - 1]!.speed, spread[0]!.speed] as const) : null,
  }
}
/** Whether a slot is at its sets, as its URL says. */
const atSets = (s: Slot) => route.query[`${s}sets`] === '1'
type Mon = ReturnType<typeof mon>
const list = computed(() => readList(route.query.list))
// A Pokémon's Speeds, filled in for one with no usage data (`usePickData`), which its editor then says.
const { filledOf, entryOf: metaOf } = usePickData(snapshot, data, () => [
  ...SLOTS.map((s) => idOf(s)),
  ...list.value.map((x) => x.id),
])
const speedSource = (id: PokemonId | null) => {
  const f = filledOf(id)
  return f?.entry ? sourceOf(f, 'points') : undefined
}
const entries = computed<Mon[]>(() =>
  mode.value === 'order'
    ? list.value.map((e, i) => mon(`p${i}`, e.id, e.build))
    : vsSlots.value.map((s) => mon(s, idOf(s), slotBuild(s), atSets(s))),
)
const entryOf = (key: string) => entries.value.find((e) => e.key === key)

/** A pair side by side, as the page always had; past a pair, and in speed order, one under the other. */
const stacked = computed(() => mode.value === 'order' || (mode.value === 'vs' && vsSlots.value.length > 2))

const sides = computed(() =>
  SIDES.map((s) => ({ s, ...mon(s, idOf(s), slotBuild(s), mode.value === 'vs' && atSets(s)) })),
)

// Read backwards: which of the two was seen moving first, and each one's builds in the meta to weigh its points by.
const first = computed(() => (route.query.first === 'a' || route.query.first === 'b' ? route.query.first : null))
/** Which moved first, said; tapped again, unsaid. */
const setFirst = (s: Side) => replace({ first: first.value === s ? undefined : s })
/** What of a side is worked out (`awork`, `bwork`: `nat`, `pts`, both comma-separated, or `none`) unless said: of
 * yours nothing, its nature and points being known; of the opponent its points alone. */
const defaultWork = (s: Side): Unknowns => ({ nature: false, points: s === 'b' })
function workOf(s: Side): Unknowns {
  const v = route.query[`${s}work`]
  if (typeof v !== 'string') return defaultWork(s)
  const parts = v.split(',')
  return { nature: parts.includes('nat'), points: parts.includes('pts') }
}
/** Read backwards, with its nature or points worked out: its Speed from the slowest it could be to the fastest. */
function spanOf(s: Side): [number, number] | null {
  const id = idOf(s)
  const w = workOf(s)
  if (!id || !(w.nature || w.points)) return null
  const b = slotBuild(s)
  const at = (effect: NatureEffect, points: number) => buildSpeed(id, { ...b, effect, points })
  return [
    at(w.nature ? 'down' : b.effect, w.points ? 0 : b.points),
    at(w.nature ? 'up' : b.effect, w.points ? MAX_POINTS : b.points),
  ]
}
/** A side's readout's most common Speed: at its sets, theirs; else the meta's most common build's at its modifiers. */
function plateCommon(s: Side) {
  const x = sideOf(s)
  if (!x.id) return null
  if (x.sets) return x.speed
  const top = commonBuilds(x.id)[0]
  return top ? buildSpeed(x.id, { ...x.build, effect: top.effect, points: top.points }) : null
}
/** A side's readout's range: read backwards, what it could be at while worked out; else at its sets, theirs. */
const plateRange = (side: (typeof sides.value)[number]) => (mode.value === 'reverse' ? spanOf(side.s) : side.range)
/** The bands' Speed gauges' one scale: the faster of the two (the top of its range), whose gauge is then whole, the
 * other's just shorter (`StatPlate`). */
const plateScale = computed(() =>
  Math.max(1, ...sides.value.flatMap((x) => (x.id ? [plateRange(x)?.[1] ?? x.speed!] : []))),
)
const workQuery = (s: Side, w: Unknowns) => {
  const d = defaultWork(s)
  return {
    [`${s}work`]:
      w.points === d.points && w.nature === d.nature
        ? undefined
        : [w.nature && 'nat', w.points && 'pts'].filter(Boolean).join(',') || 'none',
  }
}
const setWork = (s: Side, w: Unknowns) => replace(workQuery(s, w))
/**
 * A goal picked over the solver's answer: what it works out of each side, at once. What yours needs puts the opponent
 * at its most common build, what it's set to then, as the damage solver's goals fill in what's now known.
 */
function applyGoal(g: SpeedGoal) {
  const w = SPEED_GOALS[g]
  const b = idOf('b')
  const top = w.b.nature || w.b.points ? null : commonBuilds(b)[0]
  void replace({
    ...workQuery('a', w.a),
    ...workQuery('b', w.b),
    ...(top && { ...buildQuery({ ...slotBuild('b'), effect: top.effect, points: top.points }, 'b'), bsets: undefined }),
  })
}
const reverseSides = computed(() =>
  sides.value.map((x) => ({
    s: x.s,
    id: x.id,
    name: x.name,
    build: x.build,
    work: workOf(x.s),
    builds: x.id ? speedBuilds(metaOf(x.id)?.speeds ?? []) : [],
  })),
)
const sideOf = (s: Side) => sides.value[SIDES.indexOf(s)]!

// Read backwards, on wide screens the two in short as bands stuck to the top, sliding in once the sides' panels' own
// bands are scrolled past, as the damage solver's (on phones the pair's bands stick of their own): each its Pokémon, its
// Speed and its build as chips (`SpeedSolverChips`), a tap bringing that part's control into view.
const solverDock = useTemplateRef<HTMLElement>('solverDock')
const dockPast = ref(false)
function checkDock() {
  const dock = solverDock.value
  if (!dock) return void (dockPast.value = false)
  const line = parseFloat(getComputedStyle(dock).top) + 0.5
  const head = document.querySelector('.reverse-sides .band')
  dockPast.value = !!head && head.getBoundingClientRect().bottom <= line
}
useEventListener(window, 'scroll', checkDock, { passive: true })
useEventListener(window, 'resize', checkDock)
watch([mode, () => sides.value.some((x) => x.id)], () => nextTick(checkDock))
/**
 * A part tapped on a side's band: its Pokémon, its picker (on phones, its panel, as the band's tap); else its control
 * brought into view under the bands and lit a moment, set rather than worked out if it was.
 */
async function solverPart(s: Side, part: SpeedPart) {
  if (part === 'pokemon') return phone.value ? tapBand(s) : editors[s]?.openPicker()
  const w = workOf(s)
  if ((part === 'nature' || part === 'points') && w[part]) await setWork(s, { ...w, [part]: false })
  if (phone.value) openKey.value = s
  await nextTick()
  const panel = document.getElementById(`compare-${s}`)
  const el = panel?.querySelector<HTMLElement>(`[data-part="${part}"]`) ?? panel
  if (!el) return
  const over = phone.value ? document.getElementById(`band-${s}`) : solverDock.value
  const bands = phone.value ? over : (over?.firstElementChild as HTMLElement | null)
  revealBelow(el, over && bands ? parseFloat(getComputedStyle(over).top) + bands.offsetHeight - 2 : 0)
  el.classList.remove('lit')
  void el.offsetWidth
  el.classList.add('lit')
  setTimeout(() => el.classList.remove('lit'), 900)
}

/**
 * Who moves first: the faster, or under Trick Room the slower; a tie when they're as fast. With either at its sets, the
 * shares of their matchups each moves first in, and who does in most of them (neither, at most half each).
 */
const verdict = computed(() => {
  const [a, b] = sides.value
  if (a!.speed === null || b!.speed === null) return null
  const shares = a!.sets || b!.sets ? odds(a!.spread, b!.spread, trickRoom.value) : null
  let lead: typeof a | null
  if (shares) lead = shares.first > 0.5 ? a! : shares.after > 0.5 ? b! : null
  else lead = a!.speed === b!.speed ? null : a!.speed > b!.speed !== trickRoom.value ? a! : b!
  let text: string
  if (!shares) text = lead ? t('compare.first', { name: lead.name! }) : t('compare.tie')
  else if (a!.sets && b!.sets)
    text = t(trickRoom.value ? 'compare.setsVsSetsTr' : 'compare.setsVsSets', {
      name: a!.name!,
      pct: percent(shares.first),
      other: b!.name!,
    })
  else if (a!.sets)
    text = t(trickRoom.value ? 'compare.vsSetsTr' : 'compare.vsSets', {
      name: b!.name!,
      pct: percent(shares.after),
      other: a!.name!,
    })
  else
    text = t(trickRoom.value ? 'compare.vsSetsTr' : 'compare.vsSets', {
      name: a!.name!,
      pct: percent(shares.first),
      other: b!.name!,
    })
  return lead ? { tie: false as const, first: lead.s, text, shares } : { tie: true as const, text, shares }
})
/** A side's Speed in short: at its sets, their range. */
const speedLabel = (m: Mon) =>
  !m.range ? m.speed : m.range[0] === m.range[1] ? m.range[0] : `${m.range[0]}–${m.range[1]}`

/** Both sides, once picked: the two head on (`SpeedDuel`). */
const duelPair = computed(() => {
  const [a, b] = sides.value.map((x) => (x.id ? { ...x, id: x.id, name: x.name!, speed: x.speed! } : null))
  return a && b ? { a, b } : null
})
/** The solver with the two as they are: one at its sets at its most common build there, its points worked out. */
const solverLink = computed(() => {
  const loc = modeLocation('reverse')
  const q: Record<string, string | undefined> = { ...(loc.query as Record<string, string | undefined>) }
  for (const x of sides.value) {
    if (!x.sets || !x.id) continue
    const top = commonBuilds(x.id)[0]
    if (top) Object.assign(q, buildQuery({ ...x.build, effect: top.effect, points: top.points }, x.s))
    q[`${x.s}sets`] = undefined
  }
  return { name: loc.name, params: { view: COMPARE_VIEWS.reverse }, query: q }
})

// Past a pair, each one's place in the move order, and the list in that order (those not picked yet last).
const picked = computed(() => entries.value.filter((e): e is Mon & { id: PokemonId; speed: number } => !!e.id))
const places = computed(() => movePlaces(picked.value, trickRoom.value))
const lineup = computed<LineupEntry[]>(() =>
  entries.value
    .map((e, i) => ({
      i,
      entry: {
        key: e.key,
        team: mode.value === 'vs' ? teamOf(e.key) : null,
        id: e.id,
        build: e.build,
        speed: e.speed,
        range: e.range,
        place: places.value.get(e.key) ?? null,
      },
    }))
    .sort((x, y) => (x.entry.place?.rank ?? 99) - (y.entry.place?.rank ?? 99) || x.i - y.i)
    .map((x) => x.entry),
)
/** Past a pair, the Speed map's lanes: yours then the opponents, or in speed order the order they move in. */
const laneMons = computed<LaneMon[]>(() => {
  const byKey = new Map(picked.value.map((e) => [e.key, e]))
  const keys =
    mode.value === 'order'
      ? lineup.value.map((e) => e.key)
      : [...picked.value]
          .sort((x, y) => (teamOf(x.key) === teamOf(y.key) ? 0 : teamOf(x.key) === 'yours' ? -1 : 1))
          .map((e) => e.key)
  return keys.flatMap((k) => {
    const e = byKey.get(k)
    return e ? [{ ...e, name: e.name!, team: mode.value === 'vs' ? teamOf(e.key) : null }] : []
  })
})
const team = (tm: 'yours' | 'opponent') =>
  picked.value.filter((e) => teamOf(e.key) === tm).map((e) => ({ ...e, name: e.name! }))

// The two of yours and the opponents tapped among the matchups, kept in the URL (`pair`, their keys).
const pair = computed(() => {
  const [y, o] = String(route.query.pair ?? '').split('.')
  return y && o && teamOf(y) === 'yours' && teamOf(o) === 'opponent' ? ([y, o] as const) : null
})
const setPair = (p: [string, string] | null) => replace({ pair: p ? p.join('.') : undefined })

// On phones, a pair is two bands one under the other, as the damage calc's sides, each with its Pokémon in short:
// tapping one opens its panel under it, tapping it again folds it, both folded leaving who moves first and what each
// takes to move first in view, under them; both can be open, and stay as left. Past a pair, the same with the bands
// one under the other, the one tapped opening under its band.
const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = ref(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onUnmounted(() => phoneQuery.removeEventListener('change', onPhone))
// Past a pair, the first slot with none picked starts open, to pick it there; a pair's tabs start as last left (folded
// at first), an empty one picking straight away when tapped.
const openKey = ref<string | null>(
  mode.value === 'vs' && stacked.value ? (SLOTS.find((s) => vsSlots.value.includes(s) && !idOf(s)) ?? null) : null,
)
// On phones, a pair's two panels apart, so both can be open, as the damage solver's: the one opened last is `openKey`,
// the other kept open (`alsoOpen`) until folded, nothing else folding it but clearing the page (`closeAll`). Which are
// open is remembered (`OPEN_STORE`), so a reload finds them as left.
const OPEN_STORE = 'sproutvgc.compare.open'
const FOLDED_STORE = 'sproutvgc.compare.folded'
function readKeys(key: string): Set<string> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return new Set(Array.isArray(v) ? v.filter((x): x is string => (SIDES as readonly unknown[]).includes(x)) : [])
  } catch {
    return new Set()
  }
}
function saveKeys(key: string, keys: Iterable<string>) {
  try {
    localStorage.setItem(key, JSON.stringify([...keys].filter((x) => (SIDES as readonly string[]).includes(x))))
  } catch {
    // Not remembered: they start folded next time.
  }
}
const alsoOpen = ref(readKeys(OPEN_STORE))
let folding = false
const isOpen = (key: string) => openKey.value === key || alsoOpen.value.has(key)
const isSide = (key: string | null): key is Side => !!key && (SIDES as readonly string[]).includes(key)
watch(
  openKey,
  (now, was) => {
    // The one open before stays open, but for a fold or a clearing.
    if (!folding && was && now !== was && isSide(was)) alsoOpen.value.add(was)
    if (now) alsoOpen.value.delete(now)
  },
  { flush: 'sync' },
)
watch([openKey, alsoOpen], () => saveKeys(OPEN_STORE, [...alsoOpen.value, ...(openKey.value ? [openKey.value] : [])]), {
  deep: true,
})
/** Every panel folded: the page cleared. */
function closeAll() {
  folding = true
  alsoOpen.value.clear()
  openKey.value = null
  folding = false
}
/** One panel folded alone, the other left as it is. */
function foldOne(key: string) {
  if (alsoOpen.value.delete(key)) return
  if (openKey.value !== key) return
  folding = true
  openKey.value = null
  folding = false
}
// One with none picked goes straight to picking it, its panel opening once it's picked (`pick`): in a pair's tabs on
// phones, from its band alone (the picking screen needs no panel under it); in the list, from its editor.
const editors: Record<string, InstanceType<typeof SpeedEditor> | undefined> = {}
const editorRef = (key: string) => (el: unknown) => {
  editors[key] = (el as InstanceType<typeof SpeedEditor> | null) ?? undefined
}
/**
 * A band tapped: with none picked, its picker; else its panel brought into view, opened first if folded. In its place,
 * its panel open right under it, it folds it instead (as its arrow always does).
 */
function tapBand(key: string) {
  if (!entryOf(key)?.id) {
    if (stacked.value) openKey.value = key
    return void nextTick(() => editors[key]?.openPicker())
  }
  const panel = document.getElementById(stacked.value ? `editor-${key}` : `compare-${key}`)
  if (isOpen(key) && underBand(document.getElementById(`band-${key}`), panel)) return foldBand(key)
  openKey.value = key
  void nextTick(revealOpen)
}
/** A band's arrow: its panel folded, or opened and brought into view. */
function foldBand(key: string) {
  if (isOpen(key)) return foldOne(key)
  openKey.value = key
  if (openKey.value) void nextTick(revealOpen)
}

/** A Pokémon's builds in the meta, by nature effect and points (what Speed cares about), the most common first. */
function commonBuilds(id: PokemonId | null) {
  return id ? common(speedBuilds(metaOf(id)?.speeds ?? [])) : []
}
/** A Pokémon's build when picked: the meta's most common, else the fastest; the modifiers it had stay. */
function pickedBuild(id: PokemonId, was: SpeedBuild): SpeedBuild {
  const top = commonBuilds(id)[0]
  return { ...was, effect: top?.effect ?? 'up', points: top?.points ?? MAX_POINTS }
}

const listIndex = (key: string) => Number(key.slice(1))
const setList = (next: readonly ListEntry[]) => replace({ list: listQuery(next) })

// Its nature or points set, one at its sets is at that build instead; its modifiers set, it stays at them.
/** A build changed; read backwards, with what's worked out then (`w`), set in the same change. */
function setBuild(key: string, b: Partial<SpeedBuild>, w?: Unknowns) {
  const e = entryOf(key)
  if (!e) return
  if (mode.value === 'order')
    setList(list.value.map((x, i) => (i === listIndex(key) ? { ...x, build: { ...x.build, ...b } } : x)))
  else
    replace({
      ...(b.toggles && sharedToggles(key as Slot, b.toggles)),
      ...buildQuery({ ...e.build, ...b }, key),
      ...(('effect' in b || 'points' in b) && { [`${key}sets`]: undefined }),
      ...(w && workQuery(key as Side, w)),
    })
}
/** A build from the solver's answer used: set, so no longer worked out. */
async function useBuild(s: Side, b: { effect: NatureEffect; points: number }) {
  await setWork(s, { nature: false, points: false })
  setBuild(s, b)
}
/**
 * Against the opponents, what a slot's modifiers set does to its teammate's (its build as the URL then keeps it):
 * Tailwind is its whole side's, set or cleared for both. In speed order, each one's modifiers are its own.
 */
function sharedToggles(key: Slot, next: readonly BuildToggle[]) {
  return Object.assign(
    {},
    ...teamSlots(key)
      .filter((mate) => mate !== key && !!idOf(mate))
      .map((mate) => {
        const b = slotBuild(mate)
        return b.toggles.includes('tailwind') === next.includes('tailwind')
          ? {}
          : buildQuery({ ...b, toggles: toggled(b.toggles, 'tailwind') }, mate)
      }),
  ) as Record<string, string | undefined>
}
/** One at its sets, or at one build (the one it had: its sets' most common, from when it was picked). */
const setSets = (key: string, on: boolean) => replace({ [`${key}sets`]: on ? '1' : undefined })
/** Whether a slot starts at its sets when picked: an opponent, when the meta has its sets. */
const startsAtSets = (key: string, id: PokemonId) =>
  teamOf(key) === 'opponent' && commonBuilds(id).length ? '1' : undefined
function pick(key: string, id: PokemonId, given?: SpeedBuild) {
  const e = entryOf(key)
  if (!e) return
  if (phone.value || stacked.value) openKey.value = key
  const build = given ?? pickedBuild(id, e.build)
  const done =
    mode.value === 'order'
      ? setList(list.value.map((x, i) => (i === listIndex(key) ? { id, build } : x)))
      : replace({ [key]: id, ...buildQuery(build, key), [`${key}sets`]: given ? undefined : startsAtSets(key, id) })
  if (stacked.value) void toListTop(done)
  else void afterPick(done, revealOpen)
  // Its picking on to its Speed, from the editor the page then has (on phones its panel's, made as it opens).
  if (!given) void toSpeed(done, key)
}
/** A slot's keys in the URL, each as `from`'s (none when it's empty). */
const moveSlot = (to: Slot, from: Slot | null) =>
  Object.fromEntries(
    BUILD_KEYS.map((k) => {
      const v = from && route.query[`${from}${k}`]
      return [`${to}${k}`, typeof v === 'string' ? v : undefined]
    }),
  )
// One of a team cleared, those after it move up a slot.
function clear(key: string) {
  foldOne(key)
  if (mode.value === 'order') return setList(list.value.filter((_, i) => i !== listIndex(key)))
  const slots = teamSlots(key)
  const q = Object.assign(
    {},
    ...slots.slice(slots.indexOf(key as Slot)).map((s, i, rest) => {
      const next = rest[i + 1]
      return moveSlot(s, next && idOf(next) ? next : null)
    }),
  ) as Record<string, string | undefined>
  replace({ ...q, pair: undefined, first: undefined })
}
/** Every one of the teams cleared, with their builds (and the two tapped among the matchups); the rest stays. */
function clearTeams() {
  closeAll()
  folded.value = new Set()
  replace({ ...Object.assign({}, ...SLOTS.map((s) => moveSlot(s, null))), pair: undefined, first: undefined })
}
/** The speed order's list emptied: asked first past a few, as it can take a while to make. */
async function clearList() {
  if (
    list.value.length > 4 &&
    !(await confirmDialog({
      message: t('compare.clearListConfirm', { n: list.value.length }),
      confirm: t('compare.clearList'),
      danger: true,
    }))
  )
    return
  closeAll()
  setList([])
}
function swap() {
  const [yours, theirs] = SIDES.map(slotsOf)
  replace({
    ...Object.assign({}, ...yours!.flatMap((s, i) => [moveSlot(s, theirs![i]!), moveSlot(theirs![i]!, s)])),
    pair: undefined,
    first: first.value ? other(first.value) : undefined,
  })
  openKey.value = null
}
/** The slot one moved to a team goes in: its first when empty, else its next. */
const freeSlot = (s: Side) => (idOf(s) ? nextSlot(s) : s)
/** Yours against the opponents, its menu's item moving one to the other team: where that team has room and hasn't its
 * species. */
function moveLabel(key: string) {
  if (mode.value !== 'vs') return undefined
  const to = other(teamOf(key) === 'yours' ? 'a' : 'b')
  const id = idOf(key as Slot)
  if (!id || !freeSlot(to) || slotsOf(to).some((s) => idOf(s) && speciesOf(idOf(s)!) === speciesOf(id)))
    return undefined
  return t(to === 'b' ? 'compare.moveToOpponents' : 'compare.moveToYours')
}
/** One moved to the other team, at its build (or sets), as its last; those after it on its own team move up. */
function moveToOther(key: string) {
  const to = freeSlot(other(teamOf(key) === 'yours' ? 'a' : 'b'))
  if (!to) return
  foldOne(key)
  const slots = teamSlots(key)
  const q = Object.assign(
    {},
    ...slots.slice(slots.indexOf(key as Slot)).map((s, i, rest) => {
      const next = rest[i + 1]
      return moveSlot(s, next && idOf(next) ? next : null)
    }),
  ) as Record<string, string | undefined>
  replace({ ...q, ...moveSlot(to, key as Slot), pair: undefined, first: undefined })
  openKey.value = null
}
/** The slot a team's next goes in: its first empty one after its first. */
const nextSlot = (s: Side) => slotsOf(s).find((x, i) => i > 0 && !idOf(x)) ?? null
/** Another of a team, picked (only then does the page show the list): its panel opens, and its picking goes on to its
 * Speed, to set its build (one of the reader's teams' Pokémon comes at its build there). */
function addSecond(s: Side, id: PokemonId, given?: SpeedBuild) {
  const key = nextSlot(s)
  if (!key) return
  openKey.value = key
  const done = replace({
    [key]: id,
    ...buildQuery(given ?? pickedBuild(id, slotBuild(key)), key),
    [`${key}sets`]: given ? undefined : startsAtSets(key, id),
  })
  void toListTop(done)
  if (!given) void toSpeed(done, key)
}
/** Once what was picked is on the page, its editor's picking at its Speed. */
async function toSpeed(picked: Promise<unknown>, key: string) {
  await picked
  await nextTick()
  editors[key]?.openPicker('speed')
}
// Wider, a side's panel folds to its Pokémon in short (from its band's arrow), and opens again from it; a side with
// none picked is always open.
const folded = ref(readKeys(FOLDED_STORE) as Set<Side>)
watch(folded, (f) => saveKeys(FOLDED_STORE, f), { deep: true })
const isFolded = (s: Side) => !phone.value && folded.value.has(s) && !!idOf(s)
function toggleFold(s: Side) {
  if (folded.value.has(s)) folded.value.delete(s)
  else folded.value.add(s)
}
/** Its readout tapped: its picker opened, its panel unfolded first if it was folded (its editor not there then). */
async function openPick(s: Side) {
  if (isFolded(s)) toggleFold(s)
  await nextTick()
  editors[s]?.openPicker()
}
// In the list, the bands move to the order they move in: on phones, once one's picked, the page goes to the list's top,
// its first in view at the top of the screen.
const lineupEl = useTemplateRef<InstanceType<typeof SpeedLineup>>('lineupEl')
/**
 * On phones, once one's picked in the list, the page at the list's top, its first at the top of the screen: after the
 * URL has it and the list is drawn, and the picking dialog has closed (the page under it kept from scrolling until then).
 */
const toListTop = (picked: Promise<unknown>) => afterPick(picked, () => phone.value && toTopOf(lineupEl.value?.root))
/** `then`, once what was picked is on the page: the URL has it, it's drawn, and the picking dialog has closed. */
async function afterPick(picked: Promise<unknown>, then: () => void) {
  await picked
  await nextTick()
  setTimeout(then)
}
/**
 * The open one's panel brought into view under what's stuck over it: in the list, right under its band (and the ones
 * piled over it); on phones' pair, right under its band (and yours', over the opponent's).
 */
function revealOpen() {
  if (stacked.value) return lineupEl.value?.revealOpen()
  const key = phone.value ? openKey.value : null
  const band = key && document.getElementById(`band-${key}`)
  if (!band) return
  revealBelow(document.getElementById(`compare-${key}`), parseFloat(getComputedStyle(band).top) + band.offsetHeight - 2)
}
/** What an empty one picks: in the list, whose it is, as there's no team band over it. */
const pickLabel = (team: 'yours' | 'opponent' | null) =>
  t(team === 'yours' ? 'compare.pickYours' : team === 'opponent' ? 'compare.pickOpponent' : 'compare.pick')
// Each team offers another from the start, once its first is picked, until it has six.
const canAdd = (s: Side) => !!idOf(s)
const teamFull = (s: Side) => !nextSlot(s)
/** The Pokémon on a slot's team but it, which it can't be (a team has one of each species); none in speed order. */
const takenFor = (key: string) =>
  mode.value === 'vs' ? SLOTS.filter((s) => s !== key && teamOf(s) === teamOf(key)).flatMap((s) => idOf(s) ?? []) : []

// In speed order, one added at the end of the list (at its common build), the field emptied for the next; past the
// most it takes, a message saying so in its place, until one goes.
const full = computed(() => list.value.length >= LIST_MAX)
const limitShown = ref(false)
watch(full, (f) => !f && (limitShown.value = false))
function add(id: PokemonId, given?: SpeedBuild) {
  if (full.value) return void (limitShown.value = true)
  const key = `p${list.value.length}`
  openKey.value = key
  const done = setList([
    ...list.value,
    { id, build: given ?? pickedBuild(id, { effect: 'up', points: MAX_POINTS, toggles: [], stage: 0 }) },
  ])
  void toListTop(done)
  if (!given) void toSpeed(done, key)
}
const adderStep = ref<'pokemon' | 'speed' | null>(null)
const adderButton = useTemplateRef<InstanceType<typeof PickField>>('adderButton')

// Another view: its page, the URL carried over. Switching to the speed order with its list empty brings the Pokémon
// compared over, to go on from them.
/** A view's page, carrying the rest of the URL (and, into speed order with no list yet, the picks as its list). */
function modeLocation(m: Mode) {
  const carried =
    m === 'order' && !list.value.length
      ? listQuery(picked.value.map((e) => ({ id: e.id, build: e.build })))
      : route.query.list
  return {
    name: 'speedCompare',
    params: compareParams(m),
    query: { ...route.query, list: typeof carried === 'string' ? carried : undefined },
  }
}
function setMode(m: Mode) {
  if (m === mode.value) return
  openKey.value = null
  void router.push(modeLocation(m))
}
/** The views as folder tabs, each a link to its page. */
const modeTabs = computed(() =>
  MODES.map((m) => ({
    value: m,
    label: t(phone.value && m !== 'order' ? `compare.mode.${m}Short` : `compare.mode.${m}`),
    href: router.resolve(modeLocation(m)).href,
  })),
)

/**
 * The speed tiers as they were left, with one of yours as yours (`ladderMine`) and the opponents found on the ladder
 * (what was picked there before giving way to them), and Trick Room as here.
 */
const ladderMine = ref<Slot>('a')
const ladderLink = computed(() => {
  const q = { ...lastTiersQuery.value }
  for (const k of TIERS_PICKS) delete q[k]
  // Read backwards, the two alone: yours and the opponent.
  const solver = mode.value === 'reverse'
  const mineId = !solver && idOf(ladderMine.value) ? ladderMine.value : 'a'
  const me = idOf(mineId)
  const found = (solver ? (['b'] as Slot[]) : slotsOf('b')).flatMap((s) => idOf(s) ?? [])
  const b = slotBuild(mineId)
  return {
    name: 'speedTiers',
    query: {
      ...(q as Record<string, string>),
      ...(me && {
        mine: me,
        mynat: b.effect,
        mypts: String(b.points),
        mymods: b.toggles.length ? b.toggles.join(',') : undefined,
        // The speed tiers have fewer stages: one beyond them is left out.
        mystage: [-1, 1, 2].includes(b.stage) ? String(b.stage) : undefined,
      }),
      find: found.length ? found.join(',') : undefined,
      trickroom: trickRoom.value ? '1' : undefined,
    },
  }
})
// With more than one of yours, the link is a menu choosing which goes there as yours (the opponents all go, found).
// Closed by a press outside it, or Escape.
const ladderChoices = computed(() => {
  const slots = slotsOf('a').filter((x) => !!idOf(x))
  return slots.length > 1 ? [{ side: 'a' as const, slots }] : []
})
const ladderOpen = ref(false)
const ladderMenu = useTemplateRef<HTMLElement>('ladderMenu')
function onLadderPointer(e: PointerEvent) {
  if (!ladderMenu.value?.contains(e.target as Node)) ladderOpen.value = false
}
const onLadderKey = (e: KeyboardEvent) => e.key === 'Escape' && (ladderOpen.value = false)
/** The menu over its button rather than under it: too little room under it, and more over it. */
const ladderUp = ref(false)
function placeLadder() {
  const pop = ladderMenu.value?.querySelector<HTMLElement>('.ladder-pop')
  const anchor = pop?.offsetParent?.getBoundingClientRect()
  if (!pop || !anchor) return
  const below = window.innerHeight - anchor.bottom
  ladderUp.value = below < pop.offsetHeight + 6 && anchor.top > below
}
watch(ladderOpen, (on) => {
  if (on) {
    ladderUp.value = false
    void nextTick(placeLadder)
    document.addEventListener('pointerdown', onLadderPointer)
    document.addEventListener('keydown', onLadderKey)
  } else {
    document.removeEventListener('pointerdown', onLadderPointer)
    document.removeEventListener('keydown', onLadderKey)
  }
})
onUnmounted(() => (ladderOpen.value = false))

/** Who moves first, drawn over the two from tablets up, under them on phones. */
const [DefineVerdict, Verdict] = createReusableTemplate()
const [DefineDuel, Duel] = createReusableTemplate<{ reverse: boolean }>()

const anyPicked = computed(() => !!sideOf('a').id || !!sideOf('b').id)

// The page's tours, each walked through on an example (`useTour`'s `example`), the page set up step by step through its
// URL as the reader would: two of the most used at their most common Speed builds, the opponent moving first at its
// (`speedExample`). The comparison's on its pair, at the opponent's sets: the two picked, yours' build, the opponent at
// its sets, who moves first and what yours needs, then what applies to every one, more a side and the ladder. The
// solver's: the two, what's worked out, the opponent seen moving first, and what fits; then, said rather than walked
// through, yours worked out instead (the same answer, read the same way). The reader's view and URL put back once the
// tour ends; meanwhile nothing of it remembered as the page last left (`kept`).
const example = ref<SpeedExample | null>(null)
function enterExample() {
  const ex = speedExample(data.value)
  if (!ex) return false
  kept ??= { mode: mode.value, query: { ...route.query } }
  example.value = ex
  return true
}
/** One of a tour's steps on the page, through its URL: the two (or none yet) on a view, the opponent at its sets or at
 * its build, and which moved first. */
async function stageExample(o: { view: CompareMode; sides: boolean; sets?: boolean; first?: Side }) {
  const ex = example.value
  if (!ex) return
  const q: Record<string, string | undefined> = { meta: kept?.query.meta as string | undefined }
  if (o.sides) {
    Object.assign(q, {
      a: ex.a.id,
      anat: ex.a.effect,
      apts: String(ex.a.points),
      b: ex.b.id,
      ...(o.sets ? { bsets: '1' } : { bnat: ex.b.effect, bpts: String(ex.b.points) }),
      first: o.first,
    })
  }
  openKey.value = null
  await router.replace({ name: 'speedCompare', params: compareParams(o.view), query: q })
}
async function leaveExample() {
  const k = kept
  kept = null
  example.value = null
  if (k) await router.replace({ name: 'speedCompare', params: compareParams(k.mode), query: k.query })
  window.scrollTo({ top: 0 })
}
const exName = (k: Side) => {
  const id = example.value?.[k].id
  return id ? refName(pokemon(id)) : ''
}
const exParams = () => {
  const ex = example.value
  return {
    a: exName('a'),
    b: exName('b'),
    pts: ex?.a.points ?? 0,
    aspeed: ex?.a.speed ?? 0,
    bspeed: ex?.b.speed ?? 0,
  }
}
// Its first visit's, unless it came with Pokémon of its own to read.
const cameWith = !!route.query.a || !!route.query.b
const { start: startCompareTour } = useTour(
  'compare',
  () => {
    const params = exParams()
    const stage = (sides: boolean) => () => stageExample({ view: 'vs', sides, sets: true })
    return [
      { title: 'tour.compare.introTitle', text: 'tour.compare.intro', stage: stage(false) },
      { title: 'tour.speedTitle', text: 'tour.speed' },
      { el: '.folder-tabs', title: 'tour.compare.viewsTitle', text: 'tour.compare.views', side: 'bottom' },
      { el: ['.sides', '.duel'], title: 'tour.compare.pickTitle', text: 'tour.compare.pick', side: 'bottom' },
      {
        el: ['#compare-a', '#band-a'],
        title: 'tour.compare.yoursTitle',
        text: phone.value ? 'tour.compare.yoursPhone' : 'tour.compare.yours',
        params,
        side: phone.value ? 'bottom' : 'right',
        stage: stage(true),
      },
      {
        el: ['#compare-b', '#band-b'],
        title: 'tour.compare.opponentTitle',
        text: 'tour.compare.opponent',
        params,
        side: phone.value ? 'bottom' : 'left',
      },
      { el: '.verdict', title: 'tour.compare.verdictTitle', text: 'tour.compare.verdict', params, side: 'bottom' },
      {
        el: '.head-on',
        title: 'tour.compare.needsTitle',
        text: 'tour.compare.needs',
        params,
        side: 'top',
      },
      { el: '.toolbar', title: 'tour.compare.toolbarTitle', text: 'tour.compare.toolbar', side: 'bottom' },
      { el: ['.col-add', '.side-adds'], title: 'tour.compare.secondTitle', text: 'tour.compare.second', side: 'top' },
      { el: '.to-ladder', title: 'tour.compare.ladderTitle', text: 'tour.compare.ladder', side: 'top' },
      { el: '.head-tour', title: 'tour.againTitle', text: 'tour.again', side: 'bottom' },
    ]
  },
  // The solver has a tour of its own.
  () => mode.value !== 'reverse' && !!data.value && !cameWith,
  { enter: enterExample, leave: () => void leaveExample() },
)
const { start: startSolverTour } = useTour(
  'speedSolver',
  () => {
    const params = exParams()
    const stage = (sides: boolean, first?: Side) => () => stageExample({ view: 'reverse', sides, first })
    return [
      {
        title: 'tour.speedSolver.introTitle',
        text: 'tour.speedSolver.intro',
        stage: stage(false),
      },
      {
        el: ['.reverse-sides', '.duel'],
        title: 'tour.speedSolver.pickTitle',
        text: 'tour.speedSolver.pick',
        side: 'bottom',
      },
      {
        el: ['.reverse-sides', '.duel'],
        title: 'tour.speedSolver.sidesTitle',
        text: 'tour.speedSolver.sides',
        params,
        side: 'bottom',
        stage: stage(true),
      },
      {
        el: ['#compare-b [data-part="points"]', '.duel'],
        title: 'tour.speedSolver.workTitle',
        text: 'tour.speedSolver.work',
        side: 'bottom',
      },
      {
        el: ['.reverse .step-order', '.reverse'],
        title: 'tour.speedSolver.firstTitle',
        text: 'tour.speedSolver.first',
        params,
        side: 'top',
        stage: stage(true, 'b'),
      },
      {
        el: ['.reverse .goal', '.reverse .step-goal'],
        title: 'tour.speedSolver.goalTitle',
        text: 'tour.speedSolver.goal',
        side: 'top',
      },
      {
        el: ['.reverse .map', '.reverse .answer'],
        title: 'tour.speedSolver.linesTitle',
        text: 'tour.speedSolver.lines',
        params,
        side: 'top',
      },
      {
        el: ['.reverse .pairs', '.reverse'],
        title: 'tour.speedSolver.tableTitle',
        text: 'tour.speedSolver.table',
        side: 'top',
      },
      // Yours worked out instead, said rather than walked through: the same answer, read the same way.
      {
        el: ['.reverse .goal', '.reverse .step-goal'],
        title: 'tour.speedSolver.yoursTitle',
        text: 'tour.speedSolver.yours',
        side: 'top',
      },
      { el: '.head-tour', title: 'tour.againTitle', text: 'tour.again', side: 'bottom' },
    ]
  },
  () => mode.value === 'reverse' && !!data.value && !route.query.first,
  { enter: enterExample, leave: () => void leaveExample() },
)
const startTour = () => (mode.value === 'reverse' ? startSolverTour() : startCompareTour())
// Everything back as the page comes with nothing set, as the speed tiers' Reset all: its whole query cleared (the
// Pokémon, their builds, Trick Room), the view, a page of its own, staying.
// The data shown (`?meta=`) isn't the page's to reset: it's the reader's choice on every page.
const allChanged = computed(() => Object.keys(withoutMeta(route.query)).length > 0)
function resetAll() {
  closeAll()
  folded.value = new Set()
  void router.replace({ query: {} })
}
</script>

<template>
  <div class="compare-page">
    <!-- Reset all, on the row of the way back to the speed tiers (the app's frame has a place for it there). -->
    <Teleport to="#back-actions-speedCompare" defer>
      <button v-if="allChanged" type="button" class="btn inverted" @click="resetAll">
        <RotateCcw :size="16" aria-hidden="true" />{{ t('speed.resetAll') }}
      </button>
    </Teleport>
    <!-- The setups the page was left at lately, folded away. -->
    <PageHistory v-if="RECENT_ON" />
    <!-- The heading on the page, no panel, as the damage calc's: the title and its star (saving the Pokémon and their
         builds to the favorites), the way to take the tour again, the page's guide to reading it, and at the row's end
         the data the common builds come from (a button opening what it is, to pick another; on phones, its icon
         alone). -->
    <section class="page-head">
      <div class="head">
        <h1>{{ t('title.speedCompare') }}<SetupStar /></h1>
        <TourToggle class="head-tour" @start="startTour" />
        <MetaDialog v-if="metaSpeeds" class="head-meta" />
      </div>
    </section>

    <!-- The view: folder tabs on the toolbar under them, the one shown joined to it. -->
    <FolderTabs
      :model-value="mode"
      :label="t('compare.mode')"
      :options="modeTabs"
      @update:model-value="(m: Mode) => setMode(m)"
    />
    <!-- What applies to every one shown: Trick Room, turning over everything under it; yours against the opponents,
         once there's one picked, swapping the teams; and at the row's end, clearing them (the teams, or the list in
         speed order; on phones, its icon alone). There from the start, so nothing under it moves on the first pick. -->
    <div class="panel toolbar">
      <!-- Trick Room and the swap, one outlined block of cells, as the speed tiers' options. -->
      <div class="options">
        <button
          v-tip="canHover && t('compare.trickroomTip')"
          type="button"
          class="btn switch tr-switch"
          :class="{ on: trickRoom }"
          :aria-pressed="trickRoom"
          @click="toggleTrickRoom"
        >
          <FlatIcon name="model-cube-space" :size="16" />{{ t('speed.mod.trickroom') }}
        </button>
        <template v-if="mode !== 'order' && anyPicked">
          <button type="button" class="btn" @click="swap">
            <ArrowLeftRight :size="16" aria-hidden="true" />{{ t('compare.swap') }}
          </button>
        </template>
      </div>
      <button
        v-if="mode === 'order'"
        type="button"
        class="btn inverted clear-all"
        :aria-label="t('compare.clearList')"
        :disabled="!list.length"
        @click="clearList"
      >
        <Trash2 :size="16" aria-hidden="true" /><span class="clear-label">{{ t('compare.clearList') }}</span>
      </button>
      <button
        v-else-if="mode !== 'reverse'"
        type="button"
        class="btn inverted clear-all"
        :aria-label="t('compare.clearTeams')"
        :disabled="!anyPicked"
        @click="clearTeams"
      >
        <Trash2 :size="16" aria-hidden="true" /><span class="clear-label">{{ t('compare.clearTeams') }}</span>
      </button>
    </div>

    <!-- On phones, the two as bands, each opening its panel under it, as in a pair; read backwards too (`reverse`),
         where what's worked out makes its band's Speed the range it allows. -->
    <DefineDuel v-slot="{ reverse }">
      <div class="duel">
        <template v-for="side in sides" :key="side.s">
          <div
            :id="`band-${side.s}`"
            class="side-band"
            :class="{ open: isOpen(side.s) && !!side.id, theirs: side.s === 'b' }"
          >
            <!-- Read backwards, as the damage solver's: its icon, its Speed and its build as chips, each a tap bringing
                 its control into view. -->
            <SpeedSolverChips
              v-if="reverse && side.id"
              :id="side.id"
              :build="side.build"
              :speed="side.speed!"
              :range="plateRange(side)"
              :work="workOf(side.s)"
              compact
              class="band-chips"
              @part="solverPart(side.s, $event)"
            />
            <button
              v-else
              type="button"
              class="band-main"
              :aria-controls="`compare-${side.s}`"
              @click="tapBand(side.s)"
            >
              <span class="visually-hidden">{{ side.s === 'a' ? t('speed.yours') : t('compare.opponent') }}</span>
              <BuildSummary
                v-if="side.id"
                :id="side.id"
                :speed="side.speed!"
                :build="side.build"
                :range="reverse ? spanOf(side.s) : side.range"
                :sets-said="reverse"
                class="band-summary"
              />
              <span v-else class="band-empty"
                ><Plus :size="16" aria-hidden="true" />{{
                  t(side.s === 'a' ? 'compare.pickYours' : 'compare.pickOpponent')
                }}</span
              ></button
            ><button
              v-if="side.id"
              type="button"
              class="band-fold"
              :aria-expanded="isOpen(side.s)"
              :aria-controls="`compare-${side.s}`"
              :aria-label="t(isOpen(side.s) ? 'band.fold' : 'band.unfold')"
              @click="foldBand(side.s)"
            >
              <ChevronDown :size="16" class="band-chevron" aria-hidden="true" />
            </button>
          </div>
          <section
            v-show="isOpen(side.s) && !!side.id"
            :id="`compare-${side.s}`"
            class="panel side band-panel"
            :class="{ opponent: side.s === 'b' }"
          >
            <SpeedEditor
              :ref="editorRef(side.s)"
              :id="side.id"
              :build="side.build"
              :speed="side.speed"
              :stat="side.stat"
              :common="commonBuilds(side.id)"
              :source="speedSource(side.id)"
              :title="side.s === 'a' ? t('speed.yours') : t('compare.opponent')"
              :tone="side.s === 'a' ? 'yours' : 'opponent'"
              :taken="takenFor(side.s)"
              :at-sets="reverse ? undefined : side.sets"
              :range="plateRange(side)"
              :work="reverse ? workOf(side.s) : undefined"
              @sets="(on: boolean) => setSets(side.s, on)"
              @work="(w: Unknowns) => setWork(side.s, w)"
              @pick="(id: PokemonId, b?: SpeedBuild) => pick(side.s, id, b)"
              @build="(b: Partial<SpeedBuild>, w?: Unknowns) => setBuild(side.s, b, w)"
              @clear="clear(side.s)"
              :move-label="reverse ? undefined : moveLabel(side.s)"
              @move="moveToOther(side.s)"
            />
          </section>
        </template>
      </div>
    </DefineDuel>

    <!-- Past a pair, and in speed order: one under the other, in the order they move. -->
    <template v-if="stacked">
      <SpeedLineup ref="lineupEl" :entries="lineup" :open-key="openKey" @tap="tapBand" @fold="foldBand">
        <template #editor="{ entry }">
          <SpeedEditor
            :ref="editorRef(entry.key)"
            :id="entry.id"
            :build="entry.build"
            :speed="entry.speed"
            :stat="entryOf(entry.key)?.stat ?? null"
            :common="commonBuilds(entry.id)"
            :source="speedSource(entry.id)"
            :title="entry.team === 'opponent' ? t('compare.opponent') : t('speed.yours')"
            :tone="entry.team ?? undefined"
            :taken="takenFor(entry.key)"
            :placeholder="pickLabel(entry.team)"
            :at-sets="mode === 'vs' ? !!entryOf(entry.key)?.sets : undefined"
            :range="entry.range"
            @sets="(on: boolean) => setSets(entry.key, on)"
            @pick="(id: PokemonId, b?: SpeedBuild) => pick(entry.key, id, b)"
            @build="(b: Partial<SpeedBuild>) => setBuild(entry.key, b)"
            @clear="clear(entry.key)"
            :move-label="moveLabel(entry.key)"
            @move="moveToOther(entry.key)"
          />
        </template>
        <!-- Yours against the opponents: a slot adding a second to each team that has room for one, greyed out until
             its first is picked. -->
        <template v-if="mode === 'vs'" #after>
          <template v-for="s in SIDES" :key="s">
            <SpeedAddSecond
              v-if="!teamFull(s)"
              class="row-add"
              :team="teamOf(s)"
              :label="t(s === 'a' ? 'compare.addYours' : 'compare.addOpponent')"
              :disabled="!canAdd(s)"
              :taken="takenFor(nextSlot(s) ?? s)"
              @pick="(id: PokemonId, b?: SpeedBuild) => addSecond(s, id, b)"
            />
          </template>
        </template>
      </SpeedLineup>

      <!-- In speed order, one more added at the end; past the most it takes, a message saying so. -->
      <div v-if="mode === 'order'" class="panel adder">
        <p v-if="!list.length" class="muted small adder-empty">{{ t('compare.emptyOrder') }}</p>
        <div class="adder-row">
          <PickField
            v-if="!full"
            ref="adderButton"
            :id="null"
            :placeholder="t('compare.add')"
            class="picker"
            @click="adderStep = 'pokemon'"
          />
          <button
            v-else
            type="button"
            class="btn adder-full"
            :aria-describedby="limitShown ? 'compare-limit' : undefined"
            @click="limitShown = true"
          >
            <Plus :size="16" aria-hidden="true" />{{ t('compare.add') }}
          </button>
          <span class="muted small count">{{ list.length }}/{{ LIST_MAX }}</span>
        </div>
        <SpeedPickDrawer
          v-model:step="adderStep"
          :id="null"
          :anchor="adderButton?.$el"
          @pick="(id: PokemonId) => add(id)"
          @team="(id: PokemonId, b: SpeedBuild) => add(id, b)"
        />
        <p v-if="limitShown" id="compare-limit" class="limit" role="alert">{{ t('compare.limit', { n: LIST_MAX }) }}</p>
      </div>

      <!-- Past a pair, every one on one Speed axis, a lane each. -->
      <section v-if="stacked && laneMons.length > 1" class="panel lanes-panel">
        <SpeedLanes :mons="laneMons" :trick-room="trickRoom" :lit="mode === 'vs' ? pair : null" />
      </section>
      <!-- Yours against the opponents: how each does against each, and any two alone. -->
      <SpeedMatchups
        v-if="mode === 'vs' && team('yours').length && team('opponent').length"
        :yours="team('yours')"
        :opponents="team('opponent')"
        :trick-room="trickRoom"
        :pair="pair"
        @pair="setPair"
      />
    </template>

    <!-- Read backwards: the two with their modifiers and what's given of them (what's worked out has no control), and
         under them which one moves first, and what they could have; a floating button down to it while it's below. -->
    <template v-else-if="mode === 'reverse'">
      <Duel v-if="phone" :reverse="true" />
      <div
        v-if="!phone && sides.some((x) => x.id)"
        ref="solverDock"
        class="solver-dock"
        :class="{ shown: dockPast }"
        :inert="!dockPast"
      >
        <div class="dock-bands" data-top-bar role="group" :aria-label="t('calc.bands.label')">
          <div v-for="side in sides" :key="side.s" class="dock-band" :class="[`dock-${side.s}`, { empty: !side.id }]">
            <SpeedSolverChips
              v-if="side.id"
              :id="side.id"
              :build="side.build"
              :speed="side.speed!"
              :range="spanOf(side.s)"
              :work="workOf(side.s)"
              @part="solverPart(side.s, $event)"
            />
            <button v-else type="button" class="dock-pick" @click="solverPart(side.s, 'pokemon')">
              <Plus :size="16" aria-hidden="true" />{{
                t(side.s === 'a' ? 'compare.pickYours' : 'compare.pickOpponent')
              }}
            </button>
          </div>
        </div>
      </div>
      <div v-if="!phone" class="reverse-sides">
        <section
          v-for="side in sides"
          :id="`compare-${side.s}`"
          :key="side.s"
          class="panel banded side"
          :class="{ opponent: side.s === 'b' }"
        >
          <div class="band" :class="{ 'plate-band': side.id }">
            <!-- Its readout, the way to change or clear its Pokémon: a tap opening its picker. -->
            <button
              v-if="side.id"
              type="button"
              class="plate-open"
              :aria-label="`${side.name}. ${t('calc.bands.pokemon')}`"
              @click="editors[side.s]?.openPicker()"
            >
              <StatPlate
                editable
                sprite
                :types="POKEMON[side.id].types"
                :id="side.id"
                :label="side.s === 'a' ? t('speed.yours') : t('compare.opponent')"
                :speed="side.speed!"
                :range="spanOf(side.s)"
                :scale="plateScale"
                :common="plateCommon(side.s)"
                :opponent="side.s === 'b'"
              />
            </button>
            <span v-else>{{ side.s === 'a' ? t('speed.yours') : t('compare.opponent') }}</span>
          </div>
          <SpeedEditor
            :ref="editorRef(side.s)"
            :id="side.id"
            :build="side.build"
            :speed="side.speed"
            :stat="side.stat"
            :common="commonBuilds(side.id)"
            :source="speedSource(side.id)"
            :title="side.s === 'a' ? t('speed.yours') : t('compare.opponent')"
            :tone="side.s === 'a' ? 'yours' : 'opponent'"
            :work="workOf(side.s)"
            :no-head="!!side.id"
            @work="(w: Unknowns) => setWork(side.s, w)"
            @pick="(id: PokemonId, b?: SpeedBuild) => pick(side.s, id, b)"
            @build="(b: Partial<SpeedBuild>, w?: Unknowns) => setBuild(side.s, b, w)"
            @clear="clear(side.s)"
          />
        </section>
      </div>
      <SpeedReverse
        :sides="reverseSides"
        :first="first"
        :trick-room="trickRoom"
        @first="setFirst"
        @use="useBuild"
        @goal="applyGoal"
      />
    </template>

    <template v-else>
      <!-- Who moves first, between the two, and their Speeds at the end of its line (the sentence wrapping, not them):
           nothing until there are two, the panels saying what to do. -->
      <!-- With either at its sets, how often each moves first, the one that does in most of them outlined, and under
           it the shares split by who moves first. -->
      <DefineVerdict>
        <div
          v-if="verdict"
          class="verdict panel"
          :class="{
            tie: verdict.tie,
            'first-a': !verdict.tie && verdict.first === 'a',
            'first-b': !verdict.tie && verdict.first === 'b',
          }"
          role="status"
        >
          <PokemonIcon v-if="!verdict.tie" :id="sideOf(verdict.first).id!" />
          <span class="verdict-text">{{ verdict.text }}</span>
          <span class="verdict-speeds"
            ><span v-if="trickRoom" class="tr-tag" :aria-label="t('speed.mod.trickroom')">{{ t('speed.trShort') }}</span
            >{{ speedLabel(sideOf('a')) }} <span class="muted">vs</span> {{ speedLabel(sideOf('b')) }}</span
          >
          <SpeedShare
            v-if="verdict.shares"
            class="verdict-share"
            :odds="verdict.shares"
            :name="sideOf('a').name!"
            :other="sideOf('b').name!"
            tone="yours"
          />
        </div>
      </DefineVerdict>
      <!-- Over the two from tablets up; on phones, under them. -->
      <Verdict v-if="!phone" />

      <!-- On phones, as the damage calc's sides: one under the other, each a band of its side's color with its Pokémon
           in short, stuck to the top, the second piling up under the first, and to the bottom; tapping one brings its
           panel into view under it, opening it (one with none picks it), or, in its place with its panel open under it,
           folds it; its arrow opens and folds it. -->
      <Duel v-if="phone" :reverse="false" />
      <!-- On phones, under the two, a second for each team, greyed out until its first is picked. -->
      <div v-if="phone" class="side-adds">
        <SpeedAddSecond
          v-for="side in sides"
          :key="side.s"
          :team="teamOf(side.s)"
          :label="t('compare.addSecondShort')"
          :disabled="!canAdd(side.s)"
          :taken="takenFor(nextSlot(side.s) ?? side.s)"
          @pick="(id: PokemonId, b?: SpeedBuild) => addSecond(side.s, id, b)"
        />
      </div>
      <!-- On phones, who moves first under them. -->
      <Verdict v-if="phone" />

      <div v-if="!phone" class="sides">
        <div
          v-for="side in sides"
          :key="side.s"
          class="side-col"
          :class="{ folded: isFolded(side.s), empty: !sideOf(side.s).id }"
        >
          <section :id="`compare-${side.s}`" class="panel banded side" :class="{ opponent: side.s === 'b' }">
            <!-- Yours, and its opponent, red as on the speed tiers. Once picked, its readout, as the solver's
                 (`StatPlate`): a tap opening its picker; and at its end an arrow folding and opening the panel. -->
            <div class="band" :class="{ 'plate-band': side.id }">
              <button
                v-if="side.id"
                type="button"
                class="plate-open"
                :aria-label="`${side.name}. ${t('calc.bands.pokemon')}`"
                @click="openPick(side.s)"
              >
                <StatPlate
                  editable
                  sprite
                  :types="POKEMON[side.id].types"
                  :id="side.id"
                  :label="side.s === 'a' ? t('speed.yours') : t('compare.opponent')"
                  :speed="side.speed!"
                  :range="side.range"
                  :scale="plateScale"
                  :common="plateCommon(side.s)"
                  :opponent="side.s === 'b'"
                />
              </button>
              <span v-else>{{ side.s === 'a' ? t('speed.yours') : t('compare.opponent') }}</span>
              <button
                v-if="side.id"
                type="button"
                class="plate-fold"
                :aria-expanded="!isFolded(side.s)"
                :aria-label="t(isFolded(side.s) ? 'band.unfold' : 'band.fold')"
                @click="toggleFold(side.s)"
              >
                <ChevronDown :size="16" class="fold-chevron" :class="{ open: !isFolded(side.s) }" aria-hidden="true" />
              </button>
            </div>
            <!-- Folded (desktop): its Pokémon in short, opening it when tapped. -->
            <button v-if="isFolded(side.s)" type="button" class="folded-summary" @click="toggleFold(side.s)">
              <BuildSummary :id="side.id!" :speed="side.speed!" :build="side.build" :range="side.range" />
            </button>
            <SpeedEditor
              v-else
              :ref="editorRef(side.s)"
              :id="side.id"
              :build="side.build"
              :speed="side.speed"
              :stat="side.stat"
              :common="commonBuilds(side.id)"
              :source="speedSource(side.id)"
              :title="side.s === 'a' ? t('speed.yours') : t('compare.opponent')"
              :tone="side.s === 'a' ? 'yours' : 'opponent'"
              :taken="takenFor(side.s)"
              :at-sets="side.sets"
              :range="side.range"
              :no-head="!!side.id"
              @sets="(on: boolean) => setSets(side.s, on)"
              @pick="(id: PokemonId, b?: SpeedBuild) => pick(side.s, id, b)"
              @build="(b: Partial<SpeedBuild>, w?: Unknowns) => setBuild(side.s, b, w)"
              @clear="clear(side.s)"
            />
          </section>
          <!-- Under its panel, a second for its team, greyed out until its first is picked. -->
          <SpeedAddSecond
            class="col-add"
            :team="teamOf(side.s)"
            :label="t(side.s === 'a' ? 'compare.addYours' : 'compare.addOpponent')"
            :disabled="!canAdd(side.s)"
            :taken="takenFor(nextSlot(side.s) ?? side.s)"
            @pick="(id: PokemonId, b?: SpeedBuild) => addSecond(side.s, id, b)"
          />
        </div>
      </div>

      <!-- The two head on, full width under both: on one Speed axis, what each needs to move first, and the common
           Speeds of one at its sets; and the way to the solver with them. -->
      <SpeedDuel v-if="duelPair" v-bind="duelPair" :trick-room :solver="solverLink" class="duel-panel" />
    </template>
    <!-- Yours against the opponents (or the solver's two), once there's one picked: seeing them on the speed tiers, at the page's end, as
         the speed tiers' card ends with the way here. -->
    <div v-if="(mode === 'vs' || mode === 'reverse') && anyPicked" class="to-ladder">
      <AppLink v-if="mode === 'reverse' || !ladderChoices.length" :to="ladderLink" class="to-ladder-link"
        >{{ t('title.speedTiers') }} ›</AppLink
      >
      <!-- With a second on either team: which of yours goes there as yours, which opponent it finds. -->
      <div v-else ref="ladderMenu" class="ladder-menu">
        <button
          type="button"
          class="to-ladder-link"
          :aria-expanded="ladderOpen"
          :aria-label="t('compare.toLadder')"
          @click="ladderOpen = !ladderOpen"
        >
          {{ t('title.speedTiers') }} ›
        </button>
        <div v-if="ladderOpen" class="ladder-pop panel" :class="{ up: ladderUp }">
          <div
            v-for="c in ladderChoices"
            :key="c.side"
            class="ladder-row"
            role="radiogroup"
            :aria-label="t('compare.ladderYours')"
          >
            <span class="muted small">{{ t('compare.ladderYours') }}</span>
            <span class="ladder-picks">
              <button
                v-for="sl in c.slots"
                :key="sl"
                type="button"
                role="radio"
                class="btn ladder-pick"
                :class="[teamOf(sl), { on: ladderMine === sl }]"
                :aria-checked="ladderMine === sl"
                @click="ladderMine = sl"
              >
                <PokemonIcon :id="idOf(sl)!" />{{ refName(pokemon(idOf(sl)!)) }}
              </button>
            </span>
          </div>
          <AppLink :to="ladderLink" class="btn primary ladder-go">{{ t('compare.toLadder') }}</AppLink>
        </div>
      </div>
    </div>
    <p v-if="mode === 'order'" class="muted small page-note">{{ t('compare.introOrder') }}</p>
  </div>
</template>

<style scoped>
/* The way to the speed tiers: a bold link, "Speed tiers ›", as the damage calculator's (no button's box). */
.to-ladder-link {
  padding: 0;
  font: inherit;
  font-size: 0.9em;
  font-weight: bold;
  color: var(--link);
  background: none;
  border: 0;
  cursor: pointer;
}
.to-ladder-link:hover {
  text-decoration: underline;
}
/* The heading on the page, no panel: a title's line needs no box. Its row: the title and its star, the way to take
   the tour again, then the data shown at its end (its dataset cut short first when the row's tight; on phones, its
   icon alone). */
.page-head {
  margin: 0 0 12px;
  padding-top: 4px;
}
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.head h1 {
  display: flex;
  flex: none;
  align-items: center;
  margin: 0;
}
.head-meta {
  flex: 0 1 auto;
  margin-left: auto;
}
/* The toolbar under the view's tabs: Trick Room, the teams' actions, and the clear at the row's end. */
.toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.toolbar .btn {
  gap: 6px;
}
/* Trick Room and the swap: one outlined block of cells, ink between them (the block's gaps over its ink). */
.options {
  display: inline-flex;
  gap: 2px;
  background: var(--ink);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
}
:root:root .options > .btn {
  border: 0;
  border-radius: 0;
  box-shadow: none;
  transform: none;
}
:root:root .options > .btn:is(:hover, :active):not(:disabled) {
  box-shadow: none;
  transform: none;
}
.options > .btn:focus-visible {
  outline-offset: -4px;
}
/* The intro, at the page's end. */
.page-note {
  margin: 12px 0 0;
}
.small {
  font-size: 0.875em;
}
/* Outlined in the color of the one that moves first, neutral on a tie. */
.verdict.first-a,
.verdict.first-b,
.verdict.tie {
  outline: 3px solid var(--muted);
  outline-offset: 2px;
}
.verdict.first-a {
  outline-color: var(--accent);
}
.verdict.first-b {
  outline-color: var(--opponent);
}
.verdict {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0 0 12px;
  font-weight: bold;
}
/* Its line as tall as the icon of the one first, whether it shows or not (a tie, none picked): nothing under it moves
   as the verdict changes. Its own width taken back from the gap after it. */
.verdict::before {
  content: '';
  height: 30px;
  margin-right: -10px;
}
.verdict-text {
  flex: 1;
  min-width: 0;
}
/* The shares, on a line of their own under the rest. */
.verdict {
  flex-wrap: wrap;
}
.verdict-share {
  flex: 1 0 100%;
  font-weight: normal;
}
.verdict-speeds {
  flex: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* On phones, not the Speeds: the bands right over it have them. */
@media (max-width: 720px) {
  .verdict-speeds {
    display: none;
  }
}
/* Side by side from tablets up; one under the other on phones. */
.sides,
.reverse-sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  align-items: start;
}
/* Read backwards, the two over what's worked out from them. */
.reverse-sides {
  margin-bottom: 12px;
}
@media (max-width: 720px) {
  .sides,
  .reverse-sides {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* Side by side, each column's parts on rows they share (its panel, what it takes to move first, the second to add),
   so the two panels are as tall as the taller one. */
@media (min-width: 721px) {
  .sides {
    row-gap: 0;
  }
  .side-col {
    display: grid;
    grid-row: span 3;
    grid-template-rows: subgrid;
    /* Its share of the width, whatever its widest row (the builds, scrolling sideways) would take. */
    grid-template-columns: minmax(0, 1fr);
    min-width: 0;
  }
  /* Its own row, the last, level with the other's whatever's over it (yours has no Speeds panel); as tall as its
     content. `SpeedAddSecond` has two roots (the slot, its drawer), so the page's scope reaches it through :deep. */
  .side-col > :deep(.col-add) {
    grid-row: 3;
    align-self: start;
  }
  /* Folded, or with no Pokémon picked yet, its column off the shared rows: its panel as short as what it has (its
     Pokémon in short, or its picker), what's under it right after, rather than as tall as the other's editor. */
  .side-col.folded,
  .side-col.empty {
    display: block;
    align-self: start;
  }
  /* Its editor taking the panel's room, the two as tall as the taller. */
  .side {
    display: flex;
    flex-direction: column;
  }
  /* Through :deep: the editor has several roots (its reusable templates), so the page's scope isn't on its own. */
  .side > :deep(.speed-editor) {
    display: flex;
    flex: 1;
    flex-direction: column;
  }
  /* Read backwards, the two as tall as the taller, the shorter one's modifiers at its foot, level with the other's. */
  .reverse-sides {
    align-items: stretch;
  }
  .reverse-sides .side :deep(.speed-editor > section.part:last-of-type) {
    margin-top: auto;
  }
}
/* Its side's color, for what's marked in it. */
.side {
  --side: var(--accent);
}
.side.opponent {
  --side: var(--opponent);
}
:root:root .side.opponent > .band {
  color: var(--opponent-text);
  background: var(--opponent);
}
/* The readout a button, the whole of it: tinted a little on hover. */
.plate-open {
  display: flex;
  width: 100%;
  padding: 0;
  font: inherit;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.plate-open:hover :deep(.inner) {
  background: color-mix(in srgb, var(--text) 6%, var(--panel));
}
.plate-open:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
/* Read backwards, its Pokémon's readout on the band (`StatPlate`): the band taller round it, faintly lined across. */
:root:root .panel.banded > .band.plate-band {
  padding: 10px var(--panel-pad);
  background-image: repeating-linear-gradient(
    0deg,
    color-mix(in srgb, var(--ink) 14%, transparent) 0 1px,
    transparent 1px 4px
  );
}
.band > .btn {
  flex: none;
  gap: 4px;
  margin-left: auto;
}
/* On phones, each side's band, as the damage calc's: one row of its side's color, its Pokémon in short and its arrow,
   stuck to the top, the second piling up under the first (their shared lines overlapping), over the panels scrolling
   under them, and to the bottom of the screen while their place is still under it, the first over the second; all of
   it scrolling away once past the two. Its panel right under it, their lines shared too. */
.duel {
  --band-h: 44px;
  display: flex;
  flex-direction: column;
  margin-bottom: 8px;
}
.side-band {
  position: sticky;
  top: 0;
  bottom: calc(var(--band-h) - 2px);
  z-index: 40;
  display: flex;
  align-items: center;
  gap: 8px;
  height: var(--band-h);
  min-width: 0;
  font-weight: bold;
  color: var(--accent-text);
  background: var(--accent);
  border: 2px solid var(--ink);
}
/* Read backwards, its icon, Speed and build as chips in its place. */
.band-chips {
  align-self: stretch;
  padding: 0 4px 0 8px;
}
/* Read backwards on wide screens, the two in short stuck to the top once the panels' bands are past. */
.solver-dock {
  position: sticky;
  top: var(--nav-h, 0px);
  z-index: 45;
  height: 0;
}
.dock-bands {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  padding: 6px 0 10px;
  background: var(--bg);
  opacity: 0;
  transform: translateY(-8px);
  transition:
    opacity 0.15s,
    transform 0.15s;
}
/* Until it slides in, nothing of it there for the pointer: it lies over the sides' panels' bands. */
.solver-dock:not(.shown) > .dock-bands {
  visibility: hidden;
  pointer-events: none;
  transition:
    opacity 0.15s,
    transform 0.15s,
    visibility 0s 0.15s;
}
.solver-dock.shown > .dock-bands {
  opacity: 1;
  transform: none;
}
@media (prefers-reduced-motion: reduce) {
  .dock-bands {
    transition: none;
  }
}
.dock-band {
  display: flex;
  align-items: center;
  min-width: 0;
  height: 44px;
  padding: 0 8px 0 4px;
  color: var(--accent-text);
  background: var(--accent);
  border: 2px solid var(--ink);
  box-shadow: 3px 3px 0 var(--ink);
}
.dock-b {
  color: var(--opponent-text);
  background: var(--opponent);
}
.dock-band.empty {
  color: var(--muted);
  background: var(--panel);
  border-style: dashed;
  box-shadow: none;
}
.dock-band.empty:hover {
  color: var(--text);
  border-color: var(--ink);
}
.dock-pick {
  display: flex;
  flex: 1;
  align-self: stretch;
  align-items: center;
  gap: 6px;
  padding: 0 0 0 6px;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
/* A part tapped on a band, lit a moment as it's brought into view. */
.side :deep([data-part]) {
  outline: 2px solid transparent;
  outline-offset: 4px;
  transition: outline-color 0.4s;
}
.side :deep([data-part].lit) {
  outline-color: var(--side);
  transition: none;
}
/* Its two buttons, the band's whole height: its Pokémon in short, bringing its panel into view, and its arrow, folding
   it. */
.band-main,
.band-fold {
  display: flex;
  align-items: center;
  align-self: stretch;
  min-width: 0;
  padding: 0;
  font: inherit;
  text-align: left;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
  touch-action: manipulation;
}
.band-main {
  flex: 1;
  gap: 8px;
  padding: 0 10px 0 8px;
}
.band-fold {
  flex: none;
  padding: 0 10px 0 6px;
}
.band-main:focus-visible,
.band-fold:focus-visible {
  outline-offset: -4px;
}
.side-band.theirs {
  top: calc(var(--band-h) - 2px);
  bottom: 0;
  z-index: 39;
  color: var(--opponent-text);
  background: var(--opponent);
}
.duel > .band-panel,
.duel > .side-band.theirs {
  margin-top: -2px;
}
.band-panel {
  margin-bottom: 0;
  box-shadow: none;
}
.band-summary {
  flex: 1;
  min-width: 0;
  overflow: hidden;
}
.band-empty {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  font-weight: normal;
}
.band-chevron {
  flex: none;
  transition: transform 0.15s;
}
.side-band.open .band-chevron {
  transform: rotate(180deg);
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* The two head on, under both. */
.duel-panel {
  margin-top: 12px;
}
.band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-weight: bold;
}
/* On the verdict, beside the Speeds it turns over. */
.tr-tag {
  margin-right: 8px;
  padding: 1px 6px;
  font-size: 0.8em;
  color: var(--panel);
  background: var(--text);
}
/* Clearing them: last in the row, pushed to its end. */
.toolbar > .clear-all {
  order: 1;
  margin-left: auto;
}
/* On phones, clearing them is its icon alone (its words read out still). */
@media (max-width: 720px) {
  .clear-label {
    display: none;
  }
}
/* The way to the speed tiers, at the page's end. */
.to-ladder {
  position: relative;
  display: flex;
  margin-top: 12px;
}
.to-ladder > .btn {
  gap: 6px;
}
/* The speed tiers' menu: under its button, over what follows; over it instead when there's no room under it. */
.ladder-menu {
  position: relative;
}
.ladder-menu > .btn {
  gap: 6px;
}
.ladder-pop {
  position: absolute;
  top: calc(100% + 6px);
  left: 0;
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: max-content;
  max-width: min(420px, calc(100vw - 32px));
}
.ladder-pop.up {
  top: auto;
  bottom: calc(100% + 6px);
}
/* On phones, the menu as wide as the page's column. */
@media (max-width: 720px) {
  .ladder-menu {
    position: static;
  }
  .ladder-pop {
    right: 0;
    width: auto;
    max-width: none;
  }
}
.ladder-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ladder-picks {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.ladder-pick {
  gap: 4px;
  min-height: 0;
  padding: 2px 10px 2px 4px;
}
.ladder-pick :deep(.sheet-icon) {
  margin-block: -4px;
}
.ladder-pick.on.yours {
  color: var(--accent-text);
  background: var(--accent);
}
.ladder-pick.on.opponent {
  color: var(--opponent-text);
  background: var(--opponent);
}
.ladder-go {
  align-self: flex-start;
}
/* Its readout's fold: a small square at the band's end, in the band's color, its arrow turning as it opens. */
.plate-fold {
  display: grid;
  flex: none;
  place-items: center;
  align-self: center;
  width: 28px;
  height: 28px;
  margin-left: 8px;
  padding: 0;
  color: inherit;
  background: none;
  border: 1px solid color-mix(in srgb, currentColor 45%, transparent);
  cursor: pointer;
}
.plate-fold:hover {
  background: color-mix(in srgb, var(--panel) 25%, transparent);
}
.plate-fold:focus-visible {
  outline: 2px solid var(--ink);
  outline-offset: 2px;
}
.fold-chevron {
  flex: none;
  transition: transform 0.15s;
}
.fold-chevron.open {
  transform: rotate(180deg);
}
/* Folded: its Pokémon in short, a row that opens it. */
.folded-summary {
  display: flex;
  width: 100%;
  min-height: 40px;
  padding: 0;
  font: inherit;
  font-weight: bold;
  text-align: left;
  color: var(--text);
  background: none;
  border: none;
  cursor: pointer;
}
/* A team's second, added: under its panel; on phones, under the two bands; past a pair, under the list. */
:deep(.col-add) {
  margin-top: 8px;
}
.side-adds {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  margin: 0 0 16px;
  font-size: 0.875em;
}
:deep(.row-add) {
  margin-top: 6px;
}
/* In speed order, the field adding one more, how many there are beside it. */
.adder {
  margin-bottom: 12px;
}
.adder-empty {
  margin: 0 0 8px;
}
.adder-row {
  display: flex;
  align-items: center;
  gap: 10px;
}
.adder-row > .picker,
.adder-full {
  flex: 1;
  min-width: 0;
}
.adder-full {
  justify-content: flex-start;
  gap: 6px;
  color: var(--muted);
}
.count {
  flex: none;
  font-variant-numeric: tabular-nums;
}
.limit {
  margin: 8px 0 0;
  padding: 4px 8px;
  font-weight: bold;
  color: var(--m0-fg);
  background: var(--m0-bg);
  border: 2px solid var(--ink);
}
.lanes-panel {
  margin-bottom: 12px;
}
</style>
