<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryValue } from 'vue-router'
import { ChevronDown, Eye } from '@lucide/vue'
import { regulationSnapshot } from '@/data/meta'
import { regulationOn } from '@/data/regulationDates'
import {
  EVENTS,
  LIVE_EVENTS,
  ONLINE_EVENTS,
  UPCOMING,
  eventOf,
  liveEntrants,
  loadEntrants,
  loadOnlineEvents,
  type Entrant,
  type EventType,
  type TournamentEvent,
  type UpcomingEvent,
} from '@/data/tournaments'
import { locale, t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import AppLink from '@/components/AppLink'
import FavoritesMenu from '@/components/FavoritesMenu.vue'
import BandTabs from '@/components/BandTabs.vue'
import TournamentPlayersList from '@/components/TournamentPlayersList.vue'
import TournamentPokemon from '@/components/TournamentPokemon.vue'
import TournamentsSummary from '@/components/TournamentsSummary.vue'
import SideLayout from '@/components/SideLayout.vue'
import CountryFlag from '@/components/CountryFlag'
import LiveTag from '@/components/LiveTag.vue'
import CheckChip from '@/components/CheckChip.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import { fold } from '@/lib/search'
import type { PokemonId } from '@/data/dex'
import { positiveFilters } from '@/lib/filterGroups'
import { formatTermFilters, type TermFilters } from '@/lib/searchTerms'
import { isBuild, TEAM_KINDS } from '@/lib/teamFilters'
import { TeamIndex } from '@/lib/teamIndex'
import { medalOf } from '@/lib/tournamentStats'
import { useUrlFilters } from '@/composables/useUrlFilters'
import PokemonIcon from '@/components/PokemonIcon'

// The official tournaments, as one timeline, the latest first: down a line by month and then by day (the events of one
// day at one mark), each a card leading to its standings (`TournamentView`): its name, type, country and players, and
// who won with what. The bigger events (Worlds, the Internationals) have a bigger mark. Each regulation's run of events
// starts at a divider across the line, with the way to its meta, every one of its events added up. A recent official
// event's winner (`SPOILER_DAYS`) is blurred, so the list doesn't spoil it, until revealed, one event at a time, remembered.
// With `upcoming`, the events still to come instead (its own page, `/meta/tournaments/upcoming`), on the same timeline
// but the soonest first, each card leading to its official page (else its page on Limitless VGC), those whose
// regulation isn't announced yet a run of their own. An event under way (`LIVE_EVENTS`) is among the rest, marked live,
// with who leads it for now in place of who won.
// Official events by default; the online ones too, or alone, on asking (`?cat=online`, `?cat=both`), loaded then
// (`loadOnlineEvents`), as many as there are players at least (`?min=`). Searched by name or organizer, or by a player
// (`?q=`), and filtered by what a team had, as an event's standings are (`?f=`: a Pokémon, one narrowed to a build, an
// item, an ability or a move), each event found listing its players found under its card; narrowed to a regulation
// (`?reg=`) and a month (`?month=`); the latest `STEP` shown (of those a search finds, `FOUND_STEP`), as many more on
// each asking.
// With `players`, its Players tab instead of the timeline (`/meta/tournaments/players`): every player across the events
// (`TournamentPlayersList`); with `pokemon`, its Pokémon tab (`/meta/tournaments/pokemon`): the Pokémon over a window of
// events (`TournamentPokemon`); the three tabs heading the page's panel. Beside the timeline from 1100px, over it
// narrower, the tournaments at a glance (`TournamentsSummary`): live, next, and the recent events' Pokémon and cores.
const props = defineProps<{ upcoming?: boolean; players?: boolean; pokemon?: boolean }>()

const tabs = computed((): { value: 'events' | 'pokemon' | 'players'; label: string; to: NamedLocation }[] => [
  { value: 'events', label: t('tournaments.events'), to: { name: 'tournaments' } },
  { value: 'pokemon', label: t('tournaments.pokemonStats'), to: { name: 'tournamentsPokemon' } },
  { value: 'players', label: t('tournaments.playersTab'), to: { name: 'tournamentPlayers' } },
])

type Listed = TournamentEvent | UpcomingEvent
const MAJOR: readonly (EventType | undefined)[] = ['worlds', 'international']
const major = (e: Listed) => MAJOR.includes('type' in e ? e.type : undefined)
const past = (e: Listed): e is TournamentEvent => 'id' in e

function months(events: Listed[]) {
  const byMonth = new Map<string, Map<string, Listed[]>>()
  for (const e of events) {
    const key = e.date.slice(0, 7)
    const month = byMonth.get(key) ?? new Map<string, Listed[]>()
    byMonth.set(key, month)
    month.set(e.date, [...(month.get(e.date) ?? []), e])
  }
  return [...byMonth].map(([month, days]) => ({
    month,
    days: [...days].map(([date, events]) => ({ date, events, major: events.some(major) })),
  }))
}

const route = useRoute()
const router = useRouter()
/** Which events: the official ones (the default), the online ones, or both, two chips on and off (one always on), kept in
 * the URL (`?cat=online`, `?cat=both`). */
type Category = 'official' | 'online' | 'both'
/** Changes the URL's query, one change after another, each over the query the one before left: two in one go (a
 * filter picked, and the text it was found by cleared) would each start from the same query, the second undoing the
 * first. */
let queryWrites = Promise.resolve()
function patchQuery(patch: Record<string, LocationQueryValue | LocationQueryValue[] | undefined>) {
  queryWrites = queryWrites
    .then(() => router.replace({ query: { ...router.currentRoute.value.query, ...patch } }))
    .then(
      () => undefined,
      () => undefined,
    )
}
const category = computed<Category>(() =>
  route.query.cat === 'online' || route.query.cat === 'both' ? route.query.cat : 'official',
)
/** The size picked, put away while the online events are off (the URL then leaving it out) and back as they're on. */
let keptMin: string | undefined
const setCategory = (official: boolean, online: boolean) => {
  const c: Category = official && online ? 'both' : online ? 'online' : 'official'
  if (c === 'official') keptMin = typeof route.query.min === 'string' ? route.query.min : undefined
  const min = c === 'official' ? undefined : (route.query.min ?? keptMin)
  patchQuery({ cat: c === 'official' ? undefined : c, min })
}
const withOfficial = computed({
  get: () => category.value !== 'online',
  set: (on) => setCategory(on, withOnline.value),
})
const withOnline = computed({
  get: () => category.value !== 'official',
  set: (on) => setCategory(withOfficial.value, on),
})
/** The fewest players an online event shown has, 20 by default (the official ones all shown, whatever their size),
 * kept in the URL (`?min=`, `0` any). */
const SIZES = ['0', '20', '50', '100'] as const
type Size = (typeof SIZES)[number]
const minPlayers = computed<Size>({
  get: () => SIZES.find((n) => n === route.query.min) ?? '20',
  set: (n) => patchQuery({ min: n === '20' ? undefined : n }),
})
/** The online events loading, the first time they're asked for (picked, or a search, which looks through them all). */
const onlineLoading = ref(false)
function loadOnline() {
  if (props.upcoming || ONLINE_EVENTS.value.length || onlineLoading.value) return
  onlineLoading.value = true
  void loadOnlineEvents().finally(() => (onlineLoading.value = false))
}
watch(category, (c) => c !== 'official' && loadOnline(), { immediate: true })
/** Every past event of those picked, the latest first. */
const picked = computed((): TournamentEvent[] => {
  const official = category.value !== 'online' ? [...LIVE_EVENTS, ...EVENTS] : []
  const online =
    category.value !== 'official' ? ONLINE_EVENTS.value.filter((e) => e.players >= Number(minPlayers.value)) : []
  return [...official, ...online].sort((a, b) => b.date.localeCompare(a.date))
})

/** A filter kept in the URL, unsaid at its default. */
const queried = (key: string, valid: () => readonly string[], fallback: string) =>
  computed({
    get: () => {
      const v = route.query[key]
      return typeof v === 'string' && valid().includes(v) ? v : fallback
    },
    set: (v: string) => patchQuery({ [key]: v === fallback ? undefined : v }),
  })
// The regulation (`?reg=`), of those the events picked have, the latest started first (by its first event: one played
// on a regulation after the next one started, Regional Las Vegas on M-C, doesn't move it up); then the month
// (`?month=2026-04`), of those the regulation's events have: a month picked that the regulation hasn't is no filter.
const regulations = computed(() => {
  const first = new Map<string, string>()
  // The events are the latest first, so the last seen of each regulation is its first.
  for (const e of picked.value) first.set(e.regulation, e.date)
  return [...first].sort((a, b) => b[1].localeCompare(a[1])).map(([r]) => r)
})
const regulation = queried('reg', () => regulations.value, 'all')
const inRegulation = computed(() =>
  regulation.value === 'all' ? picked.value : picked.value.filter((e) => e.regulation === regulation.value),
)
const monthsOf = computed(() => [...new Set(inRegulation.value.map((e) => e.date.slice(0, 7)))])
const month = queried('month', () => monthsOf.value, 'all')
// The search (`?q=`): the event's name, or an online one's organizer, accents and case aside, through every event,
// whatever the filters (someone typing a name is after that event, whatever its size or category); and a player's
// name, through the events the filters leave, each event found by its players listing them.
const text = ref(typeof route.query.q === 'string' ? route.query.q : '')
watch(text, (q) => patchQuery({ q: q || undefined }))
watch(text, (q) => q.trim() && loadOnline(), { immediate: true })
const searched = (e: TournamentEvent, q: string) =>
  fold(e.name).includes(q) || (e.category === 'online' && fold(e.organizer.name).includes(q))
/** The events past every filter, the latest first. */
const pool = computed(() => inRegulation.value.filter((e) => month.value === 'all' || e.date.startsWith(month.value)))

// What a team had (`FilterSearch`, `?f=`, `?fm=`), as an event's standings are filtered: the events past the filters
// with a team that had it, each listing those teams' players. From each regulation's events' teams in short
// (`loadEntrants`), loaded once something's searched for; an event under way's from its standings.
const urlFilters = useUrlFilters(() => TEAM_KINDS, true)
const filters = computed<TermFilters>({
  get: () => urlFilters.value,
  set: (f) => patchQuery(formatTermFilters(f)),
})
/** The filters with the option highlighted added, as the search has them (`FilterSearch`'s `preview`); the timeline
 * follows them once the highlight rests a moment (`PREVIEW_DWELL`), so going through the options with the keys doesn't
 * draw it again at each, and at once as it goes. */
const highlighted = shallowRef<TermFilters | null>(null)
const preview = shallowRef<TermFilters | null>(null)
const PREVIEW_DWELL = 150
let dwelling: ReturnType<typeof setTimeout> | undefined
watch(highlighted, (f) => {
  clearTimeout(dwelling)
  if (!f) preview.value = null
  else dwelling = setTimeout(() => (preview.value = f), PREVIEW_DWELL)
})
onBeforeUnmount(() => clearTimeout(dwelling))
/** Every event's teams loaded so far, indexed (`TeamIndex`); `indexed` counting its additions, for what reads it to
 * follow. */
const index = new TeamIndex()
const indexed = ref(0)
/** How many loads are still on their way. */
const searching = ref(0)
const asked = new Set<string>()
const needsEntrants = computed(() => !!text.value.trim() || filters.value.groups.length > 0 || !!preview.value)
function ask(key: string, load: () => Promise<unknown>) {
  if (asked.has(key)) return
  asked.add(key)
  searching.value++
  void load()
    .then(() => indexed.value++)
    .finally(() => searching.value--)
}
watch(
  [needsEntrants, pool],
  ([need, events]) => {
    if (!need) return
    for (const e of events)
      if (e.live) ask(`live:${e.id}`, () => liveEntrants(e.id).then((all) => index.add(e.id, all)))
      else
        ask(`${e.category}:${e.regulation}`, () => loadEntrants(e.regulation, e.category).then((f) => index.addFile(f)))
  },
  { immediate: true },
)
/** The events past every filter, by ID. */
const inPool = computed(() => new Set(pool.value.map((e) => e.id)))
/** The events found by the text and the filters, each with its players found, the latest first; null with neither. The
 * text finds any event by its name (its players then those the filters find alone), and those past the filters by a
 * player's name. */
function findEvents(f: TermFilters, q: string) {
  if (!q && !f.groups.length) return null
  void indexed.value
  const filtered = f.groups.length > 0
  const byName = (e: TournamentEvent) => !!q && searched(e, q)
  const out: { e: TournamentEvent; players: readonly Entrant[] }[] = []
  if (!filtered) {
    // By name, any event; by a player's, those past the filters.
    const players = index.passing(f, inPool.value, q)
    for (const e of [...LIVE_EVENTS, ...EVENTS, ...ONLINE_EVENTS.value]) {
      if (byName(e)) out.push({ e, players: [] })
      else {
        const ns = players.get(e.id)
        if (ns) out.push({ e, players: ns.map((n) => index.teams[n]!) })
      }
    }
  } else {
    const teams = index.passing(f, inPool.value)
    for (const e of pool.value) {
      const ns = teams.get(e.id)
      if (!ns) continue
      const rows = byName(e) || !q ? ns : ns.filter((n) => index.named(n, q))
      if (rows.length) out.push({ e, players: rows.map((n) => index.teams[n]!) })
    }
  }
  return out.sort((a, b) => b.e.date.localeCompare(a.e.date))
}
/** The search as it is: the filters, with the term highlighted added while the options are open (`preview`, the text
 * then the term's, not a player's), and the text. */
const wanted = computed(() => {
  void indexed.value
  return { f: preview.value ?? filters.value, q: preview.value ? '' : fold(text.value.trim()) }
})
// The search the timeline's drawn from (`applied`): the one wanted, once the teams it needs are in and a frame has
// drawn the timeline as stale (`busy`), so it says it's on its way while the next is worked out and drawn, rather than
// the page freezing on the last. Until the first teams are in, skeletons (`skeleton`).
const applied = shallowRef(wanted.value)
const busy = ref(false)
let applying = 0
function apply() {
  const token = ++applying
  busy.value = true
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (token !== applying || searching.value) return
      applied.value = wanted.value
      busy.value = false
    }),
  )
}
watch([wanted, searching], apply)
/** While the teams a search needs load with none to show yet, placeholders of the timeline's cards. */
const skeleton = computed(() => busy.value && searching.value > 0 && !indexed.value)
/** What's found, by the search applied. */
const results = computed(() => findEvents(applied.value.f, applied.value.q))
/** Each event found's players, by ID. */
const playersOf = computed(() => new Map((results.value ?? []).map(({ e, players }) => [e.id, players])))
/** The events shown: those found, else those past every filter, the latest first. */
const found = computed(() => results.value?.map(({ e }) => e) ?? pool.value)
const filtering = computed(
  () => !!text.value.trim() || filters.value.groups.length > 0 || regulation.value !== 'all' || month.value !== 'all',
)
/** How many events past the filters a team filter would leave, for its option. */
const teamCount = (f: TermFilters) => (void indexed.value, index.eventsPassing(f, inPool.value))
/** How many events the text finds, with the filters: what's shown, unless a term's previewed. */
const nameCount = computed(() => {
  const q = fold(text.value.trim())
  if (!q) return 0
  return preview.value ? (findEvents(filters.value, q)?.length ?? 0) : (results.value?.length ?? 0)
})
/** What a Pokémon's sets run in the events past the filters, to narrow its filter to a build by. */
const detailsOf = (pid: PokemonId) => (void indexed.value, index.detailsOf(pid, inPool.value))

