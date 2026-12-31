<script setup lang="ts">
import { computed, onBeforeUnmount, onDeactivated, shallowRef, useId, useTemplateRef, watch } from 'vue'
import tippy, { type Instance } from 'tippy.js'
import { useRouter } from 'vue-router'
import { ability, item, move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { gameStats, gameTotal, loadLearnsets, POKEMON, splitForme, STATS, type StatId } from '@/data/pokemon'
import { datasetDates, sinceLabel, standInOf, has, newsPhaseOf, percent, trendSides } from '@/data/meta'
import { isNew, newIds } from '@/data/regulationNews'
import {
  baselineOf,
  eventsOf,
  hasOnlineSets,
  loadEventUsage,
  loadOnlineEvents,
  ONLINE_EVENTS,
  ONLINE_PROVIDER,
  type EventUsage,
} from '@/data/tournaments'
import { locale, t, tSlots } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold, split } from '@/lib/search'
import { passesGroups, positiveFilters, allFilters } from '@/lib/filterGroups'
import { formatTermFilters, parseTermFilters, type Term, type TermFilters } from '@/lib/searchTerms'
import { latestWeeks } from '@/lib/teamWindow'
import { pooledUsage } from '@/lib/tournamentStats'
import { isSetTerm, MIN_SHARE, monMatches, MON_TERM_KINDS, setShare, SET_LIST, type SetTerm } from '@/lib/monTerms'
import { useUnfolded } from '@/composables/useUnfolded'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { useGradualRows } from '@/composables/useGradualRows'
import { useMeta } from '@/composables/useMeta'
import { usePageEntered } from '@/composables/usePageEntered'
import { useRowColumns } from '@/composables/useRowColumns'
import { useSort } from '@/composables/useSort'
import { useSlashFocus } from '@/composables/useSlashFocus'
import { UsersRound } from '@lucide/vue'
import AppLink from '@/components/AppLink'
import DexRef from '@/components/DexRef'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import MetaDialog from '@/components/MetaDialog.vue'
import SkeletonRows from '@/components/SkeletonRows.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SortHeader from '@/components/SortHeader.vue'
import StatPickHeader, { type StatKey } from '@/components/StatPickHeader.vue'
import TypeIcon from '@/components/TypeIcon'
import FilterSearch from '@/components/FilterSearch.vue'
import RankingsHead from '@/components/RankingsHead.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import RankingTrends, { type TrendRow } from '@/components/RankingTrends.vue'
import NewcomersPanel from '@/components/NewcomersPanel.vue'
import { useNewcomers } from '@/composables/useNewcomers'
import { rankingColumns } from '@/lib/newcomers'
import RankingsTabs from '@/components/RankingsTabs.vue'
import BandTabs from '@/components/BandTabs.vue'
import MetaTypes from '@/components/MetaTypes.vue'
import LegalTag from '@/components/LegalTag.vue'
import { usePreviousMeta } from '@/composables/usePreviousMeta'

// The regulation's Pokémon by usage, from the meta snapshot shown (`useMeta`: the one picked, on this page or another,
// when there are several, of any regulation and month generated, `MetaDialog`). Columns come and go with what the snapshot has. Its links are `AppLink`s and its icons
// functional components, as in the other dex tables.
const query = useActiveQuery()
const { snapshot, data, loading } = useMeta()

const can = (c: Parameters<typeof has>[1]) => computed(() => !!snapshot.value && has(snapshot.value, c))
const showUsage = can('usage')
const showBrought = can('brought')
// What the columns after the types are (`Columns`, remembered): each Pokémon's most used item, ability and moves, each
// on its own (where the snapshot has them; the default), or its stats, each sorted by as in the dex's list.
type View = 'sets' | 'stats'
const VIEW_KEY = 'sproutvgc.usage.columns'
function savedView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'stats' ? 'stats' : 'sets'
  } catch {
    return 'sets'
  }
}
const view = shallowRef<View>(savedView())
const views = computed(() => [
  { value: 'sets' as const, label: t('usage.viewSets') },
  { value: 'stats' as const, label: t('usage.viewStats') },
])
const stats = computed(() => view.value === 'stats')
const setCan = (c: Parameters<typeof has>[1]) =>
  computed(() => !stats.value && !!snapshot.value && has(snapshot.value, c))
const showItem = setCan('items')
const showAbility = setCan('abilities')
const showMoves = setCan('moves')
/** An item is filtered by: its share counts the sets holding it from `MIN_SHARE`, said under the table. */
const termSets = computed(() => allFilters(filters.value).some((x) => x.kind === 'item'))

// Trends: against the dataset before the one shown (`previous`, the month before), each Pokémon's rank and usage then: a
// mark by its rank (up, down or new), and the panel of those that rose and fell the most (`RankingTrends`). None for the
// first dataset there is.
// Its data too, for the Types panel's changes (`MetaTypes`), loaded on its own.
const { previous, prevData } = usePreviousMeta(snapshot)
/** The trends' panel, once the data before is in. */
const trendsShown = computed(() => !!(snapshot.value && previous.value && data.value))

