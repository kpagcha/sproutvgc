<script setup lang="ts">
import { computed, nextTick, shallowRef, useTemplateRef, watch } from 'vue'
import { useIntersectionObserver } from '@vueuse/core'
import { useRoute } from 'vue-router'
import { ChevronDown, ChevronRight, ChevronsDown, ChevronsUp, Ellipsis, Info, Swords, Trophy } from '@lucide/vue'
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
  spriteUrl,
  statColor,
} from '@/data/pokemon'
import {
  datasetDates,
  GENERATED_SNAPSHOTS,
  loadHistory,
  newsPhaseOf,
  pastRoster,
  percent,
  type MetaHistory,
} from '@/data/meta'
import { isNew } from '@/data/regulationNews'
import {
  baselineOf,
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
  type TournamentEvent,
} from '@/data/tournaments'
import { natureEffectOn, natureName } from '@/data/natures'
import { locale, t, tSlots, typeName } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { MIN_SHARE, speedBuilds } from '@/lib/speed'
import { FASTEST, type SpeedBuild } from '@/lib/speedBuild'
import { commonSpeed, odds, reachOf, setSpread, type SpreadPoint } from '@/lib/speedLineup'
import { MAX_POINTS, statValue } from '@/lib/stats'
import { percentiles } from '@/lib/statPercentiles'
import { attackOf } from '@/lib/teamBalance'
import { medalOf, MIN_MATCHES, pooledUsage } from '@/lib/tournamentStats'
import { useListOptions } from '@/composables/useListOptions'
import { useMeta } from '@/composables/useMeta'
import { isUnfolded, setUnfolded, useUnfolded } from '@/composables/useUnfolded'
import { createReusableTemplate } from '@vueuse/core'
import { useSpeedOptions } from '@/composables/useSpeedOptions'
import AppLink from '@/components/AppLink'
import BuildCards from '@/components/BuildCards.vue'
import NewcomersPanel from '@/components/NewcomersPanel.vue'
import { useNewcomers } from '@/composables/useNewcomers'
import { pokemonColumns } from '@/lib/newcomers'
import { formatCategories, formatWindow } from '@/lib/teamWindow'
import CountryFlag from '@/components/CountryFlag'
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
import ListOptions from '@/components/ListOptions.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import SectionNav from '@/components/SectionNav.vue'
import ShareSplit from '@/components/ShareSplit.vue'
import SpeedShare from '@/components/SpeedShare.vue'
import SpeedSpread from '@/components/SpeedSpread.vue'
import TeammateList from '@/components/TeammateList.vue'
import TypeIcon from '@/components/TypeIcon'
import { natureTip } from '@/components/natureTip'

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
const m = computed(() => data.value?.[id.value])
// Whether its lists show what each entry does (`ListOptions`, at the top right of each).
const { descriptions: showDescriptions } = useListOptions()

