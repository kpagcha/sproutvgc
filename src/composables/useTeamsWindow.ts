import { computed, ref, shallowRef, watch } from 'vue'
import { useRouter, type LocationQuery } from 'vue-router'
import { locale, t } from '@/i18n'
import { latestFirst } from '@/data/regulationDates'
import { DEFAULT_CATEGORIES, eventsIn, LATEST_REGULATION, loadTeams, type TeamEntry } from '@/data/teams'
import { loadOnlineEvents, ONLINE_EVENTS, type TournamentCategory, type TournamentEvent } from '@/data/tournaments'
import {
  DEFAULT_MIN,
  eventsOfWindow,
  formatCategories,
  impliedCategories,
  formatWindow,
  INCLUDED_KEYS,
  isDefaultWindow,
  lastIncluded,
  parseCategories,
  parseMinPlayers,
  parseWho,
  parseWindow,
  regulationOf,
  saveIncluded,
  type IncludedQuery,
  type MinPlayers,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import { useActiveQuery } from '@/composables/useActiveQuery'

/** A window in a few words: "Regulation M-D", "Last 4 weeks"… (`events`, the latest first, to name the latest
 * regulation and an event by). */
export function windowLabel(w: TeamWindow, events: readonly TournamentEvent[]): string {
  switch (w.kind) {
    case 'recent': {
      const weeks = Math.round(w.days / 7)
      return weeks === 1 ? t('teams.window.recentWeek') : t('teams.window.recentShort', { n: weeks })
    }
    case 'regulation':
      return t('teams.window.regShort', { reg: regulationOf(w, events) || (LATEST_REGULATION ?? '') })
    case 'since':
      return t('teams.window.sinceShort', { name: events.find((e) => e.id === w.event)?.name ?? w.event })
    case 'events':
      return t('teams.window.eventsShort', { n: w.events.length })
    case 'dates':
      return t('teams.window.datesShort', { from: w.from, to: w.to })
  }
}

// Which teams count, for every page of the tournaments (their Events, Pokémon and Players tabs, the Teams page, a
// Pokémon's and a build's pages there): the window of events, their category, the online ones' size and whose teams
// (`teamWindow.ts`), kept in the URL (`?w=`, `?cat=`, `?min=`, `?who=`) and remembered as last left
// (`sproutvgc.teams.included`), a page opened with none of them in its URL putting them back, so going from one page to
// another keeps the same choice; and the teams themselves, loaded a regulation and category at a time, with those of
// any other events asked for (`extra`: the events a window is set against), unless the page needs none (`teams: false`).
// `restore: false`, for a page that only reads the choice (the upcoming events, the tournaments' page as they are).
// `defaultMin`, the online events' size when the URL says none, for a page with its own (the timeline, `LIST_MIN`);
// `countedPool` and `countedEvents` are the events at the other pages' default, for what such a page adds up.
// `legacy`, for a page whose older links named its events otherwise (a build's, `?reg=`): the URL's keys in this
// shape, put in its place, before the last left would be put back.
export function useTeamsWindow(
  extra?: () => readonly TournamentEvent[],
  legacy?: (q: LocationQuery) => Record<string, string | undefined> | null,
  {
    teams = true,
    restore = true,
    defaultMin = DEFAULT_MIN,
  }: { teams?: boolean; restore?: boolean; defaultMin?: MinPlayers } = {},
) {
  const query = useActiveQuery()
  const router = useRouter()
  const setQuery = (q: Record<string, string | undefined>) => void router.replace({ query: { ...query.value, ...q } })

  const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const old = restore ? legacy?.(query.value) : null
  if (old) setQuery(old)
  else if (restore && INCLUDED_KEYS.every((k) => query.value[k] == null)) {
    const last = lastIncluded()
    if (Object.keys(last).length) setQuery(last)
  }
  function setIncluded(q: IncludedQuery) {
    const current = Object.fromEntries(INCLUDED_KEYS.map((k) => [k, str(query.value[k])])) as IncludedQuery
    saveIncluded({ ...current, ...q })
    setQuery(q)
  }
  /** Everything back to its default, in one change. */
  const resetIncluded = () => setIncluded({ w: undefined, cat: undefined, who: undefined, min: undefined })

  const window = computed<TeamWindow>({
    get: () => parseWindow(query.value.w),
    // The categories as they are, said or not as the new window implies them.
    set: (w) =>
      setIncluded({
        w: formatWindow(w),
        cat: formatCategories(categories.value, impliedCategories(w, DEFAULT_CATEGORIES)),
      }),
  })
  const categories = computed<TournamentCategory[]>({
    get: () => parseCategories(query.value.cat, impliedCategories(window.value, DEFAULT_CATEGORIES)),
    set: (c) => setIncluded({ cat: formatCategories(c, impliedCategories(window.value, DEFAULT_CATEGORIES)) }),
  })
  const minPlayers = computed<MinPlayers>({
    get: () => parseMinPlayers(query.value.min, defaultMin),
    set: (n) => setIncluded({ min: n === defaultMin ? undefined : n }),
  })
  const who = computed<TeamsWho>({
    get: () => parseWho(query.value.who),
    set: (w) => setIncluded({ who: w === 'all' ? undefined : w }),
  })

  // The online events, once they're asked for. Until they're in, no events at all rather than the official ones alone,
  // whose latest regulation may be another; should they fail to load, the official ones.
  const listed = ref(ONLINE_EVENTS.value.length > 0)
  const listing = computed(() => categories.value.includes('online') && !listed.value)
  watch(
    categories,
    (c) => {
      if (c.includes('online') && !listed.value)
        void loadOnlineEvents()
          .catch(() => undefined)
          .then(() => (listed.value = true))
    },
    { immediate: true },
  )
  const poolOf = (min: MinPlayers) =>
    listing.value ? [] : eventsIn(categories.value).filter((e) => e.category !== 'online' || e.players >= Number(min))
  const pool = computed(() => poolOf(minPlayers.value))
  const shownEvents = computed(() => eventsOfWindow(window.value, pool.value))
  const countedPool = computed(() => poolOf(parseMinPlayers(query.value.min)))
  const countedEvents = computed(() => eventsOfWindow(window.value, countedPool.value))

  // The teams of the regulations the window's events are of, loaded as they're needed.
  const loaded = shallowRef(new Map<string, TeamEntry[]>())
  const keysOf = (events: readonly TournamentEvent[]) => [
    ...new Set(events.map((e) => `${e.category}:${e.regulation}`)),
  ]
  const needed = computed(() => (teams ? keysOf([...shownEvents.value, ...(extra?.() ?? [])]) : []))
  const loading = computed(() => listing.value || keysOf(shownEvents.value).some((k) => !loaded.value.has(k)))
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

  /** The teams of some events that count (whose teams), those loaded. */
  function teamsOf(events: readonly TournamentEvent[]): TeamEntry[] {
    const ids = new Set(events.map((e) => e.id))
    const min = who.value === 'topcut' ? 2 : who.value === 'day2' ? 1 : 0
    return keysOf(events)
      .flatMap((k) => loaded.value.get(k) ?? [])
      .filter((x) => ids.has(x.event.id) && x.stage >= min)
  }
  /** Every team counted: the window's events', whose teams count. */
  const windowTeams = computed(() => teamsOf(shownEvents.value))
  const total = computed(() => windowTeams.value.length)

  /** The window's dates in a line. */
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
  /** The regulations its events are of. */
  const regs = computed(() => latestFirst(shownEvents.value.map((e) => e.regulation)).join(', '))
  /** The window in a few words. */
  const label = computed(() => windowLabel(window.value, pool.value))
  /** Whether what's tucked away (the window, the online events' size, whose teams) is as it is by default: the
   * categories, always in sight, aside. */
  const tuckedDefault = computed(
    () => isDefaultWindow(window.value) && minPlayers.value === defaultMin && who.value === 'all',
  )
  /** The keys of the choice as the URL has them, for links to the other pages to keep it. */
  const kept = computed(() =>
    Object.fromEntries(INCLUDED_KEYS.flatMap((k) => (typeof query.value[k] === 'string' ? [[k, query.value[k]]] : []))),
  )

  return {
    query,
    setQuery,
    setIncluded,
    resetIncluded,
    window,
    categories,
    minPlayers,
    who,
    pool,
    shownEvents,
    countedPool,
    countedEvents,
    loading,
    windowTeams,
    teamsOf,
    total,
    span,
    regs,
    label,
    tuckedDefault,
    kept,
  }
}