// The tournaments' trends, in the same panel, picked over it (`trendsSource`, `?trends=`): the regulation's official
// events, its latest weekend (its latest event and those within `WEEKEND_DAYS` of it) against the events before it,
// pooled (the regulation's, or for its first weekend the one before's, `baselineOf`); or its online ones, the latest
// week against the week before (`latestWeeks`), none until it has had two (the regulation before's being other Pokémon). Every player's teams: each Pokémon's share of them, from every
// event's few numbers (`loadEventUsage`), so no standings load. Of the Pokémon the list's search and filters leave.
const WEEKEND_DAYS = 3
/** New to the events: on none of the teams before (the regulation's, whatever's compared), and on at least this share now (fewer is a team or two). */
const NEW_MIN = 0.005
const eventUsage = shallowRef<Record<string, EventUsage> | null>(null)
void loadEventUsage().then((u) => (eventUsage.value = u))
/** The online events' numbers, thousands of events: loaded once their trends are picked. */
const onlineUsage = shallowRef<Record<string, EventUsage> | null>(null)
const day = (d: string) => Date.parse(`${d}T00:00:00Z`) / 86400000
/** The trends' rows, of the Pokémon the list's search and filters leave, from the events now and before. */
function eventTrendRows(
  u: Record<string, EventUsage>,
  now: readonly string[],
  before: readonly string[],
  seen = before,
) {
  const n = pooledUsage(u, now, 'all')
  const b = pooledUsage(u, before, 'all')
  if (!n.teams || !b.teams) return null
  const earlier = pooledUsage(u, seen, 'all').share
  const q = fold(search.value.trim())
  return [...new Set([...n.share.keys(), ...b.share.keys()])].flatMap((id) => {
    const name = refName(pokemon(id))
    if (!POKEMON[id] || (q && !split(name, q)) || !passes(id)) return []
    const usage = n.share.get(id) ?? 0
    const was = b.share.get(id) ?? 0
    return [
      {
        id,
        ...splitForme(id, name),
        to: { name: 'metaPokemon', params: { id } },
        usage,
        change: earlier.get(id) ? usage - was : undefined,
        fresh: !earlier.get(id) && usage >= NEW_MIN,
      },
    ]
  })
}
const tournamentTrends = computed(() => {
  const u = eventUsage.value
  const reg = snapshot.value?.regulation
  if (!u || !reg) return null
  const events = eventsOf(reg)
  const latest = events[0]
  if (!latest) return null
  const weekend = events.filter((e) => day(latest.date) - day(e.date) <= WEEKEND_DAYS)
  const base = baselineOf(weekend.at(-1)!)
  if (!base.events.length) return null
  const rows = eventTrendRows(
    u,
    weekend.map((e) => e.id),
    base.events.map((e) => e.id),
  )
  if (!rows) return null
  const named = (list: readonly { name: string }[]) =>
    list.length === 1 ? list[0]!.name : t('trends.tournamentEvents', { n: list.length })
  const against = base.regulation
    ? t('tournaments.trendBeforeReg', { reg: base.regulation })
    : base.events.length === 1
      ? base.events[0]!.name
      : t('tournaments.trendBefore', { n: base.events.length })
  const sides = { now: named(weekend), before: against }
  return { rows, sides, lead: t('trends.tournamentLead'), steady: t('trends.tournamentSteady') }
})
/** The online events' trends: null while they load, `early` until there are two weeks. */
const onlineTrends = computed(() => {
  const u = onlineUsage.value
  const reg = snapshot.value?.regulation
  if (!u || !reg || !ONLINE_EVENTS.value.length) return null
  const events = ONLINE_EVENTS.value.filter((e) => e.regulation === reg && u[e.id])
  const weeks = latestWeeks(events)
  if (!weeks) return 'early' as const
  const { now, before } = weeks
  const ids = (list: readonly { id: string }[]) => list.map((e) => e.id)
  const earlier = events.filter((e) => e.date < now.at(-1)!.date)
  const rows = eventTrendRows(u, ids(now), ids(before), ids(earlier))
  if (!rows) return 'early' as const
  const n = (x: number) => x.toLocaleString(locale.value)
  // The latest first, so a side's dates run from its last event's to its first's.
  const dates = (list: readonly { date: string }[]) => datasetDates({ from: list.at(-1)!.date, to: list[0]!.date })
  const key = (list: readonly { date: string }[]) => t('trends.onlineSide', { dates: dates(list), n: n(list.length) })
  return {
    rows,
    sides: { now: key(now), before: key(before) },
    lead: t('trends.onlineLead', { reg }),
    steady: t('trends.onlineSteady'),
  }
})
type TrendsSource = 'ladder' | 'official' | 'online'
/** The ladder's tab, named after the regulation its data is of while it stands in for another. */
const ladderLabel = computed(() => {
  const base = standInOf(snapshot.value)
  return base ? t('trends.sourceLadderOf', { reg: base.regulation }) : t('trends.sourceLadder')
})
/** The trends there are for the data shown: its own (the ladder's; none for a tournaments' dataset, the official
 * events' saying it better), its regulation's official events' and its online ones'. */
const trendSources = computed(() => {
  const reg = snapshot.value?.regulation
  const list: { value: TrendsSource; label: string }[] = []
  if (trendsShown.value && snapshot.value?.kind !== 'tournament')
    list.push({ value: 'ladder', label: ladderLabel.value })
  if (tournamentTrends.value) list.push({ value: 'official', label: t('trends.sourceOfficial') })
  if (reg && ONLINE_PROVIDER && hasOnlineSets(reg)) list.push({ value: 'online', label: t('trends.sourceOnline') })
  return list
})
/** The official events' once the regulation has had them, a weekend's being what's moving; else the ladder's of its
 * own (not a stand-in, the regulation before's); else the online events', a new regulation's only data of its own. */
const defaultSource = computed<TrendsSource | undefined>(() => {
  const there = (v: TrendsSource) => trendSources.value.some((o) => o.value === v)
  if (there('official')) return 'official'
  if (there('ladder') && !snapshot.value?.standIn) return 'ladder'
  if (there('online')) return 'online'
  return trendSources.value[0]?.value
})
const trendsSource = computed<TrendsSource>(() => {
  const q = query.value.trends
  return trendSources.value.find((o) => o.value === q)?.value ?? defaultSource.value ?? 'ladder'
})
/** The trends' tabs, a link each, the page's query kept. */
const trendTabs = computed(() =>
  trendSources.value.map((o) => ({
    ...o,
    to: { name: 'rankings', query: { ...query.value, trends: o.value === defaultSource.value ? undefined : o.value } },
  })),
)
/** On the ladder's, the tab with more recent trends, if any: the official events' once one is past the ladder's data,
 * else the online ones' of the current regulation. */
