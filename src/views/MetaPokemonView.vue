<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useIntersectionObserver, useMediaQuery } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronUp, Ellipsis, Info, Swords, Trophy } from '@lucide/vue'
import { ability, available, availableIds, move, pokemon, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import { MOVES } from '@/data/moves'
import {
  POKEMON,
  STATS,
  barAt,
  gameStats,
  gameTotal,
  loadLearnsets,
  movesOf,
  speciesOf,
  statColor,
} from '@/data/pokemon'
import {
  datasetDates,
  GENERATED_SNAPSHOTS,
  loadHistory,
  newsPhaseOf,
  pastRoster,
  percent,
  shareText,
  type MetaHistory,
  type MetaSnapshot,
  type PokemonMeta,
} from '@/data/meta'
import { REGULATION } from '@/data/format'
import { isNew } from '@/data/regulationNews'
import {
  eventsOf,
  buildsRegulation,
  EVENTS,
  ONLINE_EVENTS,
  loadEventUsage,
  loadOnlineEvents,
  loadRegulationBuilds,
  loadStandings,
  playerOf,
  type EventUsage,
  type EventsPicked,
  type RegulationBuilds,
} from '@/data/tournaments'
import { eventsIn } from '@/data/teams'
import { locale, t, tSlots, typeName } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { MIN_SHARE, speedBuilds } from '@/lib/speed'
import { FASTEST, type SpeedBuild } from '@/lib/speedBuild'
import { commonSpeed, odds, reachOf, setSpread, type SpreadPoint } from '@/lib/speedLineup'
import { metaSpeeds as speedsOfMeta } from '@/lib/metaSpeeds'
import { loadPast, type PastData } from '@/data/past'
import { loadTournamentMeta, mostlyFrom, SHARES_MIN, withSpreads, type TournamentMeta } from '@/lib/tournamentMeta'
import { statValue } from '@/lib/stats'
import { percentiles } from '@/lib/statPercentiles'
import { attackOf } from '@/lib/teamBalance'
import { bestAt, eventDate, eventRows, monBefore, monNumbers, points, shareAt, trendOf } from '@/lib/monEvents'
import { betterPlaced, MIN_TEAMS } from '@/lib/teamStats'
import { useListOptions } from '@/composables/useListOptions'
import { useMeta } from '@/composables/useMeta'
import { useUnfolded } from '@/composables/useUnfolded'
import { useSpeedOptions } from '@/composables/useSpeedOptions'
import { useUsageChartOptions } from '@/composables/useUsageChartOptions'
import AppLink from '@/components/AppLink'
import BestTeams from '@/components/BestTeams.vue'
import BuildCards from '@/components/BuildCards.vue'
import { useNewcomers } from '@/composables/useNewcomers'
import { newPairs, type PartKind } from '@/lib/newcomers'
import { eventsOfWindow, formatCategories, formatWindow, parseMinPlayers } from '@/lib/teamWindow'
import MonEvents from '@/components/MonEvents.vue'
import MonStats from '@/components/MonStats.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import DefenseResults from '@/components/DefenseResults.vue'
import ItemList from '@/components/ItemList.vue'
import MoveTable from '@/components/MoveTable.vue'
import DexRef from '@/components/DexRef'
import DexText from '@/components/DexText'
import EntryTitle from '@/components/EntryTitle.vue'
import LegalTag from '@/components/LegalTag.vue'
import MetaDialog from '@/components/MetaDialog.vue'
import PokemonChips from '@/components/PokemonChips.vue'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonImage from '@/components/PokemonImage.vue'
import ListOptions from '@/components/ListOptions.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import SectionNav from '@/components/SectionNav.vue'
import NatureBar from '@/components/NatureBar.vue'
import SpreadChips from '@/components/SpreadChips.vue'
import SourceNote from '@/components/SourceNote.vue'
import SpeedSpread from '@/components/SpeedSpread.vue'
import TeammateMap from '@/components/TeammateMap.vue'
import TypeIcon from '@/components/TypeIcon'
import UsageChart, { type UsageColumn } from '@/components/UsageChart.vue'

// One Pokémon in the meta shown (`useMeta`, picked on the back row). Its heading has what matters most to a player: its
// stats as the game shows them, set against the Pokémon it'll face, each marked when its most common nature raises or
// lowers it; then, smaller, its rank, usage and how often it's brought. Then what its sets run (moves, items,
// abilities, each with its share of them), its natures and most common exact spreads (each a row of bars: the points in each
// stat, and the stat they give), its Speeds as the speed tiers draw them, its usage over the months of the dataset's
// series as a line chart, its tournaments and its teammates. After its moves and items, its whole builds (the same item, ability, nature and moves
// together), from tournaments' team lists: the data shown's own when it has them, else every official event of its
// regulation's. The dex has the rest of it, a link away.
const route = useRoute()
const id = computed(() => String(route.params.id) as PokemonId)
const ref_ = computed(() => pokemon(id.value))
const exists = computed(() => available(ref_.value))
const mon = computed(() => POKEMON[id.value])
// The species' other formes the dex has (Megas, regional formes, Rotom's appliances; not those that only look
// different), this one among them, each leading to its meta page. Shown only when it has others.
const formes = computed(() => {
  const species = speciesOf(id.value)
  return availableIds('pokemon').filter((p) => speciesOf(p) === species && !POKEMON[p].cosmetic)
})
const { snapshot, data, loading } = useMeta()
/** Its usage data, in the dataset shown. */
const inData = computed(() => data.value?.[id.value])
/** No data of its own in the dataset shown: a new regulation's new Pokémon before its first month, or one too rare. */
const noData = computed(() => !!data.value && !inData.value)

// New to the current regulation, with no usage data yet: its panels are drawn from its tournaments
// (`tournamentMeta.ts`), a note under its heading saying so. Under `SHARES_MIN` sets they'd mislead: none of them shows,
// nor its builds, unless the reader asks for them, on this Pokémon and for the visit alone (`useUnfolded`; not in the
// URL, so a link never opens on them), its shares then told as counts and the note a warning that stays.
const newWithout = computed(
  () => noData.value && snapshot.value?.regulation === REGULATION && isNew('pokemon', id.value),
)
/** The tournaments' data: null when there's none, `failed` when it couldn't be loaded. */
const fed = shallowRef<TournamentMeta | null | 'failed'>()
/** The new Pokémon's spreads in past games: their points, as team lists have none. */
const past = shallowRef<PastData>({})
// Loaded for any Pokémon while the data shown lacks the new ones: they're among the meta's in its Speed chart.
watch(
  () => newWithout.value || newsPhaseOf(snapshot.value) === 'gap',
  async (on) => {
    if (!on || (fed.value && fed.value !== 'failed')) return
    try {
      const [all, before] = await Promise.all([loadTournamentMeta(REGULATION), loadPast()])
      past.value = before
      fed.value = all
    } catch {
      fed.value = 'failed'
    }
  },
  { immediate: true },
)
const fedMeta = computed(() => (newWithout.value && fed.value && fed.value !== 'failed' ? fed.value : null))
const fedSets = computed(() => fedMeta.value?.data[id.value]?.teams ?? 0)
const fedState = computed((): 'loading' | 'failed' | 'none' | 'thin' | 'enough' | null => {
  if (!newWithout.value) return null
  if (fed.value === undefined) return 'loading'
  if (fed.value === 'failed') return 'failed'
  return !fedSets.value ? 'none' : fedSets.value < SHARES_MIN ? 'thin' : 'enough'
})
const thinShown = useUnfolded(() => `thinData:${id.value}`)
/** Its entry there, when it's shown. Its Speeds, its past ones or an estimate, only with enough sets. */
const fromTournaments = computed((): PokemonMeta | undefined => {
  const x = fedMeta.value?.data[id.value]
  if (!x || !data.value) return undefined
  if (fedState.value === 'enough') {
    const { speeds, spreadsFrom } = withSpreads(id.value, x, data.value, past.value)
    return { ...x, speeds, spreadsFrom }
  }
  return fedState.value === 'thin' && thinShown.value ? x : undefined
})
/** What the page's panels are drawn from: its usage data, else its tournaments'. */
const m = computed(() => inData.value ?? fromTournaments.value)
/** Its builds kept back with the rest of its tournaments' data. */
const heldBack = computed(() => newWithout.value && !m.value)
/** The sets its shares are counts of, when they're too few for percentages; its items' (its Megas' teams too), and its
 * teammates' (every team with it). */
const countOf = computed(() => (fedState.value === 'thin' && m.value ? fedSets.value : undefined))
const itemsOf = computed(() =>
  countOf.value === undefined
    ? undefined
    : countOf.value + megaStones.value.reduce((n, x) => n + (fedMeta.value?.data[x.mega]?.teams ?? 0), 0),
)
const matesOf = computed(() =>
  countOf.value === undefined ? undefined : Math.round((m.value?.usage ?? 0) * (fedMeta.value?.teams ?? 0)),
)
/** Where its Speeds' points are from, when they aren't its usage data's. */
const speedsFrom = computed(() => mostlyFrom(m.value))
// Whether its lists show what each entry does (`ListOptions`, at the top right of each).
const { descriptions: showDescriptions } = useListOptions()

// Its rank's change since the dataset before (as the list marks it), and its usage's.
const previous = computed(() => GENERATED_SNAPSHOTS.find((s) => s.id === snapshot.value?.previous))
const climb = computed(() => (m.value?.prev ? m.value.prev.rank - m.value.rank : undefined))
const change = computed(() =>
  m.value?.usage !== undefined && m.value.prev?.usage !== undefined ? m.value.usage - m.value.prev.usage : undefined,
)
// Its stats as the game shows them (`gameStats`), each a bar colored by its base stat (`statColor`), set against the Pokémon it'll face: every Pokémon in the snapshot,
// each counting as much as it's used (its usage, the share of teams with it), so the long tail barely counts. Their
// middle half is a band behind the bar, their median a tick through it, and the share of them it's above is said on
// the bar's hover (its base stat on its number's). Base stats go in (Megas as their own, as the meta has them): a stat's place among theirs is the same as the
// game's stat's, which only adds 20 (HP 75) to every one.
const natures = computed(() =>
  (m.value?.natures ?? [])
    .filter((n) => (n.share ?? 0) >= 0.03)
    .slice(0, 3)
    .map((n) => ({ key: n.id, share: n.share })),
)
const field = computed(() =>
  data.value
    ? percentiles(
        Object.entries(data.value).flatMap(([pid, x]) => {
          const p = POKEMON[pid as PokemonId]
          return p && x?.usage ? [{ stats: p.stats, weight: x.usage }] : []
        }),
      )
    : null,
)
/** A base stat as the game shows it, where it falls along the bar. */
const at = (base: number, i: number) => barAt(statValue(base, 0, 'neutral', i === 0))
const stats = computed(() => {
  const values = gameStats(mon.value)
  const f = field.value
  return STATS.map((s, i) => {
    const base = mon.value.stats[i]!
    const rank = f?.rank(i, base) ?? null
    const median = f?.quantile(i, 0.5) ?? null
    const low = f?.quantile(i, 0.25) ?? null
    const high = f?.quantile(i, 0.75) ?? null
    return {
      s,
      v: values[i]!,
      width: `${barAt(values[i]!)}%`,
      base,
      color: statColor(base),
      tip: rank === null ? undefined : t('usageMon.statRank', { pct: Math.round(rank * 100) }),
      median: median === null ? null : `${at(median, i)}%`,
      band: low === null || high === null ? null : { left: `${at(low, i)}%`, width: `${at(high, i) - at(low, i)}%` },
    }
  })
})

// What's new in its sets in a new regulation, while it has had no official tournament (`newcomers.ts`): what they run at
// its unofficial ones that they don't in the data shown. Each is in its list among the rest, tagged, where
// its share of its sets there puts it, with no number: they're many small, uneven events, so the tag's tooltip alone
// says on how many. Nothing for a Pokémon with no data shown: all it runs would be new.
const { regulation: newcomersReg, sets: newcomerSets } = useNewcomers(snapshot)
const newPicks = computed(() => {
  const s = newcomerSets.value
  const own = s?.pokemon[id.value]
  const shares: Record<PartKind, Record<string, number>> = { item: {}, ability: {}, move: {} }
  const tips: Record<PartKind, Record<string, string>> = { item: {}, ability: {}, move: {} }
  if (!s || !own || !data.value || !inData.value) return { shares, tips }
  // Its items out of its Megas' teams too, as the data shown's are (`itemShares`).
  const withMegas = megaStones.value.reduce((n, x) => n + (s.pokemon[x.mega]?.teams ?? 0), own.teams)
  for (const p of newPairs(s, data.value, { pokemon: id.value })) {
    shares[p.kind][p.id] = (p.sets / own.sets) * (p.kind === 'item' ? own.teams / withMegas : 1)
    tips[p.kind][p.id] = t('usageMon.newPick', { n: p.sets, sets: own.sets, reg: newcomersReg.value ?? '' })
  }
  return { shares, tips }
})

// What its sets run: its moves, a table as the dex's (type, category, power, accuracy) with the share of its sets
// running each; its items and abilities, a list each, the share as a bar (out of all of them) and a number.
// Its new ones lead, so they're among its sets' top whatever their share (the table sorts them by it).
const moves = computed(() => {
  const fresh = newPicks.value.shares.move
  return [
    ...Object.entries(fresh).map(([x, share]) => ({ ref: move(x as MoveId), share: share as number | undefined })),
    ...(m.value?.moves ?? []).flatMap((x) =>
      MOVES[x.id] && !(x.id in fresh) ? [{ ref: move(x.id), share: x.share }] : [],
    ),
  ]
})
const moveShares = computed(() => Object.fromEntries(moves.value.map((x) => [x.ref.id, x.share])))
// Or its whole movepool, as its dex entry has it, searchable (`MoreToggle` under the table, "All"): the moves its sets run with
// their share, the rest on under `LIST_MIN` of them. Remembered for the visit, per Pokémon (`useUnfolded`).
const movepool = useUnfolded(() => `movepool:${id.value}`)
/** What its whole movepool is filtered by, as the move rankings are, but for the Pokémon: it's this one's. */
const MOVE_KINDS = ['type', 'category', 'flag', 'reach', 'priority', 'rarity'] as const
// Its sets' view, the most run, as Smogon's own moveset files show them; the data keeps every one over `LIST_MIN`.
const SETS_MOVES = 10
const learnset = shallowRef<MoveId[] | null>(null)
watch(id, () => (learnset.value = null))
/** Its movepool wanted for its search, which goes over all of it: from the first time the panel is focused. */
const movesTouched = shallowRef(false)
// At once too, and on another Pokémon: the page can open on it unfolded (`useUnfolded`, coming back to it).
watch(
  [() => movepool.value || movesTouched.value, id, () => !!data.value && !m.value],
  async ([on, , none]) => {
    if ((!on && !none) || learnset.value) return
    const current = id.value
    const sets = await loadLearnsets()
    if (id.value === current) learnset.value = movesOf(sets, current)
  },
  { immediate: true },
)
const moveIds = computed(() => {
  const used = moves.value.map((x) => x.ref.id)
  if (!learnset.value) return used
  const seen = new Set(used)
  return [...used, ...learnset.value.filter((x) => !seen.has(x) && MOVES[x])]
})
// Its abilities, in its heading: every one it can have, with the share of its sets running it, the most run first. The
// data keeps those on at least `LIST_MIN` of its sets: one it doesn't have is under that.
const LIST_MIN = 0.01
/** What one under that says. */
const under = computed(() => (countOf.value === undefined ? `<${percent(LIST_MIN)}` : `0/${countOf.value}`))
const abilities = computed(() =>
  mon.value.abilities
    .map((a) => ({
      key: a,
      ref: ability(a),
      share: newPicks.value.shares.ability[a] ?? m.value?.abilities?.find((x) => x.id === a)?.share,
    }))
    .sort((a, b) => (b.share ?? 0) - (a.share ?? 0)),
)
// Its items. The data counts a Mega apart from its base forme, its Mega Stone only on the Mega's sets, so a base forme's
// items count its Megas' teams too, each holding its stone: every item's share out of both's (their usage added up, a
// team having one of them at most).
const megaStones = computed(() => {
  const d = inData.value ? data.value : fedMeta.value?.data
  if (!d || !m.value?.usage) return []
  return (Object.keys(ITEMS) as ItemId[]).flatMap((i) => {
    const mega = ITEMS[i].megas?.[id.value]
    const usage = mega ? d[mega]?.usage : undefined
    return mega && usage ? [{ id: i, mega, usage }] : []
  })
})
const itemShares = computed((): Partial<Record<ItemId, number>> => {
  const fresh = newPicks.value.shares.item
  const own = m.value?.items ?? []
  const base = m.value?.usage ?? 0
  const total = base + megaStones.value.reduce((sum, x) => sum + x.usage, 0)
  if (!megaStones.value.length) return { ...Object.fromEntries(own.map((x) => [x.id, x.share])), ...fresh }
  return Object.fromEntries([
    ...own.map((x) => [x.id, x.share === undefined ? undefined : (x.share * base) / total]),
    ...megaStones.value.map((x) => [x.id, x.usage / total]),
    ...Object.entries(fresh),
  ])
})
const items = computed(() => Object.keys(itemShares.value).map((x) => ({ id: x as ItemId })))

// Its most common exact spreads, a chip each (`SpreadChips`).
const spreads = computed(() => m.value?.spreads ?? [])

// Its most common builds, a card each: its rank and share of its sets, then its item, ability and nature, then its
// moves, the most run of them first, as its moves' list has them, each with its type's badge. The data shown's own
// when it has them (a tournament snapshot), else those of every official event of its regulation (generated whole,
// `loadRegulationBuilds`): the most sets there are under one set of rules, a regulation lasting a couple of months, so
// a Pokémon's builds aren't scattered thin as they would be at an event or two, nor at Day 2's teams alone.
// Until its regulation has had an event, those of the regulation before it, said so over them (`buildsRegulation`).
// Which events count for its builds: the official ones always, and the online ones too while the Pokémon has no usage
// data in the dataset shown (new to the regulation, or too rare), their teams the most there is of it then. Its
// tournaments are the official events, the online ones alone while its regulation has had none (`noOfficial`).
const eventsPicked = computed<EventsPicked>(() => (noData.value ? 'both' : 'official'))
/** Whether the regulation its data is of has had no official event: its unofficial ones count then. */
const noOfficial = computed(() => !!snapshot.value && !eventsOf(snapshot.value.regulation).length)
// Its usage chart's options, and whether it draws the unofficial tournaments: over the months, when asked to, and in place
// of them while the current regulation has no usage data.
const chartOptions = useUsageChartOptions()
const { noUsageYet } = chartOptions
const chartOnline = computed(() => chartOptions.unofficial.value || noUsageYet.value)
// The online events, and every one's few numbers, only while they count here: there are thousands.
const onlineUsage = shallowRef<Record<string, EventUsage> | null>(null)
watch(
  [noOfficial, eventsPicked, chartOnline],
  ([none, picked, charted]) => {
    if (none || charted || picked !== 'official') void loadOnlineEvents()
    if ((none || charted) && !onlineUsage.value) void loadEventUsage('online').then((u) => (onlineUsage.value = u))
  },
  { immediate: true },
)

const regulationBuilds = shallowRef<{
  /** The regulation shown, and the one the builds are of; the events picked, and those the builds are of (the official
   * ones before, while online events have none yet). */
  picked: EventsPicked
  used: EventsPicked
  /** The Pokémon it was loaded for. */
  id: PokemonId
  shown: string
  regulation: string
  fallback: boolean
  builds: Partial<Record<PokemonId, RegulationBuilds>>
}>()
/** The day a regulation's data starts: its earliest dataset's. */
const regulationStart = (r: string) =>
  GENERATED_SNAPSHOTS.filter((s) => s.regulation === r).reduce<string | undefined>(
    (a, s) => (!a || s.from < a ? s.from : a),
    undefined,
  )
watch(
  [
    () => (snapshot.value && !snapshot.value.capabilities.includes('builds') ? snapshot.value.regulation : undefined),
    eventsPicked,
    id,
  ],
  async ([shown, picked, pid]) => {
    // Its online builds or not hangs on the Pokémon: loaded again for another (each set of builds loaded once).
    const r = regulationBuilds.value
    if (!shown || (r?.shown === shown && r.picked === picked && (picked === 'official' || r.id === pid))) return
    // Official, the regulation's own, or the one before's while it has had none (`buildsRegulation`). Online too, the
    // regulation's own, with its official ones if it has any, else alone; with no online builds of it either, the
    // official ones alone as above.
    let used: EventsPicked = 'official'
    let from = buildsRegulation(shown, regulationStart(shown))
    let b = from ? await loadRegulationBuilds(from.regulation) : {}
    if (picked === 'both') {
      const own = !from?.fallback
      const online = await loadRegulationBuilds(shown, own ? 'both' : 'online')
      if (online[pid]) {
        used = own ? 'both' : 'online'
        from = { regulation: shown, fallback: false }
        b = online
      }
    }
    if (snapshot.value?.regulation === shown && eventsPicked.value === picked && id.value === pid)
      regulationBuilds.value = {
        picked,
        used,
        id: pid,
        shown,
        regulation: from?.regulation ?? shown,
        fallback: !!from?.fallback,
        builds: b,
      }
  },
  { immediate: true },
)
const buildsFrom = computed(() => {
  if (m.value?.builds) return { builds: m.value.builds, sets: m.value.teams, events: undefined }
  const r = regulationBuilds.value
  const own = r && r.shown === snapshot.value?.regulation ? r.builds[id.value] : undefined
  return own
    ? {
        builds: own.builds,
        sets: own.sets,
        events: [
          ...(r!.used !== 'online' ? EVENTS : []),
          ...(r!.used !== 'official' ? ONLINE_EVENTS.value : []),
        ].filter((e) => e.regulation === r!.regulation),
        used: r!.used,
        regulation: r!.regulation,
      }
    : { builds: [], sets: undefined, events: undefined }
})
// Its builds at a new regulation's unofficial tournaments, while it has had no official one, its recent builds
// (`recentBuilds`), over those of the regulation before's official tournaments, which its builds fall back to until then
// and still tell most; unless those are its builds already (no official ones of it).
/** Its page at the tournaments over a regulation's events of some categories: the way from the events its builds were
 * counted from. */
const monAt = (regulation: string, used: EventsPicked = 'official') => ({
  name: 'tournamentMon',
  params: { id: id.value },
  query: {
    w: formatWindow({ kind: 'regulation', regulation }),
    cat: formatCategories(used === 'both' ? ['official', 'online'] : [used]),
  },
})
/** Its page at the tournaments (`TournamentMonView`), over the events of the regulation its data is of: the online
 * ones too while the regulation has had no official one. */
const monAtTournaments = computed(() => {
  const regulation = snapshot.value?.regulation
  if (!regulation) return { name: 'tournamentMon', params: { id: id.value } }
  return {
    name: 'tournamentMon',
    params: { id: id.value },
    query: {
      w: formatWindow({ kind: 'regulation', regulation }),
      ...(noOfficial.value && { cat: formatCategories(['official', 'online']) }),
    },
  }
})
const onlineBuilds = shallowRef<{ regulation: string; builds: Partial<Record<PokemonId, RegulationBuilds>> }>()
watch(
  newcomersReg,
  async (r) => {
    if (!r || onlineBuilds.value?.regulation === r) return
    const b = await loadRegulationBuilds(r, 'online')
    if (newcomersReg.value === r) onlineBuilds.value = { regulation: r, builds: b }
  },
  { immediate: true },
)
// Only its main builds are listed, the rest on its page at the tournaments, which each list's line leads to: those on
// `BUILD_MIN` of its sets, and its first `BUILDS_LEAST` whatever theirs.
const BUILD_MIN = 0.05
const BUILDS_LEAST = 5
const topBuilds = <T extends { share: number }>(list: readonly T[]) =>
  list.filter((b, i) => i < BUILDS_LEAST || b.share >= BUILD_MIN)
const recentFrom = computed(() => {
  const r = newcomersReg.value
  const own = r && onlineBuilds.value?.regulation === r ? onlineBuilds.value.builds[id.value] : undefined
  if (!own || m.value?.builds || buildsFrom.value.regulation === r) return undefined
  return { ...own, regulation: r!, events: ONLINE_EVENTS.value.filter((e) => e.regulation === r) }
})
const recentBuilds = computed(() =>
  topBuilds(heldBack.value ? [] : (recentFrom.value?.builds ?? [])).map((b) => ({
    ...b,
    moves: [...b.moves].sort((x, y) => (moveShares.value[y] ?? 0) - (moveShares.value[x] ?? 0)),
    teams: Math.round(b.share * (recentFrom.value?.sets ?? 0)),
  })),
)

const builds = computed(() =>
  topBuilds(heldBack.value ? [] : buildsFrom.value.builds).map((b) => ({
    ...b,
    moves: [...b.moves].sort((x, y) => (moveShares.value[y] ?? 0) - (moveShares.value[x] ?? 0)),
    // How many teams ran it, from its share of the sets.
    teams: Math.round(b.share * (buildsFrom.value.sets ?? 0)),
  })),
)

/** The regulation before's builds, folded under its recent ones while it has some. */
const pastOpen = useUnfolded(() => `pastBuilds:${id.value}`)
const buildsShown = computed(() => !recentBuilds.value.length || pastOpen.value)

// Its Speeds at its sets, as the speed tiers draw a row, with nothing on: the Speeds its builds reach.
const BARE: SpeedBuild = { ...FASTEST, effect: 'neutral', points: 0 }
const spread = computed(() => (m.value?.speeds ? setSpread(id.value, speedBuilds(m.value.speeds), BARE) : []))
// Against the Pokémon it'll face, as the comparison sets one against another at its sets: every Pokémon of the dataset
// (or its top 50 or 100, as the options at the panel's top right say, `useSpeedOptions`) at its sets, as one spread,
// each counting as much as it's used; with its rare builds left out, as much as what's left of it. The chart
// says how often it moves first, ties or moves after (`odds`); the speed pages have the rest.
const speedOptions = useSpeedOptions()
const metaSpeeds = computed((): SpreadPoint[] => {
  const d = data.value
  if (!d) return []
  const top = speedOptions.field.value === 'all' ? Infinity : Number(speedOptions.field.value)
  const bySpeed = new Map<number, number>()
  let total = 0
  for (const [pid, x] of Object.entries(d)) {
    if (!x?.usage || !x.speeds || !POKEMON[pid as PokemonId] || x.rank > top) continue
    const builds = speedBuilds(x.speeds)
    const kept = speedOptions.rare.value ? builds.filter((b) => b.share >= MIN_SHARE) : builds
    const w = (x.usage * kept.reduce((n, b) => n + b.share, 0)) / builds.reduce((n, b) => n + b.share, 0)
    if (!w) continue
    for (const p of setSpread(pid as PokemonId, kept, BARE)) {
      bySpeed.set(p.speed, (bySpeed.get(p.speed) ?? 0) + p.share * w)
    }
    total += w
  }
  return [...bySpeed].map(([speed, w]) => ({ speed, share: w / total, builds: [] })).sort((a, b) => b.speed - a.speed)
})
// The meta's most used Pokémon at their most common Speed, over its own on the same axis (`SpeedSpread`): the data
// shown's, and, new to a regulation it has none of yet, those its tournaments have (`metaSpeeds.ts`).
const phone = useMediaQuery('(max-width: 720px)')
const mons = computed(() => {
  if (!data.value) return []
  const all = snapshot.value?.regulation === REGULATION && fed.value !== 'failed' ? fed.value : null
  return speedsOfMeta(data.value, all && { data: all.data, past: past.value })
    .filter((x) => x.id !== id.value)
    .slice(0, phone.value ? 16 : 30)
})
// The speed tiers with it as yours, at its most common build (as picking it there puts it).
const commonBuild = computed(() => m.value?.speeds && speedBuilds(m.value.speeds)[0])
const tiersQuery = computed(() => {
  const b = commonBuild.value
  return { mine: id.value, mynat: b ? b.effect : 'neutral', mypts: String(b ? b.points : 0) }
})
// The bulk and power tiers with it as yours (at its most common build there, as picking it there puts it); power on the
// side its sets attack on more (the page's default, physical, otherwise).
const powerQuery = computed(() => {
  const d = m.value
  const special = !!d && attackOf(id.value, d, 'special').attacks > attackOf(id.value, d, 'physical').attacks
  return { mine: id.value, ...(special && { side: 'special' }) }
})
// The comparison with it as yours, at its most common build too.
const compareQuery = computed(() => {
  const b = commonBuild.value
  return { a: id.value, ...(b && { anat: b.effect, apts: String(b.points) }) }
})
// Its side: its sets, or its most common Speed alone.
const mostCommon = computed(() => (spread.value.length ? commonSpeed(spread.value) : null))
const mySpeeds = computed((): SpreadPoint[] =>
  speedOptions.mine.value === 'common' && mostCommon.value !== null
    ? [{ speed: mostCommon.value, share: 1, builds: [] }]
    : spread.value,
)
const fieldOdds = computed(() =>
  mySpeeds.value.length && metaSpeeds.value.length ? odds(mySpeeds.value, metaSpeeds.value, false) : null,
)
// What the odds are of, as the options say.
const fieldTip = computed(() => {
  const { mine, field, rare } = speedOptions
  return [
    mine.value === 'common'
      ? t('usageMon.fieldTipCommon', { speed: mostCommon.value ?? '' })
      : t('usageMon.fieldTipSets'),
    field.value === 'all' ? t('usageMon.fieldTipAll') : t('usageMon.fieldTipTop', { n: field.value }),
    rare.value && t('usageMon.fieldTipRare', { pct: percent(MIN_SHARE) }),
  ]
    .filter(Boolean)
    .join(' ')
})

// Its usage over the dataset's series, a month each, when the series has more than one.
const history = shallowRef<MetaHistory | null>(null)
watch(
  snapshot,
  async (s) => {
    history.value = null
    const h = s ? await loadHistory(s) : null
    if (snapshot.value === s) history.value = h
  },
  { immediate: true },
)
// Its usage chart's columns (`UsageChart`): every month of the series, of each regulation it was legal in (M-A's, M-B's
// and M-C's), with the tournaments' usage over each month's days when asked for; then, while the current regulation has no
// usage data, its tournaments, the unofficial ones by week, as its page there has them (`trendOf`).
const months = computed((): UsageColumn[] => {
  const h = history.value
  const row = h?.pokemon[id.value]
  if (!h || !row) return []
  const used = new Set(h.snapshots.filter((_, i) => row[i]).map((s) => s.regulation))
  const legal = (reg: string) => used.has(reg) || (pastRoster(reg)?.includes(id.value) ?? true)
  const at = snapshot.value?.standIn ?? snapshot.value?.id
  const tournaments = (s: MetaSnapshot, category: 'official' | 'online', usage: Record<string, EventUsage> | null) => {
    if (
      !usage ||
      !chartOptions.overMonths.value ||
      !chartOptions[category === 'online' ? 'unofficial' : 'official'].value
    )
      return undefined
    const events = chartEvents(category).filter(
      (e) => e.regulation === s.regulation && e.date >= s.from && e.date <= s.to,
    )
    return shareAt(id.value, usage, events)?.usage
  }
  return h.snapshots.flatMap((s, i): UsageColumn[] => {
    if (!legal(s.regulation)) return []
    const [rank, usage] = row[i] ?? []
    const official = tournaments(s, 'official', officialUsage.value)
    const unofficial = tournaments(s, 'online', onlineUsage.value)
    return [
      {
        key: s.id,
        regulation: s.regulation,
        label: new Date(`${s.from}T00:00:00Z`).toLocaleDateString(locale.value, { month: 'short', timeZone: 'UTC' }),
        title: datasetDates(s),
        month: true,
        values: {
          ...(usage !== undefined && { usage }),
          ...(official !== undefined && { official }),
          ...(unofficial !== undefined && { unofficial }),
        },
        rank,
        current: s.id === at,
        shown: s.id === at,
      },
    ]
  })
})
/** The tournaments of a category the chart counts: the online ones of as many players as its page there does. */
const chartEvents = (category: 'official' | 'online') =>
  eventsIn([category]).filter((e) => category === 'official' || e.players >= ONLINE_MIN)
const weeks = computed((): UsageColumn[] => {
  if (!noUsageYet.value || !officialUsage.value || !onlineUsage.value) return []
  const events = [...chartEvents('official'), ...chartEvents('online')].filter((e) => e.regulation === REGULATION)
  const all = trendOf(id.value, { ...officialUsage.value, ...onlineUsage.value }, events, new Set())
  const list = all.filter((p) => chartOptions[p.event ? 'official' : 'unofficial'].value)
  // None of them drawn: the regulation still has its place, empty.
  if (all.length && !list.length)
    return ['blank-1', 'blank-2'].map((key) => ({
      key,
      regulation: REGULATION,
      label: '',
      title: '',
      values: {},
      month: false,
      current: false,
      shown: false,
      blank: true,
    }))
  return list.map((p, i) => ({
    key: p.key,
    regulation: p.regulation,
    label: eventDate(p.date, false),
    title: p.event ? `${p.event.name}, ${eventDate(p.date)}` : t('usageMon.weekOf', { date: eventDate(p.date) }),
    teams: p.teams,
    month: false,
    values: p.event ? { official: p.usage } : { unofficial: p.usage },
    current: i === list.length - 1 && snapshot.value?.regulation === REGULATION,
    shown: false,
  }))
})
/** The latest of the regulation the page is of stands out: its tournaments' over the month standing in for it. */
const usageColumns = computed(() =>
  weeks.value.some((w) => w.current)
    ? [...months.value.map((x) => ({ ...x, current: false })), ...weeks.value]
    : [...months.value, ...weeks.value],
)
const usageShown = computed(() => usageColumns.value.length > 1)

// Its tournaments, an overview of its page there (`monAtTournaments`): that page's numbers over the same events, those of
// the regulation its data is of (`monEvents.ts`, from every event's few numbers, so no standings load), its best teams,
// and its usage at the latest official events: the regulation's, or, while it has had none, the regulation before's.
const officialUsage = shallowRef<Record<string, EventUsage> | null>(null)
void loadEventUsage().then((u) => (officialUsage.value = u))
/** The fewest players an online event counted has, as that page's default. */
const ONLINE_MIN = Number(parseMinPlayers(undefined))
const overview = computed(() => {
  const regulation = snapshot.value?.regulation
  const official = officialUsage.value
  if (!regulation || !official || (noOfficial.value && !(onlineUsage.value && ONLINE_EVENTS.value.length))) return null
  const usage = noOfficial.value ? { ...official, ...onlineUsage.value } : official
  const pool = (noOfficial.value ? eventsIn(['official', 'online']) : eventsIn(['official'])).filter(
    (e) => e.category !== 'online' || e.players >= ONLINE_MIN,
  )
  const window = { kind: 'regulation', regulation } as const
  const events = eventsOfWindow(window, pool)
  const numbers = monNumbers(id.value, usage, events)
  return numbers && { regulation, numbers, before: monBefore(id.value, usage, window, events, pool) }
})
/** Its best placing's player, from that event's standings, loaded once the panel is near the screen (as its best teams). */
const overviewNumbers = computed(() => {
  const o = overview.value
  if (!o) return null
  const { best } = o.numbers
  return { ...o.numbers, best: { ...best, player: playerOf(best.event.id, best.placing)?.player } }
})
// Its teams' win rate, under its name: the same numbers', from as many teams up.
const winRate = computed(() => {
  const o = overview.value
  if (!o || o.numbers.n < MIN_TEAMS) return null
  const { wins, losses } = o.numbers
  const games = wins + losses
  return games
    ? {
        rate: wins / games,
        tip: t(noOfficial.value ? 'usageMon.winRateTipOnline' : 'usageMon.winRateTip', {
          wins: wins.toLocaleString(locale.value),
          games: games.toLocaleString(locale.value),
          regulation: o.regulation,
        }),
      }
    : null
})
/** How many of the latest official events are listed, those with it alone. */
const EVENTS_TOP = 5
const latest = computed(() => {
  const shown = snapshot.value?.regulation
  const from = shown ? buildsRegulation(shown, regulationStart(shown)) : undefined
  if (!from || !officialUsage.value) return []
  return eventRows(id.value, officialUsage.value, eventsOf(from.regulation)).slice(0, EVENTS_TOP)
})
const tournamentsShown = computed(() => !!overview.value || latest.value.length > 0 || topPicks.value.length > 0)

// Its top teams, leading the panel: its best-placed team at each event (its placing from every event's few numbers,
// `best`), the `TOP_TEAMS` best of them, whatever their regulation (`betterPlaced`), shown the latest first; the player
// and their six from those events' standings, the few it takes loaded once the panel is near the screen. Each leads to
// the player's page there.
const TOP_TEAMS = 3
const topPicks = computed(() => {
  const u = officialUsage.value
  if (!u) return []
  // `EVENTS` is the latest first, and the sort keeps that order among those placed alike.
  return EVENTS.flatMap((e) => bestAt(id.value, u, e) ?? [])
    .sort((a, b) => (betterPlaced(a, b) ? -1 : betterPlaced(b, a) ? 1 : 0))
    .slice(0, TOP_TEAMS)
    .sort((a, b) => b.event.date.localeCompare(a.event.date))
})
const tournamentsEl = useTemplateRef<HTMLElement>('tournamentsEl')
const tournamentsNear = shallowRef(false)
useIntersectionObserver(tournamentsEl, ([e]) => e?.isIntersecting && (tournamentsNear.value = true), {
  rootMargin: '400px 0px',
})
// Drawn from the standings loaded so far (`playerOf`), so that coming back to the page they're there at once, the list
// not moving under where it's scrolled back to; those not loaded yet loaded once the panel is near the screen.
const topTeams = computed(() =>
  topPicks.value.flatMap((x) => {
    const s = playerOf(x.event.id, x.placing)
    return s ? [{ ...x, player: s.player, country: s.country, team: s.team.map((slot) => slot[0]) }] : []
  }),
)
watch(
  [topPicks, () => overview.value?.numbers.best, tournamentsNear] as const,
  ([picks, best, near]) => {
    if (near) for (const x of [...picks, ...(best ? [best] : [])]) loadStandings(x.event.id).catch(() => undefined)
  },
  { immediate: true },
)

// Its teammates, the least of it, last: the data keeps the ten most common, those on at least this share of its teams.
const TEAMMATE_MIN = LIST_MIN
const teammates = computed(() => (m.value?.teammates ?? []).filter((x) => available(pokemon(x.id))))

// What its stats are and, when there's a meta, what they're set against: the tooltip of the icon by their total, drawn
// hidden in the page and handed to it.
const statsTipBody = useTemplateRef<HTMLElement>('statsTipBody')

// With no data of its own in the dataset shown (`noData`): the panels with data, in their order, but for what needs its
// usage data, and what needs none in their place: every ability it can have; its whole movepool; its builds and
// tournaments, when it has teams at them (a new Pokémon's builds kept back under `SHARES_MIN`); the ways to the speed, bulk
// and power tiers with it as yours, under its stats (the speed tools say how its Speed fares); and its type matchups.
/** It's new to the regulation shown, which is telling what's new (`newsPhase`). */
const newHere = computed(() => !!newsPhaseOf(snapshot.value) && isNew('pokemon', id.value))
// Its moves with no data: those its tournament builds run, when it has some there, folded until "All" adds the rest of
// its movepool under them; else its whole movepool. Their builds are a few, so no share is said, only which they are.
const builtMoves = computed(() =>
  noData.value ? [...new Set(builds.value.flatMap((b) => b.moves))].filter((x) => MOVES[x]) : [],
)
const noDataMoveIds = computed(() => {
  const pool = (learnset.value ?? []).filter((x) => MOVES[x])
  if (!builtMoves.value.length) return pool
  const built = new Set(builtMoves.value)
  return [...builtMoves.value, ...pool.filter((x) => !built.has(x))]
})
const noDataMoveGroups = computed(() =>
  builtMoves.value.length
    ? [
        { label: t('usageMon.movesBuilt'), ids: builtMoves.value },
        { label: t('usageMon.movesRest'), ids: noDataMoveIds.value },
      ]
    : undefined,
)
const noDataSections = computed(() => [
  { id: 'sec-stats', label: t('usageMon.secStats') },
  ...(usageShown.value ? [{ id: 'sec-usage', label: t('usageMon.usageTitle') }] : []),
  { id: 'sec-abilities', label: t('usageMon.abilities') },
  { id: 'sec-moves', label: t('usageMon.moves') },
  ...(builds.value.length || recentBuilds.value.length ? [{ id: 'sec-builds', label: t('usageMon.secBuilds') }] : []),
  ...(tournamentsShown.value ? [{ id: 'sec-tournaments', label: t('usageMon.secTournaments') }] : []),
  { id: 'sec-matchups', label: t('pokemon.defense') },
])

// Its sections, as the row of links at its top lists them: those it shows.
const sections = computed(() =>
  [
    { id: 'sec-stats', label: t('usageMon.secStats'), shown: true },
    { id: 'sec-usage', label: t('usageMon.usageTitle'), shown: usageShown.value },
    { id: 'sec-abilities', label: t('usageMon.abilities'), shown: true },
    { id: 'sec-moves', label: t('usageMon.moves'), shown: moves.value.length > 0 },
    { id: 'sec-items', label: t('usageMon.items'), shown: items.value.length > 0 },
    { id: 'sec-builds', label: t('usageMon.secBuilds'), shown: builds.value.length + recentBuilds.value.length > 0 },
    { id: 'sec-speed', label: t('usageMon.speed'), shown: spread.value.length > 0 },
    {
      id: 'sec-spreads',
      label: t(spreads.value.length ? 'usageMon.secSpreads' : 'usageMon.natures'),
      shown: spreads.value.length > 0 || natures.value.length > 0,
    },
    { id: 'sec-tournaments', label: t('usageMon.secTournaments'), shown: tournamentsShown.value },
    { id: 'sec-teammates', label: t('usageMon.teammates'), shown: teammates.value.length > 0 },
    { id: 'sec-matchups', label: t('pokemon.defense'), shown: true },
  ].filter((x) => x.shown),
)
</script>

<template>
  <template v-if="exists">
    <!-- The data shown, on the row of the way back: what the whole page is of. -->
    <Teleport to="#back-actions-metaPokemon" defer>
      <MetaDialog />
    </Teleport>
    <!-- The way to its page at the tournaments, beside it; on phones, a row of its own under that one. -->
    <Teleport to="#back-actions-metaPokemon" defer :disabled="phone">
      <AppLink :to="monAtTournaments" class="btn small quiet tinted to-mon"
        ><Trophy :size="16" aria-hidden="true" /><span>{{ t('usageMon.toMonShort') }}</span></AppLink
      >
    </Teleport>

    <!-- The heading: who, its stats and what its sets do to them, and how much it's used. -->
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav v-if="m" :sections="sections" />
    <SectionNav v-else-if="noData" :sections="noDataSections" />

    <div
      id="sec-stats"
      class="panel head meta-swap"
      :class="{ 'meta-stale': loading, 'with-menu': noData && !spread.length }"
    >
      <PokemonImage :id="id" class="sprite" :mon :alt="refName(ref_)">
        <PokemonIcon :id="id" :scale="2" />
      </PokemonImage>
      <div class="facts">
        <EntryTitle :to="ref_" meta />
        <div class="types">
          <AppLink v-for="ty in mon.types" :key="ty" :to="{ name: 'types', params: { type: ty } }">
            <TypeIcon v-tip.slow="typeName(ty)" :type="ty" />
          </AppLink>
          <span v-tip="t('pokemon.weight')" class="weight muted">{{ mon.weight }} kg</span>
        </div>
        <!-- Its other formes, each a link to its meta page. -->
        <div v-if="formes.length > 1" class="formes">
          <span class="muted">{{ t('pokemon.formes') }}</span>
          <PokemonChips :ids="formes" :current="id" formes meta />
        </div>
        <!-- How much it's used, smaller: its rank and usage, with their changes, and under them its teams' win rate and how
             often it's brought. -->
        <!-- With no data: new to the regulation (tagged, the band under the heading saying the rest), or not in the dataset; and its teams' win rate at the
             tournaments, when it has some there. -->
        <p v-if="noData && (newHere || !newWithout || winRate)" class="used-row secondary">
          <span v-if="newHere || !newWithout" class="used-part">
            <span v-if="newHere" class="news-tag">{{ t('news.tag') }}</span>
            <span v-if="!newWithout" class="muted">{{ t('usageMon.noDataShort') }}</span>
          </span>
          <span v-if="winRate" class="used-part"
            ><Trophy class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(winRate.rate) }}</strong>
            <span v-tip="winRate.tip" class="muted tipped">{{ t('usageMon.winRate') }}</span></span
          >
        </p>
        <div v-if="inData" class="used">
          <p class="used-row">
            <LegalTag
              v-if="inData.legalIn && snapshot?.regulations"
              :legal-in="inData.legalIn"
              :regulations="snapshot.regulations"
            />
            <span class="used-part"
              ><strong>#{{ inData.rank }}</strong>
              <span v-if="climb" class="climb" :class="climb > 0 ? 'up' : 'down'"
                >{{ climb > 0 ? '▲' : '▼' }}{{ Math.abs(climb) }}</span
              ><span v-else-if="previous && !inData.prev" class="climb fresh">{{ t('usage.new') }}</span></span
            >
            <!-- Its usage only with no chart under it that says it. -->
            <span v-if="inData.usage !== undefined && !(usageShown && months.length)" class="used-part"
              ><strong>{{ percent(inData.usage) }}</strong>
              <span v-tip="t('usage.usageTip')" class="muted tipped">{{ t('usageMon.usage') }}</span>
              <span v-if="change !== undefined" class="climb" :class="change > 0 ? 'up' : change < 0 && 'down'">{{
                points(change)
              }}</span></span
            >
          </p>
          <p v-if="winRate || inData.brought !== undefined" class="used-row secondary">
            <span v-if="winRate" class="used-part"
              ><Trophy class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(winRate.rate) }}</strong>
              <span v-tip="winRate.tip" class="muted tipped">{{ t('usageMon.winRate') }}</span></span
            >
            <span v-if="inData.brought !== undefined" class="used-part"
              ><Swords class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(inData.brought) }}</strong>
              <span v-tip="t('usage.broughtTip')" class="muted tipped">{{ t('usageMon.brought') }}</span></span
            >
          </p>
        </div>
      </div>
      <!-- Its stats as the dex has them. -->
      <div class="stats-col">
        <table class="stats">
          <tbody>
            <tr v-for="st in stats" :key="st.s">
              <th class="muted">{{ t(`stat.${st.s}`) }}</th>
              <td v-tip="t('stats.base', { base: st.base })" class="r num">{{ st.v }}</td>
              <td v-tip="st.tip" class="bar-cell">
                <span class="track" :class="{ compared: st.band }">
                  <span v-if="st.band" class="band" :style="st.band"></span>
                  <span class="stat-bar" :style="{ width: st.width, background: st.color }"></span>
                  <span v-if="st.median" class="median" :style="{ left: st.median }"></span>
                </span>
              </td>
            </tr>
            <tr class="total">
              <th v-tip="t('stat.bstFull')" class="muted">{{ t('stat.bst') }}</th>
              <td class="r num">{{ gameTotal(mon) }}</td>
              <!-- What the stats are, and what they're set against, an icon's tooltip (tapped on phones). -->
              <td>
                <span
                  v-tip="statsTipBody"
                  class="stats-info"
                  tabindex="0"
                  role="img"
                  :aria-label="statsTipBody?.textContent ?? undefined"
                >
                  <Info :size="14" aria-hidden="true" />
                </span>
                <div hidden>
                  <div ref="statsTipBody" class="stats-tip">
                    <p class="tip-title">{{ t('usageMon.statsTip.head') }}</p>
                    <ul>
                      <li>{{ t('usageMon.statsTip.base') }}</li>
                      <li>{{ t('usageMon.statsTip.points') }}</li>
                      <li>{{ t('usageMon.statsTip.nature') }}</li>
                    </ul>
                    <template v-if="field">
                      <p class="tip-title">{{ t('usageMon.statsTip.vsHead') }}</p>
                      <p>{{ t('usageMon.statsTip.vs') }}</p>
                      <p class="tip-key"><span class="key-band"></span>{{ t('usageMon.statsTip.band') }}</p>
                      <p class="tip-key"><span class="key-median"></span>{{ t('usageMon.statsTip.median') }}</p>
                    </template>
                  </div>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <!-- With no Speed panel, the ways to the speed pages and the bulk and power tiers, a drop-down at its top right (the damage
           calculator's "…"). -->
      <OptionsMenu
        v-if="noData && !spread.length"
        v-slot="{ close }"
        class="head-menu"
        :title="t('usageMon.toolsMenu')"
        :icon="Ellipsis"
      >
        <AppLink class="menu-item" :to="{ name: 'speedTiers', query: tiersQuery }" @click="close()">{{
          t('usageMon.toTiers')
        }}</AppLink>
        <AppLink class="menu-item" :to="{ name: 'speedCompare', query: { a: id } }" @click="close()">{{
          t('usageMon.toCompare')
        }}</AppLink>
        <AppLink class="menu-item" :to="{ name: 'bulkTiers', query: { mine: id } }" @click="close()">{{
          t('usageMon.toBulk')
        }}</AppLink>
        <AppLink class="menu-item" :to="{ name: 'powerTiers', query: { mine: id } }" @click="close()">{{
          t('usageMon.toPower')
        }}</AppLink>
      </OptionsMenu>
    </div>

    <!-- A new Pokémon's panels drawn from its tournaments, or kept back: said in view, with the way to see them anyway. -->
    <div
      v-if="fedState && fedState !== 'loading'"
      class="fed meta-swap"
      :class="{ warn: fedState === 'thin' && thinShown, 'meta-stale': loading }"
      role="note"
    >
      <p v-if="fedState === 'failed'">{{ t('usageMon.fedFailed') }}</p>
      <p v-else-if="fedState === 'none'">{{ t('usageMon.fedNone') }}</p>
      <p v-else>
        <template
          v-for="(part, i) in tSlots(
            fedState === 'enough' ? 'usageMon.fed' : thinShown ? 'usageMon.fedThinShown' : 'usageMon.fedThin',
          )"
          :key="i"
        >
          <template v-if="typeof part === 'string'">{{ part }}</template>
          <template v-else-if="part.slot === 'n'">{{ fedSets.toLocaleString(locale) }}</template>
          <AppLink v-else :to="monAt(REGULATION, fedMeta!.used)">{{
            t(`usageMon.fedEvents.${fedMeta!.used}`, { reg: REGULATION })
          }}</AppLink>
        </template>
      </p>
      <button v-if="fedState === 'thin'" type="button" class="btn small" @click="thinShown = !thinShown">
        {{ t(thinShown ? 'usageMon.fedHide' : 'usageMon.fedShow') }}
      </button>
    </div>

    <!-- Its usage over time: the months of the dataset's series, and the tournaments of a regulation with none yet. -->
    <section v-if="usageShown" id="sec-usage" class="panel usage-panel meta-swap" :class="{ 'meta-stale': loading }">
      <!-- Its title for a screen reader alone: no row for it, the options in the corner beside the chart. -->
      <h2 class="usage-title">{{ t('usageMon.usageTitle') }}</h2>
      <UsageChart :columns="usageColumns" :regulation="snapshot?.regulation" :label="t('usageMon.usageTitle')" />
      <!-- Its lines' keys, the tournaments' shown or not. -->
      <OptionsMenu :title="t('usageMon.usageOptions')" class="usage-options">
        <span v-if="months.length" class="usage-line"
          ><span class="usage-key" aria-hidden="true"></span>{{ t('usageMon.series.usage') }}</span
        >
        <label v-for="s in ['official', 'unofficial'] as const" :key="s"
          ><input v-model="chartOptions[s].value" type="checkbox" /><span
            class="usage-key"
            :class="s"
            aria-hidden="true"
          ></span
          >{{ t(`usageMon.series.${s}`) }}</label
        >
        <label v-if="months.length && noUsageYet"
          ><input
            v-model="chartOptions.past.value"
            type="checkbox"
            :disabled="!chartOptions.official.value && !chartOptions.unofficial.value"
          />{{ t('usageMon.pastToo') }}</label
        >
      </OptionsMenu>
    </section>

    <!-- With no data: every ability it can have and its whole movepool, as the panels with data have them. -->
    <template v-if="noData && !m && fedState !== 'loading'">
      <section id="sec-abilities" class="panel abilities-panel meta-swap" :class="{ 'meta-stale': loading }">
        <div class="panel-head">
          <h2>{{ t('usageMon.abilities') }}</h2>
          <ListOptions />
        </div>
        <ul class="abilities">
          <li v-for="a in abilities" :key="a.key">
            <span class="ability-head"><DexRef :to="a.ref" meta class="ability-name" /></span>
            <p v-if="showDescriptions" class="muted small ability-desc">
              <DexText :text="description('ability', a.key)?.short ?? ''" />
            </p>
          </li>
        </ul>
      </section>
      <section id="sec-moves" class="panel meta-swap" :class="{ 'meta-stale': loading }">
        <MoveTable
          v-if="learnset"
          :ids="noDataMoveIds"
          :groups="noDataMoveGroups"
          :top="!movepool && builtMoves.length ? builtMoves.length : undefined"
          :kinds="MOVE_KINDS"
          :descriptions="showDescriptions"
          no-pp
          stacked
          inline
        >
          <h2>{{ t('usageMon.moves') }}</h2>
          <template #end><ListOptions /></template>
        </MoveTable>
        <template v-else>
          <h2>{{ t('usageMon.moves') }}</h2>
          <p class="muted">…</p>
        </template>
        <MoreToggle v-if="builtMoves.length" v-model:all="movepool" :top="builtMoves.length" />
      </section>
    </template>

    <template v-if="m">
      <!-- Its abilities, a panel of their own: each with the share of its sets running it and what it does. -->
      <section id="sec-abilities" class="panel abilities-panel meta-swap" :class="{ 'meta-stale': loading }">
        <div class="panel-head">
          <h2>{{ t('usageMon.abilities') }}</h2>
          <ListOptions />
        </div>
        <ul class="abilities">
          <li
            v-for="(a, i) in abilities"
            :key="a.key"
            :class="{ main: i === 0 && a.share && !newPicks.tips.ability[a.key] }"
          >
            <span class="ability-head">
              <span class="ability-named"
                ><DexRef :to="a.ref" meta class="ability-name" /><span
                  v-if="newPicks.tips.ability[a.key]"
                  v-tip="newPicks.tips.ability[a.key]"
                  class="news-tag"
                  >{{ t('news.tag') }}</span
                ></span
              >
              <span class="num">{{
                newPicks.tips.ability[a.key] ? '—' : a.share === undefined ? under : shareText(a.share, countOf)
              }}</span>
            </span>
            <span class="bar" :style="{ '--share': newPicks.tips.ability[a.key] ? 0 : (a.share ?? 0) }"></span>
            <p v-if="showDescriptions" class="muted small ability-desc">
              <DexText :text="description('ability', a.key)?.short ?? ''" />
            </p>
          </li>
        </ul>
      </section>
      <!-- What its sets run: moves, items, abilities. -->
      <div class="cards meta-swap" :class="{ 'meta-stale': loading }">
        <section v-if="moves.length" id="sec-moves" class="panel card moves-card" @focusin="movesTouched = true">
          <MoveTable
            :ids="moveIds"
            :top="movepool ? undefined : SETS_MOVES"
            :shares="moveShares"
            :fresh="newPicks.tips.move"
            :under
            :of="countOf"
            :descriptions="showDescriptions"
            :kinds="MOVE_KINDS"
            no-pp
            stacked
            inline
          >
            <h2>{{ t('usageMon.moves') }}</h2>
            <template #end><ListOptions /></template>
          </MoveTable>
          <!-- Its sets' top, or its whole movepool: under the list, as every folded list's. -->
          <MoreToggle v-model:all="movepool" :top="SETS_MOVES" />
        </section>
        <section v-if="items.length" id="sec-items" class="panel card items-card">
          <div class="panel-head">
            <h2>{{ t('usageMon.items') }}</h2>
            <ListOptions />
          </div>
          <p v-if="megaStones.length" class="muted small builds-of">{{ t('usageMon.itemsMegas') }}</p>
          <ItemList
            :items="items"
            :shares="itemShares"
            :of="itemsOf"
            :fresh="newPicks.tips.item"
            :no-descriptions="!showDescriptions"
          />
        </section>
      </div>
    </template>

    <!-- Its most common whole builds, a card each, side by side, wrapping: from the tournaments' team lists, so shown
         with no usage data too. -->
    <section
      v-if="builds.length || recentBuilds.length"
      id="sec-builds"
      class="panel meta-swap"
      :class="{ 'meta-stale': loading }"
    >
      <div class="panel-head">
        <h2>{{ t('usageMon.builds') }}</h2>
      </div>
      <!-- A new regulation's recent builds, from its unofficial tournaments, while it has had no official one. -->
      <template v-if="recentFrom && recentBuilds.length">
        <h3 class="builds-sub">{{ t('usageMon.recentBuilds') }}</h3>
        <p class="muted small builds-of">
          <template v-for="(part, i) in tSlots('usageMon.recentBuildsOf')" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <template v-else-if="part.slot === 'n'">{{ recentFrom.sets.toLocaleString(locale) }}</template>
            <AppLink v-else :to="monAt(recentFrom.regulation, 'online')">{{
              t('usageMon.buildsEventsOnline', { n: recentFrom.events.length, regulation: recentFrom.regulation })
            }}</AppLink>
          </template>
        </p>
        <BuildCards
          :pokemon="id"
          :builds="recentBuilds"
          :regulation="recentFrom.regulation"
          :of="countOf"
          events="online"
          :remember="`recentBuilds:${id}`"
          top-only
        />
        <h3 v-if="builds.length" class="past-builds">
          <button type="button" :aria-expanded="pastOpen" @click="pastOpen = !pastOpen">
            <component :is="pastOpen ? ChevronUp : ChevronDown" :size="16" aria-hidden="true" />{{
              t('usageMon.pastBuilds', { reg: buildsFrom.regulation ?? '' })
            }}
          </button>
        </h3>
      </template>
      <template v-if="buildsShown">
        <p v-if="buildsFrom.events?.length" class="muted small builds-of">
          <template v-for="(part, i) in tSlots('usageMon.buildsFromEvents')" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <template v-else-if="part.slot === 'n'">{{ buildsFrom.sets!.toLocaleString(locale) }}</template>
            <AppLink
              v-else-if="buildsFrom.events.length === 1"
              :to="{ name: 'tournament', params: { id: buildsFrom.events[0]!.id } }"
              >{{ buildsFrom.events[0]!.name }}</AppLink
            >
            <AppLink v-else :to="monAt(buildsFrom.regulation!, buildsFrom.used)">{{
              t(
                buildsFrom.used === 'online'
                  ? 'usageMon.buildsEventsOnline'
                  : buildsFrom.used === 'both'
                    ? 'usageMon.buildsEventsBoth'
                    : 'usageMon.buildsEvents',
                { n: buildsFrom.events.length, regulation: buildsFrom.regulation! },
              )
            }}</AppLink>
          </template>
        </p>
        <p v-else-if="buildsFrom.sets" class="muted small builds-of">
          {{ t('usageMon.buildsOf', { n: buildsFrom.sets }) }}
        </p>
        <BuildCards
          :pokemon="id"
          :builds
          :regulation="buildsFrom.regulation ?? snapshot?.regulation"
          :of="countOf"
          :events="buildsFrom.used"
          :remember="`builds:${id}`"
          top-only
          :whole="recentBuilds.length > 0"
        />
        <p v-if="recentBuilds.length && buildsFrom.regulation" class="links">
          <AppLink :to="monAt(buildsFrom.regulation, buildsFrom.used)"
            >{{ t('usageMon.pastBuildsAll', { reg: buildsFrom.regulation }) }} ›</AppLink
          >
        </p>
      </template>
      <p class="links">
        <AppLink :to="monAtTournaments">{{ t('usageMon.toMonBuilds') }} ›</AppLink>
      </p>
    </section>

    <template v-if="m">
      <!-- Its Speeds among the meta's, and the ways to the speed pages. -->
      <section v-if="spread.length" id="sec-speed" class="panel meta-swap" :class="{ 'meta-stale': loading }">
        <div class="panel-head">
          <h2>{{ t('usageMon.speed') }}</h2>
          <OptionsMenu :title="t('usageMon.speedOptions')">
            <fieldset>
              <legend>{{ t('usageMon.optMine') }}</legend>
              <label
                ><input v-model="speedOptions.mine.value" type="radio" value="sets" />{{ t('usageMon.optSets') }}</label
              >
              <label
                ><input v-model="speedOptions.mine.value" type="radio" value="common" />{{
                  t('usageMon.optCommon')
                }}</label
              >
            </fieldset>
            <fieldset>
              <legend>{{ t('usageMon.optField') }}</legend>
              <label
                ><input v-model="speedOptions.field.value" type="radio" value="all" />{{ t('usageMon.optAll') }}</label
              >
              <label v-for="n in ['50', '100']" :key="n"
                ><input v-model="speedOptions.field.value" type="radio" :value="n" />{{
                  t('usageMon.optTop', { n })
                }}</label
              >
            </fieldset>
            <label><input v-model="speedOptions.meta.value" type="checkbox" />{{ t('usageMon.optMeta') }}</label>
            <label
              ><input v-model="speedOptions.rare.value" type="checkbox" />{{
                t('usageMon.optRare', { pct: percent(MIN_SHARE) })
              }}</label
            >
          </OptionsMenu>
        </div>
        <SourceNote
          v-if="speedsFrom"
          class="speed-from"
          :source="{ lead: t('source.noUsage'), text: t(`source.points.${speedsFrom}`), rough: true }"
        />
        <SpeedSpread
          :spread
          :counted="mySpeeds"
          :field="metaSpeeds"
          :odds="fieldOdds"
          :odds-tip="fieldTip"
          :mons
          :reach="reachOf(id, BARE)"
          :meta="speedOptions.meta.value"
        />
        <p class="links">
          <AppLink :to="{ name: 'speedTiers', query: tiersQuery }">{{ t('usageMon.toTiers') }} ›</AppLink>
          <AppLink :to="{ name: 'speedCompare', query: compareQuery }">{{ t('usageMon.toCompare') }} ›</AppLink>
        </p>
      </section>

      <!-- Its natures and its most common exact spreads, a chip each. -->
      <section
        v-if="spreads.length || natures.length"
        id="sec-spreads"
        class="panel meta-swap"
        :class="{ 'meta-stale': loading }"
      >
        <h2 v-if="spreads.length" v-tip="t('usageMon.spreadsTip')" class="tipped-head">{{ t('usageMon.spreads') }}</h2>
        <h2 v-else>{{ t('usageMon.natures') }}</h2>
        <NatureBar v-if="natures.length" class="natures" :label="t('usageMon.natures')" :natures :of="countOf" />
        <SpreadChips v-if="spreads.length" :pokemon="id" :spreads />
        <!-- The ways to the bulk and power tiers, with it as yours there, as the Speed panel's to the speed tiers. -->
        <p class="links">
          <AppLink :to="{ name: 'bulkTiers', query: { mine: id } }">{{ t('usageMon.toBulk') }} ›</AppLink>
          <AppLink :to="{ name: 'powerTiers', query: powerQuery }">{{ t('usageMon.toPower') }} ›</AppLink>
        </p>
      </section>
    </template>

    <!-- Its tournaments, an overview of its page there: its numbers over the same events, its best teams, and its usage
         at the latest official ones. -->
    <section v-if="tournamentsShown" id="sec-tournaments" ref="tournamentsEl" class="panel">
      <h2>{{ t('usageMon.tournaments') }}</h2>
      <template v-if="overview && overviewNumbers">
        <p class="muted small over">
          {{ t(noOfficial ? 'usageMon.overUnofficial' : 'usageMon.overOfficial', { reg: overview.regulation }) }}
        </p>
        <MonStats :numbers="overviewNumbers" :before="overview.before" />
      </template>
      <!-- Its top teams, the latest first: a line each, its placing, the player, the event and their six, leading to
           the player's page there. -->
      <div v-if="topTeams.length" class="top-teams">
        <h3 class="top-teams-head">{{ t('usageMon.topTeams') }}</h3>
        <BestTeams :id :teams="topTeams" regulations />
      </div>
      <template v-if="latest.length">
        <h3 class="top-teams-head">{{ t(noOfficial ? 'usageMon.evLatest' : 'usageMon.evOfficial') }}</h3>
        <MonEvents :id :rows="latest" :top="EVENTS_TOP" :remember="`metaMon:${id}`" :regulations="noOfficial" />
      </template>
      <p class="links">
        <AppLink :to="monAtTournaments">{{ t('usageMon.toMon') }} ›</AppLink>
      </p>
    </section>

    <!-- Its teammates, each a link to its own page here. -->
    <section v-if="m && teammates.length" id="sec-teammates" class="panel meta-swap" :class="{ 'meta-stale': loading }">
      <h2 v-tip="t('usageMon.teammatesTip', { share: percent(TEAMMATE_MIN) })" class="tipped-head">
        {{ t('usageMon.teammates') }}
      </h2>
      <TeammateMap :mates="teammates" :of="matesOf" />
    </section>

    <!-- Its types' matchups defending, last: not of the meta, so shown with or without its data. -->
    <section id="sec-matchups" class="panel">
      <h2>{{ t('pokemon.defense') }}</h2>
      <DefenseResults :types="mon.types" bare />
    </section>
  </template>
  <div v-else class="panel">
    <p>{{ t('usageMon.notFound', { id }) }}</p>
  </div>