/** The Pokémon filtered by, whose sets are marked on the teams found (the rest of each team faded). */
const monFilters = computed(() => positiveFilters(filters.value).filter((f) => f.kind === 'pokemon'))
const marked = (slot: Entrant['team'][number]) => monFilters.value.some((f) => isBuild(slot, f))
/** How many of an event's players found show on its card; the rest in its standings, filtered alike. */
const LISTED = 3
/** An event's standings, filtered as the timeline is. */
const standingsOf = (e: TournamentEvent) => ({
  name: 'tournament',
  params: { id: e.id },
  query: filters.value.groups.length ? formatTermFilters(filters.value) : {},
})

/** How many events show at first, and more on each asking: online, there are thousands; fewer of those a search
 * finds, each with its players found under it. Back to the first as the filters change. */
const STEP = 100
const FOUND_STEP = 30
const step = computed(() => (results.value ? FOUND_STEP : STEP))
const shown = ref(step.value)
watch([category, minPlayers, regulation, month, text, filters], () => (shown.value = step.value))
const more = computed(() => Math.min(step.value, found.value.length - shown.value))

// The events by date, cut into each regulation's runs.
// A past event under the regulation in force on its date (one run on another, a badge on its card says which, `ranOther`);
// one to come, under the one it's announced for.
const timelineRegulation = (e: Listed) => (past(e) ? (regulationOn(e.date) ?? e.regulation) : e.regulation)
/** The regulation a past event ran, when it isn't the one in force on its date: Regional Las Vegas 2026 on M-C, after
 * M-D started. */