// Its rank's change since the dataset before (as the list marks it), and its usage's.
const previous = computed(() => GENERATED_SNAPSHOTS.find((s) => s.id === snapshot.value?.previous))
const climb = computed(() => (m.value?.prev ? m.value.prev.rank - m.value.rank : undefined))
const change = computed(() =>
  m.value?.usage !== undefined && m.value.prev?.usage !== undefined ? m.value.usage - m.value.prev.usage : undefined,
)
const points = (x: number) =>
  (x * 100).toLocaleString(locale.value, {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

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

// What its sets run: its moves, a table as the dex's (type, category, power, accuracy) with the share of its sets
// running each; its items and abilities, a list each, the share as a bar (out of all of them) and a number.
const moves = computed(() =>
  (m.value?.moves ?? []).flatMap((x) => (MOVES[x.id] ? [{ ref: move(x.id), share: x.share }] : [])),
)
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
// At once too, and on another Pokémon: the page can open on it unfolded (`useUnfolded`, coming back to it).
watch(
  [movepool, id, () => !!data.value && !m.value],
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
  if (!movepool.value || !learnset.value) return used.slice(0, SETS_MOVES)
  const seen = new Set(used)
  return [...used, ...learnset.value.filter((x) => !seen.has(x) && MOVES[x])]
})
// Its abilities, in its heading: every one it can have, with the share of its sets running it, the most run first. The
// data keeps those on at least `LIST_MIN` of its sets: one it doesn't have is under that.
const LIST_MIN = 0.01
const abilities = computed(() =>
  mon.value.abilities
    .map((a) => ({ key: a, ref: ability(a), share: m.value?.abilities?.find((x) => x.id === a)?.share }))
    .sort((a, b) => (b.share ?? 0) - (a.share ?? 0)),
)
// Its items. The data counts a Mega apart from its base forme, its Mega Stone only on the Mega's sets, so a base forme's
// items count its Megas' teams too, each holding its stone: every item's share out of both's (their usage added up, a
// team having one of them at most).
const megaStones = computed(() => {
  const d = data.value
  if (!d || !m.value?.usage) return []
  return (Object.keys(ITEMS) as ItemId[]).flatMap((i) => {
    const mega = ITEMS[i].megas?.[id.value]
    const usage = mega ? d[mega]?.usage : undefined
    return usage ? [{ id: i, usage }] : []
  })
})
const itemShares = computed(() => {
  const own = m.value?.items ?? []
  const base = m.value?.usage ?? 0
  const total = base + megaStones.value.reduce((sum, x) => sum + x.usage, 0)
  if (!megaStones.value.length) return Object.fromEntries(own.map((x) => [x.id, x.share]))
  return Object.fromEntries([
    ...own.map((x) => [x.id, x.share === undefined ? undefined : (x.share * base) / total]),
    ...megaStones.value.map((x) => [x.id, x.usage / total]),
  ])
})
const items = computed(() => Object.keys(itemShares.value).map((x) => ({ id: x as ItemId })))

// Its most common exact spreads, a row each: its share, its nature, and a bar per stat of the points put there (out of
// `MAX_POINTS`), the one its nature raises in the good color, the one it lowers outlined in the bad; on hover, the stat
// it gives.
const spreads = computed(() =>
  (m.value?.spreads ?? []).map((s) => ({
    ...s,
    stats: STATS.map((stat, i) => {
      const effect = natureEffectOn(s.nature, stat)
      const value = statValue(mon.value.stats[i]!, s.points[i]!, effect, stat === 'hp')
      return { stat, points: s.points[i]!, effect, value }
    }),
  })),
)

// Its most common builds, a card each: its rank and share of its sets, then its item, ability and nature, then its
// moves, the most run of them first, as its moves' list has them, each with its type's badge. The data shown's own
// when it has them (a tournament snapshot), else those of every official event of its regulation (generated whole,
// `loadRegulationBuilds`): the most sets there are under one set of rules, a regulation lasting a couple of months, so
// a Pokémon's builds aren't scattered thin as they would be at an event or two, nor at Day 2's teams alone.
// Until its regulation has had an event, those of the regulation before it, said so over them (`buildsRegulation`).
// Which events count for its builds: the official ones always, and the online ones too while the Pokémon has no usage
// data in the dataset shown (new to the regulation, or too rare), their teams the most there is of it then. Its
// tournaments are the official events, its online ones folded under a row of their own (`tournamentItems`).
/** No data of its own in the dataset shown: a new regulation's new Pokémon before its first month, or one too rare. */
const noData = computed(() => !!data.value && !m.value)
const eventsPicked = computed<EventsPicked>(() => (noData.value ? 'both' : 'official'))
// The online events and their few numbers, loaded once: the tournaments' row of them.
const onlineUsage = shallowRef<Record<string, EventUsage> | null>(null)
void loadOnlineEvents()
void loadEventUsage('online').then((u) => (onlineUsage.value = u))
/** Every event, official and online, the latest first. */
const pickedEvents = computed(() => [...EVENTS, ...ONLINE_EVENTS.value].sort((a, b) => b.date.localeCompare(a.date)))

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
// What's new to a new regulation's meta, while it has had no official tournament (`newcomers.ts`): what its sets run at
// the regulation's unofficial ones that they don't in the data shown (with no data shown, what's new to the regulation
// alone, and a line saying it's new to the meta itself), a panel after the heading's, left out when empty. Its builds
// there too, its recent builds (`recentBuilds`), over those of the regulation before's official tournaments, which its
// builds fall back to until then and still tell most; unless those are its builds already (no official ones of it).
const { regulation: newcomersReg, sets: newcomerSets } = useNewcomers(snapshot)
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
  const official = EVENTS.some((e) => e.category === 'official' && e.regulation === regulation)
  return {
    name: 'tournamentMon',
    params: { id: id.value },
    query: {
      w: formatWindow({ kind: 'regulation', regulation }),
      ...(!official && { cat: formatCategories(['official', 'online']) }),
    },
  }
})
const newcomers = computed(() => {
  if (!newcomerSets.value || !data.value) return null
  const columns = pokemonColumns(newcomerSets.value, data.value, id.value)
  return columns.some((c) => c.rows.length) ? columns : null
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
const recentFrom = computed(() => {
  const r = newcomersReg.value
  const own = r && onlineBuilds.value?.regulation === r ? onlineBuilds.value.builds[id.value] : undefined
  if (!own || m.value?.builds || buildsFrom.value.regulation === r) return undefined
  return { ...own, regulation: r!, events: ONLINE_EVENTS.value.filter((e) => e.regulation === r) }
})
const recentBuilds = computed(() =>
  (recentFrom.value?.builds ?? []).map((b) => ({
    ...b,
    moves: [...b.moves].sort((x, y) => (moveShares.value[y] ?? 0) - (moveShares.value[x] ?? 0)),
    teams: Math.round(b.share * (recentFrom.value?.sets ?? 0)),
  })),
)

const builds = computed(() =>
  buildsFrom.value.builds.map((b) => ({
    ...b,
    moves: [...b.moves].sort((x, y) => (moveShares.value[y] ?? 0) - (moveShares.value[x] ?? 0)),
    // How many teams ran it, from its share of the sets.
    teams: Math.round(b.share * (buildsFrom.value.sets ?? 0)),
  })),
)

// Its Speeds at its sets, as the speed tiers draw a row, with nothing on: the Speeds its builds reach.
const BARE: SpeedBuild = { ...FASTEST, effect: 'neutral', points: 0 }
const spread = computed(() => (m.value?.speeds ? setSpread(id.value, speedBuilds(m.value.speeds), BARE) : []))
// Against the Pokémon it'll face, as the comparison sets one against another at its sets: every Pokémon of the dataset
// (or its top 50 or 100, as the options at the panel's top right say, `useSpeedOptions`) at its sets, as one spread,
// each counting as much as it's used; with its rare builds left out, as much as what's left of it. Its marks take the color of who moves first against
// most of them, and a bar says how often it moves first, ties or moves after (`odds`, `SpeedShare`); the speed pages
// have the rest.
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
// What the share is of, as the options say: over the bar, and in more words in its tooltip.
const fieldVs = computed(() => {
  const { mine, field } = speedOptions
  const against = field.value === 'all' ? t('usageMon.vsAll') : t('usageMon.vsTop', { n: field.value })
  return mine.value === 'common'
    ? t('usageMon.fieldVsCommon', { speed: mostCommon.value ?? '', field: against })
    : t('usageMon.fieldVsSets', { field: against })
})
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
// Every regulation of its family it was legal in (M-A's, M-B's and M-C's months), a run each.
const months = computed(() => {
  const h = history.value
  const row = h?.pokemon[id.value]
  if (!h || !row) return []
  const used = new Set(h.snapshots.filter((_, i) => row[i]).map((s) => s.regulation))
  const legal = (reg: string) => used.has(reg) || (pastRoster(reg)?.includes(id.value) ?? true)
  return h.snapshots
    .map((s, i) => ({
      id: s.id,
      regulation: s.regulation,
      label: new Date(`${s.from}T00:00:00Z`).toLocaleDateString(locale.value, { month: 'short', timeZone: 'UTC' }),
      dates: datasetDates(s),
      rank: row[i]?.[0],
      usage: row[i]?.[1],
      current: s.id === snapshot.value?.id,
    }))
    .filter((x) => legal(x.regulation))
})
const monthRuns = computed(() => {
  const runs: { regulation: string; months: typeof months.value }[] = []
  for (const x of months.value) {
    const last = runs.at(-1)
    if (last?.regulation === x.regulation) last.months.push(x)
    else runs.push({ regulation: x.regulation, months: [x] })
  }
  return runs
})
// A line chart, oldest to latest left to right, on one scale from 0: a column per month, its point at its usage, one
// line across the regulations, a divider between them, broken only where a month has none.
const MONTH_W = 56
const MONTH_PAD = 18
const MONTH_PLOT = 96
const monthChart = computed(() => {
  const base = MONTH_PAD + MONTH_PLOT
  const ys = months.value.map((x) => (x.usage === undefined ? null : base - (x.usage / topMonth.value) * MONTH_PLOT))
  const lines: string[] = []
  const areas: string[] = []
  let seg: { x: number; y: number }[] = []
  const flush = () => {
    if (seg.length > 1) {
      const d = seg.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
      lines.push(d)
      areas.push(`${d} L${seg.at(-1)!.x},${base} L${seg[0]!.x},${base} Z`)
    }
    seg = []
  }
  ys.forEach((y, i) => {
    if (y === null) flush()
    else seg.push({ x: i * MONTH_W + MONTH_W / 2, y })
  })
  flush()
  let start = 0
  const runs = monthRuns.value.map((run) => {
    const r = { ...run, start, width: run.months.length * MONTH_W }
    start += run.months.length
    return r
  })
  const dividers = runs.slice(1).map((r) => r.start * MONTH_W)
  return { ys, lines, areas, runs, dividers, width: months.value.length * MONTH_W }
})
// Sliding sideways once it outgrows the panel, the latest at the right: the month shown brought into view.
const monthRunsEl = useTemplateRef<HTMLElement>('monthRunsEl')
watch([monthRunsEl, months], async () => {
  await nextTick()
  const box = monthRunsEl.value
  const li = box?.querySelector<HTMLElement>('li.current')
  if (!box || !li) return
  const left = li.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft
  box.scrollLeft = Math.max(0, left + li.offsetWidth - box.clientWidth + 24)
})
const topMonth = computed(() => Math.max(...months.value.map((x) => x.usage ?? 0), 0.0001))

// Its official tournaments, every regulation's, the latest first, each regulation's a run of its own: how many of each
// event's teams had it, the whole field's and the top cut's, from every event's few numbers (`loadEventUsage`), so no standings load. Its usage set against the events before each, pooled, as the
// event's own page sets its movers' (`baselineOf`: its regulation's earlier ones, or for its first the regulation's
// before), but for the first event of all and the online events, which have no trends. A regulation it wasn't legal
// in is its divider alone. Not of the meta shown, so shown with or without its data, and only when some event had it.
const officialUsage = shallowRef<Record<string, EventUsage> | null>(null)
void loadEventUsage().then((u) => (officialUsage.value = u))
/** Every event's few numbers, official and online (their IDs apart: the generator keeps online events' from official
 * ones'); the official ones' until the online ones are in. */
const eventUsage = computed(() => {
  const o = officialUsage.value
  const n = onlineUsage.value
  return o && n ? { ...o, ...n } : o
})
// Its teams' win rate at the official tournaments of the regulation shown, every event's matches added up (as each
// event's Pokémon tab counts them), from the same few numbers; none under the whole field's minimum of matches.
const winRate = computed(() => {
  const u = officialUsage.value
  const r = snapshot.value?.regulation
  if (!u || !r) return null
  let wins = 0
  let losses = 0
  for (const e of eventsOf(r)) {
    const [, , , , w = 0, l = 0] = u[e.id]?.pokemon[id.value] ?? []
    wins += w
    losses += l
  }
  return wins + losses >= MIN_MATCHES.all
    ? { rate: wins / (wins + losses), wins, games: wins + losses, regulation: r }
    : null
})
interface EventRow {
  event: TournamentEvent
  usage: number
  /** Its share of the teams at the events before, pooled, and what they are; null for the first event of all. */
  before: number | null
  beforeLabel: string
  cut: number
  cutOf: number
  /** Its teams there, whole field. */
  teams: number
}
const allRuns = computed(() => {
  const u = eventUsage.value
  if (!u) return []
  const runs: { regulation: string; legal: boolean; events: EventRow[] }[] = []
  for (const e of pickedEvents.value) {
    const x = u[e.id]
    if (!x) continue
    // A run per regulation, by its latest event: online events of one can go on after the next has started.
    let run = runs.find((x) => x.regulation === e.regulation)
    if (!run) runs.push((run = { regulation: e.regulation, legal: false, events: [] }))
    const [all = 0, , cut = 0] = x.pokemon[id.value] ?? []
    const [teams, , cutTeams] = x.teams
    const b = baselineOf(e)
    const pooled = b.events.length
      ? pooledUsage(
          u,
          b.events.map((y) => y.id),
          'all',
        )
      : null
    run.events.push({
      event: e,
      usage: teams ? all / teams : 0,
      before: pooled?.teams ? (pooled.share.get(id.value) ?? 0) : null,
      beforeLabel: b.regulation
        ? t('tournaments.trendBeforeReg', { reg: b.regulation })
        : b.events.length === 1
          ? b.events[0]!.name
          : t('tournaments.trendBefore', { n: b.events.length }),
      cut,
      cutOf: cutTeams,
      teams: all,
    })
  }
  for (const r of runs) {
    const roster = pastRoster(r.regulation)
    r.legal = !roster || roster.includes(id.value) || r.events.some((x) => x.usage > 0)
  }
  return runs.some((r) => r.events.some((x) => x.usage > 0)) ? runs : []
})
/** Its runs, the events with it alone. */
/** The fewest players an online event has to be listed, as the timeline's default. */
const ONLINE_MIN = 20
const tournaments = computed(() =>
  allRuns.value
    .map((r) => ({
      ...r,
      events: r.events.filter((x) => x.usage > 0 && (x.event.category !== 'online' || x.event.players >= ONLINE_MIN)),
    }))
    .filter((r) => r.events.length),
)
// The online events, many and mostly small, folded under one row after the regulation's official events, "Other
// events", unfolding to them. The official events a row each, as they are.
type EvItem = { kind: 'event'; row: EventRow } | { kind: 'other'; events: EventRow[] }
const tournamentItems = computed(() =>
  tournaments.value.map((r) => {
    const items: EvItem[] = r.events
      .filter((x) => x.event.category !== 'online')
      .map((row) => ({ kind: 'event', row }) as EvItem)
    const other = r.events.filter((x) => x.event.category === 'online')
    if (other.length) items.push({ kind: 'other', events: other })
    return { ...r, items }
  }),
)
/** The rows shown until unfolded, across the regulations: the first `EV_TOP`. */
const EV_TOP = 10
const [DefineEvRow, ReuseEvRow] = createReusableTemplate<{ x: EventRow; sub: boolean }>()
const eventsAll = useUnfolded(() => `metaEvents:${id.value}`)
const itemCount = computed(() => tournamentItems.value.reduce((n, r) => n + (r.legal ? r.items.length : 0), 0))
const shownRuns = computed(() => {
  if (eventsAll.value) return tournamentItems.value
  let left = EV_TOP
  const out: typeof tournamentItems.value = []
  for (const r of tournamentItems.value) {
    if (left <= 0) break
    if (!r.legal) {
      out.push(r)
      continue
    }
    out.push({ ...r, items: r.items.slice(0, left) })
    left -= r.items.length
  }
  return out
})
/** Whether a regulation's other events are unfolded, by Pokémon: kept for the visit, as the folded lists are, so they're
 * as left coming back from an event. */
const otherKey = (regulation: string) => `metaEventsOther:${id.value}:${regulation}`
const otherOpen = (regulation: string) => isUnfolded(otherKey(regulation))
const toggleOther = (regulation: string) => setUnfolded(otherKey(regulation), !otherOpen(regulation))
// The panel stays once it has had events with it, so that picking other events with none of it there says so rather
// than taking the panel, and its options, away; another Pokémon starts over.
const tournamentsKept = shallowRef(false)
watch(id, () => (tournamentsKept.value = false))
watch(tournaments, (r) => r.length && (tournamentsKept.value = true), { immediate: true })
const tournamentsShown = computed(() => tournaments.value.length > 0 || tournamentsKept.value)
const teamsText = (n: number) => (n === 1 ? t('usageMon.evTeam') : t('usageMon.evTeams', { n }))

// Its top teams, leading the panel: its best-placed team at each event (its placing from every event's few numbers,
// `best`), the `TOP_TEAMS` best of them (the latest first among those placed alike), shown the latest first; the player
// and their six from those events' standings, the few it takes loaded once the panel is near the screen. Each leads to
// the player's page there.
const TOP_TEAMS = 3
const topPicks = computed(() => {
  const u = officialUsage.value
  if (!u) return []
  // `EVENTS` is the latest first, and the sort keeps that order among those placed alike.
  return EVENTS.flatMap((e) => {
    const best = u[e.id]?.pokemon[id.value]?.[3]
    return best ? [{ event: e, placing: best }] : []
  })
    .sort((a, b) => a.placing - b.placing)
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
  [topPicks, tournamentsNear],
  ([picks, near]) => {
    if (near) for (const x of picks) loadStandings(x.event.id).catch(() => undefined)
  },
  { immediate: true },
)

const topEvent = computed(() =>
  Math.max(...tournaments.value.flatMap((r) => r.events.flatMap((x) => [x.usage, x.before ?? 0])), 0.0001),
)
/** Which way its usage went since the events before, for its bar and change. */
const shiftOf = (x: EventRow) => (x.before === null || x.before === x.usage ? '' : x.usage > x.before ? 'rise' : 'fall')
const eventDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString(locale.value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

// Its teammates, the least of it, last: the data keeps the ten most common, those on at least this share of its teams.
const TEAMMATE_MIN = LIST_MIN
const teammates = computed(() => (m.value?.teammates ?? []).filter((x) => available(pokemon(x.id))))

// What its stats are and, when there's a meta, what they're set against: the tooltip of the icon by their total, drawn
// hidden in the page and handed to it.
const statsTipBody = useTemplateRef<HTMLElement>('statsTipBody')

// With no data of its own in the dataset shown (`noData`): the panels with data, in their order, but for what needs its
// usage data, and what needs none in their place: every ability it can have; its whole movepool; its builds and
// tournaments, when it has teams at them (the tournaments can come in before Smogon's month); the ways to the speed, bulk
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
  if (!movepool.value) return builtMoves.value
  const built = new Set(builtMoves.value)
  return [...builtMoves.value, ...pool.filter((x) => !built.has(x))]
})
const noDataMoveGroups = computed(() =>
  builtMoves.value.length
    ? [
        { label: t('usageMon.movesBuilt'), ids: builtMoves.value },
        ...(movepool.value ? [{ label: t('usageMon.movesRest'), ids: noDataMoveIds.value }] : []),
      ]
    : undefined,
)
const noDataSections = computed(() => [
  { id: 'sec-stats', label: t('usageMon.secStats') },
  { id: 'sec-abilities', label: t('usageMon.abilities') },
  { id: 'sec-moves', label: t('usageMon.moves') },
  ...(newcomers.value ? [{ id: 'sec-newcomers', label: t('usageMon.secNewcomers') }] : []),
  ...(builds.value.length || recentBuilds.value.length ? [{ id: 'sec-builds', label: t('usageMon.secBuilds') }] : []),
  ...(months.value.length > 1 ? [{ id: 'sec-history', label: t('usageMon.secHistory') }] : []),
  ...(tournamentsShown.value ? [{ id: 'sec-tournaments', label: t('usageMon.secTournaments') }] : []),
  { id: 'sec-matchups', label: t('pokemon.defense') },
])

// Its sections, as the row of links at its top lists them: those it shows.
const sections = computed(() =>
  [
    { id: 'sec-stats', label: t('usageMon.secStats'), shown: true },
    { id: 'sec-abilities', label: t('usageMon.abilities'), shown: true },
    { id: 'sec-moves', label: t('usageMon.moves'), shown: moves.value.length > 0 },
    { id: 'sec-items', label: t('usageMon.items'), shown: items.value.length > 0 },
    { id: 'sec-history', label: t('usageMon.secHistory'), shown: months.value.length > 1 },
    { id: 'sec-teammates', label: t('usageMon.teammates'), shown: teammates.value.length > 0 },
    { id: 'sec-newcomers', label: t('usageMon.secNewcomers'), shown: !!newcomers.value },
    { id: 'sec-builds', label: t('usageMon.secBuilds'), shown: builds.value.length + recentBuilds.value.length > 0 },
    { id: 'sec-speed', label: t('usageMon.speed'), shown: spread.value.length > 0 },
    { id: 'sec-spreads', label: t('usageMon.secSpreads'), shown: spreads.value.length > 0 || natures.value.length > 0 },
    { id: 'sec-tournaments', label: t('usageMon.secTournaments'), shown: tournamentsShown.value },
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

    <!-- The heading: who, its stats and what its sets do to them, and how much it's used. -->
    <!-- Its sections, a row of links stuck to the top, the one being read marked. -->
    <SectionNav v-if="m" :sections="sections" />
    <SectionNav v-else-if="noData" :sections="noDataSections" />

    <div
      id="sec-stats"
      class="panel head on-type meta-swap"
      :class="{ 'meta-stale': loading, 'with-menu': noData }"
      :data-type="mon.types[0]"
    >
      <span class="slab" :class="{ single: !mon.types[1] }" :data-type="mon.types[1]" aria-hidden="true"></span>
      <!-- The sprite, and its weight in the panel's bottom left corner (on phones, last, at the left). -->
      <div class="sprite-col">
        <img
          v-if="!mon.noSprite"
          class="pixel sprite"
          :src="spriteUrl(id)"
          :alt="refName(ref_)"
          width="96"
          height="96"
          draggable="false"
        />
        <span v-else class="sprite icon-sprite"><PokemonIcon :id="id" :scale="2" /></span>
        <p class="weight muted">
          {{ t('pokemon.weight') }} <span class="num">{{ mon.weight }} kg</span>
        </p>
      </div>
      <div class="facts">
        <EntryTitle :to="ref_" meta />
        <div class="types">
          <AppLink v-for="ty in mon.types" :key="ty" :to="{ name: 'types', params: { type: ty } }">
            <TypeIcon v-tip="typeName(ty)" :type="ty" />
          </AppLink>
        </div>
        <!-- Its other formes, each a link to its meta page. -->
        <div v-if="formes.length > 1" class="formes">
          <span class="muted">{{ t('pokemon.formes') }}</span>
          <PokemonChips :ids="formes" :current="id" formes meta />
        </div>
        <!-- How much it's used, smaller: its rank and usage, with their changes, and under them its teams' win rate and how
             often it's brought. -->
        <!-- With no data: new to the regulation (tagged), or not in the dataset. -->
        <!-- With no data: new to the regulation (tagged), or not in the dataset; and its teams' win rate at the
             tournaments, when it has some there. -->
        <p v-if="noData" class="used-row secondary">
          <span class="used-part">
            <span v-if="newHere" class="news-tag">{{ t('news.tag') }}</span>
            <span class="muted">{{ newHere ? t('usageMon.noDataYet') : t('usageMon.noDataShort') }}</span>
          </span>
          <span v-if="winRate" class="used-part"
            ><Trophy class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(winRate.rate) }}</strong>
            <span
              v-tip="
                t('usageMon.winRateTip', {
                  wins: winRate.wins.toLocaleString(locale),
                  games: winRate.games.toLocaleString(locale),
                  regulation: winRate.regulation,
                })
              "
              class="muted tipped"
              >{{ t('usageMon.winRate') }}</span
            ></span
          >
        </p>
        <div v-if="m" class="used">
          <p class="used-row">
            <LegalTag
              v-if="m.legalIn && snapshot?.regulations"
              :legal-in="m.legalIn"
              :regulations="snapshot.regulations"
            />
            <span class="used-part"
              ><strong>#{{ m.rank }}</strong>
              <span v-if="climb" class="climb" :class="climb > 0 ? 'up' : 'down'"
                >{{ climb > 0 ? '▲' : '▼' }}{{ Math.abs(climb) }}</span
              ><span v-else-if="previous && !m.prev" class="climb fresh">{{ t('usage.new') }}</span></span
            >
            <span v-if="m.usage !== undefined" class="used-part"
              ><strong>{{ percent(m.usage) }}</strong>
              <span v-tip="t('usage.usageTip')" class="muted tipped">{{ t('usageMon.usage') }}</span>
              <span v-if="change !== undefined" class="climb" :class="change > 0 ? 'up' : change < 0 && 'down'">{{
                points(change)
              }}</span></span
            >
          </p>
          <p v-if="winRate || m.brought !== undefined" class="used-row secondary">
            <span v-if="winRate" class="used-part"
              ><Trophy class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(winRate.rate) }}</strong>
              <span
                v-tip="
                  t('usageMon.winRateTip', {
                    wins: winRate.wins.toLocaleString(locale),
                    games: winRate.games.toLocaleString(locale),
                    regulation: winRate.regulation,
                  })
                "
                class="muted tipped"
                >{{ t('usageMon.winRate') }}</span
              ></span
            >
            <span v-if="m.brought !== undefined" class="used-part"
              ><Swords class="used-icon" :size="14" aria-hidden="true" /><strong>{{ percent(m.brought) }}</strong>
              <span v-tip="t('usage.broughtTip')" class="muted tipped">{{ t('usageMon.brought') }}</span></span
            >
          </p>
        </div>
        <!-- The way to its page at the tournaments, as that page has the way back here. -->
        <p class="to-mon">
          <AppLink :to="monAtTournaments">{{ t('usageMon.toMonShort') }} ›</AppLink>
        </p>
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
      <!-- With no data, the ways to the speed pages and the bulk and power tiers, a drop-down at its top right (the damage
           calculator's "…"). -->
      <OptionsMenu v-if="noData" v-slot="{ close }" class="head-menu" :title="t('usageMon.toolsMenu')" :icon="Ellipsis">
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

    <!-- With no data: every ability it can have and its whole movepool, as the panels with data have them. -->
    <template v-if="noData">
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
        <div class="panel-head">
          <h2>{{ t('usageMon.moves') }}</h2>
          <ListOptions class="head-options" />
        </div>
        <MoveTable
          v-if="learnset"
          :key="movepool || !builtMoves.length ? 'pool' : 'built'"
          :ids="noDataMoveIds"
          :groups="noDataMoveGroups"
          :kinds="MOVE_KINDS"
          :descriptions="showDescriptions"
          :no-filters="!movepool && builtMoves.length > 0"
          no-pp
          stacked
        />
        <p v-else class="muted">…</p>
        <MoreToggle v-if="builtMoves.length" v-model:all="movepool" :top="builtMoves.length" />
      </section>
    </template>

    <template v-if="m">
      <!-- What its sets run: moves, items, abilities. -->
      <div class="cards meta-swap" :class="{ 'meta-stale': loading }">
        <section v-if="moves.length" id="sec-moves" class="panel card moves-card">
          <div class="panel-head">
            <h2>{{ t('usageMon.moves') }}</h2>
            <ListOptions class="head-options" />
          </div>
          <MoveTable
            :key="movepool ? 'pool' : 'sets'"
            :ids="moveIds"
            :shares="moveShares"
            :under="`<${percent(LIST_MIN)}`"
            :descriptions="showDescriptions"
            :kinds="MOVE_KINDS"
            :no-filters="!movepool"
            no-pp
            stacked
          />
          <!-- Its sets' top, or its whole movepool: under the list, as every folded list's. -->
          <MoreToggle v-model:all="movepool" :top="SETS_MOVES" />
        </section>
        <div class="items-card">
          <!-- Its abilities, a panel of their own: each with the share of its sets running it and what it does. -->
          <section id="sec-abilities" class="panel abilities-panel meta-swap" :class="{ 'meta-stale': loading }">
            <div class="panel-head">
              <h2>{{ t('usageMon.abilities') }}</h2>
              <ListOptions />
            </div>
            <ul class="abilities">
              <li v-for="(a, i) in abilities" :key="a.key" :class="{ main: i === 0 && a.share }">
                <span class="ability-head">
                  <DexRef :to="a.ref" meta class="ability-name" />
                  <span class="num">{{ a.share === undefined ? `<${percent(LIST_MIN)}` : percent(a.share) }}</span>
                </span>
                <span class="bar" :style="{ '--share': a.share ?? 0 }"></span>
                <p v-if="showDescriptions" class="muted small ability-desc">
                  <DexText :text="description('ability', a.key)?.short ?? ''" />
                </p>
              </li>
            </ul>
          </section>
          <section v-if="items.length" id="sec-items" class="panel card">
            <div class="panel-head">
              <h2>{{ t('usageMon.items') }}</h2>
              <ListOptions />
            </div>
            <p v-if="megaStones.length" class="muted small builds-of">{{ t('usageMon.itemsMegas') }}</p>
            <ItemList :items="items" :shares="itemShares" :no-descriptions="!showDescriptions" />
          </section>
        </div>
      </div>
    </template>

    <!-- How it's going, and who with. -->
    <div class="pair">
      <!-- Its usage over the months of the dataset's series, one line across the regulations, each named over its months. -->
      <section v-if="months.length > 1" id="sec-history" class="panel">
        <h2>{{ t('usageMon.history') }}</h2>
        <div ref="monthRunsEl" class="month-runs">
          <div class="month-chart" :style="{ width: `${monthChart.width}px` }">
            <div v-if="monthChart.runs.length > 1" class="month-regs">
              <span
                v-for="run in monthChart.runs"
                :key="run.regulation"
                class="month-reg"
                :style="{ width: `${run.width}px` }"
                >{{ t('meta.regulation', { reg: run.regulation }) }}</span
              >
            </div>
            <div class="month-plot">
              <svg
                class="month-svg"
                :width="monthChart.width"
                :height="MONTH_PAD + MONTH_PLOT + 4"
                :viewBox="`0 0 ${monthChart.width} ${MONTH_PAD + MONTH_PLOT + 4}`"
                aria-hidden="true"
              >
                <line
                  v-for="x in monthChart.dividers"
                  :key="`d${x}`"
                  class="month-divider"
                  :x1="x"
                  :x2="x"
                  y1="0"
                  :y2="MONTH_PAD + MONTH_PLOT"
                />
                <line
                  class="month-base"
                  x1="0"
                  :x2="monthChart.width"
                  :y1="MONTH_PAD + MONTH_PLOT"
                  :y2="MONTH_PAD + MONTH_PLOT"
                />
                <path v-for="(d, i) in monthChart.areas" :key="`a${i}`" class="month-area" :d="d" />
                <path v-for="(d, i) in monthChart.lines" :key="`l${i}`" class="month-line" :d="d" />
              </svg>
              <div class="month-cols">
                <ol
                  v-for="run in monthChart.runs"
                  :key="run.regulation"
                  class="months"
                  :aria-label="`${t('usageMon.history')}, ${t('meta.regulation', { reg: run.regulation })}`"
                >
                  <li
                    v-for="(x, i) in run.months"
                    :key="x.id"
                    v-tip="
                      x.usage === undefined
                        ? t('usageMon.monthNone', { dates: x.dates })
                        : t('usageMon.month', { dates: x.dates, usage: percent(x.usage), rank: x.rank ?? '' })
                    "
                    :class="{ current: x.current }"
                  >
                    <span class="month-cell" :style="{ height: `${MONTH_PAD + MONTH_PLOT + 4}px` }">
                      <template v-if="monthChart.ys[run.start + i] != null">
                        <span class="month-value" :style="{ top: `${monthChart.ys[run.start + i]! - 18}px` }">{{
                          percent(x.usage!)
                        }}</span>
                        <span class="month-dot" :style="{ top: `${monthChart.ys[run.start + i]}px` }"></span>
                      </template>
                      <span v-else class="month-value muted" :style="{ top: `${MONTH_PAD + MONTH_PLOT - 18}px` }"
                        >—</span
                      >
                    </span>
                    <span class="month-label">{{ x.label }}</span>
                    <span class="month-rank muted">{{ x.rank ? `#${x.rank}` : '' }}</span>
                  </li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Its teammates, each a link to its own page here. -->
      <section
        v-if="m && teammates.length"
        id="sec-teammates"
        class="panel meta-swap"
        :class="{ 'meta-stale': loading }"
      >
        <h2 v-tip="t('usageMon.teammatesTip', { share: percent(TEAMMATE_MIN) })" class="tipped-head">
          {{ t('usageMon.teammates') }}
        </h2>
        <TeammateList :mates="teammates" />
      </section>
    </div>

    <!-- What's new to a new regulation's meta: what its sets run at the unofficial tournaments that they don't here. -->
    <NewcomersPanel
      v-if="newcomers && newcomerSets && newcomersReg"
      id="sec-newcomers"
      :regulation="newcomersReg"
      :sets="newcomerSets"
      :columns="newcomers"
      :title="t('newcomers.inSets')"
      :remember="`newcomers:pokemon:${id}`"
    />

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
          events="online"
          :remember="`recentBuilds:${id}`"
        />
        <h3 v-if="builds.length" class="builds-sub">
          {{ t('usageMon.pastBuilds', { reg: buildsFrom.regulation ?? '' }) }}
        </h3>
      </template>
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
        :events="buildsFrom.used"
        :remember="`builds:${id}`"
      />
      <p class="links">
        <AppLink :to="monAtTournaments">{{ t('usageMon.toMonBuilds') }} ›</AppLink>
      </p>
    </section>

    <template v-if="m">
      <!-- Its Speeds, as the speed tiers draw a row, and the ways to them. -->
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
            <label
              ><input v-model="speedOptions.rare.value" type="checkbox" />{{
                t('usageMon.optRare', { pct: percent(MIN_SHARE) })
              }}</label
            >
          </OptionsMenu>
        </div>
        <SpeedSpread
          :spread="spread"
          tone="yours"
          :other="metaSpeeds.length ? { name: t('usageMon.field'), spread: metaSpeeds, sets: true } : null"
          :reach="reachOf(id, BARE)"
          :trick-room="false"
        />
        <template v-if="fieldOdds">
          <p class="muted small field-note">
            <span v-tip="fieldTip" class="tipped">{{ fieldVs }}</span>
          </p>
          <SpeedShare :odds="fieldOdds" :name="refName(ref_)" :other="t('usageMon.field')" tone="yours" />
        </template>
        <p class="links">
          <AppLink :to="{ name: 'speedTiers', query: tiersQuery }">{{ t('usageMon.toTiers') }} ›</AppLink>
          <AppLink :to="{ name: 'speedCompare', query: compareQuery }">{{ t('usageMon.toCompare') }} ›</AppLink>
        </p>
      </section>

      <!-- Its most common exact spreads, a card each, side by side: its rank and share of its sets on top, then its
           nature, then a bar per stat of the points put there; the stats named down the left, staying there as the
           cards scroll sideways on phones. -->
      <section
        v-if="spreads.length || natures.length"
        id="sec-spreads"
        class="panel meta-swap"
        :class="{ 'meta-stale': loading }"
      >
        <h2 v-tip="t('usageMon.spreadsTip')" class="tipped-head">{{ t('usageMon.spreads') }}</h2>
        <!-- Its natures, each its segment of the share of its sets running it, named under it; its share and what it does on
             hover or tapped. -->
        <ShareSplit
          v-if="natures.length"
          class="natures"
          :label="t('usageMon.natures')"
          :parts="natures"
          :tip="(n) => natureTip(n.key, percent(n.share ?? 0))"
        >
          <template #part="{ part }">{{ natureName(part.key) }}</template>
        </ShareSplit>
        <div v-if="spreads.length" class="spreads-scroll">
          <div class="spreads" role="table">
            <div class="spread-labels" aria-hidden="true">
              <span></span>
              <span>{{ t('usageMon.nature') }}</span>
              <span v-for="stat in STATS" :key="stat">{{ t(`stat.${stat}`) }}</span>
            </div>
            <div v-for="(s, i) in spreads" :key="i" class="spread-card" :class="{ main: i === 0 }" role="row">
              <span role="cell" class="spread-head meter" :style="{ '--share': s.share ?? 0 }"
                ><strong>#{{ i + 1 }}</strong> · {{ percent(s.share ?? 0) }}</span
              >
              <!-- The tooltip on its name alone, the cell being as wide as its column. -->
              <span role="cell" class="spread-nature"
                ><span v-tip:group.right="natureTip(s.nature)">{{ natureName(s.nature) }}</span></span
              >
              <span
                v-for="x in s.stats"
                :key="x.stat"
                role="cell"
                class="invest"
                :class="x.effect"
                :aria-label="t('usageMon.spreadStat', { stat: t(`stat.${x.stat}`), points: x.points, value: x.value })"
              >
                <span class="invest-bar" :style="{ '--share': x.points / MAX_POINTS }"></span>
                <span class="invest-text" aria-hidden="true"
                  ><span class="invest-pts" :class="{ none: !x.points }">{{ x.points }}</span
                  ><span class="invest-val"
                    ><component
                      :is="x.effect === 'up' ? ChevronsUp : ChevronsDown"
                      v-if="x.effect !== 'neutral'"
                      :size="12"
                      :stroke-width="3"
                    />{{ x.value }}</span
                  ></span
                >
              </span>
            </div>
          </div>
        </div>
        <!-- The ways to the bulk and power tiers, with it as yours there, as the Speed panel's to the speed tiers. -->
        <p class="links">
          <AppLink :to="{ name: 'bulkTiers', query: { mine: id } }">{{ t('usageMon.toBulk') }} ›</AppLink>
          <AppLink :to="{ name: 'powerTiers', query: powerQuery }">{{ t('usageMon.toPower') }} ›</AppLink>
        </p>
      </section>
    </template>

    <!-- Its official tournaments, the latest first, by regulation: each event's share of teams with it against the
         events before's, and the top cut's teams with it, each event leading to its standings narrowed to them. -->
    <section v-if="tournamentsShown" id="sec-tournaments" ref="tournamentsEl" class="panel">
      <div class="panel-head">
        <h2>{{ t('usageMon.tournaments') }}</h2>
      </div>
      <!-- Its top teams, the latest first: a line each, its placing, the player, the event and their six, leading to
           the player's page there. -->
      <div v-if="topTeams.length" class="top-teams">
        <h3 class="top-teams-head">{{ t('usageMon.topTeams') }}</h3>
        <ol class="top-list">
          <li v-for="x in topTeams" :key="`${x.event.id}:${x.placing}`">
            <AppLink
              :to="{ name: 'tournamentPlayer', params: { id: x.event.id, placing: String(x.placing) } }"
              class="top-team"
            >
              <span class="tt-placing num" :class="medalOf(x.placing)">#{{ x.placing }}</span>
              <span class="tt-who">
                <span class="tt-player"><CountryFlag :code="x.country" />{{ x.player }}</span>
                <span class="tt-event muted small"
                  >{{ x.event.name }} · <time :datetime="x.event.date">{{ eventDate(x.event.date) }}</time></span
                >
              </span>
              <span class="tt-team">
                <PokemonIcon v-for="(p, i) in x.team" :key="i" :id="p" :class="{ faded: p !== id }" />
              </span>
            </AppLink>
          </li>
        </ol>
      </div>
      <!-- An event's row: its name, date, place and its teams with it; its usage; its top cut's teams with it. -->
      <DefineEvRow v-slot="{ x, sub }">
        <div class="ev-row" :class="{ missed: !x.cut, 'ev-sub': sub }" role="row">
          <span role="cell" class="ev-what">
            <AppLink
              :to="{ name: 'tournament', params: { id: x.event.id }, query: { f: `pokemon:${id}` } }"
              class="ev-name"
              >{{ x.event.name }}</AppLink
            >
            <span class="muted small"
              ><time :datetime="x.event.date">{{ eventDate(x.event.date) }}</time> ·
              <template v-if="x.event.category === 'official'"><CountryFlag :code="x.event.country" /> · </template
              >{{ teamsText(x.teams) }}</span
            >
          </span>
          <!-- Its usage there, the row's lead number, its change in points beside it, and under them a thin bar on
                   one scale for every event, what it gained or lost since the events before in the good or bad color. -->
          <span
            v-tip="
              x.before === null
                ? undefined
                : t('usageMon.evUsageAt', {
                    usage: percent(x.usage),
                    prev: percent(x.before),
                    before: x.beforeLabel,
                  })
            "
            role="cell"
            class="ev-usage"
            :class="shiftOf(x)"
            :style="{
              '--lo': Math.min(x.before ?? x.usage, x.usage) / topEvent,
              '--hi': Math.max(x.before ?? x.usage, x.usage) / topEvent,
            }"
          >
            <span class="ev-pct num">{{ percent(x.usage) }}</span>
            <span v-if="x.before !== null" class="ev-delta num">{{
              !x.before && x.usage ? t('usage.new') : points(x.usage - x.before)
            }}</span>
            <span class="ev-bar"><span class="ev-kept"></span><span class="ev-moved"></span></span>
          </span>
          <!-- The top cut's teams with it, in the text's color when it made it; a faded dash when it didn't. -->
          <span role="cell" class="num ev-cut"
            ><span class="ev-label muted">{{ t('tournaments.day.cut') }} </span
            ><span
              v-if="x.cut"
              v-tip="
                t('usageMon.evCutBadgeTip', {
                  cut: x.cut,
                  of: x.cutOf,
                  share: percent(x.cut / x.cutOf),
                  usage: percent(x.usage),
                })
              "
              class="cut-made"
              >{{ x.cut }}/{{ x.cutOf }}</span
            ><span v-else v-tip="t('usageMon.evCutNone', { of: x.cutOf })" class="muted">—</span></span
          >
        </div>
      </DefineEvRow>
      <p v-if="!tournaments.length" class="muted">{{ t('usageMon.evNone') }}</p>
      <div v-else class="events-table" role="table" :aria-label="t('usageMon.tournaments')">
        <div class="ev-row ev-head muted small" role="row">
          <!-- Each heading's tooltip on its text, not across its column. -->
          <span role="columnheader">{{ t('usageMon.evEvent') }}</span>
          <span role="columnheader"
            ><span v-tip="t('usageMon.evUsageTip')" class="tipped">{{ t('tournaments.col.usage') }}</span></span
          >
          <span role="columnheader" class="r"
            ><span v-tip="t('usageMon.evCutTip')" class="tipped">{{ t('tournaments.day.cut') }}</span></span
          >
        </div>
        <template v-for="r in shownRuns" :key="r.regulation">
          <div class="ev-reg" role="row">
            <span role="cell"
              >{{ t('meta.regulation', { reg: r.regulation })
              }}<span v-if="!r.legal" class="muted"> · {{ t('usageMon.evNotLegal') }}</span></span
            >
          </div>
          <template v-if="r.legal">
            <template v-for="it in r.items" :key="it.kind === 'other' ? 'other' : it.row.event.id">
              <ReuseEvRow v-if="it.kind === 'event'" :x="it.row" :sub="false" />
              <template v-else>
                <!-- The online events, one row folding them. -->
                <div class="ev-other" role="row">
                  <span role="cell">
                    <button
                      type="button"
                      class="ev-other-toggle"
                      :aria-expanded="otherOpen(r.regulation)"
                      @click="toggleOther(r.regulation)"
                    >
                      <component
                        :is="otherOpen(r.regulation) ? ChevronDown : ChevronRight"
                        :size="14"
                        aria-hidden="true"
                      />{{ t('usageMon.evOther') }}
                    </button>
                  </span>
                </div>
                <template v-if="otherOpen(r.regulation)">
                  <ReuseEvRow v-for="x in it.events" :key="x.event.id" :x :sub="true" />
                </template>
              </template>
            </template>
          </template>
        </template>
      </div>
      <MoreToggle v-if="tournaments.length" v-model:all="eventsAll" :n="itemCount" :top="EV_TOP" />
      <p class="links">
        <AppLink :to="monAtTournaments">{{ t('usageMon.toMon') }} ›</AppLink>
      </p>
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
/* The heading, the page's stage: in the colors of its types, its second's a slab behind the sprite, which stands at the
   middle between who it is and its stats, those on the page's own color to read. */
