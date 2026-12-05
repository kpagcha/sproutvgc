<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, ChevronUp, Crosshair } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { percent } from '@/data/meta'
import { eventsIn, loadTeams, type TeamEntry } from '@/data/teams'
import { loadOnlineEvents, type Standing, type TournamentCategory } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold } from '@/lib/search'
import { passesGroups, positiveFilters } from '@/lib/filterGroups'
import type { TermFilters } from '@/lib/searchTerms'
import { detailsIn, isBuild, teamHas, TEAM_KINDS } from '@/lib/teamFilters'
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
  parseCategories,
  parseWho,
  parseWindow,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { useUnfolded } from '@/composables/useUnfolded'
import { useUrlFilters } from '@/composables/useUrlFilters'
import CoreExplorer, { type CoreSlot } from '@/components/CoreExplorer.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RankingsHead from '@/components/RankingsHead.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StandingRow from '@/components/StandingRow.vue'
import TeamsWindow from '@/components/TeamsWindow.vue'

// The teams brought to the tournaments (`/meta/teams`): of the events in a window (`teamWindow.ts`, the recent ones by
// default) and whose teams count, the cores explorer (`CoreExplorer`: a core of any Pokémon, its numbers, and what pairs
// with it), then the teams themselves, found by what they run (the standings' filters, `teamFilters.ts`, a Pokémon
// narrowed to a build) and with the core: grouped by their six (the compositions) or as their most common cores of a
// size, each with how many, their share, top cut, win rate and best placing, a composition unfolding to every player who
// ran it. Everything in the URL: `?w=`, `?cat=`, `?who=`, `?core=` (a blacked-out one `-`), `?f=`, `?view=`, `?size=`.

const query = useActiveQuery()
const router = useRouter()
const setQuery = (q: Record<string, string | undefined>) => void router.replace({ query: { ...query.value, ...q } })

const window = computed<TeamWindow>({
  get: () => parseWindow(query.value.w),
  set: (w) => setQuery({ w: formatWindow(w) }),
})
const categories = computed<TournamentCategory[]>({
  get: () => parseCategories(query.value.cat),
  set: (c) => setQuery({ cat: formatCategories(c) }),
})
const who = computed<TeamsWho>({
  get: () => parseWho(query.value.who),
  set: (w) => setQuery({ who: w === 'all' ? undefined : w }),
})
const slots = computed<CoreSlot[]>({
  get: () =>
    String(query.value.core ?? '')
      .split(',')
      .filter(Boolean)
      .map((x) => ({ id: x.replace(/^-/, '') as PokemonId, on: !x.startsWith('-') }))
      .filter((s, i, all) => POKEMON[s.id] && all.findIndex((o) => o.id === s.id) === i)
      .slice(0, 6),
  set: (s) => setQuery({ core: s.length ? s.map((x) => (x.on ? x.id : `-${x.id}`)).join(',') : undefined }),
})
const core = computed(() => slots.value.filter((s) => s.on).map((s) => s.id))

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
const counted = computed(() => {
  const f = preview.value ?? filters.value
  const q = fold(text.value.trim())
  return windowTeams.value.filter((x) => named(x, q) && passes(x, f))
})
const count = (f: TermFilters) => {
  const q = fold(text.value.trim())
  return windowTeams.value.filter((x) => named(x, q) && passes(x, f)).length
}
const nameCount = computed(() => {
  const q = fold(text.value.trim())
  return q ? windowTeams.value.filter((x) => named(x, q) && passes(x, filters.value)).length : 0
})
const detailsOf = (pid: PokemonId) => detailsIn(windowTeams.value, pid)
/** The sets the filters are of, a Pokémon's narrowed to a build: marked when a team unfolds. */
const builds = computed(() => positiveFilters(filters.value).filter((f) => f.kind === 'pokemon' && f.with?.length))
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
const listed = computed(() => withCore(counted.value, core.value))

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