const recentTab = computed(() => {
  const s = snapshot.value
  if (!s || trendsSource.value !== 'ladder') return undefined
  const tab = (v: TrendsSource) => trendTabs.value.find((o) => o.value === v)
  const official = tab('official')
  if (official && eventsOf(s.regulation)[0]!.date > s.to) return official
  return s.regulation === REGULATION ? tab('online') : undefined
})
const recentNote = computed(() => tSlots(snapshot.value?.standIn ? 'trends.standIn' : 'trends.recent'))
watch(
  () => trendSources.value.length > 0 && trendsSource.value === 'online',
  (online) => {
    if (!online || onlineUsage.value) return
    void loadOnlineEvents()
    void loadEventUsage('online').then((u) => (onlineUsage.value = u))
  },
  { immediate: true },
)
/** The trends picked, as the panel shows them. */
const trendsPanel = computed<{
  rows: readonly (TrendRow & { id: PokemonId; species: string; forme?: string })[]
  sides?: { now: string; before: string }
  lead?: string
  steady?: string
  message?: string
  remember: string
} | null>(() => {
  if (!trendSources.value.length) return null
  switch (trendsSource.value) {
    case 'ladder':
      return { rows: shown.value, sides: sides.value, remember: 'trends:pokemon' }
    case 'official':
      return { ...tournamentTrends.value!, remember: 'trends:tournaments' }
  }
  const o = onlineTrends.value
  return o && o !== 'early'
    ? { ...o, remember: 'trends:online' }
    : { rows: [], message: o ? t('trends.onlineEarly') : '', remember: 'trends:online' }
})
/** The Types panel: how the meta leans by type, from the data shown, whatever the list's search and filters. */
const typesShown = computed(() => !!(snapshot.value && data.value && has(snapshot.value, 'usage')))
// What's new to a new regulation's meta, while it has had no official tournament (`newcomers.ts`): what's in play at its
// unofficial ones and not in the data shown, the Pokémon and the new picks of those already there.
const { regulation: newcomersReg, sets: newcomerSets } = useNewcomers(snapshot)
const newcomers = computed(() =>
  newcomerSets.value && data.value ? rankingColumns(newcomerSets.value, data.value, 'pokemon') : null,
)
/** The page's panels, as the row of links under the tabs lists them. */
const sections = computed(() => [
  { id: 'sec-list', label: t('trends.list') },
  ...(newcomers.value ? [{ id: 'sec-newcomers', label: t('newcomers.title') }] : []),
  ...(trendsPanel.value ? [{ id: 'sec-trends', label: t('trends.title') }] : []),
  ...(typesShown.value ? [{ id: 'sec-types', label: t('metaTypes.title') }] : []),
])
const since = computed(() => (previous.value ? sinceLabel(previous.value, snapshot.value) : ''))
const sides = computed(() =>
  previous.value && snapshot.value ? trendSides(previous.value, snapshot.value) : undefined,
)
/** The rank's mark's tooltip: the places gained or lost since the dataset before, or new to it. */
const markTip = (r: { climb?: number; fresh: boolean }) =>
  r.climb
    ? t(r.climb > 0 ? 'usage.markUp' : 'usage.markDown', { n: Math.abs(r.climb), dates: since.value })
    : r.fresh
      ? t('usage.markNew', { dates: since.value })
      : ''

// A new regulation's new Pokémon (`regulationNews.ts`), while it's telling them (`newsPhase`): tagged New, and those its
// data hasn't (all of them before its first month) listed after the rest, with none.
const newsPhase = computed(() => newsPhaseOf(snapshot.value))
const newsTip = computed(() =>
  t(newsPhase.value === 'gap' ? 'news.tagGapTip' : 'news.tagTip', { reg: snapshot.value?.regulation ?? REGULATION }),
)
/** Past every rank, for those with none: listed last, by rank. */
const NO_RANK = 100000
const rows = computed(() => [
  ...Object.entries(data.value ?? {}).map(([key, m]) => {
    const id = key as PokemonId
    const { species, forme } = splitForme(id, refName(pokemon(id)))
    return {
      id,
      species,
      forme,
      name: refName(pokemon(id)),
      fresh_: !!newsPhase.value && isNew('pokemon', id),
      noData: false,
      // In a family's data, the regulations it was legal in when not all.
      legalIn: m!.legalIn,
      rank: m!.rank,
      usage: m!.usage,
      to: { name: 'metaPokemon', params: { id } },
      // Places and usage gained (up) or lost since the previous dataset, or whether it's new to it.
      climb: m!.prev ? m!.prev.rank - m!.rank : undefined,
      change: m!.usage !== undefined && m!.prev?.usage !== undefined ? m!.usage - m!.prev.usage : undefined,
      fresh: !!previous.value && !m!.prev,
      brought: m!.brought,
      // Its most used item, ability and moves, at a glance, each with the share of its sets that run it (a bar
      // under it, `shared`).
      item: m!.items?.[0] && { ...item(m!.items[0].id), share: m!.items[0].share },
      ability: m!.abilities?.[0] && { ...ability(m!.abilities[0].id), share: m!.abilities[0].share },
      moves: (m!.moves ?? []).slice(0, 3).map((x) => ({ ...move(x.id), share: x.share })),
    }
  }),
  ...(newsPhase.value && data.value ? newIds('pokemon').filter((id) => !data.value![id]) : []).map((id, i) => {
    const { species, forme } = splitForme(id, refName(pokemon(id)))
    return {
      id,
      species,
      forme,
      name: refName(pokemon(id)),
      fresh_: true,
      noData: true,
      legalIn: undefined as string[] | undefined,
      rank: NO_RANK + i,
      usage: undefined as number | undefined,
      to: { name: 'metaPokemon', params: { id } },
      climb: undefined as number | undefined,
      change: undefined as number | undefined,
      fresh: false,
      brought: undefined as number | undefined,
      item: undefined,
      ability: undefined,
      moves: [] as { kind: 'move'; id: MoveId; share?: number }[],
    }
  }),
])
type Row = (typeof rows.value)[number]
type Key = 'rank' | 'name' | 'usage' | 'brought' | StatKey

// Its stats as the game shows them (`gameStats`), worked out once a Pokémon.
const statsOf = computed(() => new Map(rows.value.map((r) => [r.id, gameStats(POKEMON[r.id])])))
const isStat = (k: Key): k is StatKey => k === 'total' || (STATS as readonly string[]).includes(k)
const { key, desc, toggle, sorted } = useSort<Row, Key>({
  rows,
  value: (r, k) =>
    k === 'name'
      ? r.name
      : k === 'rank'
        ? r.rank
        : k === 'total'
          ? gameTotal(POKEMON[r.id])
          : isStat(k)
            ? statsOf.value.get(r.id)![STATS.indexOf(k as StatId)]!
            : (r[k] ?? -Infinity),
  initial: 'rank',
  startsDesc: (k) => k !== 'rank' && k !== 'name',
  locale,
  remember: 'usage',
})
// Back to the sets, a sort by a stat goes with its column: by rank again.
function resetStatSort() {
  if (!stats.value && isStat(key.value)) {
    key.value = 'rank'
    desc.value = false
  }
}
resetStatSort()
watch(view, (v) => {
  resetStatSort()
  try {
    localStorage.setItem(VIEW_KEY, v)
  } catch {
    // Storage unavailable: the choice lasts until the page reloads.
  }
})
// Phones have room for one stat column: the one sorted by, or, sorted otherwise, the one last picked (the total at
// first), picked in its header (`StatPickHeader`), as in the dex's list.
const pickedStat = shallowRef<StatKey>('total')
const statColumn = computed(() => (isStat(key.value) ? key.value : pickedStat.value))
const statIndex = computed(() => (statColumn.value === 'total' ? -1 : STATS.indexOf(statColumn.value)))
function pickStat(k: StatKey) {
  pickedStat.value = k
  if (key.value !== k) toggle(k)
}

