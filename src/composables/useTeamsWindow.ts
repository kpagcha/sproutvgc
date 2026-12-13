import { computed, shallowRef, watch } from 'vue'
import { useRouter, type LocationQuery } from 'vue-router'
import { locale } from '@/i18n'
import { eventsIn, loadTeams, type TeamEntry } from '@/data/teams'
import { loadOnlineEvents, type TournamentCategory, type TournamentEvent } from '@/data/tournaments'
import {
  eventsOfWindow,
  formatCategories,
  formatWindow,
  INCLUDED_KEYS,
  lastIncluded,
  parseCategories,
  parseMinPlayers,
  parseWho,
  parseWindow,
  saveIncluded,
  type IncludedQuery,
  type MinPlayers,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import { useActiveQuery } from '@/composables/useActiveQuery'

// Which teams count, for the pages of the tournaments' teams (`TeamsView`, the tournaments' Pokémon tab): the window of
// events, their category, the online ones' size and whose teams (`teamWindow.ts`), kept in the URL (`?w=`, `?cat=`,
// `?min=`, `?who=`) and remembered as
// last left (`sproutvgc.teams.included`), a page opened with none of them in its URL putting them back, so going from one
// page to the other keeps the same teams; and the teams themselves, loaded a regulation and category at a time, with
// those of any other events asked for (`extra`: the events a window is set against).
// `legacy`, for a page whose older links named its events otherwise (a build's, `?reg=`): the URL's keys in this
// shape, put in its place, before the last left would be put back.
export function useTeamsWindow(
  extra?: () => readonly TournamentEvent[],
  legacy?: (q: LocationQuery) => Record<string, string | undefined> | null,
) {
  const query = useActiveQuery()
  const router = useRouter()
  const setQuery = (q: Record<string, string | undefined>) => void router.replace({ query: { ...query.value, ...q } })

  const str = (v: unknown) => (typeof v === 'string' ? v : undefined)
  const old = legacy?.(query.value)
  if (old) setQuery(old)
  else if (INCLUDED_KEYS.every((k) => query.value[k] == null)) {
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
    set: (w) => setIncluded({ w: formatWindow(w) }),
  })
  const categories = computed<TournamentCategory[]>({
    get: () => parseCategories(query.value.cat),
    set: (c) => setIncluded({ cat: formatCategories(c) }),
  })
  const minPlayers = computed<MinPlayers>({
    get: () => parseMinPlayers(query.value.min),
    set: (n) => setIncluded({ min: n === '20' ? undefined : n }),
  })
  const who = computed<TeamsWho>({
    get: () => parseWho(query.value.who),
    set: (w) => setIncluded({ who: w === 'all' ? undefined : w }),
  })

  // The online events, once they're asked for.
  watch(
    categories,
    (c) => {
      if (c.includes('online')) void loadOnlineEvents()
    },
    { immediate: true },
  )
  const pool = computed(() =>
    eventsIn(categories.value).filter((e) => e.category !== 'online' || e.players >= Number(minPlayers.value)),
  )
  const shownEvents = computed(() => eventsOfWindow(window.value, pool.value))

  // The teams of the regulations the window's events are of, loaded as they're needed.
  const loaded = shallowRef(new Map<string, TeamEntry[]>())
  const keysOf = (events: readonly TournamentEvent[]) => [
    ...new Set(events.map((e) => `${e.category}:${e.regulation}`)),
  ]
  const needed = computed(() => keysOf([...shownEvents.value, ...(extra?.() ?? [])]))
  const loading = computed(() => keysOf(shownEvents.value).some((k) => !loaded.value.has(k)))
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
  const regs = computed(() => [...new Set(shownEvents.value.map((e) => e.regulation))].join(', '))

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
    loading,
    windowTeams,
    teamsOf,
    total,
    span,
    regs,
  }
}
