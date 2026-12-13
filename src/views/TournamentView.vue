<script setup lang="ts">
import { computed, nextTick, provide, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { createReusableTemplate, useElementSize, useMediaQuery } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
import { available, pokemon, type AbilityId, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import { datasetDates, loadRanks, metaLabel, percent, regulationSnapshot } from '@/data/meta'
import { splitForme } from '@/data/pokemon'
import {
  baselineOf,
  buildParam,
  eventOf,
  underWay,
  listed,
  loadEventUsage,
  loadRounds,
  loadStandings,
  type EventUsage,
  type Round,
  type Slot,
  type Standing,
} from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { filterKey, isPlain, passesGroups, positiveFilters } from '@/lib/filterGroups'
import { META_LINKS, type NamedLocation } from '@/lib/links'
import { fold } from '@/lib/search'
import { termName, type Detail, type TermFilters } from '@/lib/searchTerms'
import { detailsIn, isBuild, teamHas, TEAM_KINDS } from '@/lib/teamFilters'
import {
  cutAt,
  DAYS,
  ONLINE_DAYS,
  decidedMatches,
  MIN_MATCHES,
  NICHE_USAGE,
  OFF_META_RANK,
  playersOf,
  pokemonStats,
  pooledUsage,
  standouts,
  strength,
  type Day,
  type PokemonStat,
  medalOf,
} from '@/lib/tournamentStats'
import { useUnfolded } from '@/composables/useUnfolded'
import { useUrlFilters } from '@/composables/useUrlFilters'
import AppLink from '@/components/AppLink'
import BandTabs, { LIFT } from '@/components/BandTabs.vue'
import BuildCards from '@/components/BuildCards.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import CountryFlag from '@/components/CountryFlag'
import LiveTag from '@/components/LiveTag.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SectionNav from '@/components/SectionNav.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StandingRow from '@/components/StandingRow.vue'
import TeammateList from '@/components/TeammateList.vue'
import TournamentRounds from '@/components/TournamentRounds.vue'
import UsageShift from '@/components/UsageShift.vue'
import PokemonStatsPanel from '@/components/PokemonStatsPanel.vue'

// One official tournament: what it was (type, date, country, players, how many made Day 2), the way to its
// regulation's meta, and three tabs, a page each: its standings (`/meta/tournaments/:id`: the whole field in three
// parts, the top cut, the rest of Day 2 and Day 1, Day 1 folded away until asked for; searched by player and filtered
// by a Pokémon, item, ability or move a team has, `?f=`, a Pokémon narrowed to a build too, every player found then
// shown; the Pokémon filtered by with their numbers, each its name the way to its meta page, on its regulation's data) and its
// Pokémon (`/meta/tournaments/:id/pokemon`: the whole event's, Day 2's or the top cut's, `?day=`, each one's share of
// those teams and how they did in those rounds' matches, by usage, win rate or best placing, the top ones or all, each
// leading to the standings filtered to the teams with it; under them, a panel each, those whose usage rose and fell the
// most against the events before, and the Pokémon off the meta that shone) and its rounds
// (`/meta/tournaments/:id/rounds`, `TournamentRounds`: the top cut's bracket, and each Swiss round's pairings).
// Each player a row (`StandingRow`): placing, name and country, record, and the six they brought, as icons; unfolded,
// their whole sets, to copy as a paste; their name leads to their page, their matches round by round.
const route = useRoute()
const router = useRouter()
const id = computed(() => String(route.params.id))
const event = computed(() => eventOf(id.value))
const standings = shallowRef<(Standing & { placing: number })[] | null>(null)
const rounds = shallowRef<Record<number, Round> | null>(null)
watch(
  id,
  async (current) => {
    standings.value = null
    rounds.value = null
    if (!eventOf(current)) return
    const [s, r] = await Promise.all([loadStandings(current), loadRounds(current)])
    if (id.value !== current) return
    standings.value = s
    rounds.value = r
  },
  { immediate: true },
)

/** The tab shown, a page each (`/meta/tournaments/:id`, `/meta/tournaments/:id/pokemon`): its standings, or its
 * Pokémon. */
const tab = computed(() =>
  route.params.tab === 'pokemon' ? 'pokemon' : route.params.tab === 'rounds' ? 'rounds' : 'standings',
)
const tabs = computed((): { value: 'standings' | 'rounds' | 'pokemon'; label: string; to: NamedLocation }[] => [
  {
    value: 'standings',
    label: t('tournaments.standings'),
    to: { name: 'tournament', params: { id: id.value } },
  },
  {
    value: 'pokemon',
    label: t('tournaments.pokemonStats'),
    to: { name: 'tournament', params: { id: id.value, tab: 'pokemon' } },
  },
  {
    value: 'rounds',
    label: t('tournaments.rounds'),
    to: { name: 'tournament', params: { id: id.value, tab: 'rounds' } },
  },
])

/** The day the Pokémon are of, kept in the URL: the whole event unless another's picked. */
/** The days its Pokémon can be of: an online event has no Day 2. */
const days = computed(() => (event.value?.category === 'online' ? ONLINE_DAYS : DAYS))
const day = computed<Day>({
  get: () => days.value.find((d) => d === route.query.day) ?? 'all',
  set: (d) => void router.replace({ query: { ...route.query, day: d === 'all' ? undefined : d } }),
})

// The day's Pokémon, sorted by usage or win rate; the top ones, or all of them.
const stats = computed(() =>
  standings.value && rounds.value ? pokemonStats(standings.value, rounds.value, day.value) : [],
)

// Each Pokémon's trend: its usage against the events before it (`baselineOf`), pooled, the same day's teams.
const eventUsage = shallowRef<Record<string, EventUsage> | null>(null)
// Loaded once the Pokémon tab is shown: the standings don't need it. An official event's alone: an online one has no
// trends (`baselineOf`).
watch(
  [tab, () => event.value?.category],
  ([t, category]) => {
    if (t !== 'pokemon' || category !== 'official') return
    void loadEventUsage().then((u) => {
      if (event.value?.category === 'official') eventUsage.value = u
    })
  },
  { immediate: true },
)
/** Whether the movers' panel is shown: an official event's, with its teams in. */
const moversShown = computed(
  () => event.value?.category === 'official' && !!standings.value && !!rounds.value && !noTeams.value,
)
const baseline = computed(() => (event.value ? baselineOf(event.value) : null))
const baselineIds = computed(() => baseline.value?.events.map((e) => e.id) ?? [])
const pooled = computed(() => {
  if (!eventUsage.value || !baselineIds.value.length) return null
  const p = pooledUsage(eventUsage.value, baselineIds.value, day.value)
  return p.teams ? p : null
})
/** Under half a point either way, steady: neither rising nor falling. */
const STEADY = 0.005
const MOVERS = 8
/** The Pokémon whose usage rose and fell the most against the events before, in points, those there gone from it too
 * (at none); one on no team there is new. None without events before. */
const movers = computed(() => {
  const p = pooled.value
  if (!p) return null
  const now = new Map(stats.value.map((s) => [s.id, s.usage]))
  const rows = [...new Set([...now.keys(), ...p.share.keys()])].map((id) => {
    const before = p.share.get(id) ?? 0
    const usage = now.get(id) ?? 0
    return { id, before, usage, change: usage - before }
  })
  const by = (sign: 1 | -1) =>
    rows
      .filter((r) => sign * r.change >= STEADY)
      .sort((a, b) => sign * (b.change - a.change) || a.id.localeCompare(b.id))
      .slice(0, MOVERS)
  return { rising: by(1), falling: by(-1) }
})
/** The movers' bars' full length, both lists': the most usage any of them had, before or now, so they compare across. */
const moversMax = computed(() =>
  Math.max(
    0.01,
    ...[...(movers.value?.rising ?? []), ...(movers.value?.falling ?? [])].flatMap((r) => [r.before, r.usage]),
  ),
)
/** A change in usage, in percentage points: "+3.2", "−1.8". */
const points = (x: number) =>
  (x * 100).toLocaleString(locale.value, {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
/** What the movers are against: the day's teams, and the events before's. */
const moversAbout = computed(() => {
  const b = baseline.value
  if (!pooled.value || !b) return t('tournaments.moversNone')
  const before = b.regulation
    ? t('tournaments.trendBeforeReg', { reg: b.regulation })
    : b.events.length === 1
      ? b.events[0]!.name
      : t('tournaments.trendBefore', { n: b.events.length })
  return t('tournaments.moversAbout', {
    day: t(`tournaments.day.${day.value}`),
    before,
    teams: num(pooled.value.teams),
  })
})

// The Pokémon off the meta that shone (`standouts`): off it by their ranks on the ladder, its regulation's data (the
// snapshot its meta links open), loaded once the Pokémon tab is shown (the standings don't need them); a first top cut
// of the regulation by the events before, when they're of it.
const ladderSnapshot = computed(() => event.value && regulationSnapshot(event.value.regulation))
const ladder = shallowRef<Partial<Record<PokemonId, number>> | null>(null)
let ladderOf: string | null = null
watch(
  () => (tab.value === 'pokemon' ? ladderSnapshot.value : null),
  async (s) => {
    if (!s || s.id === ladderOf) return
    ladderOf = s.id
    ladder.value = null
    const ranks = await loadRanks(s)
    if (ladderOf === s.id) ladder.value = ranks
  },
  { immediate: true },
)
const standoutList = computed(() => {
  if (!standings.value || !ladder.value) return []
  const before =
    eventUsage.value && baselineIds.value.length && !baseline.value?.regulation
      ? cutAt(eventUsage.value, baselineIds.value)
      : null
  return standouts(standings.value, ladder.value, before)
})
const standoutsTip = computed(() =>
  t('tournaments.standoutsTip', {
    rank: OFF_META_RANK,
    meta: ladderSnapshot.value ? metaLabel(ladderSnapshot.value) : '',
    usage: percent(NICHE_USAGE),
  }),
)
/** The field's teams (those with a Pokémon known), a standout's share is of; and the share of them that made Day 2,
 * the one a standout's is against. */
const fieldTeams = computed(() => (standings.value ?? []).filter((s) => s.team.length).length)
const fieldDay2 = computed(
  () => (standings.value ?? []).filter((s) => s.team.length && s.day2).length / (fieldTeams.value || 1),
)
const playerAt = (placing: number) => standings.value?.find((s) => s.placing === placing)
/** At an event under way (or not generated for good yet), whether no team list is out yet, and, with some but not all,
 * that what's counted is partial. */
const noTeams = computed(() => !!event.value?.live && !!standings.value && !fieldTeams.value)
const partialTeams = computed(() =>
  event.value?.live && standings.value && fieldTeams.value && fieldTeams.value < standings.value.length
    ? t('tournaments.partialTeams', { n: num(fieldTeams.value), of: num(standings.value.length) })
    : '',
)

const phone = useMediaQuery('(max-width: 720px)')
/** How far from even a win rate's bar can reach (the filtered Pokémon's numbers), as the Pokémon's table has it. */
const WR_RANGE = 0.1
/** A Pokémon's best placing at the event: that player's page, a medal in the top 8. */
const bestOf = (s: PokemonStat) => ({
  label: ordinal(s.best),
  to: { name: 'tournamentPlayer', params: { id: id.value, placing: String(s.best) } },
  medal: medalOf(s.best, !underWay(id.value)),
  who: playerAt(s.best)?.player,
  tip: playerAt(s.best)?.player,
})
/** What the day's numbers are of: its players, and its matches with a winner. */
const about = computed(() =>
  standings.value && rounds.value
    ? t('tournaments.statsAbout', {
        players: num(playersOf(standings.value, day.value).length),
        matches: num(decidedMatches(rounds.value, day.value)),
      })
    : '',
)
/** The way to its regulation's meta (its latest data; the default, for the current one, its URL left bare once it's
 * shown): the event's own Meta, and each Pokémon's meta page. */
const metaOf = computed(() => event.value && regulationSnapshot(event.value.regulation)?.id)
// Every link to a meta page here (its teams' entries, the filters' chips) opens on that data, the one they were played on.
provide(META_LINKS, () => metaOf.value)
const monName = (pid: Parameters<typeof pokemon>[0]) => splitForme(pid, refName(pokemon(pid)))

// The rows unfolded, by placing, kept in the URL (`?open=3.12`), so a link opens on them.
const open = computed(
  () =>
    new Set(
      String(route.query.open ?? '')
        .split('.')
        .map(Number)
        .filter((n) => Number.isInteger(n) && n > 0),
    ),
)
/** A click on a player's row unfolds it, but on their name, the way to their page. */
function toggle(placing: number) {
  const next = new Set(open.value)
  if (next.has(placing)) next.delete(placing)
  else next.add(placing)
  const list = [...next].sort((a, b) => a - b)
  void router.replace({ query: { ...route.query, open: list.length ? list.join('.') : undefined } })
}

// The standings' search (`FilterSearch`): its text finds players by name, and the Pokémon, items, abilities and moves
// to filter them by, a team with it (`?f=`, `?fm=`; the Pokémon tab's rows link here with theirs). A Pokémon can be
// narrowed to a build, the one Pokémon with an item, ability or moves (`?f=pokemon:incineroar~item:sitrusberry`), from
// what its sets here run.
type Placed = Standing & { placing: number }
const KINDS = TEAM_KINDS
const filters = useUrlFilters(() => KINDS, true)
const preview = shallowRef<TermFilters | null>(null)
const query = ref('')
watch(id, () => (query.value = ''))
const passes = (s: Placed, f: TermFilters) => passesGroups(f, (x) => teamHas(s.team, x))
const detailsOf = (pid: PokemonId) => detailsIn(standings.value ?? [], pid)
/** The sets the filters are of, a Pokémon's narrowed to a build: marked when its team unfolds. */
const builds = computed(() => positiveFilters(filters.value).filter((f) => f.kind === 'pokemon' && f.with?.length))
const marked = (slot: Slot) => builds.value.some((f) => isBuild(slot, f))
const named = (s: Placed, q: string) => fold(s.player).includes(q)
const count = (f: TermFilters) => (standings.value ?? []).filter((s) => passes(s, f)).length
const nameCount = computed(() => {
  const q = fold(query.value.trim())
  return q ? (standings.value ?? []).filter((s) => named(s, q) && passes(s, filters.value)).length : 0
})
/** The Pokémon filtered by (not those filtered out), each with its numbers as the Pokémon tab's list has them, the whole
 * event's, and its place there by usage; one narrowed to a build, that build's numbers, its sets alone counting, and no
 * place. */
const filteredStats = computed(() => {
  const terms = positiveFilters(filters.value).filter((f) => f.kind === 'pokemon')
  if (!terms.length || !standings.value || !rounds.value) return []
  const all = pokemonStats(standings.value, rounds.value, 'all')
  return terms.flatMap((f) => {
    if (!f.with?.length) {
      const i = all.findIndex((s) => s.id === f.id)
      return i < 0 ? [] : [{ key: filterKey(f), s: all[i]!, rank: (i + 1) as number | null, with: [] as Detail[] }]
    }
    const s = pokemonStats(standings.value!, rounds.value!, 'all', (x) => isBuild(x, f)).find((x) => x.id === f.id)
    return s ? [{ key: filterKey(f), s, rank: null, with: [...f.with] }] : []
  })
})
/** How many of a Pokémon's builds, and of its teammates, its details show. */
const DETAIL_TOP = 10
/** The Pokémon filtered by, each with its builds here (from the team lists of the teams with it; one narrowed to a build,
 * its sets that are) and its teammates on those teams, the most common first, as its meta page has them. */
const filteredDetails = computed(() => {
  const terms = positiveFilters(filters.value).filter((f) => f.kind === 'pokemon')
  if (!terms.length || !standings.value) return []
  return terms.flatMap((f) => {
    const id = f.id as PokemonId
    const teams = standings.value!.filter((s) => teamHas(s.team, f))
    if (!teams.length) return []
    const sets = teams.flatMap((s) => s.team.filter((x) => isBuild(x, f) && listed(x)))
    // Its moves the most run first in each build, as its meta page orders them.
    const moveCount = new Map<MoveId, number>()
    for (const [, , , , moves] of sets) for (const m of moves) moveCount.set(m, (moveCount.get(m) ?? 0) + 1)
    const tally = new Map<string, { slot: Slot; n: number }>()
    for (const slot of sets) {
      const [, item, ability, nature, moves] = slot
      const key = buildParam({ item, ability, nature, moves })
      const x = tally.get(key)
      if (x) x.n++
      else tally.set(key, { slot, n: 1 })
    }
    const builds = [...tally.values()]
      .sort((a, b) => b.n - a.n)
      .slice(0, DETAIL_TOP)
      .map(({ slot: [, item, ability, nature, moves], n }) => ({
        item: item as ItemId | null,
        ability: ability as AbilityId | null,
        nature,
        moves: [...moves].sort((x, y) => (moveCount.get(y) ?? 0) - (moveCount.get(x) ?? 0)),
        share: n / sets.length,
        teams: n,
      }))
    const mateCount = new Map<PokemonId, number>()
    for (const s of teams)
      for (const p of new Set(s.team.map(([x]) => x))) if (p !== id) mateCount.set(p, (mateCount.get(p) ?? 0) + 1)
    const mates = [...mateCount]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, DETAIL_TOP)
      .map(([mate, n]) => ({ id: mate, share: n / teams.length }))
    const label = f.with?.length
      ? `${refName(pokemon(id))} (${f.with.map((d) => refName(d)).join(', ')})`
      : refName(pokemon(id))
    return [{ key: filterKey(f), id, label, builds, mates }]
  })
})
// With several, one at a time, picked from their names (the first until another is), so they don't stack down the page.
const detailPicked = ref<string>()
// The standings' list, drawn in the search's panel, or with a Pokémon's builds and teammates, in a panel of its own
// under theirs.
const [DefineList, ReuseList] = createReusableTemplate()
const detailShown = computed(
  () => filteredDetails.value.find((d) => d.key === detailPicked.value) ?? filteredDetails.value[0],
)
/** The standings' title while they're plainly filtered (every filter to pass): the teams with what they're filtered by. */
const teamsTitle = computed(() => {
  if (!isPlain(filters.value)) return null
  const terms = positiveFilters(filters.value)
  if (!terms.length) return null
  const names = terms.map((f) =>
    f.with?.length ? `${termName(f)} (${f.with.map((d) => refName(d)).join(', ')})` : termName(f),
  )
  return t('tournaments.teamsWith', { names: new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names) })
})
/** Whether the standings are narrowed, by a filter or the text: then every player found shows, Day 1's too. */
const narrowed = computed(() => !!query.value.trim() || filters.value.groups.length > 0 || !!preview.value)

/** Day 1's players, shown once asked for (or while narrowed): the top cut and Day 2 are what most come for. */
const day1Shown = useUnfolded(() => `day1:${id.value}`)
/** The standings shown, in their parts (the top cut, the rest of Day 2, and Day 1, those there are). */
const parts = computed(() => {
  const q = preview.value ? '' : fold(query.value.trim())
  const f = preview.value ?? filters.value
  const all = (standings.value ?? []).filter((s) => passes(s, f) && (!q || named(s, q)))
  return [
    { key: 'topCut' as const, rows: all.filter((s) => s.topCut) },
    { key: 'day2' as const, rows: all.filter((s) => s.day2 && !s.topCut) },
    { key: 'day1' as const, rows: all.filter((s) => !s.day2 && !s.topCut) },
  ].filter((p) => p.rows.length)
})
/** Day 1's players, while they're folded away: how many, for the way to them. */
const day1Folded = computed(() =>
  // Alone (Day 1 still being played, at an event under way), not folded.
  narrowed.value || day1Shown.value || parts.value.length < 2
    ? 0
    : (parts.value.find((p) => p.key === 'day1')?.rows.length ?? 0),
)
const shownParts = computed(() => (day1Folded.value ? parts.value.filter((p) => p.key !== 'day1') : parts.value))
/** The standings' list: each part's heading, when there's more than one (with its first player, for the rows' shape),
 * then its players. */
const entries = computed(() =>
  shownParts.value.flatMap((p) => [
    ...(shownParts.value.length > 1 ? [{ key: `head:${p.key}`, head: p.key, s: p.rows[0]! }] : []),
    ...p.rows.map((s) => ({ key: String(s.placing), head: undefined, s })),
  ]),
)

// Arriving on unfolded rows (a link shared), Day 1 shown if one's there, and the page scrolled to the first once its
// standings are in, after the router's own scrolling (to the top, a frame or two before). Not when the browser
// restores where the page was (a reload, going back).
const restoring = !!(window.history.state as { scroll?: unknown } | null)?.scroll
watch(standings, async (all) => {
  if (!all || !open.value.size || restoring) return
  if (all.some((s) => open.value.has(s.placing) && !s.day2 && !s.topCut)) day1Shown.value = true
  await nextTick()
  await new Promise(requestAnimationFrame)
  await new Promise(requestAnimationFrame)
  document.querySelector(`.standing[data-placing="${Math.min(...open.value)}"]`)?.scrollIntoView({ block: 'start' })
})
/** A Pokémon's row on the Pokémon tab leads to the standings narrowed to the teams with it, if the dex has it. */
const teamsWith = (pid: PokemonStat['id']) =>
  available(pokemon(pid)) ? { name: 'tournament', params: { id: id.value }, query: { f: `pokemon:${pid}` } } : null

/** The Pokémon tab's panels, as the row of links at its top lists them: its table, the movers and the standouts, those
 * shown. */
const sections = computed(() => [
  { id: 'sec-pokemon', label: t('tournaments.pokemonStatsHead') },
  ...(moversShown.value ? [{ id: 'sec-movers', label: t('tournaments.movers') }] : []),
  ...(standoutList.value.length ? [{ id: 'sec-standouts', label: t('tournaments.standouts') }] : []),
])

/** What's stuck to the top as the page scrolls: on wide screens, on the standings, the tabs' band, and on the Pokémon,
 * the tabs and the row of links to its panels under them; on phones, the tabs' bar, the row in it on the Pokémon. Its
 * height, for the Pokémon's table's header to stick under it and a player or panel scrolled to to land under it. */
const bandTabs = useTemplateRef<{ band: HTMLElement | null; bar: HTMLElement | null }>('bandTabs')
const roundsTabs = useTemplateRef<{ band: HTMLElement | null; bar: HTMLElement | null }>('roundsTabs')
const pokemonTabs = useTemplateRef<{ band: HTMLElement | null; bar: HTMLElement | null }>('pokemonTabs')
const sectionNav = useTemplateRef<{ $el: HTMLElement }>('sectionNav')
const shownTabs = computed(
  () => (tab.value === 'pokemon' ? pokemonTabs : tab.value === 'rounds' ? roundsTabs : bandTabs).value,
)
const box = { box: 'border-box' } as const
const { height: tabsHeight } = useElementSize(() => shownTabs.value?.band, undefined, box)
const { height: barHeight } = useElementSize(() => shownTabs.value?.bar, undefined, box)
const { height: navHeight } = useElementSize(() => sectionNav.value?.$el, undefined, box)
// On wide screens, the tabs' height less what slides off the screen as they stick (`LIFT`).
const stuckTabs = computed(() => tabsHeight.value - LIFT)
const bandHeight = computed(() =>
  // The row of links tucked 3px under the tabs (`SectionNav`).
  phone.value ? barHeight.value : stuckTabs.value + (tab.value === 'pokemon' ? navHeight.value - 3 : 0),
)

const num = (n: number) => n.toLocaleString(locale.value)
const ordinal = (n: number) => `#${n}`

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()

/** A part's name: an online event's players outside its top cut are its Swiss', there being no Day 2. */
const partKey = (key: 'topCut' | 'day2' | 'day1') =>
  key === 'day1' && event.value?.category === 'online' ? 'swiss' : key

/** An online event's platform by name, as Limitless has it otherwise. */
const platformName = (p: string) =>
  p === 'SWITCH' ? t('tournaments.platform.switch') : p === 'SIM' ? t('tournaments.platform.sim') : p
</script>

<template>
  <div v-if="event" :style="{ '--band-height': `${bandHeight}px`, '--tabs-h': `${stuckTabs}px` }">
    <div class="panel">
      <h1>{{ event.name }}</h1>
      <p class="facts">
        <template v-if="event.category === 'official'">
          <span>{{ t(`tournaments.type.${event.type}`) }}</span>
          <span>{{ datasetDates({ from: event.date, to: event.date }) }}</span>
          <span v-if="event.country"><CountryFlag :code="event.country" /></span>
        </template>
        <template v-else>
          <span>{{ t('tournaments.online') }}</span>
          <span>{{ datasetDates({ from: event.date, to: event.date }) }}</span>
          <span v-if="event.organizer.name">{{ t('tournaments.byOrganizer', { name: event.organizer.name }) }}</span>
          <span v-if="event.platform">{{ platformName(event.platform) }}</span>
        </template>
        <span>{{ t('meta.regulation', { reg: event.regulation }) }}</span>
        <span>{{ t('tournaments.players', { n: num(event.players) }) }}</span>
      </p>
      <p v-if="event.live" class="live"><LiveTag :live="event.live" :teams-in="event.teams >= event.players" /></p>
      <p v-if="metaOf" class="links">
        <AppLink :to="{ name: 'rankings', query: { meta: metaOf } }">{{ t('tournaments.eventMeta') }} ›</AppLink>
      </p>
    </div>

    <!-- The standings' list, drawn in the search's panel, or in a panel of its own under a Pokémon filtered by's. -->
    <DefineList>
      <p v-if="!standings" class="muted">{{ t('tournaments.loading') }}</p>
      <p v-else-if="!shownParts.length" class="muted">{{ t('tournaments.noPlayers') }}</p>
      <!-- Hidden while it's empty, not taken out: its rows' memo (`v-memo`) outlives it, and taken out and put back, they'd be drawn from rows already gone. -->
      <div :id="termRows" class="term-rows bleed"></div>
      <ol v-if="standings" v-show="shownParts.length" class="standings" :class="{ previewing: preview }">
        <!-- Each part under its name, when there's more than one, then its players. Each drawn again only when what
             it shows changes, not with every change to the page (the search's text, its options): a Regional has a
             thousand players. Never one drawn for a filter's preview kept past it, nor the reverse: Vue patched such a
             row after it was gone (adding a second Pokémon from the search broke the page). -->
        <li
          v-for="{ key, head, s } in entries"
          :key
          v-memo="[head, s, open.has(s.placing), builds, id, locale, preview]"
          :data-placing="head ? undefined : s.placing"
          :class="
            head ? 'part-head' : ['standing', { open: open.has(s.placing), won: s.placing === 1 && !underWay(id) }]
          "
        >
          <template v-if="head">{{ t(`tournaments.part.${partKey(head)}`) }}</template>
          <template v-else>
            <StandingRow
              :s
              :event="id"
              :open="open.has(s.placing)"
              :marked="builds.length ? marked : undefined"
              @toggle="toggle(s.placing)"
            />
          </template>
        </li>
      </ol>
      <!-- Day 1's players, folded away until asked for. -->
      <button v-if="day1Folded" type="button" class="more-toggle" @click="day1Shown = true">
        <ChevronDown :size="14" aria-hidden="true" />{{ t('tournaments.showDay1', { n: num(day1Folded) }) }}
      </button>
    </DefineList>

    <!-- Its standings and its Pokémon, a page each, as tabs heading the page, stuck to the top. -->
    <template v-if="tab === 'standings'">
      <BandTabs ref="bandTabs" bare sticky :label="t('tournaments.tabs')" :current="tab" :tabs />
      <section class="panel search-panel">
        <FilterSearch
          :rows-at="termRows"
          v-model:text="query"
          v-model:filters="filters"
          v-model:preview="preview"
          class="standings-search"
          :subject="t('filter.subject.players')"
          players
          :name-count="nameCount"
          :kinds="KINDS"
          :count
          :details="detailsOf"
          meta
        />
        <!-- The Pokémon filtered by, with their numbers in the whole event, as the Pokémon tab's list has them. -->
        <div
          v-if="filteredStats.length"
          class="filtered-stats"
          role="table"
          :aria-label="t('tournaments.pokemonStats')"
        >
          <div class="fs-row fs-head" role="row">
            <span role="columnheader">{{ t('tournaments.col.pokemon') }}</span>
            <span role="columnheader" class="r">#</span>
            <span role="columnheader" class="r"
              ><span v-tip="t('tournaments.col.usageTip')" class="tipped">{{ t('tournaments.col.usage') }}</span></span
            >
            <span role="columnheader" class="r"
              ><span v-tip="t('tournaments.col.winRateTip')" class="tipped">{{
                t('tournaments.col.winRate')
              }}</span></span
            >
            <span role="columnheader" class="r">{{ t('tournaments.col.record') }}</span>
          </div>
          <div v-for="{ key, s, rank, with: build } in filteredStats" :key class="fs-row" role="row">
            <span role="cell">
              <span class="mon">
                <PokemonIcon :id="s.id" /><span class="mon-name"
                  ><AppLink
                    :to="{ name: 'metaPokemon', params: { id: s.id }, query: { meta: metaOf } }"
                    class="mon-link"
                    >{{ monName(s.id).species }}</AppLink
                  ><span v-if="monName(s.id).forme" class="forme">{{ monName(s.id).forme }}</span
                  ><span v-if="build.length" class="build">{{ build.map((d) => refName(d)).join(' · ') }}</span></span
                >
              </span>
            </span>
            <span role="cell" class="r num muted">{{ rank ?? '' }}</span>
            <span role="cell" class="r num meter" :style="{ '--share': s.usage }">{{ percent(s.usage) }}</span>
            <span
              role="cell"
              class="r num"
              :class="
                s.winRate === null
                  ? 'muted'
                  : ['wr', s.winRate >= 0.5 ? 'up' : 'down', { unsure: s.wins + s.losses < MIN_MATCHES.all }]
              "
              :style="
                s.winRate === null
                  ? undefined
                  : { '--dev': Math.min(Math.abs(s.winRate - 0.5) / WR_RANGE, 1), '--strength': strength(s, 'all') }
              "
              >{{ s.winRate === null ? '—' : percent(s.winRate) }}</span
            >
            <span role="cell" class="r num record-wl"
              ><span :class="{ more: s.wins > s.losses }">{{ s.wins }}</span
              >–<span :class="{ more: s.losses > s.wins }">{{ s.losses }}</span></span
            >
          </div>
        </div>
        <SegmentedControl
          v-if="filteredDetails.length > 1"
          :model-value="detailShown!.key"
          class="detail-pick"
          :label="t('tournaments.detailsOf')"
          :options="filteredDetails.map((d) => ({ value: d.key, label: d.label }))"
          @update:model-value="detailPicked = $event"
        />
        <template v-if="!detailShown">
          <h3 v-if="teamsTitle && standings && shownParts.length" class="teams-title">{{ teamsTitle }}</h3>
          <ReuseList />
        </template>
      </section>
      <!-- A Pokémon filtered by: its builds here, its teammates on the teams with it, and the standings, a panel each;
           with several, the one picked from their names. -->
      <template v-if="detailShown">
        <section v-if="detailShown.builds.length" class="panel banded">
          <h2 class="band">{{ t('tournaments.buildsHere', { name: refName(pokemon(detailShown.id)) }) }}</h2>
          <BuildCards
            :pokemon="detailShown.id"
            :builds="detailShown.builds"
            :remember="`builds:${id}:${detailShown.key}`"
          />
        </section>
        <section v-if="detailShown.mates.length" class="panel banded">
          <h2 class="band">{{ t('tournaments.matesHere', { name: refName(pokemon(detailShown.id)) }) }}</h2>
          <TeammateList :mates="detailShown.mates" />
        </section>
        <section class="panel banded">
          <h2 class="band">{{ teamsTitle ?? t('tournaments.standings') }}</h2>
          <ReuseList />
        </section>
      </template>
    </template>

    <!-- Its rounds: the top cut's bracket, and each Swiss round's pairings. -->
    <section v-else-if="tab === 'rounds'" class="panel banded">
      <BandTabs ref="roundsTabs" sticky :label="t('tournaments.tabs')" :current="tab" :tabs />
      <p v-if="!standings || !rounds" class="muted">{{ t('tournaments.loading') }}</p>
      <TournamentRounds v-else :id :standings :rounds :online="event.category === 'online'" />
    </section>

    <!-- Its Pokémon: the day's, each one's usage, win rate and record. -->
    <template v-else>
      <!-- The tabs, and under them its panels as a row of links, the one being read marked, stuck to the top. -->
      <BandTabs ref="pokemonTabs" bare sticky :label="t('tournaments.tabs')" :current="tab" :tabs>
        <template #bar><SectionNav in-bar :sections /></template>
      </BandTabs>
      <SectionNav ref="sectionNav" attached :sections />
      <section id="sec-pokemon" class="panel banded section">
        <h2 class="band">
          <!-- The players and matches counted, to the heading's right on wide screens, over it on phones. -->
          <span v-if="phone" v-tip="about" :class="{ tipped: about }">{{ t('tournaments.pokemonStatsHead') }}</span>
          <span v-else v-tip.right="about" :class="{ tipped: about }">{{ t('tournaments.pokemonStatsHead') }}</span>
        </h2>
        <!-- Under way: with no team list out yet, nothing to count; with some, what's counted is partial, said so. -->
        <p v-if="noTeams" class="muted">{{ t('tournaments.noTeamsYet') }}</p>
        <template v-else>
          <p v-if="partialTeams" class="partial small">{{ partialTeams }}</p>
          <PokemonStatsPanel
            :stats
            :day
            :to="(s) => teamsWith(s.id) ?? { name: 'metaPokemon', params: { id: s.id }, query: { meta: metaOf } }"
            :best="bestOf"
            :loading="!standings || !rounds"
            :unfold-key="`tournamentStats:${id}`"
          >
            <template #choice>
              <SegmentedControl
                v-model="day"
                class="day-choice"
                :label="t('tournaments.teamsOf')"
                :options="days.map((d) => ({ value: d, label: t(`tournaments.day.${d}`) }))"
              />
            </template>
          </PokemonStatsPanel>
        </template>
      </section>
      <!-- The Pokémon whose usage rose and fell the most against the events before, the day's teams: a table each, side
           by side (one under the other on phones). -->
      <section v-if="moversShown" id="sec-movers" class="panel banded section movers">
        <h2 class="band">
          <!-- What they're against, to the heading's right on wide screens, over it on phones; with nothing to compare
               with, said under it. -->
          <span v-if="!movers">{{ t('tournaments.movers') }}</span>
          <span v-else-if="phone" v-tip="moversAbout" class="tipped">{{ t('tournaments.movers') }}</span>
          <span v-else v-tip.right="moversAbout" class="tipped">{{ t('tournaments.movers') }}</span>
        </h2>
        <p v-if="!movers" class="muted small about">{{ moversAbout }}</p>
        <div v-if="movers" class="movers-lists">
          <div
            v-for="group in [
              { key: 'rising', list: movers.rising, title: t('tournaments.rising') },
              { key: 'falling', list: movers.falling, title: t('tournaments.falling') },
            ]"
            :key="group.key"
          >
            <h3>{{ group.title }}</h3>
            <p v-if="!group.list.length" class="muted small">{{ t('tournaments.noMovers') }}</p>
            <div v-else class="dex-table moved" role="table" :aria-label="group.title">
              <div v-for="r in group.list" :key="r.id" class="row" role="row">
                <div role="cell" class="mon-cell">
                  <!-- The teams with it, in the standings; its meta page when none had it, or the dex hasn't it. -->
                  <AppLink
                    :to="
                      (r.usage && teamsWith(r.id)) || {
                        name: 'metaPokemon',
                        params: { id: r.id },
                        query: { meta: metaOf },
                      }
                    "
                    class="mon"
                  >
                    <PokemonIcon :id="r.id" /><span class="mon-name"
                      ><span>{{ monName(r.id).species }}</span
                      ><span v-if="monName(r.id).forme" class="forme">{{ monName(r.id).forme }}</span></span
                    >
                  </AppLink>
                </div>
                <!-- Its usage before and now, a bar with the numbers on it, then the change in points; one new to the
                     events, marked so. -->
                <div role="cell">
                  <UsageShift :before="r.before" :usage="r.usage" :max="moversMax" />
                </div>
                <div role="cell" class="r num change" :class="r.change > 0 ? 'up' : 'down'">
                  {{ points(r.change) }}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <!-- The Pokémon off the meta that shone, a card each: its best placing and whose, or how often its teams made
           Day 2; its rank on the ladder and its teams here. -->
      <section v-if="standoutList.length" id="sec-standouts" class="panel banded section standouts">
        <h2 class="band">
          <!-- What makes one, to the heading's right on wide screens, over it on phones. -->
          <span v-if="phone" v-tip="standoutsTip" class="tipped">{{ t('tournaments.standouts') }}</span>
          <span v-else v-tip.right="standoutsTip" class="tipped">{{ t('tournaments.standouts') }}</span>
        </h2>
        <ul>
          <li v-for="o in standoutList" :key="o.id" class="standout">
            <!-- Its Pokémon, and across from it its share of the event's teams, how many on hover. -->
            <div class="standout-head">
              <AppLink
                :to="teamsWith(o.id) ?? { name: 'metaPokemon', params: { id: o.id }, query: { meta: metaOf } }"
                class="mon"
              >
                <PokemonIcon :id="o.id" /><span class="mon-name"
                  ><span>{{ monName(o.id).species }}</span
                  ><span v-if="monName(o.id).forme" class="forme">{{ monName(o.id).forme }}</span></span
                >
              </AppLink>
              <span
                v-tip="t('tournaments.shareTip', { n: num(o.teams), of: num(fieldTeams) })"
                class="share num muted small"
                >{{ percent(o.usage) }}</span
              >
            </div>
            <p v-if="o.cut" class="feat">
              <span class="placing num" :class="medalOf(o.best, !underWay(id))">{{ ordinal(o.best) }}</span>
              <AppLink :to="{ name: 'tournamentPlayer', params: { id, placing: String(o.best) } }" class="who">{{
                playerAt(o.best)?.player
              }}</AppLink>
            </p>
            <p v-else class="feat small">
              {{
                t('tournaments.toDay2', {
                  k: o.day2,
                  n: o.teams,
                  rate: percent(o.day2 / o.teams),
                  field: percent(fieldDay2),
                })
              }}
            </p>
            <p class="muted small">
              {{ o.ladder === null ? t('tournaments.offLadder') : t('tournaments.ladderRank', { rank: o.ladder }) }}
            </p>
            <span v-if="o.firstCut" class="first-cut">{{ t('tournaments.firstCut', { reg: event.regulation }) }}</span>
          </li>
        </ul>
      </section>
    </template>
  </div>
  <div v-else class="panel">
    <p class="muted">{{ t('tournaments.unknown') }}</p>
    <AppLink :to="{ name: 'tournaments' }">{{ t('title.tournaments') }} ›</AppLink>
  </div>
</template>

<style scoped>
h1 {
  margin-bottom: 4px;
}
.live {
  margin: 0 0 6px;
}
/* What's counted at an event under way: partial, said in the accent so it's not missed. */
.partial {
  margin: 0 0 10px;
  padding: 6px 10px;
  border: 1px dashed var(--accent);
}
/* The tabs' band stuck to the top as the page scrolls (its standings and Pokémon are long): the Pokémon's table's
   header stuck under it, and a player scrolled to under it too. */
.dex-table.stats .head {
  top: var(--band-height, 0px);
}
/* What it was, on a line, dot-separated, wrapping between them: each dot ends the one before it, so a line never starts
   with one. */
.facts {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 0;
  margin: 0 0 6px;
}
.facts span {
  white-space: nowrap;
}
.facts span:not(:last-child)::after {
  content: '·';
  margin: 0 6px;
  color: var(--muted);
}
.small {
  font-size: 0.875em;
}
/* The standings' search, over them; the list faded while it shows what a filter highlighted would leave. */
.standings-search {
  margin-bottom: 12px;
}
/* The Pokémon filtered by, a row each under one head, their columns lined up as the Pokémon tab's table's are. */
.filtered-stats {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 3rem 7rem 7rem 7rem;
  column-gap: 12px;
  margin: 0 0 12px;
}
.fs-row {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
  padding: 4px 0;
  border-bottom: 1px solid var(--border);
}
.fs-head {
  padding: 0 0 4px;
  font-size: 0.75rem;
  color: var(--muted);
}
/* The search's panel ending where what's last in it does. */
.search-panel > :last-child {
  margin-bottom: 0;
}
.detail-pick {
  flex-wrap: wrap;
}
.teams-title {
  margin: 0 0 8px;
  font-size: 1em;
}
.filtered-stats .r {
  text-align: right;
}
/* Every cell its content centered over room for the bars along the bottom of the usage's and the win rate's, as the
   table's, so the numbers and names line up. */
.fs-row:not(.fs-head) > * {
  align-self: stretch;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  padding: 2px 0 8px;
}
.fs-row:not(.fs-head) > :first-child {
  justify-content: flex-start;
}
/* A build's details, under its Pokémon's name. */
.build {
  flex-basis: 100%;
  font-size: 0.8em;
  color: var(--muted);
}
/* The Pokémon filtered by: its name alone the way to its meta page, underlined, as a player's in the standings. */
.mon-link {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.mon-link:hover {
  color: var(--accent);
}
.filtered-stats .meter,
.filtered-stats .wr {
  --inset: 0px;
}
@media (max-width: 720px) {
  .filtered-stats {
    grid-template-columns: minmax(0, 1fr) 2rem 4.5rem 4.5rem 5.5rem;
    column-gap: 8px;
  }
}
/* On phones, no room for the name beside the numbers: the Pokémon (and its build) across the row, its numbers under,
   from the start; the head the numbers' alone. */
@media (max-width: 480px) {
  .filtered-stats {
    grid-template-columns: 2rem minmax(0, 1fr) minmax(0, 1fr) auto;
    column-gap: 12px;
  }
  .fs-head > :first-child {
    display: none;
  }
  .fs-row:not(.fs-head) > :first-child {
    grid-row: 1;
    grid-column: 1 / -1;
    padding-bottom: 0;
  }
}
.standings.previewing {
  opacity: 0.75;
}
/* On phones, the day's label beside the chart's button in the panel's row of controls, its choices a row of their own
   under them (`PokemonStatsPanel`). */
@media (max-width: 720px) {
  .day-choice {
    display: contents;
  }
  .day-choice :deep(.segments) {
    grid-column: 1 / -1;
    justify-self: start;
  }
}
/* The Pokémon tab's panels, landed on from its row of links under that row. */
.section {
  scroll-margin-top: calc(var(--band-height, 0px) + 12px);
}
/* The movers, rising and falling side by side, one under the other on phones: their Pokémon, their usage before and
   now, and the change in points, up in the good color, down in the bad; one new to the events, the accent's. */
.movers-lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px 24px;
}
@media (max-width: 720px) {
  .movers-lists {
    grid-template-columns: minmax(0, 1fr);
  }
}
.movers h3 {
  margin: 0 0 4px;
  font-size: 1em;
}
.movers p {
  margin: 0;
}
.movers .about {
  margin-bottom: 12px;
}
.dex-table.moved {
  --cols: minmax(0, 12rem) minmax(0, 1fr) 3.5rem;
  margin-inline: 0;
}
/* On phones, the name across the row with the change at its end, its bar under them, from where the name starts. */
@media (max-width: 480px) {
  .dex-table.moved {
    --cols: minmax(0, 1fr) 3.5rem;
  }
  .dex-table.moved .row {
    grid-template-areas: 'mon change' 'bar bar';
  }
  .dex-table.moved .row > :nth-child(1) {
    grid-area: mon;
  }
  .dex-table.moved .row > :nth-child(2) {
    grid-area: bar;
    padding: 0 6px 6px 50px;
  }
  .dex-table.moved .row > :nth-child(3) {
    grid-area: change;
  }
}
.change.up {
  color: var(--good);
}
.change.down {
  color: var(--bad);
}
/* Its best placing, the way to that player's page: a medal in the top 8, else plain. */
.best {
  color: inherit;
  font-size: 0.9em;
}
/* The Pokémon off the meta that shone: a card each, as many to a row as fit. */
.band {
  font-size: 1rem;
}
.standouts ul {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(13rem, 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* On phones, one to a row, the screen's width each. */
@media (max-width: 720px) {
  .standouts ul {
    grid-template-columns: minmax(0, 1fr);
    gap: 6px;
  }
}
.standout {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
  border: 1px solid var(--border-strong);
  background: var(--panel-alt);
}
.standout p {
  margin: 0;
}
.feat {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.feat .who {
  min-width: 0;
  overflow: hidden;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.feat .who:hover {
  color: var(--accent);
}
/* Its Pokémon, its name cut short before its share, across from it. */
.standout-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}
.standout-head .share {
  flex: none;
}
/* Its first top cut of the regulation, a tag at its foot. */
.first-cut {
  align-self: flex-start;
  white-space: nowrap;
  padding: 0 5px;
  font-size: 0.7em;
  font-weight: bold;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #141414;
  background: var(--gold);
  border: 1px solid var(--ink);
}
.mon-cell {
  overflow: hidden;
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: -3px 0;
  color: inherit;
  font-weight: bold;
}
/* Its name cut short where its room ends (never into the numbers); its forme a small tag after it, under it when it
   doesn't fit, as the rankings show it. */
.mon-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  min-width: 0;
}
.mon-name > :first-child {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.forme {
  padding: 0 5px;
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 3px;
}
.more-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding: 2px 6px 2px 2px;
  font: inherit;
  font-size: 0.9em;
  font-weight: bold;
  color: var(--muted);
  background: none;
  border: none;
  cursor: pointer;
}
.more-toggle:hover {
  color: var(--text);
  background: var(--hover);
}
/* A header with a tooltip: underlined dotted, as `SortHeader`'s are. */
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
/* Usage as the rankings show it: a bar along the bottom of the cell, from the left, on a faint track the cell's width,
   against the most used Pokémon's (`--share`, 0 to 1), so the top of the event reads at a glance. */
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
/* Win rate: a bar from the middle of a faint track (even, marked), rightwards in the good color above it, leftwards
   in the bad below, as far as it's from even (`--dev`, 0 to 1, the half filled `WR_RANGE` from even), as solid as the
   matches behind it make it (`--strength`, 0 to 1); one under the day's minimum, its number faint too. */
.wr {
  --inset: 6px;
  position: relative;
}
.wr::before,
.wr::after {
  content: '';
  position: absolute;
}
.wr::before {
  right: var(--inset);
  bottom: 1px;
  left: var(--inset);
  height: 8px;
  background:
    linear-gradient(var(--muted), var(--muted)) 50% 0 / 1px 100% no-repeat,
    linear-gradient(var(--border), var(--border)) 0 calc(100% - 3px) / 100% 1px no-repeat;
}
.wr::after {
  bottom: 3px;
  width: calc((100% - 2 * var(--inset)) / 2 * var(--dev, 0));
  height: 3px;
  opacity: calc(0.25 + 0.75 * var(--strength, 1));
}
.wr.up::after {
  left: 50%;
  background: var(--good);
}
.wr.down::after {
  right: 50%;
  background: var(--bad);
}
.wr.unsure {
  color: var(--muted);
}
/* A record, muted, the larger of its wins and losses in the text's color. */
.record-wl {
  color: var(--muted);
}
.record-wl .more {
  color: var(--text);
}
.links {
  margin: 8px 0 0;
  font-weight: bold;
}
.standings {
  margin: 0;
  padding: 0;
  list-style: none;
}
.standing + .standing {
  border-top: 1px solid var(--border);
}
/* A part's name, over its players: the top cut, Day 2, Day 1, a strip in the panel's other shade between ink lines,
   set apart from the part before. */
.part-head {
  margin-top: 16px;
  padding: 5px 8px;
  font-size: 0.85em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  background: var(--panel-alt);
  border-block: 2px solid var(--ink);
}
.part-head:first-child {
  margin-top: 0;
}
/* A player's row (`StandingRow`), ruled off from the one before. Room above it when a link scrolls to it, under the
   tabs' band. */
.standing {
  scroll-margin-top: calc(var(--band-height, 0px) + 12px);
}
/* A placing, and a player's name cut short where it doesn't fit, as the rows have them: on the Pokémon's best placings
   and the standouts. */
.placing {
  font-weight: bold;
  text-align: right;
}
.who {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