// The search and filters (`FilterSearch`): its text finds the list's Pokémon by name, and its filters (`?f=`, `?fm=`)
// narrow it to those of a type, that can have an ability or learn a move, or whose sets hold an item, on at least
// `MIN_SHARE` of them (`monTerms.ts`: what a few sets hold doesn't make it one that holds it). With a filter of what sets run (an ability, a move, an
// item), not negated, each Pokémon's share of its sets running it is a column of its own. The list stays by usage.
// While a term is highlighted in the search's options (`preview`), the list shows it added, rather than the text's
// search by name, faded a little: what picking it would do.
const router = useRouter()
/** The kinds the snapshot can search by: types and abilities always; moves and items with its sets; and Pokémon, which
 * pick the list's by name. */
const termKinds = computed(() => [
  ...MON_TERM_KINDS.filter(
    (k) => k === 'type' || k === 'ability' || (snapshot.value && has(snapshot.value, SET_LIST[k])),
  ),
  'pokemon' as const,
])
const filters = computed<TermFilters>({
  get: () => parseTermFilters(query.value.f, query.value.fm, termKinds.value),
  set: (f) => void router.replace({ query: { ...query.value, ...formatTermFilters(f) } }),
})
const preview = shallowRef<TermFilters | null>(null)
/** The filters the list shows: the search's, or with the term highlighted in its options. */
const shownFilters = computed(() => preview.value ?? filters.value)
const shareOf = (id: PokemonId, term: Term) => setShare(data.value, id, term)
const matches = (id: PokemonId, term: Term) => monMatches(data.value, id, term, learnsets.value)
/** Whether a Pokémon passes the filters. Pokémon filters pick which, apart from the groups: any of those not negated
 * (two of them are both shown, not none), none of those negated; the rest as their groups join them. */
function passes(id: PokemonId, f: TermFilters = filters.value) {
  const mons = allFilters(f).filter((x) => x.kind === 'pokemon')
  const picked = mons.filter((x) => !x.not)
  if (picked.length && !picked.some((x) => x.id === id)) return false
  if (mons.some((x) => x.not && x.id === id)) return false
  const rest = { ...f, groups: f.groups.map((g) => ({ ...g, terms: g.terms.filter((x) => x.kind !== 'pokemon') })) }
  return passesGroups(rest, (x) => matches(id, x))
}
/** How many of the list these filters would leave: offered with each term. */
const count = (f: TermFilters) => rows.value.filter((r) => passes(r.id, f)).length
/** The filters whose share of each Pokémon's sets shows, a column each. */
const shareTerms = computed(() =>
  positiveFilters(shownFilters.value).filter(
    (x): x is SetTerm => isSetTerm(x) && !!snapshot.value && has(snapshot.value, SET_LIST[x.kind]),
  ),
)

// "/" focuses the search, as on the home page.
const termSearch = useTemplateRef('termSearch')
useSlashFocus(() => {
  if (!termSearch.value) return false
  termSearch.value.focus({ preventScroll: true })
})
const search = shallowRef(typeof query.value.q === 'string' ? query.value.q : '')
// Filtering by move needs the learnsets, which load once there's a move to filter by, or text that could find one.
const learnsets = shallowRef<Record<PokemonId, MoveId[]> | null>(null)
watch(
  [search, filters],
  async () => {
    if (!learnsets.value && (search.value.trim() || allFilters(filters.value).some((f) => f.kind === 'move')))
      learnsets.value = await loadLearnsets()
  },
  { immediate: true },
)
/** How many the text finds by name, with the terms. */
const named = computed(() => {
  const q = fold(search.value.trim())
  return q ? sorted.value.filter((r) => split(r.name, q) && passes(r.id)).length : 0
})
const shown = computed(() => {
  if (preview.value) return sorted.value.filter((r) => passes(r.id, preview.value!))
  const q = fold(search.value.trim())
  return sorted.value.filter((r) => (!q || split(r.name, q)) && passes(r.id))
})
// Pointing at a part of the most common set (its name or icon, or its bar) names it with its share, "Miracle Seed ·
// 62.5%", where there's a pointer to point with. One tooltip for the whole table, placed by hand on the part pointed
// at, its pointer followed by one listener on the table, rather than one per part: a list holds hundreds.
const canHover = window.matchMedia('(hover: hover)').matches
let shareTip: Instance | undefined
let pointed: HTMLElement | null = null
function onBarMove(e: PointerEvent) {
  if (!canHover || e.pointerType !== 'mouse') return
  const at = (e.target as Element).closest<HTMLElement>('.shared')
  if (at === pointed) return
  pointed = at
  if (!at) return void shareTip?.hide()
  const table = e.currentTarget as HTMLElement
  if (shareTip?.reference !== table) {
    shareTip?.destroy()
    shareTip = tippy(table, {
      trigger: 'manual',
      appendTo: () => document.body,
      getReferenceClientRect: () => (pointed ?? table).getBoundingClientRect(),
    })
  }
  const { kind, id, share } = at.dataset
  shareTip.setContent(`${refName({ kind, id } as never)} · ${percent(Number(share))}`)
  shareTip.show()
  void shareTip.popperInstance?.update()
}
function hideBarTip() {
  pointed = null
  shareTip?.hide()
}
onDeactivated(hideBarTip)
onBeforeUnmount(() => shareTip?.destroy())

/** Under this usage a Pokémon is on few teams, and its sets come from a handful of them: its row faded, said under the
 * table. */
const RARE = 0.01
const rare = (r: Row) => r.usage !== undefined && r.usage < RARE
const anyRare = computed(() => shown.value.some(rare))
/** The most used, the full length of the usage bars. */
const top = computed(() => Math.max(0, ...rows.value.map((r) => r.usage ?? 0)))