const ranOther = (e: Listed) => (past(e) && e.regulation !== timelineRegulation(e) ? e.regulation : undefined)
const runs = computed(() => {
  const out: { regulation: string | undefined; events: Listed[] }[] = []
  const events: Listed[] = props.upcoming ? [...UPCOMING] : found.value.slice(0, shown.value)
  for (const e of events) {
    const last = out.at(-1)
    const regulation = timelineRegulation(e)
    if (last && last.regulation === regulation) last.events.push(e)
    else out.push({ regulation, events: [e] })
  }
  return out.map(({ regulation, events }, i) => ({
    key: `${regulation ?? '?'}-${i}`,
    regulation,
    months: months(events),
    meta: regulation ? regulationSnapshot(regulation)?.id : undefined,
  }))
})

/** How long after its start an event's winner stays hidden: the last week's events. */
const SPOILER_DAYS = 7
const DAY = 24 * 60 * 60 * 1000
const recent = (e: Listed) => Date.now() - Date.parse(`${e.date}T00:00:00Z`) < SPOILER_DAYS * DAY

/** The recent events whose winner the reader revealed, by ID, remembered (those no longer recent dropped). */
const KEY = 'sproutvgc.tournaments.revealed'
function readRevealed(): string[] {
  try {
    const ids: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}
// One not known yet may be an online event, not loaded yet: kept.
const revealed = ref(
  new Set(
    readRevealed().filter((id) => {
      const e = eventOf(id)
      return !e || recent(e)
    }),
  ),
)
/** Whether an event's winner is hidden: an official one's, recent, and not revealed (the other events' never). */
const hidden = (e: TournamentEvent) => e.category === 'official' && recent(e) && !revealed.value.has(e.id)
function reveal(e: TournamentEvent) {
  revealed.value = new Set([...revealed.value, e.id])
  try {
    localStorage.setItem(KEY, JSON.stringify([...revealed.value]))
  } catch {
    // Revealed for this visit alone.
  }
}

/** The dates' formats, made once per language: making one each time is most of drawing the timeline's dates. */
const formats = computed(() => {
  const of = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat(locale.value, { ...options, timeZone: 'UTC' })
  return {
    month: of({ month: 'long', year: 'numeric' }),
    weekday: of({ weekday: 'short' }),
    day: of({ day: 'numeric' }),
  }
})
const utc = (date: string) => new Date(`${date}T00:00:00Z`)
const monthName = (month: string) => formats.value.month.format(utc(`${month}-01`))
const weekday = (date: string) => formats.value.weekday.format(utc(date))
const dayOf = (date: string) => formats.value.day.format(utc(date))
const count = (n: number) => n.toLocaleString(locale.value)
</script>

<template>
  <div>
    <div class="panel heading">
      <!-- Beside the heading, the tournaments starred on the Events tab, the players on the Players tab. -->
      <div class="title">
        <h1>{{ t(upcoming ? 'title.upcomingTournaments' : 'title.tournaments') }}</h1>
        <FavoritesMenu v-if="!upcoming && !pokemon" in-panel :page="players ? 'tournamentPlayers' : 'tournaments'" />
      </div>
      <nav v-if="!upcoming" class="shortcuts">
        <AppLink :to="{ name: 'teams', query: { cat: category } }">{{ t('tournaments.toTeams') }} ›</AppLink>
      </nav>
    </div>
    <TournamentPokemon v-if="pokemon" :tabs />
    <section v-else-if="players" class="panel banded">
      <BandTabs :label="t('tournaments.pages')" current="players" :tabs />
      <TournamentPlayersList />
    </section>
    <p v-else-if="!runs.length && upcoming" class="panel muted">
      {{ t('tournaments.noneUpcoming') }}
    </p>
    <SideLayout v-else side-first>
      <section class="panel" :class="{ banded: !upcoming }">
        <BandTabs v-if="!upcoming" :label="t('tournaments.pages')" current="events" :tabs />
        <template v-if="!upcoming">
          <!-- Which events, and online how big; then the regulation and month, each all of them until one's picked. -->
          <div class="filters">
            <!-- The search, leading the row: events by name, players by theirs, and teams by what they had, its chips
               under the row; the controls of which events at the row's end. -->
            <FilterSearch
              v-model:text="text"
              v-model:filters="filters"
              v-model:preview="highlighted"
              compact
              floating
              :subject="t('filter.subject.tournaments')"
              :match="['name', 'player']"
              :name-count="nameCount"
              :kinds="TEAM_KINDS"
              :count="teamCount"
              :details="detailsOf"
              meta
            />
            <!-- Which events and when: at the row's end, or a row of their own under the search where they don't fit beside it. -->
            <div class="controls">
              <span class="cats">
                <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" :disabled="!withOnline" />
                <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" :disabled="!withOfficial" />
                <select
                  v-if="withOnline"
                  v-model="minPlayers"
                  class="search compact"
                  :aria-label="t('tournaments.minPlayers')"
                >
                  <option v-for="n in SIZES" :key="n" :value="n">
                    {{ n === '0' ? t('tournaments.anySizeOnline') : t('tournaments.minPlayersOnline', { n }) }}
                  </option>
                </select>
              </span>
              <span v-if="!onlineLoading" class="pickers">
                <select
                  v-model="regulation"
                  class="search compact"
                  :class="{ picked: regulation !== 'all' }"
                  :aria-label="t('players.regulation')"
                >
                  <option value="all">{{ t('tournaments.allRegulations') }}</option>
                  <option v-for="r in regulations" :key="r" :value="r">{{ t('meta.regulation', { reg: r }) }}</option>
                </select>
                <select
                  v-model="month"
                  class="search compact"
                  :class="{ picked: month !== 'all' }"
                  :aria-label="t('tournaments.month')"
                >
                  <option value="all">{{ t('tournaments.allMonths') }}</option>
                  <option v-for="m in monthsOf" :key="m" :value="m">{{ monthName(m) }}</option>
                </select>
              </span>
            </div>
          </div>
        </template>
        <p v-if="onlineLoading" class="muted">{{ t('tournaments.loading') }}</p>
        <!-- The teams a search needs on their way, with none to show yet: placeholders of the timeline's cards. -->
        <ol v-else-if="skeleton" class="timeline skeleton" aria-hidden="true">
          <li class="run">
            <span class="bone regulation-bone" />
            <ol class="months">
              <li class="month">
                <span class="bone month-bone" />
                <ol class="days">
                  <li v-for="i in 4" :key="i" class="day">
                    <span class="mark" />
                    <span class="when"><span class="bone date-bone" /></span>
                    <div class="events">
                      <div class="event">
                        <span class="what"><span class="bone name-bone" /><span class="bone line-bone" /></span>
                        <span class="bone team-bone" />
                      </div>
                    </div>
                  </li>
                </ol>
              </li>
            </ol>
          </li>
        </ol>
        <p v-else-if="!runs.length && !busy" class="muted">
          {{
            t(
              filtering
                ? 'tournaments.noneFound'
                : category === 'official'
                  ? 'tournaments.none'
                  : 'tournaments.noneOnline',
            )
          }}
        </p>
        <ol v-if="!skeleton" class="timeline meta-swap" :class="{ 'meta-stale': busy }">
          <li v-for="r in runs" :key="r.key" class="run">
            <div class="regulation">
              <h2 class="regulation-name">
                {{ r.regulation ? t('meta.regulation', { reg: r.regulation }) : t('tournaments.regulationTba') }}
              </h2>
              <AppLink v-if="r.meta" :to="{ name: 'rankings', query: { meta: r.meta } }" class="to-meta"
                >{{ t('tournaments.toMeta') }} ›</AppLink
              >
            </div>
            <ol class="months">
              <li v-for="m in r.months" :key="m.month" class="month">
                <h3 class="month-name">{{ monthName(m.month) }}</h3>
                <ol class="days">
                  <li v-for="d in m.days" :key="d.date" class="day" :class="{ major: d.major }">
                    <span class="mark" aria-hidden="true" />
                    <time class="when" :datetime="d.date">
                      <span class="weekday muted">{{ weekday(d.date) }}</span>
                      <span class="date">{{ dayOf(d.date) }}</span>
                    </time>
                    <ul class="events">
                      <li
                        v-for="e in d.events"
                        :key="e.n"
                        :class="{ 'with-found': past(e) && playersOf.get(e.id)?.length }"
                      >
                        <!-- An event to come: its official page, else Limitless VGC's, in a new tab. -->
                        <a
                          v-if="!past(e)"
                          :href="e.info ?? e.url"
                          target="_blank"
                          rel="noopener"
                          class="event"
                          :class="{ major: major(e) }"
                        >
                          <span class="what">
                            <span class="name">{{ e.name }}</span>
                            <span class="muted small"
                              ><template v-if="e.type">{{ t(`tournaments.type.${e.type}`) }} · </template
                              ><CountryFlag :code="e.country"
                            /></span>
                          </span>
                          <span class="small out">{{
                            e.info ? t('tournaments.officialPage') : t('tournaments.onLimitless')
                          }}</span>
                        </a>
                        <AppLink v-else :to="standingsOf(e)" class="event" :class="{ major: major(e) }">
                          <span class="what">
                            <span class="title"
                              ><span class="name">{{ e.name }}</span
                              ><span v-if="ranOther(e)" class="reg-tag">{{
                                t('meta.regulation', { reg: ranOther(e)! })
                              }}</span></span
                            >
                            <span v-if="e.category === 'official'" class="muted small"
                              >{{ t(`tournaments.type.${e.type}`) }} · <CountryFlag :code="e.country" /> ·
                              {{ t('tournaments.players', { n: count(e.players) }) }}</span
                            >
                            <span v-else class="muted small"
                              ><template v-if="e.organizer.name">{{ e.organizer.name }} · </template
                              >{{ t('tournaments.players', { n: count(e.players) }) }}</span
                            >
                            <LiveTag
                              v-if="e.live"
                              :live="e.live"
                              :teams-in="e.teams >= e.players"
                              short
                              class="small"
                            />
                          </span>
                          <!-- Under way, who leads it for now. -->
                          <span v-if="e.live?.leader" class="winner">
                            <span v-if="e.live.leader.team.length" class="team">
                              <PokemonIcon v-for="(p, i) in e.live.leader.team" :id="p" :key="i" />
                            </span>
                            <span class="small"
                              ><span class="muted">{{ t('tournaments.leader') }}</span> {{ e.live.leader.player }}
                              <span class="muted num">{{ e.live.leader.wins }}–{{ e.live.leader.losses }}</span></span
                            >
                          </span>
                          <!-- A recent event's winner blurred, a tap on it revealing it rather than following the card. -->
                          <span
                            v-else-if="e.winner && hidden(e)"
                            class="winner hidden"
                            role="button"
                            tabindex="0"
                            :aria-label="t('tournaments.revealWinner')"
                            @click.prevent.stop="reveal(e)"
                            @keydown.enter.prevent.stop="reveal(e)"
                            @keydown.space.prevent.stop="reveal(e)"
                          >
                            <span class="blurred" aria-hidden="true">
                              <span class="team"><PokemonIcon v-for="(p, i) in e.winner.team" :id="p" :key="i" /></span>
                              <span class="small"
                                ><span class="muted">{{ t('tournaments.winner') }}</span> {{ e.winner.player }}</span
                              >
                            </span>
                            <span class="reveal small"
                              ><Eye :size="14" aria-hidden="true" />{{ t('tournaments.reveal') }}</span
                            >
                          </span>
                          <span v-else-if="e.winner" class="winner">
                            <span class="team" :aria-label="t('tournaments.winnerTeam', { player: e.winner.player })">
                              <PokemonIcon v-for="(p, i) in e.winner.team" :id="p" :key="i" />
                            </span>
                            <span class="small"
                              ><span class="muted">{{ t('tournaments.winner') }}</span> {{ e.winner.player }}</span
                            >
                          </span>
                        </AppLink>
                        <!-- Its players found, under the card: placing, name, record and six, the sets filtered by
                           marked; the rest in its standings, filtered alike. -->
                        <div v-if="past(e) && playersOf.get(e.id)?.length" class="found">
                          <AppLink
                            v-for="s in playersOf.get(e.id)!.slice(0, LISTED)"
                            :key="s.placing"
                            :to="{ name: 'tournamentPlayer', params: { id: e.id, placing: String(s.placing) } }"
                            class="found-row"
                          >
                            <span class="placing num" :class="medalOf(s.placing, !e.live || e.live.completed)"
                              >#{{ s.placing }}</span
                            >
                            <span class="found-player">{{ s.player }}</span>
                            <span class="muted num small">{{ s.wins }}–{{ s.losses }}</span>
                            <span class="team found-team">
                              <PokemonIcon
                                v-for="(slot, i) in s.team"
                                :id="slot[0]"
                                :key="i"
                                :class="{ faded: monFilters.length && !marked(slot) }"
                              />
                            </span>
                          </AppLink>
                          <AppLink
                            v-if="playersOf.get(e.id)!.length > LISTED"
                            :to="standingsOf(e)"
                            class="found-all small"
                            >{{ t('tournaments.foundTeams', { n: count(playersOf.get(e.id)!.length) }) }} ·
                            {{ t('tournaments.allFound', { n: count(playersOf.get(e.id)!.length) }) }}</AppLink
                          >
                        </div>
                      </li>
                    </ul>
                  </li>
                </ol>
              </li>
            </ol>
          </li>
        </ol>
        <!-- How many, at the list's end, and more of them. -->
        <div v-if="!upcoming && !onlineLoading && found.length" class="list-foot">
          <p class="muted small count">{{ t('tournaments.count', { n: count(found.length) }) }}</p>
          <button v-if="more > 0" type="button" class="more" @click="shown += step">
            <ChevronDown :size="14" aria-hidden="true" />{{
              t('tournaments.more', { n: count(more), left: count(found.length - shown) })
            }}
          </button>
        </div>
      </section>
      <template v-if="!upcoming" #side>
        <TournamentsSummary :category :min-players />
      </template>
    </SideLayout>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
/* Which events and online how big, then the regulation and month, over the timeline. */
.filters {
  /* One row: the search at the start and the controls at the end; the chips a line of their own under it. The search
     gives way first, down to a narrower box; on phones, the controls a row of their own under it. */
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 12px;
}
.controls,
.cats,
.pickers {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.controls {
  flex-wrap: nowrap;
  gap: 8px 16px;
  margin-left: auto;
}
@media (max-width: 720px) {
  .controls {
    flex-wrap: wrap;
    margin-left: 0;
  }
}
/* Under the timeline: how many, and the way to more of them. */
.list-foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 12px;
  margin-top: 12px;
}
.list-foot .more {
  margin-top: 0;
}
.count {
  margin: 0;
}
/* The chips a little harder than the site's tactile controls, as the drop-downs beside them; rising further on hover. */
:root:root .filters :deep(.check-chip.tactile) {
  box-shadow: var(--hard-sm);
}
:root:root .filters :deep(.check-chip.tactile:hover:not(:disabled)) {
  box-shadow: 3px 3px 0 var(--ink);
}
:root:root .filters :deep(.check-chip.tactile:active:not(:disabled)) {
  box-shadow: none;
}
/* As tall as the chips beside it, outlined as they are (no field's margin under it); in the accent once picked. */
.compact.search {
  width: auto;
  margin: 0;
  padding: 3px 4px;
  line-height: 1.1;
  font-size: 0.875em;
  border-width: 1px;
  box-shadow: var(--hard-sm);
}
.compact.picked {
  color: var(--accent);
  border-color: var(--accent);
}
/* More of the list, as the Players tab's. */
.more {
  display: flex;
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
  box-shadow: none;
  cursor: pointer;
}
.more:hover {
  color: var(--text);
  background: var(--hover);
}
/* Each regulation's run starts at a divider across the line: its name, a rule, and the way to its meta. */
.regulation {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 8px;
  padding: 4px 0;
  background: var(--panel);
}
.regulation::after {
  content: '';
  order: 1;
  flex: 1;
  height: 0;
  border-top: 2px dashed var(--border);
}
.run + .run .regulation {
  margin-top: 20px;
}
.regulation-name {
  margin: 0;
  font-size: 1em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.regulation .to-meta {
  order: 2;
}
.heading {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 4px 16px;
}
.heading h1 {
  margin: 0;
}
.heading .title {
  display: flex;
  align-items: center;
  gap: 10px;
}
.shortcuts {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  font-weight: bold;
}
.out {
  font-weight: bold;
  white-space: nowrap;
}
.to-meta {
  color: inherit;
  font-weight: bold;
  white-space: nowrap;
}
.timeline,
.months,
.days,
.events {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* The line, down the rail at the left, through every month. */
.timeline {
  --rail: 28px;
  position: relative;
  padding: 4px 0;
}
.timeline::before {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: calc(var(--rail) / 2 - 1.5px);
  width: 3px;
  background: var(--ink);
}
/* Each month a tag on the line. */
.month + .month {
  margin-top: 12px;
}
.month-name {
  position: relative;
  display: inline-block;
  margin: 0 0 4px;
  padding: 2px 8px;
  font-size: 0.875em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
}
/* A day: its mark on the line, its date, and its events, a card each. */
.day {
  display: grid;
  grid-template-columns: var(--rail) 2.5em minmax(0, 1fr);
  align-items: start;
  gap: 0 8px;
  padding: 6px 0;
}
.mark {
  position: relative;
  justify-self: center;
  width: 14px;
  height: 14px;
  margin-top: 15px;
  background: var(--panel);
  border: 3px solid var(--ink);
}
.day.major .mark {
  width: 20px;
  height: 20px;
  margin-top: 12px;
  background: var(--accent);
  transform: rotate(45deg);
}
.when {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  padding-top: 6px;
  line-height: 1.1;
}
.weekday {
  font-size: 0.75em;
  text-transform: uppercase;
}
.date {
  font-size: 1.25em;
  font-weight: bold;
}
.events {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
/* An event, a card: its name with what it is under it, and who won with what, their six on one line. */
.event {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: center;
  gap: 4px 16px;
  padding: 8px 10px;
  color: inherit;
  text-decoration: none;
  background: var(--panel);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
}
/* A major event's stripe inside its outline, square at its ends (a border of another color would meet the outline at
   a slant). */
.event.major {
  padding-left: 16px;
  box-shadow:
    inset 6px 0 0 var(--accent),
    var(--hard-sm);
}
.event:hover {
  background: var(--hover);
}
.what {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.name {
  font-weight: bold;
  color: var(--link);
}
/* The name, and a badge after it when the event ran another regulation than the one in force on its date. */
.title {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
}
/* Small capitals in a 1px box, muted. */
.reg-tag {
  flex: none;
  padding: 0 4px;
  font-size: 0.75em;
  font-weight: bold;
  line-height: 1.5;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  white-space: nowrap;
  color: var(--muted);
  border: 1px solid currentColor;
}
.winner {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.team {
  display: flex;
}
/* A recent event's winner: blurred past reading, its label to reveal it over the middle. */
.winner.hidden {
  position: relative;
  cursor: pointer;
}
.blurred {
  display: flex;
  flex-direction: column;
  gap: 2px;
  filter: blur(7px);
  user-select: none;
}
.reveal {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  font-weight: bold;
  white-space: nowrap;
}
.winner.hidden:hover .reveal,
.winner.hidden:focus-visible .reveal {
  text-decoration: underline;
}
/* An event's players found, under its card, as one with it: its outline carried on round them. */
.found {
  display: flex;
  flex-direction: column;
  padding: 4px 10px 6px;
  background: var(--panel);
  border: 2px solid var(--ink);
  border-top: 1px dashed var(--border);
  box-shadow: var(--hard-sm);
}
.with-found .event {
  border-bottom: none;
}
.found-row {
  display: grid;
  grid-template-columns: 3em minmax(0, 1fr) auto auto;
  align-items: center;
  gap: 2px 10px;
  padding: 2px 4px;
  margin: 0 -4px;
  color: inherit;
  text-decoration: none;
}
.found-row:hover {
  background: var(--hover);
}
.found-player {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-weight: bold;
}
.placing {
  justify-self: start;
}
.found-team .faded {
  opacity: 0.35;
}
.found-all {
  align-self: flex-start;
  margin-top: 2px;
  font-weight: bold;
}
/* The timeline's placeholders while a search's teams load: bars where the cards' text would be, pulsing as the site's
   skeletons do. */
.bone {
  display: block;
  height: 0.8em;
  background: var(--border);
  border-radius: 2px;
  opacity: 0.6;
  animation: bone-pulse 1.2s ease-in-out infinite alternate;
}
@keyframes bone-pulse {
  to {
    opacity: 0.25;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bone {
    animation: none;
  }
}
.skeleton .regulation-bone {
  width: 8em;
  height: 1em;
  margin: 4px 0 12px;
}
.skeleton .month-bone {
  width: 7em;
  height: 1em;
  margin: 0 0 8px var(--rail);
}
.skeleton .date-bone {
  width: 1.5em;
  height: 1.4em;
}
.skeleton .event {
  pointer-events: none;
}
.skeleton .what {
  gap: 8px;
}
.skeleton .name-bone {
  width: 12em;
  max-width: 100%;
}
.skeleton .line-bone {
  width: 8em;
  height: 0.6em;
}
.skeleton .team-bone {
  width: 12em;
  height: 1.6em;
}
/* Narrower: who won under the event's name, its team first. */
@media (max-width: 720px) {
  .event {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* Narrower still: the date over the cards, beside its mark. */
@media (max-width: 480px) {
  .timeline {
    --rail: 22px;
  }
  .day {
    grid-template-columns: var(--rail) minmax(0, 1fr);
  }
  .when {
    flex-direction: row;
    align-items: baseline;
    gap: 6px;
    padding: 0 0 6px;
  }
  .mark {
    margin-top: 4px;
  }
  .day.major .mark {
    margin-top: 2px;
  }
  .events {
    grid-column: 2;
  }
  /* A player found: placing, name and record on a line, the six under them from the row's left, under the placing,
     so they have the whole row and never run past the card. */
  .found-row {
    grid-template-columns: 3em minmax(0, 1fr) auto;
  }
  .found-team {
    grid-column: 1 / -1;
    min-width: 0;
  }
}
</style>
