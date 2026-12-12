<script setup lang="ts">
import { computed, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, ChevronUp, Plus, ScanSearch } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { eventsIn, loadTeams, type TeamEntry } from '@/data/teams'
import { loadOnlineEvents, type Standing, type TournamentCategory } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold } from '@/lib/search'
import { filterKey, passesGroups, positiveFilters } from '@/lib/filterGroups'
import { termName, type Detail, type Term, type TermFilters } from '@/lib/searchTerms'
import { detailsIn, formatCore, isBuild, parseCore, teamHas, TEAM_KINDS, type CoreSlot } from '@/lib/teamFilters'
import {
  compositionsOf,
  CORE_SIZES,
  MIN_TEAMS,
  sortMons,
  topCores,
  usageOf,
  winRate,
  withCore,
  type Composition,
} from '@/lib/teamStats'
import {
  eventsOfWindow,
  formatCategories,
  formatWindow,
  INCLUDED_KEYS,
  lastIncluded,
  parseCategories,
  saveIncluded,
  type IncludedQuery,
  parseWho,
  parseWindow,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { useSort } from '@/composables/useSort'
import { useUnfolded } from '@/composables/useUnfolded'
import { useUrlFilters } from '@/composables/useUrlFilters'
import CoreExplorer from '@/components/CoreExplorer.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RankingsHead from '@/components/RankingsHead.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SortHeader from '@/components/SortHeader.vue'
import StandingRow from '@/components/StandingRow.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// The teams brought to the tournaments (`/meta/teams`): of the events in a window (`teamWindow.ts`, the recent ones by
// default) and whose teams count, the cores explorer (`CoreExplorer`: a core of any Pokémon, its numbers, and what pairs
// with it), then the teams themselves, found by what they run (the standings' filters, `teamFilters.ts`, a Pokémon
// narrowed to a build) and with the core: grouped by their six (the compositions) or as their most common cores of a
// size, each with how many, their share, top cut, win rate and best placing, a composition unfolding to every player who
// ran it. Everything in the URL: `?w=`, `?cat=`, `?who=`, `?core=`, `?f=`, `?view=`, `?size=`.

const query = useActiveQuery()
const router = useRouter()
const setQuery = (q: Record<string, string | undefined>) => void router.replace({ query: { ...query.value, ...q } })

// The teams included, as last left: the page opened without any of them in its URL puts them back, and each change is
// remembered.
const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
if (INCLUDED_KEYS.every((k) => query.value[k] == null)) {
  const last = lastIncluded()
  if (Object.keys(last).length) setQuery(last)
}
function setIncluded(q: IncludedQuery) {
  const current = Object.fromEntries(INCLUDED_KEYS.map((k) => [k, str(query.value[k])])) as IncludedQuery
  saveIncluded({ ...current, ...q })
  setQuery(q)
}

const window = computed<TeamWindow>({
  get: () => parseWindow(query.value.w),
  set: (w) => setIncluded({ w: formatWindow(w) }),
})
const categories = computed<TournamentCategory[]>({
  get: () => parseCategories(query.value.cat),
  set: (c) => setIncluded({ cat: formatCategories(c) }),
})
const who = computed<TeamsWho>({
  get: () => parseWho(query.value.who),
  set: (w) => setIncluded({ who: w === 'all' ? undefined : w }),
})
const slots = computed<CoreSlot[]>({
  get: () => parseCore(query.value.core),
  set: (s) => setQuery({ core: formatCore(s) }),
})
const core = computed(() => slots.value.map((s) => s.id))

// The online events, once they're asked for.
watch(
  categories,
  (c) => {
    if (c.includes('online')) void loadOnlineEvents()
  },
  { immediate: true },
)
const pool = computed(() => eventsIn(categories.value))
const shownEvents = computed(() => eventsOfWindow(window.value, pool.value))

// The teams of the regulations the window's events are of, loaded as they're needed, a regulation and category at a
// time.
const loaded = shallowRef(new Map<string, TeamEntry[]>())
const needed = computed(() => [...new Set(shownEvents.value.map((e) => `${e.category}:${e.regulation}`))])
const loading = computed(() => needed.value.some((k) => !loaded.value.has(k)))
watch(
  needed,
  (keys) => {
    for (const key of keys) {
      if (loaded.value.has(key)) continue
      const [category, regulation] = key.split(':') as [TournamentCategory, string]
      void loadTeams(category, regulation).then((teams) => {
        const next = new Map(loaded.value)
        next.set(key, teams)
        loaded.value = next
      })
    }
  },
  { immediate: true },
)

/** Every team counted: the window's events', whose teams count. */
const windowTeams = computed(() => {
  const ids = new Set(shownEvents.value.map((e) => e.id))
  const min = who.value === 'topcut' ? 2 : who.value === 'day2' ? 1 : 0
  return needed.value.flatMap((k) => loaded.value.get(k) ?? []).filter((x) => ids.has(x.event.id) && x.stage >= min)
})
const total = computed(() => windowTeams.value.length)

// The finder: the standings' search, its text finding players by name, its filters the teams with a Pokémon (narrowed
// to a build), item, ability or move, in the advanced mode any groups of them.
const KINDS = TEAM_KINDS
const filters = useUrlFilters(() => KINDS, true)
const preview = shallowRef<TermFilters | null>(null)
const text = ref('')
const named = (x: TeamEntry, q: string) => !q || fold(x.player).includes(q)
const passes = (x: TeamEntry, f: TermFilters) => passesGroups(f, (term) => teamHas(x.team, term))
// A term previewed or picked takes the text's place, so neither it nor the options' counts search players by it.
const counted = computed(() => {
  const f = preview.value ?? filters.value
  const q = preview.value ? '' : fold(text.value.trim())
  return windowTeams.value.filter((x) => named(x, q) && passes(x, f))
})
// The options' counts with the core, as the list has it.
const count = (f: TermFilters) =>
  withCore(
    windowTeams.value.filter((x) => passes(x, f)),
    slots.value,
  ).length
const nameCount = computed(() => {
  const q = fold(text.value.trim())
  return q
    ? withCore(
        windowTeams.value.filter((x) => named(x, q) && passes(x, filters.value)),
        slots.value,
      ).length
    : 0
})

// A Pokémon's chip adds it to the core at its build, or sets the build of its slot there; gone once it's there as it
// is, and off while the core is full without it.
const keysOf = (d: readonly Detail[] = []) => d.map(filterKey).sort().join(',')
const slotOf = (term: Term) => slots.value.findIndex((x) => x.id === term.id)
const inCore = (term: Term) => {
  const s = slots.value[slotOf(term)]
  return !!s && keysOf(s.with) === keysOf(term.with)
}
const coreFull = (term: Term) => slotOf(term) < 0 && slots.value.length >= 6
function addToCore(term: Term) {
  const next = slots.value.map((x) => ({ ...x }))
  const slot: CoreSlot = { id: term.id as PokemonId, ...(term.with?.length ? { with: term.with } : {}) }
  const at = slotOf(term)
  if (at >= 0) next[at] = slot
  else next.push(slot)
  slots.value = next
}
const detailsOf = (pid: PokemonId) => detailsIn(windowTeams.value, pid)
/** The sets the filters and the core are of, a Pokémon's narrowed to a build: marked when a team unfolds. */
const builds = computed(() => [
  ...positiveFilters(filters.value).filter((f) => f.kind === 'pokemon' && f.with?.length),
  ...slots.value.filter((s) => s.with?.length).map((s) => ({ kind: 'pokemon' as const, id: s.id, with: s.with })),
])
const marked = (slot: Standing['team'][number]) => builds.value.some((f) => isBuild(slot, f))

/** The Pokémon's places by usage, for every six to read in one order: the core first, then the most used. */
const order = computed(() => {
  const m = new Map<PokemonId, number>()
  core.value.forEach((p, i) => m.set(p, i - 100))
  let i = 0
  for (const p of usageOf(windowTeams.value).keys()) if (!m.has(p)) m.set(p, i++)
  return m
})

/** The teams the lists show: those found, with the core. */
const listed = computed(() => withCore(counted.value, slots.value))

// What the list shows: the compositions, or the most common cores of a size.
type View = 'compositions' | 'cores'
const view = computed<View>({
  get: () => (query.value.view === 'cores' ? 'cores' : 'compositions'),
  set: (v) => setQuery({ view: v === 'cores' ? v : undefined }),
})
const views = computed(() => [
  { value: 'compositions' as const, label: t('teams.view.compositions') },
  { value: 'cores' as const, label: t('teams.view.cores') },
])
const size = computed<number>({
  get: () => {
    const n = Number(query.value.size)
    return (CORE_SIZES as readonly number[]).includes(n) ? n : 3
  },
  set: (n) => setQuery({ size: n === 3 ? undefined : String(n) }),
})
const sizes = computed(() => CORE_SIZES.map((n) => ({ value: String(n), label: String(n) })))
const sizePick = computed({ get: () => String(size.value), set: (s: string) => (size.value = Number(s)) })

const compositions = computed(() => compositionsOf(listed.value, total.value, order.value))
const cores = computed(() =>
  size.value <= core.value.length
    ? []
    : topCores(listed.value, size.value, total.value, order.value, 40).filter((c) =>
        core.value.every((p) => c.mons.includes(p)),
      ),
)

// Both lists sorted by a column: how many teams (the default), their top cut's share, their win rate (those too few to
// have one last) or their best placing.
type SortKey = 'teams' | 'cut' | 'rate' | 'best'
type Numbers = { n: number; cut: number; wins: number; losses: number; best: { placing: number } }
const sortValue = (x: Numbers, k: SortKey) =>
  k === 'teams' ? x.n : k === 'cut' ? x.cut / x.n : k === 'rate' ? (rateOf(x) ?? -1) : x.best.placing
const {
  key: sortKey,
  desc: sortDesc,
  toggle: sortBy,
  sorted: sortedCompositions,
} = useSort({
  rows: compositions,
  value: sortValue,
  initial: 'teams' as SortKey,
  startsDesc: (k) => k !== 'best',
  locale,
  remember: 'teams',
})
const sortedCores = computed(() => {
  const dir = sortDesc.value ? -1 : 1
  return cores.value
    .map((c, i) => ({ c, i, v: sortValue(c.numbers, sortKey.value) }))
    .sort((a, b) => (a.v - b.v) * dir || a.i - b.i)
    .map((x) => x.c)
})

const TOP = 25
const showAll = useUnfolded(() => `teams:${view.value}:${String(query.value.w ?? '')}`)
const drawn = computed(() => (showAll.value ? sortedCompositions.value : sortedCompositions.value.slice(0, TOP)))
const drawnCores = computed(() => (showAll.value ? sortedCores.value : sortedCores.value.slice(0, TOP)))

// A composition unfolds to its players, their first few until asked for more.
const open = ref(new Set<string>())
function toggle(key: string) {
  const next = new Set(open.value)
  if (!next.delete(key)) next.add(key)
  open.value = next
}
const PLAYERS = 8
const morePlayers = ref(new Set<string>())
function showPlayers(key: string, all: boolean) {
  const next = new Set(morePlayers.value)
  if (all) next.add(key)
  else next.delete(key)
  morePlayers.value = next
}
const playersOf = (c: Composition) => (morePlayers.value.has(c.key) ? c.teams : c.teams.slice(0, PLAYERS))
// Each player's sets open in a dialog (`StandingRow`'s `dialog`), not a third level unfolded.
const rowKey = (x: TeamEntry) => `${x.event.id}:${x.placing}`
const standingOf = (x: TeamEntry): Standing & { placing: number } => ({
  placing: x.placing,
  player: x.player,
  country: x.country,
  wins: x.wins,
  losses: x.losses,
  ...(x.stage >= 1 ? { day2: true as const } : {}),
  ...(x.stage === 2 ? { topCut: true as const } : {}),
  team: x.team,
})

/** A group's six (or core) as the core explorer's slots, the explorer brought into view where it's above the list. */
const sideCol = useTemplateRef<HTMLElement>('sideCol')
function explore(mons: readonly PokemonId[]) {
  slots.value = sortMons(mons, order.value).map((id) => ({ id }))
  const el = sideCol.value
  if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const rateOf = (x: { n: number; wins: number; losses: number }) => (x.n >= MIN_TEAMS ? winRate(x) : null)
/** A win rate with no decimals, for a phone's narrow column. */
const wholePercent = (x: number) =>
  new Intl.NumberFormat(locale.value, { style: 'percent', maximumFractionDigits: 0 }).format(x)

// The window in a line: its events, teams, dates and regulations.
const span = computed(() => {
  const ev = shownEvents.value
  if (!ev.length) return ''
  const fmt = (d: string) =>
    new Date(`${d}T00:00:00Z`).toLocaleDateString(locale.value, {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    })
  const from = ev.at(-1)!.date
  const to = ev[0]!.date
  return from === to ? fmt(from) : `${fmt(from)} – ${fmt(to)}`
})
const regs = computed(() => [...new Set(shownEvents.value.map((e) => e.regulation))].join(', '))
const isCore = (p: PokemonId) => core.value.includes(p)
const monName = (p: PokemonId) => refName(pokemon(p))
</script>

<template>
  <div class="teams-page">
    <div class="panel heading">
      <RankingsHead :title="t('title.teams')">
        <TeamsWindow
          v-model:window="window"
          v-model:categories="categories"
          v-model:who="who"
          @reset="setIncluded({ w: undefined, cat: undefined, who: undefined })"
          :events="pool"
          :shown="shownEvents"
          :teams="total"
        />
      </RankingsHead>
      <p class="muted intro">{{ t('teams.intro') }}</p>
      <p v-if="shownEvents.length" class="span-line">
        <span class="fact"
          ><strong class="num">{{ shownEvents.length }}</strong>
          {{ t('teams.facts.events', { n: shownEvents.length }) }}</span
        >
        <span class="fact"
          ><strong class="num">{{ total.toLocaleString() }}</strong> {{ t('teams.facts.teams', { n: total }) }}</span
        >
        <span class="fact muted">{{ span }}</span>
        <span class="fact tag">{{ t('teams.facts.regulation', { reg: regs }) }}</span>
      </p>
      <p v-else class="muted">{{ t('teams.noEvents') }}</p>
    </div>

    <div class="teams-layout">
      <!-- The cores explorer: beside the teams from 1100px, stuck as they scroll; narrower, above them. -->
      <aside ref="sideCol" class="side-col">
        <section class="panel banded" :class="{ 'meta-stale': loading }">
          <div class="band">
            <span>{{ t('teams.core.title') }}</span>
          </div>
          <CoreExplorer v-model="slots" :teams="counted" :total />
        </section>
      </aside>

      <!-- The teams: found by what they run, with the core, as compositions or cores. -->
      <section class="panel list-panel" :class="{ 'meta-stale': loading }">
        <div class="list-head">
          <h2>{{ t('teams.list.title') }}</h2>
          <SegmentedControl v-model="view" class="soft" :label="t('teams.view.label')" :options="views" />
          <SegmentedControl
            v-if="view === 'cores'"
            v-model="sizePick"
            class="soft"
            :label="t('teams.view.size')"
            :options="sizes"
          />
        </div>
        <FilterSearch
          v-model:text="text"
          v-model:filters="filters"
          v-model:preview="preview"
          class="teams-search"
          :subject="t('filter.subject.players')"
          players
          :name-count
          :kinds="KINDS"
          :count
          :details="detailsOf"
          meta
        >
          <template #chip="{ term }">
            <button
              v-if="term.kind === 'pokemon' && !term.not && !inCore(term)"
              v-tip="t(coreFull(term) ? 'teams.toCore.full' : 'teams.toCore.add')"
              type="button"
              class="to-core"
              :disabled="coreFull(term)"
              :aria-label="t('teams.toCore.add')"
              @click.stop="addToCore(term)"
            >
              <Plus :size="12" aria-hidden="true" />{{ t('teams.toCore.label') }}
            </button>
          </template>
        </FilterSearch>
        <p v-if="core.length" class="core-note small">
          <span class="muted">{{ t('teams.list.withCore') }}</span>
          <span class="core-icons"
            ><span
              v-for="m in slots"
              :key="m.id"
              v-tip="termName({ kind: 'pokemon', id: m.id, with: m.with })"
              :class="{ built: m.with?.length }"
              ><PokemonIcon :id="m.id" /></span
          ></span>
          <span class="muted num">{{ t('teams.list.found', { n: listed.length.toLocaleString() }) }}</span>
        </p>

        <p v-if="loading && !total" class="muted">{{ t('teams.loading') }}</p>

        <!-- The compositions: the same six, the most common first. -->
        <template v-else-if="view === 'compositions'">
          <div v-if="compositions.length" class="table" role="table" :aria-label="t('teams.view.compositions')">
            <div class="trow thead" role="row">
              <span role="columnheader" class="r">#</span>
              <span role="columnheader">{{ t('teams.col.team') }}</span>
              <SortHeader
                :label="t('teams.col.teams')"
                right
                :active="sortKey === 'teams'"
                :desc="sortDesc"
                @sort="sortBy('teams')"
              />
              <SortHeader
                class="cut-col"
                :label="t('teams.col.topCut')"
                right
                :active="sortKey === 'cut'"
                :desc="sortDesc"
                @sort="sortBy('cut')"
              />
              <SortHeader
                :label="t('teams.col.winRateShort')"
                :tip="t('teams.col.winRate')"
                right
                :active="sortKey === 'rate'"
                :desc="sortDesc"
                @sort="sortBy('rate')"
              />
              <SortHeader
                class="best-head"
                :label="t('teams.col.best')"
                :active="sortKey === 'best'"
                :desc="sortDesc"
                @sort="sortBy('best')"
              />
              <span role="columnheader" />
            </div>
            <div v-for="(c, i) in drawn" :key="c.key" class="group" :class="{ open: open.has(c.key) }" role="rowgroup">
              <div class="trow" role="row" @click="toggle(c.key)">
                <span role="cell" class="r num muted">{{ i + 1 }}</span>
                <span role="cell" class="six">
                  <PokemonIcon
                    v-for="p in c.mons"
                    :key="p"
                    :id="p"
                    v-tip:group="monName(p)"
                    :class="{ 'in-core': isCore(p) }"
                  />
                </span>
                <span role="cell" class="r num">{{ c.n.toLocaleString() }}</span>
                <span role="cell" class="r num cut-col">{{ c.cut ? percent(c.cut / c.n) : '—' }}</span>
                <span
                  role="cell"
                  class="r num"
                  :class="rateOf(c) === null ? 'muted' : rateOf(c)! >= 0.5 ? 'good' : 'bad'"
                  ><template v-if="rateOf(c) === null">—</template
                  ><template v-else
                    ><span class="long">{{ percent(rateOf(c)!) }}</span
                    ><span class="short">{{ wholePercent(rateOf(c)!) }}</span></template
                  ></span
                >
                <span role="cell" class="best small"
                  ><span class="best-label muted">{{ t('teams.col.best') }}</span
                  ><span class="num" :class="{ cut: c.best.stage === 2 }">#{{ c.best.placing }}</span>
                  <span class="best-event">{{ c.best.event.name }}</span></span
                >
                <span role="cell" class="chev">
                  <button
                    type="button"
                    class="chevron"
                    :aria-expanded="open.has(c.key)"
                    :aria-label="t('teams.list.players', { n: c.n })"
                    @click.stop="toggle(c.key)"
                  >
                    <component :is="open.has(c.key) ? ChevronUp : ChevronDown" :size="16" />
                  </button>
                </span>
              </div>
              <!-- Its players, the best placed first. -->
              <div v-if="open.has(c.key)" class="players">
                <div class="players-head">
                  <span class="muted small">{{ t('teams.list.players', { n: c.n }) }}</span>
                  <button type="button" class="btn small quiet" @click="explore(c.mons)">
                    <ScanSearch :size="14" aria-hidden="true" />{{ t('teams.list.explore') }}
                  </button>
                </div>
                <ol class="player-list">
                  <li v-for="x in playersOf(c)" :key="rowKey(x)">
                    <StandingRow :s="standingOf(x)" :event="x.event.id" :open="false" :marked show-event dialog />
                  </li>
                </ol>
                <MoreToggle
                  :all="morePlayers.has(c.key)"
                  :n="c.teams.length"
                  :top="PLAYERS"
                  @update:all="showPlayers(c.key, $event)"
                />
              </div>
            </div>
          </div>
          <p v-else class="muted">{{ t('teams.list.none') }}</p>
          <MoreToggle v-if="compositions.length > TOP" v-model:all="showAll" :n="compositions.length" :top="TOP" />
        </template>

        <!-- The most common cores of a size. -->
        <template v-else>
          <div v-if="cores.length" class="table cores" role="table" :aria-label="t('teams.view.cores')">
            <div class="trow thead" role="row">
              <span role="columnheader" class="r">#</span>
              <span role="columnheader">{{ t('teams.col.core') }}</span>
              <SortHeader
                :label="t('teams.col.teams')"
                right
                :active="sortKey === 'teams'"
                :desc="sortDesc"
                @sort="sortBy('teams')"
              />
              <SortHeader
                class="cut-col"
                :label="t('teams.col.topCut')"
                right
                :active="sortKey === 'cut'"
                :desc="sortDesc"
                @sort="sortBy('cut')"
              />
              <SortHeader
                :label="t('teams.col.winRateShort')"
                :tip="t('teams.col.winRate')"
                right
                :active="sortKey === 'rate'"
                :desc="sortDesc"
                @sort="sortBy('rate')"
              />
              <SortHeader
                class="best-head"
                :label="t('teams.col.best')"
                :active="sortKey === 'best'"
                :desc="sortDesc"
                @sort="sortBy('best')"
              />
              <span role="columnheader" />
            </div>
            <div v-for="(c, i) in drawnCores" :key="c.key" class="group" role="rowgroup">
              <div class="trow" role="row" @click="explore(c.mons)">
                <span role="cell" class="r num muted">{{ i + 1 }}</span>
                <span role="cell" class="six">
                  <PokemonIcon
                    v-for="p in c.mons"
                    :key="p"
                    :id="p"
                    v-tip:group="monName(p)"
                    :class="{ 'in-core': isCore(p) }"
                  />
                </span>
                <span role="cell" class="r num">{{ c.numbers.n.toLocaleString() }}</span>
                <span role="cell" class="r num cut-col">{{
                  c.numbers.cut ? percent(c.numbers.cut / c.numbers.n) : '—'
                }}</span>
                <span
                  role="cell"
                  class="r num"
                  :class="rateOf(c.numbers) === null ? 'muted' : rateOf(c.numbers)! >= 0.5 ? 'good' : 'bad'"
                  ><template v-if="rateOf(c.numbers) === null">—</template
                  ><template v-else
                    ><span class="long">{{ percent(rateOf(c.numbers)!) }}</span
                    ><span class="short">{{ wholePercent(rateOf(c.numbers)!) }}</span></template
                  ></span
                >
                <span role="cell" class="best small"
                  ><span class="best-label muted">{{ t('teams.col.best') }}</span
                  ><span class="num" :class="{ cut: c.numbers.best.stage === 2 }">#{{ c.numbers.best.placing }}</span>
                  <span class="best-event">{{ c.numbers.best.event.name }}</span></span
                >
                <span role="cell" class="chev">
                  <button
                    type="button"
                    class="chevron"
                    v-tip="t('teams.list.exploreTip')"
                    :aria-label="t('teams.list.explore')"
                    @click.stop="explore(c.mons)"
                  >
                    <ScanSearch :size="15" />
                  </button>
                </span>
              </div>
            </div>
          </div>
          <p v-else class="muted">
            {{ size <= core.length ? t('teams.list.coreTooBig', { n: core.length }) : t('teams.list.none') }}
          </p>
          <MoreToggle v-if="cores.length > TOP" v-model:all="showAll" :n="cores.length" :top="TOP" />
        </template>
        <p class="muted small foot">{{ t('teams.list.foot', { n: MIN_TEAMS }) }}</p>
      </section>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.intro {
  margin: 0 0 8px;
  max-width: 60rem;
}
/* The window in a line of facts. */
.span-line {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 18px;
  margin: 0;
}
.fact strong {
  font-size: 1.15em;
}
.tag {
  padding: 0 6px;
  border: 1px solid var(--border-strong);
  font-size: 0.85em;
}
/* The cores explorer and the teams: side by side from 1100px, the explorer stuck in view as the list scrolls (as the
   speed tiers' yours beside the ladder); narrower, the explorer above the list. */
.teams-layout {
  display: flex;
  flex-direction: column;
}
.side-col > .panel {
  margin-bottom: 0;
}
@media (max-width: 1099px) {
  .side-col {
    margin-bottom: 16px;
  }
}
@media (min-width: 1100px) {
  .teams-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 24rem;
    align-items: start;
    gap: 0 16px;
  }
  .side-col {
    grid-column: 2;
    grid-row: 1;
    position: sticky;
    top: 12px;
    max-height: calc(100dvh - 24px);
    /* Room for the panel's shadow inside the scrolling column. */
    padding: 0 8px 8px 0;
    overflow-y: auto;
  }
  .list-panel {
    grid-column: 1;
    grid-row: 1;
  }
}
/* The list lays itself out by its own width: beside the cores explorer, or the page's, or a phone's. */
.list-panel {
  container-type: inline-size;
}
.list-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 10px;
}
.list-head h2 {
  margin: 0;
  margin-right: auto;
}
.teams-search {
  margin-bottom: 8px;
}
.core-note {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 8px;
}
.core-icons {
  display: inline-flex;
}
/* One narrowed to a build: underlined, its build on hover. */
.core-icons .built {
  border-bottom: 2px solid var(--accent);
}
/* The table: a row per composition or core, its six, its numbers, its best placing, its chevron. */
.table {
  display: flex;
  flex-direction: column;
}
.trow {
  display: grid;
  grid-template-columns: 2rem 15rem 3.5rem 4.5rem 4.5rem minmax(0, 1fr) 2rem;
  align-items: center;
  gap: 10px;
  padding: 5px 4px;
  border-top: 1px solid var(--border);
  cursor: pointer;
}
/* Its sortable headers: plain text, the one sorted by in the text's color. */
.thead :deep(.sort) {
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
.thead :deep(.sort.active),
.thead :deep(.sort:hover) {
  color: var(--text);
}
.thead :deep(.r) {
  text-align: right;
}
.thead {
  border-top: 0;
  border-bottom: 2px solid var(--ink);
  font-size: 0.8rem;
  font-weight: 700;
  color: var(--muted);
  cursor: default;
}
.group:not(.open) > .trow:hover {
  background: var(--hover);
}
.group.open {
  background: color-mix(in srgb, var(--sel) 25%, transparent);
}
.r {
  text-align: right;
}
.six {
  display: flex;
  flex-wrap: nowrap;
  min-width: 0;
}
/* The core's Pokémon stand out, the rest quieter. */
.six :deep(.in-core) {
  filter: drop-shadow(0 2px 0 var(--accent));
}
.good {
  color: var(--good);
}
/* A win rate's two forms, the short one, no decimals, on a phone. */
.short {
  display: none;
}
.bad {
  color: var(--bad);
}
.best {
  display: flex;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
}
/* Its name only where the best placing is on a line of its own, its column's header gone. */
.best-label {
  display: none;
}
.best .cut {
  font-weight: 800;
}
.best-event {
  overflow: hidden;
  text-overflow: ellipsis;
  color: var(--muted);
}
.chev {
  display: flex;
  justify-content: center;
}
.chevron {
  display: grid;
  place-items: center;
  padding: 2px;
  border: 0;
  background: none;
  color: var(--muted);
  cursor: pointer;
}
.chevron:hover {
  color: var(--text);
}
/* A composition's players, under it. */
.players {
  padding: 4px 8px 10px 2.8em;
}
.players-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin: 2px 0 4px;
}
.players-head .btn {
  gap: 4px;
}
.player-list {
  margin: 0;
  padding: 0;
  list-style: none;
  background: var(--panel);
  border: 1px solid var(--border);
}
.player-list > li + li {
  border-top: 1px solid var(--border);
}
.foot {
  margin: 12px 0 0;
}
/* Narrower (beside the cores explorer): no row numbers, and the best placing on a line of its own under the six. */
@container (max-width: 46rem) {
  .trow {
    grid-template-columns: 15rem 3rem minmax(3.5rem, 1fr) 4rem 1.5rem;
    row-gap: 2px;
  }
  .trow > :first-child,
  .best-head {
    display: none;
  }
  .best-label {
    display: inline;
  }
  .best {
    grid-column: 1 / -1;
    grid-row: 2;
    padding-left: 4px;
  }
  .players {
    padding-left: 4px;
  }
}
/* A phone's: the six on one row, their icons drawn a little into each other's empty margins, a column as wide in every row so
   the headers sit over their numbers, the numbers sharing the room left (their headers wrapping where it's short), the
   chevron at the row's end clear of them, and no top cut. */
@container (max-width: 30rem) {
  .trow {
    grid-template-columns: calc(6 * 40px - 5 * 4px) minmax(0, 1fr) minmax(0, 1fr) 26px;
    column-gap: 6px;
  }
  .cut-col,
  .long {
    display: none;
  }
  .short {
    display: inline;
  }
  .six > :deep(* + *) {
    margin-left: -4px;
  }
  .chev {
    justify-content: flex-end;
  }
  .thead :deep(.sort) {
    white-space: normal;
    text-align: right;
  }
  .chevron {
    padding: 0;
  }
}
/* A Pokémon's filter chip's way into the core: a small quiet tag before its cross. */
.to-core {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  margin-left: 4px;
  padding: 0 5px;
  font: inherit;
  font-size: 0.85em;
  line-height: 1.5;
  color: var(--accent);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  border: 1px solid color-mix(in srgb, var(--accent) 40%, transparent);
  cursor: pointer;
}
.to-core:hover:not(:disabled) {
  background: color-mix(in srgb, var(--accent) 20%, transparent);
}
.to-core:disabled {
  opacity: 0.45;
  cursor: default;
}
</style>