// Each Pokémon's most common set, where its columns don't fit (under 1100px), shows on a line of its own under the
// row only when the reader asks for it (`Sets`, remembered), so the list stays easy to scan down; never on phones,
// where it's the Pokémon's usage page's to show.
const hasSets = computed(() => showItem.value || showAbility.value || showMoves.value)
const SETS_KEY = 'sproutvgc.usage.sets'
function savedSets(): boolean {
  try {
    return localStorage.getItem(SETS_KEY) === '1'
  } catch {
    return false
  }
}
const showSets = shallowRef(savedSets())
const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = shallowRef(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onBeforeUnmount(() => phoneQuery.removeEventListener('change', onPhone))
/** The sets' lines are shown. */
const setsShown = computed(() => hasSets.value && showSets.value && !phone.value)
function toggleSets() {
  showSets.value = !showSets.value
  try {
    localStorage.setItem(SETS_KEY, showSets.value ? '1' : '0')
  } catch {
    // Storage unavailable: the choice lasts until the page reloads.
  }
}

const { entered, restoring } = usePageEntered()
/** The list folded to its first rows, so what's after it (the trends) is there to be found; unfolded on asking. */
const FOLDED = 20
// Unfolded, remembered for the visit (`useUnfolded`).
const allRows = useUnfolded('rankings:pokemon')
const listed = computed(() => (allRows.value ? shown.value : shown.value.slice(0, FOLDED)))
const drawn = useGradualRows(listed)
useRowColumns(useTemplateRef('head'))
// The columns, as the snapshot has them, and their widths on wide screens, on narrower ones and on phones (null where
// they're left out). On wide screens each Pokémon's most common set fills the room, its moves taking what's left; on
// narrower ones the names do. With the stats, on wide screens they share it, the names as wide as with the set (a
// forme's tag wrapping alike, so the rows keep their height from one to the other).
const columns = computed(() => {
  const set = showItem.value || showAbility.value || showMoves.value
  const list: { cell: string; xl: string | null; md: string | null; sm: string | null }[] = [
    { cell: 'r', xl: 'var(--num)', md: 'var(--num)', sm: 'var(--num)' },
    { cell: 'grow', xl: 'var(--name)', md: 'minmax(var(--name), 1fr)', sm: 'minmax(0, 1fr)' },
    { cell: 'wide-only', xl: 'var(--types)', md: 'var(--types)', sm: null },
  ]
  if (stats.value) {
    list.push(...STATS.map(() => ({ cell: 'wide-only r', xl: 'var(--stat)', md: 'var(--num)', sm: null })))
    list.push({ cell: 'r', xl: 'var(--stat)', md: 'var(--num)', sm: 'var(--num)' })
  }
  if (showItem.value) list.push({ cell: 'xl-only', xl: 'auto', md: null, sm: null })
  if (showAbility.value) list.push({ cell: 'xl-only', xl: 'var(--ability)', md: null, sm: null })
  if (showMoves.value) list.push({ cell: 'xl-only', xl: 'minmax(0, 1fr)', md: null, sm: null })
  if (showUsage.value)
    list.push({
      cell: 'r',
      xl: set || stats.value ? 'var(--usage)' : 'minmax(var(--usage), 1fr)',
      md: 'var(--usage)',
      sm: 'var(--usage)',
    })
  // On phones, a line of their own under the row (`.term-line`): a column each leaves the names no room.
  list.push(...shareTerms.value.map(() => ({ cell: 'wide-only r', xl: 'var(--usage)', md: 'var(--usage)', sm: null })))
  if (showBrought.value) list.push({ cell: 'wide-only r', xl: 'var(--num)', md: 'var(--num)', sm: null })
  return list
})
const skeleton = computed(() => columns.value.map((c) => c.cell))
const widths = (size: 'xl' | 'md' | 'sm') =>
  columns.value
    .map((c) => c[size])
    .filter(Boolean)
    .join(' ')
const colVars = computed(() => ({ '--cols-xl': widths('xl'), '--cols-md': widths('md'), '--cols-sm': widths('sm') }))

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <!-- The tabs to the other usage lists, stuck to the top, then the controls and the table in panels of their own. -->
  <div>
    <RankingsTabs current="pokemon" :sections />
    <div id="sec-list" class="panel section">
      <!-- The data shown on the title's line; what shapes the list (its search and filters, then its columns and, where
           the set columns don't fit (but on phones), the switch that shows sets) a toolbar under it. -->
      <RankingsHead :title="t('title.pokemonRankings')" favorites="rankings">
        <div v-if="snapshot" class="source">
          <MetaDialog news="pokemon" />
          <!-- The way to the teams those Pokémon are brought on at tournaments: the Teams page. -->
          <AppLink :to="{ name: 'teams' }" class="btn small quiet tinted teams-link" v-tip="t('usage.teamsTip')"
            ><UsersRound :size="16" aria-hidden="true" /><span>{{ t('usage.teams') }}</span></AppLink
          >
        </div>
      </RankingsHead>
      <template v-if="snapshot">
        <div class="find-row">
          <div class="find">
            <FilterSearch
              :rows-at="termRows"
              ref="termSearch"
              v-model:text="search"
              v-model:filters="filters"
              v-model:preview="preview"
              hotkey="/"
              :subject="t('filter.subject.pokemon')"
              :name-count="named"
              :kinds="termKinds"
              :count
            >
              <template #end>
                <SegmentedControl v-model="view" class="soft view-pick" :label="t('usage.columns')" :options="views" />
                <template v-if="hasSets && !phone">
                  <label class="btn switch sets-switch" :class="{ on: showSets }">
                    <input type="checkbox" :checked="showSets" @change="toggleSets" />
                    {{ t('usage.sets') }}
                  </label>
                  <span class="muted sets-desc">{{ t('usage.setsDesc') }}</span>
                </template>
              </template>
            </FilterSearch>
          </div>
        </div>
      </template>
      <p v-else class="muted">{{ t('usage.none', { reg: REGULATION }) }}</p>
    </div>
    <div
      v-if="snapshot"
      class="panel meta-swap"
      :class="{ 'meta-stale': loading, previewing: preview }"
      :aria-busy="loading"
    >
      <div :id="termRows" class="term-rows bleed"></div>
      <div
        v-if="!data || shown.length"
        class="dex-table"
        :class="{ restoring, 'with-sets': setsShown, 'with-terms': shareTerms.length }"
        :style="colVars"
        role="table"
        @pointermove="onBarMove"
        @pointerleave="hideBarTip"
      >
        <div ref="head" class="row head" role="row">
          <SortHeader
            :label="t('usage.rank')"
            :tip="previous ? t('usage.rankSince', { dates: sinceLabel(previous, snapshot) }) : t('usage.rankFull')"
            :class="{ 'with-climb': previous }"
            right
            :active="key === 'rank'"
            :desc="desc"
            @sort="toggle('rank')"
          />
          <SortHeader :label="t('usage.pokemon')" :active="key === 'name'" :desc="desc" @sort="toggle('name')" />
          <div role="columnheader" class="wide-only">{{ t('pokedex.types') }}</div>
          <template v-if="stats">
            <SortHeader
              v-for="s in STATS"
              :key="s"
              class="wide-only"
              :label="t(`stat.${s}`)"
              right
              :active="key === s"
              :desc="desc"
              @sort="toggle(s)"
            />
            <SortHeader
              v-if="!phone"
              :label="t('stat.bst')"
              :tip="t('stat.bstFull')"
              right
              :active="key === 'total'"
              :desc="desc"
              @sort="toggle('total')"
            />
            <StatPickHeader
              v-else
              :column="statColumn"
              :active="key === statColumn"
              :desc
              @sort="toggle(statColumn)"
              @pick="pickStat"
            />
          </template>
          <div v-if="showItem" role="columnheader" class="xl-only">
            <span v-tip="t('usage.itemTip')" class="tipped">{{ t('usage.item') }}</span>
          </div>
          <div v-if="showAbility" role="columnheader" class="xl-only">
            <span v-tip="t('usage.abilityTip')" class="tipped">{{ t('usage.ability') }}</span>
          </div>
          <div v-if="showMoves" role="columnheader" class="xl-only">
            <span v-tip="t('usage.movesTip')" class="tipped">{{ t('usage.moves') }}</span>
          </div>
          <SortHeader
            v-if="showUsage"
            :label="t('usage.usage')"
            :tip="t('usage.usageTip')"
            right
            :active="key === 'usage'"
            :desc="desc"
            @sort="toggle('usage')"
          />
          <div
            v-for="x in shareTerms"
            :key="`${x.kind}:${x.id}`"
            v-tip="t('usage.termShareTip', { name: refName(x) })"
            role="columnheader"
            class="wide-only r term-head"
          >
            <ItemIcon v-if="x.kind === 'item'" :id="x.id" :scale="0.67" /><span v-else class="term-name">{{
              refName(x)
            }}</span>
          </div>
          <SortHeader
            v-if="showBrought"
            class="wide-only"
            :label="t('usage.brought')"
            :tip="t('usage.broughtTip')"
            right
            :active="key === 'brought'"
            :desc="desc"
            @sort="toggle('brought')"
          />
        </div>
        <SkeletonRows v-if="!entered || !data" :cells="skeleton" height="2.3em" />
        <template v-else>
          <!-- Each row drawn again only when what it shows changes, not with every change to the page (the search's text, its
               options, the count it shows): hundreds of rows take a while. -->
          <div
            v-for="r in drawn"
            :key="r.id"
            v-memo="[
              r,
              previous,
              showItem,
              showAbility,
              showMoves,
              showUsage,
              showBrought,
              setsShown,
              stats,
              phone,
              statIndex,
              shareTerms,
              top,
              locale,
              newsTip,
            ]"
            class="row"
            :class="{ rare: rare(r), 'no-data': r.noData }"
            role="row"
          >
            <div role="cell" class="r num muted rank">
              {{ r.noData ? '—' : r.rank
              }}<span
                v-if="previous"
                v-tip:group="markTip(r)"
                class="climb"
                :class="r.climb ? (r.climb > 0 ? 'up' : 'down') : r.fresh && 'fresh'"
                ><template v-if="r.climb || r.fresh"
                  ><span aria-hidden="true">{{ r.climb ? (r.climb > 0 ? '▲' : '▼') : '✦' }}</span
                  ><span class="visually-hidden">{{ markTip(r) }}</span></template
                ></span
              >
            </div>
            <div role="cell" class="grow">
              <AppLink :to="{ name: 'metaPokemon', params: { id: r.id } }" class="mon">
                <PokemonIcon :id="r.id" />
                <span class="label">
                  <span class="name">{{ r.species }}</span>
                  <span v-if="r.forme" class="forme">{{ r.forme }}</span>
                  <!-- New to the regulation, or, in a family's data, legal in only some of it: wrapping as the forme. -->
                  <span v-if="r.fresh_" v-tip:group="newsTip" class="news-tag">{{ t('news.tag') }}</span>
                  <LegalTag
                    v-if="r.legalIn && snapshot?.regulations"
                    :legal-in="r.legalIn"
                    :regulations="snapshot.regulations"
                  />
                </span>
              </AppLink>
            </div>
            <div role="cell" class="wide-only">
              <span class="types">
                <AppLink v-for="ty in POKEMON[r.id].types" :key="ty" :to="{ name: 'types', params: { type: ty } }">
                  <TypeIcon :type="ty" />
                </AppLink>
              </span>
            </div>
            <template v-if="stats">
              <div v-for="(v, i) in statsOf.get(r.id)" :key="i" role="cell" class="wide-only r num">{{ v }}</div>
              <div v-if="!phone || statIndex < 0" role="cell" class="r num total">{{ gameTotal(POKEMON[r.id]) }}</div>
              <div v-else role="cell" class="r num">{{ statsOf.get(r.id)![statIndex] }}</div>
            </template>
            <div v-if="showItem" role="cell" class="xl-only">
              <AppLink
                v-if="r.item"
                v-tip:group="!canHover && refName(r.item)"
                :to="{ name: 'metaItem', params: { id: r.item.id } }"
                class="item shared"
                :style="{ '--share': r.item.share ?? 0 }"
                :data-share="r.item.share ?? 0"
                :data-kind="r.item.kind"
                :data-id="r.item.id"
                :aria-label="refName(r.item)"
              >
                <ItemIcon :id="r.item.id" />
              </AppLink>
            </div>
            <div v-if="showAbility" role="cell" class="xl-only grow">
              <ul v-if="r.ability" class="chips">
                <li>
                  <span
                    class="shared"
                    :style="{ '--share': r.ability.share ?? 0 }"
                    :data-share="r.ability.share ?? 0"
                    :data-kind="r.ability.kind"
                    :data-id="r.ability.id"
                    ><DexRef :to="r.ability" meta
                  /></span>
                </li>
              </ul>
            </div>
            <div v-if="showMoves" role="cell" class="xl-only grow">
              <ul class="chips">
                <li v-for="m in r.moves" :key="m.id">
                  <span
                    class="shared"
                    :style="{ '--share': m.share ?? 0 }"
                    :data-share="m.share ?? 0"
                    :data-kind="m.kind"
                    :data-id="m.id"
                    ><DexRef :to="m" meta
                  /></span>
                </li>
              </ul>
            </div>
            <div
              v-if="showUsage"
              role="cell"
              class="r num meter usage"
              :style="{ '--share': (r.usage ?? 0) / (top || 1) }"
            >
              {{ r.usage === undefined ? '—' : percent(r.usage) }}
            </div>
            <div
              v-for="x in shareTerms"
              :key="`${x.kind}:${x.id}`"
              role="cell"
              class="wide-only r num meter term-share"
              :style="{ '--share': shareOf(r.id, x) ?? 0 }"
            >
              {{ shareOf(r.id, x) === undefined ? '—' : percent(shareOf(r.id, x)!) }}
            </div>
            <div
              v-if="showBrought"
              role="cell"
              class="wide-only r num meter brought"
              :style="{ '--share': r.brought ?? 0 }"
            >
              {{ r.brought === undefined ? '—' : percent(r.brought) }}
            </div>
            <!-- On phones, each filter's share of its sets, on a line of its own under the row: its name (an item's
                 icon before it) and its share, its bar along its foot. -->
            <div v-if="phone && shareTerms.length" role="cell" class="term-line">
              <span
                v-for="x in shareTerms"
                :key="`${x.kind}:${x.id}`"
                class="part shared"
                :style="{ '--share': shareOf(r.id, x) ?? 0 }"
                ><ItemIcon v-if="x.kind === 'item'" :id="x.id" :scale="0.67" />{{ refName(x) }}
                <span class="term-pct">{{
                  shareOf(r.id, x) === undefined ? '—' : percent(shareOf(r.id, x)!)
                }}</span></span
              >
            </div>
            <!-- Under xl, what the set columns hold, on a line of its own, as chips, when the reader shows sets: the
                 item (told by its icon) and the ability, then the moves. -->
            <div v-if="setsShown" role="cell" class="set-line">
              <AppLink
                v-if="r.item"
                :to="{ name: 'metaItem', params: { id: r.item.id } }"
                class="part shared"
                :style="{ '--share': r.item.share ?? 0 }"
                :data-share="r.item.share ?? 0"
                :data-kind="r.item.kind"
                :data-id="r.item.id"
              >
                <ItemIcon :id="r.item.id" :scale="0.67" />{{ refName(r.item) }}
              </AppLink>
              <span
                v-if="r.ability"
                class="part shared"
                :style="{ '--share': r.ability.share ?? 0 }"
                :data-share="r.ability.share ?? 0"
                :data-kind="r.ability.kind"
                :data-id="r.ability.id"
                ><DexRef :to="r.ability" meta
              /></span>
              <span v-if="r.moves.length" class="moves">
                <span
                  v-for="m in r.moves"
                  :key="m.id"
                  class="part shared"
                  :style="{ '--share': m.share ?? 0 }"
                  :data-share="m.share ?? 0"
                  :data-kind="m.kind"
                  :data-id="m.id"
                  ><DexRef :to="m" meta
                /></span>
              </span>
            </div>
          </div>
        </template>
      </div>
      <p v-else class="muted">{{ t('usage.noMatch') }}</p>
      <MoreToggle v-if="data" v-model:all="allRows" :n="shown.length" :top="FOLDED" />
      <!-- What the faded rows and the filters' shares mean, in one quiet line, when there are any. -->
      <p v-if="anyRare || termSets" class="fine-print">
        <template v-if="anyRare">{{ t('usage.rare', { share: percent(RARE) }) }}</template>
        <template v-if="anyRare && termSets">{{ ' ' }}</template>
        <template v-if="termSets">{{ t('usage.termSets', { share: percent(MIN_SHARE) }) }}</template>
      </p>
    </div>
    <NewcomersPanel
      v-if="newcomers && newcomerSets && newcomersReg"
      id="sec-newcomers"
      class="section"
      :regulation="newcomersReg"
      :sets="newcomerSets"
      :columns="newcomers"
      remember="newcomers:pokemon"
    />
    <!-- The trends: the ladder's since the month before, or the official or online tournaments', picked over them. -->
    <RankingTrends
      v-if="trendsPanel"
      id="sec-trends"
      class="section"
      :rows="trendsPanel.rows"
      :since
      :sides="trendsPanel.sides"
      :lead="trendsPanel.lead"
      :steady="trendsPanel.steady"
      :message="trendsPanel.message"
      :remember="trendsPanel.remember"
    >
      <template v-if="trendTabs.length > 1" #band>
        <BandTabs :label="t('trends.title')" :current="trendsSource" :tabs="trendTabs" />
      </template>
      <template v-if="recentTab" #note>
        <p class="trends-note">
          <template v-for="(part, i) in recentNote" :key="i"
            ><template v-if="typeof part === 'string'">{{ part }}</template
            ><AppLink v-else-if="part.slot === 'tab'" :to="recentTab.to">{{ recentTab.label }}</AppLink
            ><template v-else>{{ REGULATION }}</template></template
          >
        </p>
      </template>
      <template #entry="{ row }"
        ><PokemonIcon :id="row.id" /><span>{{ row.species }}</span
        ><span v-if="row.forme" class="forme">{{ row.forme }}</span></template
      >
    </RankingTrends>
    <MetaTypes v-if="typesShown" id="sec-types" class="section" :data="data!" :prev-data="prevData" :since />
  </div>