const TOP = 25
const showAll = useUnfolded(() => `teams:${view.value}:${String(query.value.w ?? '')}`)
const drawn = computed(() => (showAll.value ? compositions.value : compositions.value.slice(0, TOP)))
const drawnCores = computed(() => (showAll.value ? cores.value : cores.value.slice(0, TOP)))

// A composition unfolds to its players, their first few until asked for more.
const open = ref(new Set<string>())
function toggle(key: string) {
  const next = new Set(open.value)
  if (!next.delete(key)) next.add(key)
  open.value = next
}
const PLAYERS = 8
const morePlayers = ref(new Set<string>())
function showPlayers(key: string) {
  morePlayers.value = new Set([...morePlayers.value, key])
}
const playersOf = (c: Composition) => (morePlayers.value.has(c.key) ? c.teams : c.teams.slice(0, PLAYERS))
const openRow = ref(new Set<string>())
const rowKey = (x: TeamEntry) => `${x.event.id}:${x.placing}`
function toggleRow(key: string) {
  const next = new Set(openRow.value)
  if (!next.delete(key)) next.add(key)
  openRow.value = next
}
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

/** A group's six (or core) as the core explorer's slots. */
function explore(mons: readonly PokemonId[]) {
  slots.value = sortMons(mons, order.value).map((id) => ({ id, on: true }))
  globalThis.scrollTo?.({ top: 0, behavior: 'smooth' })
}