:root:root:root .head {
  position: relative;
  isolation: isolate;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 288px minmax(320px, 0.95fr);
  align-items: center;
  gap: 0 20px;
  min-height: 312px;
  padding: 20px 24px;
}
.slab {
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--tc);
  clip-path: polygon(46% 0, 100% 0, 100% 100%, 36% 100%);
}
.slab.single {
  background: rgb(255 255 255 / 0.22);
}
.head .facts {
  grid-area: 1 / 1;
}
.head .sprite-col {
  grid-area: 1 / 2;
  align-self: end;
  margin-bottom: -20px;
}
.head .sprite {
  width: 288px;
  height: 288px;
}
.head :deep(h1) {
  font-size: 60px;
  font-weight: 800;
  line-height: 0.92;
}
.head :deep(.other-page),
.head .to-mon a {
  color: inherit;
}
.head :deep(.pokemon-chips .chip) {
  color: inherit;
  background: rgb(0 0 0 / 0.16);
  border: 0;
}
.head :deep(.pokemon-chips .chip.current) {
  color: var(--tc);
  background: var(--tc-fg);
}
.head .weight {
  position: absolute;
  right: 24px;
  bottom: 4px;
}
:root:root:root .head .stats-col {
  grid-area: 1 / 3;
  width: 100%;
  max-width: none;
  margin-left: 0;
  padding: 14px 16px;
  color: var(--text);
  background: var(--panel);
}
.used-row:not(.secondary) {
  font-size: 20px;
}
@media (max-width: 1000px) {
  :root:root:root .head {
    grid-template-columns: minmax(0, 1fr) auto;
    margin-inline: -32px;
  }
  .head .stats-col {
    grid-area: 2 / 1 / auto / span 2 !important;
    margin-top: 20px;
  }
  .slab {
    clip-path: polygon(68% 0, 100% 0, 100% 100%, 50% 100%);
  }
}
@media (max-width: 720px) {
  :root:root:root .head {
    margin-inline: -16px;
    padding: 14px 16px;
  }
  .head .facts {
    grid-area: 1 / 1 / auto / span 2;
  }
  .head .facts .types {
    --icon-scale: 1;
    margin-bottom: 84px;
  }
  .head .weight {
    position: static;
    order: -1;
    padding: 8px 8px 0 0;
    text-align: right;
  }
  .icon-sprite :deep(.sheet-icon) {
    zoom: 0.8;
  }
  .head .sprite-col {
    grid-area: 1 / 1 / auto / span 2;
    z-index: -1;
    align-self: start;
    justify-self: end;
    margin: -8px -16px 0 0;
  }
  .head .sprite {
    width: 192px;
    height: 192px;
  }
  .head :deep(h1) {
    font-size: 46px;
  }
}
.pair {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 0 40px;
  align-items: start;
}
.pair > :only-child {
  grid-column: 1 / -1;
}
@media (max-width: 1000px) {
  .pair {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* The sprite, centered in what's left over its weight, which sits at the bottom left. */
.sprite-col {
  flex: none;
  align-self: stretch;
  display: flex;
  flex-direction: column;
}
.sprite-col .sprite {
  margin: auto 0;
}
.weight {
  margin: 0;
  font-size: 0.85em;
}
/* Room above each section for the row of links stuck to the top, when scrolled to it; the moves' and items' table
   headers stick under that row rather than behind it. */
.panel {
  scroll-margin-top: 48px;
}
:deep(.dex-table .head) {
  top: 37px;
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
/* The way to its page at the tournaments, under how much it's used, as that page's way back here. */
.to-mon {
  margin: 8px 0 0;
  font-weight: bold;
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
  padding: 4px 0;
}
.ability-head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.ability-name {
  font-weight: bold;
}
.ability-desc {
  margin: 0;
}
/* Its natures, over its spreads. */
.natures {
  margin: 14px 0 20px;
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
  gap: 0 40px;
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
/* The share, as the usage list's: its number, its bar under it, out of all of its sets. */
.meter {
  position: relative;
  padding-bottom: 5px;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: 0;
  bottom: 0;
}
.meter::before {
  right: 0;
  height: 1px;
  background: var(--border);
}
.meter::after {
  width: calc(100% * var(--share, 0));
  height: 3px;
  background: var(--accent);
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
.builds-sub:not(:first-of-type) {
  margin-top: 16px;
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
.panel-head h2,
.head-options {
  flex: none;
}
.head-options {
  margin-left: auto;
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
  background: var(--text);
}
.num {
  font-variant-numeric: tabular-nums;
  text-align: right;
}
.small {
  font-size: 0.85em;
}
/* The spreads: the stats' names down the left, then a card per spread, side by side, each the same rows (its head,
   its nature, a stat each) at the same heights as the names, so they line up across. The most used outlined. */
.spreads-scroll {
  overflow-x: auto;
}
.spreads {
  --spread-rows: 36px 24px repeat(6, 26px);
  display: flex;
  gap: 8px;
}
.spread-labels,
.spread-card {
  display: grid;
  grid-template-rows: var(--spread-rows);
  row-gap: 6px;
  align-items: center;
}
/* The stats' names: past the cards' border and padding at their top, so they're level with their rows; scrolling
   sideways (phones), they stay at the left, on the panel's color, the cards passing under them. */
.spread-labels {
  position: sticky;
  left: 0;
  z-index: 1;
  flex: none;
  width: 3em;
  padding: 9px 0;
  font-size: 0.85em;
  color: var(--muted);
  background: var(--panel);
  box-shadow: 8px 0 0 var(--panel);
}
.spread-card {
  flex: 1 0 110px;
  min-width: 110px;
  padding: 8px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
}
.spread-card.main {
  border-color: var(--accent);
}
/* Its rank and share of its sets, its bar under them, out of all of them. */
.spread-head {
  align-self: stretch;
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 0.85em;
  white-space: nowrap;
}
.spread-nature {
  font-weight: bold;
  white-space: nowrap;
}
/* A stat of a spread: a bar of its points, on a faint track, with over it the points at its start and the stat
   they give at its end, the nature's mark after it: the bar the good color under the stat the nature raises, the cell
   outlined in the bad around the one it lowers. */
.invest {
  position: relative;
  display: flex;
  align-items: center;
  min-width: 0;
  height: 22px;
  background: color-mix(in srgb, var(--border) 40%, transparent);
}
.invest-bar {
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(100% * var(--share, 0));
  background: color-mix(in srgb, var(--accent) 45%, transparent);
}
.invest.up .invest-bar {
  background: color-mix(in srgb, var(--good) 55%, transparent);
}
.invest.down {
  box-shadow: inset 0 0 0 1px var(--bad);
}
.invest-text {
  position: relative;
  display: flex;
  flex: 1;
  justify-content: space-between;
  align-items: center;
  gap: 2px;
  min-width: 0;
  padding: 0 5px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
/* Its points: those put in it set off a little, in the text's color; none, faded back. */
.invest-pts {
  font-weight: 500;
}
.invest-pts.none {
  font-weight: normal;
  color: var(--muted);
  opacity: 0.5;
}
.invest-val {
  display: inline-flex;
  align-items: center;
  font-weight: bold;
}
.invest.down .invest-val {
  color: var(--bad);
}
.note {
  margin: 10px 0 0;
}
.field-note {
  margin: 12px 0 6px;
}
.links {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 20px;
  margin: 12px 0 0;
  font-weight: bold;
}
/* Its usage by month: a line chart, a point per month at its usage on one scale from 0, the month shown marked. One
   line across the regulations, oldest to latest, each named over its months and a faint divider between them, sliding
   sideways where they don't fit. */
.month-runs {
  overflow-x: auto;
}
.month-chart {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.month-regs {
  display: flex;
}
/* The bands apart by a transparent border, so each spans exactly its months. */
.month-reg {
  flex: none;
  box-sizing: border-box;
  overflow: hidden;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--text) 4%, transparent);
  background-clip: padding-box;
  font-size: 0.85em;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.month-reg:not(:first-child) {
  border-left: 3px solid transparent;
}
.month-reg:not(:last-child) {
  border-right: 3px solid transparent;
}
.month-plot {
  position: relative;
}
.month-cols {
  display: flex;
}
.month-divider {
  stroke: var(--border);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}
.month-svg {
  position: absolute;
  top: 0;
  left: 0;
  overflow: visible;
  pointer-events: none;
}
.month-base {
  stroke: var(--border);
  stroke-width: 1;
}
.month-area {
  fill: color-mix(in srgb, var(--accent) 12%, transparent);
}
.month-line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2;
  stroke-linejoin: round;
}
.months {
  position: relative;
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}
.months li {
  display: flex;
  flex: none;
  width: 56px;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}
.month-cell {
  position: relative;
  align-self: stretch;
}
.month-value {
  position: absolute;
  left: 0;
  right: 0;
  font-size: 0.8em;
  line-height: 14px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.month-dot {
  position: absolute;
  left: 50%;
  width: 8px;
  height: 8px;
  border: 2px solid var(--accent);
  background: var(--panel);
  transform: translate(-50%, -50%);
}
.current .month-dot {
  width: 12px;
  height: 12px;
  background: var(--accent);
}
.current .month-value,
.current .month-label {
  font-weight: bold;
}
.month-rank {
  font-size: 0.8em;
}
/* Its official tournaments: a row per event, its name and date, the top cut's teams with it, its share of the teams
   against the events before's, a dumbbell on one scale for every event, and the change in points; each regulation's run
   under a divider with its usage across them as a sparkline. An event it missed the top cut at is faded but its name.
   On phones, the name and top cut across, its dumbbell and change under them. */
.events-table {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(7rem, 10rem) 4.5em;
  gap: 6px 14px;
  align-items: center;
}
.ev-row,
.ev-reg {
  display: contents;
}
/* A regulation's divider: its name on a faint band across, no rule, so it doesn't compete with the rows' leaders. */
.ev-reg > span {
  grid-column: 1 / -1;
  margin-top: 8px;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--text) 4%, transparent);
  font-weight: bold;
}
.ev-head .r {
  text-align: right;
}
/* Its top teams: a line each, compact, its placing, the player and event, then their six. */
.top-teams {
  margin: 6px 0 12px;
}
.top-teams-head {
  margin: 0 0 4px;
}
.top-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.top-team {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 10px;
  padding: 4px 6px;
  color: inherit;
  text-decoration: none;
  border-bottom: 1px solid var(--border);
}
.top-team:hover {
  background: var(--hover);
}
.top-team:hover .tt-player {
  text-decoration: underline;
}
.tt-placing {
  font-weight: bold;
}
.tt-who {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.tt-player {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  overflow: hidden;
  font-weight: bold;
  color: var(--link);
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tt-event {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tt-team {
  --icon-scale: 1;
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
}
/* Their six, this one in full, its teammates faded. */
.tt-team .faded {
  opacity: 0.45;
}
/* Narrow, the six under the player, across the whole width. */
@media (max-width: 720px) {
  .top-team {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .tt-team {
    grid-column: 1 / -1;
    justify-content: flex-start;
  }
}
.ev-what {
  display: grid;
  grid-template-columns: minmax(0, max-content) minmax(0, 1fr);
  column-gap: 10px;
  min-width: 0;
}
.ev-what > * {
  grid-column: 1;
}
/* A dotted leader from its name and date to its usage, so the eye keeps to the row across. */
.ev-what::after {
  content: '';
  grid-row: 1 / 3;
  grid-column: 2;
  align-self: center;
  min-width: 12px;
  border-bottom: 1px dotted color-mix(in srgb, var(--muted) 30%, transparent);
}
.ev-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev-label {
  display: none;
}
/* Its usage: the number in the text's size, its change small beside it, a thin bar under them. */
.ev-usage {
  display: grid;
  grid-template-columns: auto 1fr;
  align-items: baseline;
  column-gap: 8px;
  row-gap: 4px;
}
.ev-pct {
  color: var(--text);
}
.ev-delta {
  font-size: 0.8em;
  color: var(--muted);
}
.rise .ev-delta {
  color: var(--good);
}
.fall .ev-delta {
  color: var(--bad);
}
.ev-bar {
  position: relative;
  grid-column: 1 / -1;
  height: 3px;
  background: color-mix(in srgb, var(--border) 50%, transparent);
}
.ev-kept,
.ev-moved {
  position: absolute;
  top: 0;
  bottom: 0;
}
.ev-kept {
  left: 0;
  width: calc(var(--lo) * 100%);
  background: color-mix(in srgb, var(--text) 45%, transparent);
}
.ev-moved {
  left: calc(var(--lo) * 100%);
  width: calc((var(--hi) - var(--lo)) * 100%);
}
.rise .ev-moved {
  background: var(--good);
}
.fall .ev-moved {
  background: color-mix(in srgb, var(--bad) 45%, transparent);
}
.ev-cut {
  text-align: right;
}
/* The online events' row: its name alone, a button unfolding them under it, indented. */
.ev-other {
  display: contents;
}
.ev-other > span {
  grid-column: 1 / -1;
}
.ev-other-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  margin-left: -2px;
  font: inherit;
  color: var(--link);
  text-align: left;
  cursor: pointer;
  background: none;
  border: 0;
}
.ev-other-toggle:hover {
  text-decoration: underline;
}
@media (max-width: 560px) {
  .ev-other > span {
    display: block;
    padding: 10px 0;
  }
}
.ev-sub > .ev-what {
  padding-left: 18px;
  font-size: 0.92em;
}
/* Made the top cut: in the text's color, against the faded dash of those that didn't. */
.cut-made {
  color: var(--text);
}
/* Missed the top cut: all but its name and usage faded. */
.missed > .ev-what > .muted,
.missed .ev-bar {
  opacity: 0.5;
}
@media (max-width: 560px) {
  .events-table {
    display: block;
  }
  .ev-row.ev-head {
    display: none;
  }
  /* A row per event, ruled off from the next: its name (wrapping rather than clipped) and date with its usage beside
     them, then its top cut, labeled, under them. */
  .ev-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 7rem;
    grid-template-areas: 'what usage' 'cut .';
    gap: 4px 16px;
    align-items: center;
    padding: 10px 0;
    border-bottom: 1px solid var(--border);
  }
  .ev-row:last-child,
  .ev-row:has(+ .ev-reg) {
    border-bottom: 0;
  }
  .ev-reg {
    display: block;
  }
  .ev-reg > span {
    display: block;
    margin-top: 12px;
  }
  .ev-what {
    grid-area: what;
    display: flex;
    flex-direction: column;
  }
  .ev-what::after {
    display: none;
  }
  .ev-name {
    white-space: normal;
  }
  .ev-usage {
    grid-area: usage;
  }
  .ev-cut {
    grid-area: cut;
    text-align: left;
    font-size: 0.9em;
  }
  .ev-cut .ev-label {
    display: inline;
    margin-right: 6px;
  }
  /* An online event under its row: the whole row indented, its top cut's line too. */
  .ev-row.ev-sub {
    padding-left: 18px;
  }
  .ev-sub > .ev-what {
    padding-left: 0;
  }
}
</style>