</template>

<style scoped>
/* Where more recent trends are, under the ladder's key. */
.trends-note {
  margin: 0 0 10px;
}
/* A panel scrolled to from the row of links lands under what's stuck to the top. */
.section {
  scroll-margin-top: calc(var(--stuck-h, 0px) + 12px);
}
/* Rank, name, types (room for two badges), the most common set on wide screens (item, ability, moves), usage (its
   number, with its bar under it) and brought. Narrower, the set goes on a line under the row, and on phones brought joins it. The names don't size their column (the rows take the
   header's widths, see `.dex-table`), so it's as wide as most names, and the longest wrap their forme. */
.dex-table {
  --types: calc(64px * var(--icon-scale, 1) + 14px);
  --num: minmax(3em, auto);
  --stat: minmax(3em, 1fr);
  --name: 13em;
  --ability: 9em;
  --usage: 4.5em;
  --row-height: 2.3em;
  --cols: var(--cols-md);
}
@media (min-width: 1100px) {
  .dex-table {
    --cols: var(--cols-xl);
  }
}
@media (max-width: 1099px) {
  .dex-table .xl-only {
    display: none;
  }
}
/* Phones: the rank and usage columns as narrow as their numbers, and no types column, which leaves the names no room
   (a Pokémon's types are on its page). */