const rateOf = (x: { n: number; wins: number; losses: number }) => (x.n >= MIN_TEAMS ? winRate(x) : null)
const shareScale = computed(() =>
  Math.max(0.0001, compositions.value[0]?.share ?? 0, cores.value[0]?.numbers.share ?? 0),
)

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

    <!-- The cores explorer. -->
    <section class="panel banded hero" :class="{ 'meta-stale': loading }">
      <div class="band">
        <span>{{ t('teams.core.title') }}</span>
      </div>
      <CoreExplorer v-model="slots" :teams="counted" :total />
    </section>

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
        :name-count
        :kinds="KINDS"
        :count
        :details="detailsOf"
        meta
      />
      <p v-if="core.length" class="core-note small">
        <span class="muted">{{ t('teams.list.withCore') }}</span>
        <span class="core-icons"><PokemonIcon v-for="p in core" :key="p" :id="p" /></span>
        <span class="muted num">{{ t('teams.list.found', { n: listed.length.toLocaleString() }) }}</span>
      </p>

      <p v-if="loading && !total" class="muted">{{ t('teams.loading') }}</p>

      <!-- The compositions: the same six, the most common first. -->
      <template v-else-if="view === 'compositions'">
        <div v-if="compositions.length" class="table" role="table" :aria-label="t('teams.view.compositions')">
          <div class="trow thead" role="row">
            <span role="columnheader" class="r">#</span>
            <span role="columnheader">{{ t('teams.col.team') }}</span>
            <span role="columnheader" class="r">{{ t('teams.col.teams') }}</span>
            <span role="columnheader" class="r wide">{{ t('teams.col.topCut') }}</span>
            <span role="columnheader" class="r"
              ><span v-tip="t('teams.col.winRateTip')" class="tipped">{{ t('teams.col.winRate') }}</span></span
            >
            <span role="columnheader" class="wide">{{ t('teams.col.best') }}</span>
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
              <span role="cell" class="r num count" :style="{ '--share': c.share / shareScale }"
                ><span class="n">{{ c.n.toLocaleString() }}</span
                ><span class="share">{{ percent(c.share) }}</span></span
              >
              <span role="cell" class="r num wide">{{ c.cut ? percent(c.cut / c.n) : '—' }}</span>
              <span
                role="cell"
                class="r num"
                :class="rateOf(c) === null ? 'muted' : rateOf(c)! >= 0.5 ? 'good' : 'bad'"
                >{{ rateOf(c) === null ? '—' : percent(rateOf(c)!) }}</span
              >
              <span role="cell" class="best wide small"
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
                  <Crosshair :size="14" aria-hidden="true" />{{ t('teams.list.explore') }}
                </button>
              </div>
              <ol class="player-list">
                <li v-for="x in playersOf(c)" :key="rowKey(x)">
                  <StandingRow
                    :s="standingOf(x)"
                    :event="x.event.id"
                    :open="openRow.has(rowKey(x))"
                    :marked
                    show-event
                    @toggle="toggleRow(rowKey(x))"
                  />
                </li>
              </ol>
              <button
                v-if="c.teams.length > PLAYERS && !morePlayers.has(c.key)"
                type="button"
                class="more-toggle"
                @click="showPlayers(c.key)"
              >
                {{ t('teams.list.morePlayers', { n: c.teams.length - PLAYERS }) }}
              </button>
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
            <span role="columnheader" class="r">{{ t('teams.col.teams') }}</span>
            <span role="columnheader" class="r wide">{{ t('teams.col.topCut') }}</span>
            <span role="columnheader" class="r"
              ><span v-tip="t('teams.col.winRateTip')" class="tipped">{{ t('teams.col.winRate') }}</span></span
            >
            <span role="columnheader" class="wide">{{ t('teams.col.best') }}</span>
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
              <span role="cell" class="r num count" :style="{ '--share': c.numbers.share / shareScale }"
                ><span class="n">{{ c.numbers.n.toLocaleString() }}</span
                ><span class="share">{{ percent(c.numbers.share) }}</span></span
              >
              <span role="cell" class="r num wide">{{
                c.numbers.cut ? percent(c.numbers.cut / c.numbers.n) : '—'
              }}</span>
              <span
                role="cell"
                class="r num"
                :class="rateOf(c.numbers) === null ? 'muted' : rateOf(c.numbers)! >= 0.5 ? 'good' : 'bad'"
                >{{ rateOf(c.numbers) === null ? '—' : percent(rateOf(c.numbers)!) }}</span
              >
              <span role="cell" class="best wide small"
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
                  <Crosshair :size="15" />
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
/* The cores explorer: the page's centrepiece, on the accent's shadow. */
:root:root .hero {
  box-shadow: 6px 6px 0 var(--accent);
}
:root:root .hero > .band {
  display: flex;
  align-items: center;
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
/* The table: a row per composition or core, its six, its numbers, its best placing, its chevron. */
.table {
  display: flex;
  flex-direction: column;
}
.trow {
  display: grid;
  grid-template-columns: 2.4em minmax(0, 15rem) 7.5em 5em 5em minmax(0, 1fr) 2em;
  align-items: center;
  gap: 10px;
  padding: 5px 4px;
  border-top: 1px solid var(--border);
  cursor: pointer;
}
.thead {
  border-top: 0;
  border-bottom: 2px solid var(--ink);
  font-size: 0.8em;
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
.count {
  position: relative;
  display: flex;
  justify-content: flex-end;
  align-items: baseline;
  gap: 6px;
}
/* Its share a bar behind its numbers, from the right. */
.count::before {
  content: '';
  position: absolute;
  right: 0;
  bottom: -2px;
  height: 3px;
  width: calc(var(--share) * 100%);
  background: var(--accent);
}
.count .share {
  font-size: 0.8em;
  color: var(--muted);
}
.good {
  color: var(--good);
  font-weight: 700;
}
.bad {
  color: var(--bad);
}
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
.best {
  display: flex;
  gap: 6px;
  min-width: 0;
  white-space: nowrap;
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
@media (max-width: 900px) {
  .wide {
    display: none;
  }
  .trow {
    grid-template-columns: 2em minmax(0, 1fr) 6.5em 4em 2em;
  }
  .players {
    padding-left: 4px;
  }
}
@media (max-width: 560px) {
  /* The six in two rows of three, so the numbers keep their room. */
  .six {
    display: grid;
    grid-template-columns: repeat(3, max-content);
  }
}
@media (max-width: 480px) {
  .trow {
    grid-template-columns: minmax(0, 1fr) 4.2em 3.8em 1.6em;
  }
  .trow > :first-child {
    display: none;
  }
  .count .share {
    display: none;
  }
}
</style>