</template>

<style scoped>
/* Its weight, small after its types. */
.weight {
  margin-left: 4px;
  font-size: 0.8em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* Room above each section for the row of links stuck to the top, when scrolled to it; the moves' and items' table
   headers stick under that row rather than behind it. */
.panel {
  scroll-margin-top: 48px;
}
:deep(.dex-table .head) {
  top: 37px;
}
/* Whose data its panels are drawn from: a slim band, a bar of the accent at its left; of the warning's color, while too
   little of it shows. */
.fed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 16px;
  margin-bottom: 12px;
  padding: 8px 12px;
  border-left: 4px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 8%, var(--panel));
}
.fed.warn {
  border-left-color: var(--warn);
  background: color-mix(in srgb, var(--warn) 10%, var(--panel));
}
.fed p {
  flex: 1 1 280px;
  margin: 0;
}
/* Where its Speeds are from, clear of the chart under it. */
.speed-from {
  margin-bottom: 12px;
}
/* The heading, as the dex's: the sprite, the facts, the stats at the right. */
.head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}
/* With no data, its drop-down of the tools in its top right corner, the facts kept clear of it (on one row, the stats
   are centered below it; the whole panel kept clear would wrap the stats sooner than with data). */
.head.with-menu {
  position: relative;
}
.head.with-menu .facts {
  padding-right: 24px;
}
.head-menu {
  position: absolute;
  top: 6px;
  right: 6px;
}
.sprite {
  flex: none;
  width: 192px;
  height: 192px;
}
.icon-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
}
.facts {
  flex: 1 1 300px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.facts .entry-title {
  margin: 0;
}
.types {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.formes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
/* How much it's used: two lines of their own (rank and usage, then win rate and brought), smaller than the stats. */
.used {
  display: grid;
  gap: 6px;
}
.used-row {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 16px;
  margin: 0;
}
/* The way to its page at the tournaments, as the rankings' to the teams. */
.to-mon {
  align-self: center;
  gap: 6px;
  font-weight: normal;
  text-decoration: none;
}
@media (max-width: 720px) {
  .to-mon {
    width: fit-content;
    margin-bottom: 10px;
  }
}
/* Its usage chart, as low as it goes: the chart, and its options in a narrow column of their own at the top right, so
   that no number runs under them. */
.usage-panel {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  column-gap: 4px;
  padding-block: 8px;
}
.usage-title {
  position: absolute;
  width: 1px;
  height: 1px;
  margin: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.usage-options {
  margin-top: -2px;
}
.usage-line {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.used-part {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  white-space: nowrap;
}
.used strong {
  font-variant-numeric: tabular-nums;
}
/* Win rate and brought, under rank and usage: smaller, all of it (numbers too, not bold) in the muted color. */
.used-row.secondary {
  font-size: 0.9em;
  color: var(--muted);
}
/* Each one's icon before its number: centered on the line, the part's baseline the text's. */
.used-icon {
  flex: none;
  align-self: center;
  color: var(--muted);
}
.used-row.secondary strong {
  font-weight: normal;
}
.tipped,
.tipped-head {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.tipped-head {
  width: fit-content;
}
.climb {
  margin-left: 4px;
  font-size: 0.85em;
  font-weight: bold;
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
.fresh {
  color: var(--accent);
}
/* The stats, as the dex's: label, base, bar; then the points its sets put there. */
.stats-col {
  flex: 1 1 360px;
  min-width: 0;
  max-width: 520px;
  margin-left: auto;
}
/* Its abilities: a card each, side by side as there's room, its name and share over a bar, what it does under them;
   the one its sets run most outlined. */
.abilities {
  display: grid;
  /* No wider than the panel, when that's narrower than a card. */
  grid-template-columns: repeat(auto-fill, minmax(min(240px, 100%), 1fr));
  gap: 10px 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.abilities li {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px 10px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
}
.abilities li.main {
  border-color: var(--accent);
}
.ability-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.ability-named {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.ability-name {
  font-weight: bold;
}
.ability-desc {
  margin: 0;
}
/* Its natures, over its spreads. */
.natures {
  margin: 10px 0 12px;
}
.stats {
  width: 100%;
  border-collapse: collapse;
}
.stats th {
  width: 1%;
  padding: 2px 8px 2px 0;
  text-align: left;
  font-weight: normal;
  white-space: nowrap;
}
.stats td.r {
  width: 1%;
  padding: 2px 8px 2px 0;
  text-align: right;
}
.bar-cell {
  width: 100%;
  min-width: 60px;
}
.track {
  position: relative;
  display: block;
  height: 10px;
  background: color-mix(in srgb, var(--border) 35%, transparent);
  border-radius: 2px;
}
.stat-bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
}
/* Set against the Pokémon it'll face, a bullet chart: their middle half a band, the bar thinner over it, their median a
   tick through both. */
.track.compared {
  height: 12px;
  border-radius: 0;
}
.band,
.median {
  position: absolute;
}
.band {
  top: 0;
  bottom: 0;
  background: var(--border);
}
.compared .stat-bar {
  inset: 3px auto 3px 0;
  border-radius: 0;
}
.median {
  top: -3px;
  bottom: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--text);
}
/* What the stats are, and what they're set against, explained on hover or tapped. */
.stats-info {
  display: inline-flex;
  vertical-align: -2px;
  color: var(--muted);
  cursor: help;
}
.stats-info:hover,
.stats-info:focus-visible {
  color: var(--text);
}
/* Its tooltip: a heading over what the numbers are, then one over what the bars set them against, with a key to the
   marks. */
.stats-tip {
  max-width: 280px;
}
.stats-tip p,
.stats-tip ul {
  margin: 0;
}
.stats-tip ul {
  padding-left: 14px;
}
.stats-tip .tip-title {
  font-weight: bold;
}
.stats-tip .tip-title + * {
  margin-top: 2px;
}
.stats-tip * + .tip-title {
  margin-top: 8px;
}
.stats-tip .tip-key {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 4px;
}
.key-band {
  flex: none;
  width: 18px;
  height: 10px;
  background: var(--border);
}
.key-median {
  flex: none;
  width: 2px;
  height: 14px;
  margin: 0 8px;
  background: var(--text);
}
.stats .total td,
.stats .total th {
  padding-top: 6px;
  font-weight: bold;
}
/* The moves at the left, the items at the right (their descriptions under them), each as tall as it is; one under the
   other where they don't fit side by side. */
.cards {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  grid-template-areas: 'moves items';
  gap: 0 16px;
  align-items: start;
}
.moves-card {
  grid-area: moves;
}
.items-card {
  grid-area: items;
}
@media (max-width: 900px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'moves' 'items';
  }
}
/* Its builds, a card each, as many to a row as fit: five on wide screens, its ten in two even rows. */
.builds-of {
  margin: -4px 0 8px;
}
/* Recent builds and the regulation before's, a part each of the panel. */
.builds-sub {
  margin: 4px 0 8px;
  font-size: 1em;
}
/* The regulation before's, folded: its heading what unfolds them. */
.past-builds {
  margin: 14px 0 8px;
  font-size: 1em;
}
.past-builds button {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px 2px 0;
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
.past-builds button:hover {
  background: var(--hover);
}
/* A list's heading, its options at the right (`ListOptions`): whether the short descriptions show. */
.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 8px;
}
.panel-head h2 {
  margin-bottom: 0;
}
/* Which events count, over the builds and the tournaments, past the heading. */
.panel-head h2 {
  flex: none;
}
h2 {
  margin-top: 0;
}
/* A list of shares: what, its bar (out of all of its sets), its number. */
.bar {
  position: relative;
  height: 6px;
  background: color-mix(in srgb, var(--border) 50%, transparent);
}
.bar::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(100% * var(--share, 0));
  background: var(--accent);
}
.num {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.small {
  font-size: 0.85em;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 12px 0 0;
  font-weight: bold;
}
.over {
  margin: 0 0 10px;
}
/* Its top teams, ruled off from the numbers over them. */
.top-teams {
  margin: 16px 0 12px;
}
.over ~ .top-teams {
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.top-teams-head {
  margin: 0 0 4px;
}
/* Phones, as its dex entry: the name and types beside the sprite, then its use and the stats below, at the left. */
@media (max-width: 560px) {
  .head.with-menu .entry-title {
    padding-right: 24px;
  }
  .head {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    grid-template-areas:
      'sprite title'
      'sprite types';
    gap: 8px 12px;
  }
  .facts {
    display: contents;
  }
  .facts > * {
    grid-column: 1 / -1;
  }
  .facts .entry-title {
    grid-area: title;
    align-self: end;
  }
  .head .types {
    grid-area: types;
    align-self: start;
  }
  .sprite {
    grid-area: sprite;
    width: 96px;
    height: 96px;
  }
  .icon-sprite :deep(.sheet-icon) {
    zoom: 0.5;
  }
  .stats-col {
    grid-column: 1 / -1;
    margin: 8px 0 0;
  }
}
</style>