@media (max-width: 720px) {
  .dex-table {
    --icon-scale: 1.25;
    --cols: var(--cols-sm);
    --num: minmax(1.8em, auto);
    --usage: 4em;
  }
  /* The rank in line with the panel's text: left-aligned, so a short one leaves no gap before it. */
  .dex-table .row > :first-child {
    padding-inline: 6px 4px;
    text-align: left;
  }
  .dex-table .row > :nth-child(2) {
    padding-left: 4px;
  }
}
/* The set's line: under the row, from the name's column on, when the set columns don't fit. */
.dex-table .set-line {
  display: none;
  grid-column: 2 / -1;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  /* Clear of the name over it, which reaches into its cell's padding (the icon's room) when its forme wraps. */
  padding-top: 4px;
  padding-bottom: 6px;
  font-size: 0.85em;
  white-space: normal;
}
/* On phones, the filters' shares: under the row, from the name's column on, as the set's line. */
.dex-table .term-line {
  display: flex;
  grid-column: 2 / -1;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  padding-top: 2px;
  padding-bottom: 6px;
  font-size: 0.85em;
  white-space: normal;
}
.term-pct {
  margin-left: 4px;
  font-weight: bold;
}
@media (max-width: 720px) {
  .dex-table.with-terms {
    --row-height: 3.6em;
  }
}
/* The moves together, a little apart from the item and the ability. */
.set-line .moves {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin-left: 8px;
}
/* Each part of the set a chip: the item (its icon before its name), the ability, each move. */
:is(.set-line, .term-line) .part {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 6px;
  white-space: nowrap;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
:is(.set-line, .term-line) .part:has(.sheet-icon) {
  padding-left: 2px;
}
@media (max-width: 1099px) {
  .dex-table .set-line {
    display: flex;
  }
  /* Two lines a row: the size the skipped rows are laid out at until they're seen. */
  .dex-table.with-sets {
    --row-height: 3.6em;
  }
}
/* The list with a term highlighted in the search's options: a preview, faded a little. */
.previewing .dex-table {
  opacity: 0.75;
}
/* A Pokémon on few teams: faded, so its numbers and set don't read as firmly as the rest's. */
.row.rare > [role='cell'] {
  opacity: 0.55;
}
/* The share of its sets each part of the most common set has (`--share`, 0 to 1): a thin bar along its foot, on a
   faint track its width, as the usage columns' bars, in the muted color so it doesn't vie with usage's; pointed at,
   the part's name and share in a tooltip. */
.shared {
  position: relative;
  display: inline-block;
  padding-bottom: 3px;
}
.shared::before,
.shared::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
}
.shared::before {
  right: 0;
  height: 1px;
  background: var(--border);
}
.shared::after {
  width: calc(100% * var(--share, 0));
  height: 2px;
  background: var(--muted);
}
/* A chip's along its inside foot, clear of its border. */
:is(.set-line, .term-line) .part.shared::before,
:is(.set-line, .term-line) .part.shared::after {
  left: 2px;
  bottom: 1px;
}
:is(.set-line, .term-line) .part.shared::before {
  right: 2px;
}
:is(.set-line, .term-line) .part.shared::after {
  width: calc((100% - 4px) * var(--share, 0));
}
.item {
  display: inline-flex;
  vertical-align: middle;
}
/* The ability and the top moves as plain names divided by a dot, each with its share's bar along its foot, as the
   item has: no box around each, so the columns read as text rather than a wall of chips. */
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
.chips li {
  white-space: nowrap;
}
.chips li + li::before {
  content: '·';
  padding: 0 6px;
  color: var(--muted);
}
/* A quarter of the way to muted: a step back from the names in the Pokémon column. */
.chips a {
  color: color-mix(in srgb, var(--text) 85%, var(--muted));
}
/* A header with a tooltip: underlined dotted, as `SortHeader`'s are. */
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.source {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 16px;
}
/* The way to the Teams page, beside the data shown: a quiet button. On phones the two stay side by side, so together
   they go on a line under the title (`RankingsHead`) rather than stacked beside it. */
.teams-link {
  gap: 6px;
  font-weight: normal;
  text-decoration: none;
  color: inherit;
}
@media (max-width: 720px) {
  .source {
    gap: 6px 8px;
  }
}
/* Every row as tall as one with its item (its icon and the bar under it, the tallest of a row's cells), so the rows keep
   their height from the set's columns to the stats'. */
.dex-table .row:not(.head) {
  min-height: 34px;
}
/* The stats' total, as in the dex's list. */
.total {
  font-weight: bold;
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  /* The icon is taller than the row: let it into the cell's padding, but no further. */
  margin: -3px 0;
}
.label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
}
.forme {
  padding: 0 5px;
  font-size: 0.85em;
  color: var(--muted);
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 3px;
}
.types {
  display: flex;
  gap: 2px;
}
.usage {
  font-weight: bold;
}
/* A new Pokémon with no data yet: listed, quieter than those with. */
.row.no-data .mon {
  opacity: 0.8;
}
/* The rank's mark: places gained or lost since the previous dataset, or new to it, small after the rank, in a slot as
   wide for every rank. */
.climb {
  display: inline-block;
  width: 1em;
  margin-left: 3px;
  font-size: 0.75em;
  text-align: left;
  white-space: nowrap;
}
/* Every rank its mark's room after it, empty or not, so the ranks line up, and "#" over them rather than the marks. */
.with-climb :deep(.sort) {
  margin-right: calc(3px + 0.75em);
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
.fresh {
  color: var(--accent);
  font-weight: bold;
}
.rank {
  white-space: nowrap;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* The search, on a line of its own; the Sets switch and what it does (on the data's line) only where the set columns
   don't fit. */
.find-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 10px;
  margin-bottom: 12px;
}
.find {
  flex: 1 1 0;
  min-width: 0;
}
@media (min-width: 1100px) {
  .sets-switch,
  .sets-desc {
    display: none;
  }
}
/* Phones: tighter. */
@media (max-width: 720px) {
  .find-row {
    margin-bottom: 8px;
  }
}
/* A term's column: its name (an item's icon) over each Pokémon's share of its sets running it, its bar as brought's. */
.term-head {
  overflow: hidden;
  text-overflow: ellipsis;
}
.term-name {
  font-size: 0.85em;
}
.term-share::after {
  bottom: 4px;
  height: 2px;
  background: var(--muted);
}
.switch {
  flex: none;
}
/* As the dex's stats, a bar along the bottom of the cell, from the left, on a faint track the cell's width (`--share`,
   0 to 1). Usage's, solid, against the most used Pokémon's, so the top of the meta reads at a glance; brought's, a
   rate of its own, out of every team that had it, thinner and in the muted color, so the two don't read as one. */
.meter {
  --inset: 6px;
  position: relative;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: var(--inset);
}
.meter::before {
  right: var(--inset);
  bottom: 4px;
  height: 1px;
  background: var(--border);
}
.meter::after {
  bottom: 3px;
  width: calc((100% - 2 * var(--inset)) * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
.brought::after {
  bottom: 4px;
  height: 2px;
  background: var(--muted);
}
</style>
