// Which events the tournaments' pages count (the Events, Pokémon and Players tabs, the Teams page, a Pokémon's and a
// build's pages at the tournaments; `?w=`): by default the latest regulation's (its `regulation` left empty, so it
// follows a new one: the one started last of those with events counted); or the recent ones, the weeks up to that
// regulation's latest event (so the window never comes up empty between events, nor mixes two rosters), a regulation's, those since one event, those picked one by one,
// or those between two dates. Of the categories picked (`?cat=`): official, online or both.

import { latestFirst } from '@/data/regulationDates'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'

export type TeamWindow =
  | { kind: 'recent'; days: number }
  | { kind: 'regulation'; regulation: string }
  | { kind: 'since'; event: string }
  | { kind: 'events'; events: string[] }
  | { kind: 'dates'; from: string; to: string }

/** The recent events' span unless picked, in days. */
export const RECENT_DAYS = 28
/** The spans offered for the recent events, in days. */
export const RECENT_SPANS = [7, 14, 28, 56, 91] as const

/** The latest regulation's events: a regulation window naming none. */
export const DEFAULT_WINDOW: TeamWindow = { kind: 'regulation', regulation: '' }
export const isDefaultWindow = (w: TeamWindow) => w.kind === 'regulation' && !w.regulation
/** The regulation started last, of the events given: not that of the latest event, as one's events can go on after the
 * next one starts. */
const latestIn = (events: readonly TournamentEvent[]) => latestFirst(events.map((e) => e.regulation))[0]
/** The regulation a regulation window takes, of the events given: the latest when it names none. */
export const regulationOf = (w: Extract<TeamWindow, { kind: 'regulation' }>, events: readonly TournamentEvent[]) =>
  w.regulation || latestIn(events) || ''

const DATE = /^\d{4}-\d{2}-\d{2}$/

/** A window from the URL (none for the latest regulation's, `recent`, `recent-56`, `reg-M-C`, `since-<id>`, `events-<id>.<id>`, `dates-<from>~<to>`). */
export function parseWindow(raw: unknown): TeamWindow {
  const s = typeof raw === 'string' ? raw : ''
  const [kind, ...rest] = s.split('-')
  const arg = rest.join('-')
  if (kind === 'recent') {
    const days = Number(arg)
    return { kind: 'recent', days: Number.isInteger(days) && days > 0 ? days : RECENT_DAYS }
  }
  if (kind === 'reg' && arg) return { kind: 'regulation', regulation: arg }
  if (kind === 'since' && arg) return { kind: 'since', event: arg }
  if (kind === 'events' && arg) return { kind: 'events', events: arg.split('.').filter(Boolean) }
  if (kind === 'dates') {
    const [from = '', to = ''] = arg.split('~')
    if (DATE.test(from) && DATE.test(to)) return from <= to ? { kind, from, to } : { kind, from: to, to: from }
  }
  return DEFAULT_WINDOW
}

/** A window for the URL: nothing for the default. */
export function formatWindow(w: TeamWindow): string | undefined {
  switch (w.kind) {
    case 'recent':
      return w.days === RECENT_DAYS ? 'recent' : `recent-${w.days}`
    case 'regulation':
      return w.regulation ? `reg-${w.regulation}` : undefined
    case 'since':
      return `since-${w.event}`
    case 'events':
      return `events-${w.events.join('.')}`
    case 'dates':
      return `dates-${w.from}~${w.to}`
  }
}

const dayOf = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86400000

/** The events a window takes of those given (the latest first), the latest first. */
export function eventsOfWindow(w: TeamWindow, events: readonly TournamentEvent[]): TournamentEvent[] {
  switch (w.kind) {
    case 'recent': {
      const regulation = latestIn(events)
      const own = events.filter((e) => e.regulation === regulation)
      const end = own[0] ? dayOf(own[0].date) : 0
      return own.filter((e) => end - dayOf(e.date) <= w.days)
    }
    case 'regulation': {
      const reg = regulationOf(w, events)
      return events.filter((e) => e.regulation === reg)
    }
    case 'since': {
      const from = events.find((e) => e.id === w.event)
      return from ? events.filter((e) => e.date >= from.date) : []
    }
    case 'events': {
      const ids = new Set(w.events)
      return events.filter((e) => ids.has(e.id))
    }
    case 'dates':
      return events.filter((e) => e.date >= w.from && e.date <= w.to)
  }
}

/** The events a window's Pokémon are set against (the tournaments' Pokémon tab's trends): a window as long before it,
 * up to the latest event before it of its regulation (that of its earliest event), so it's never empty while there's
 * one; for a regulation's first events, or a whole regulation, the regulation before's (its last span, or all of it),
 * named. Those the window takes left out. */
export function windowBefore(
  w: TeamWindow,
  shown: readonly TournamentEvent[],
  events: readonly TournamentEvent[],
): { events: TournamentEvent[]; regulation?: string } {
  const first = shown.at(-1)
  if (!first) return { events: [] }
  const ids = new Set(shown.map((e) => e.id))
  const before = events.filter((e) => e.date < first.date && !ids.has(e.id))
  const span =
    w.kind === 'recent'
      ? w.days
      : w.kind === 'dates'
        ? dayOf(w.to) - dayOf(w.from)
        : Math.max(dayOf(shown[0]!.date) - dayOf(first.date), 7)
  const last = (list: TournamentEvent[]) => {
    const end = list[0] ? dayOf(list[0].date) : 0
    return list.filter((e) => end - dayOf(e.date) <= span)
  }
  const own = before.filter((e) => e.regulation === first.regulation)
  if (own.length && w.kind !== 'regulation') return { events: last(own) }
  const regulation = before.find((e) => e.regulation !== first.regulation)?.regulation
  if (!regulation) return { events: [] }
  const theirs = before.filter((e) => e.regulation === regulation)
  return { events: w.kind === 'regulation' ? theirs : last(theirs), regulation }
}

const categoriesId = (c: readonly TournamentCategory[]) => (c.length === 2 ? 'both' : c[0]!)
/** Whether two choices of categories are the same. */
export const sameCategories = (a: readonly TournamentCategory[], b: readonly TournamentCategory[]) =>
  categoriesId(a) === categoriesId(b)
/** The categories a URL naming none means: official alone, with a window named (`?w=`); with none, the default window's
 * (`fallback`, `DEFAULT_CATEGORIES` in `teams.ts`), which has the online ones too while they're all it has. */
export const impliedCategories = (
  w: TeamWindow,
  fallback: readonly TournamentCategory[],
): readonly TournamentCategory[] => (isDefaultWindow(w) ? fallback : ['official'])
/** The categories from the URL (`?cat=official`, `online`, `both`), `implied` when it names none. */
export const parseCategories = (
  raw: unknown,
  implied: readonly TournamentCategory[] = ['official'],
): TournamentCategory[] =>
  raw === 'online'
    ? ['online']
    : raw === 'both'
      ? ['official', 'online']
      : raw === 'official'
        ? ['official']
        : [...implied]
/** The categories for the URL: nothing for those it implies. */
export const formatCategories = (
  c: readonly TournamentCategory[],
  implied: readonly TournamentCategory[] = ['official'],
) => (sameCategories(c, implied) ? undefined : categoriesId(c))

/** Whose teams count (`?who=`): everyone, those who made Day 2 (official events'), the top cut. */
export type TeamsWho = 'all' | 'day2' | 'topcut'
export const parseWho = (raw: unknown): TeamsWho => (raw === 'day2' || raw === 'topcut' ? raw : 'all')

/** The fewest players an online event counted has (`?min=`): `DEFAULT_MIN` unless said, `LIST_MIN` on the tournaments'
 * timeline, `0` any; the official ones all counted, whatever their size. */
export const MIN_PLAYERS = ['0', '20', '50', '100'] as const
export type MinPlayers = (typeof MIN_PLAYERS)[number]
export const DEFAULT_MIN: MinPlayers = '20'
/** The timeline's own default: it lists the events, so the small ones would crowd it; what's counted takes them. */
export const LIST_MIN: MinPlayers = '50'
export const parseMinPlayers = (raw: unknown, fallback: MinPlayers = DEFAULT_MIN): MinPlayers =>
  MIN_PLAYERS.find((n) => n === raw) ?? fallback

/** The teams included, as the URL has them: the window, the categories, whose teams, the online events' size (each
 * unsaid at its default). */
export type IncludedQuery = { w?: string; cat?: string; who?: string; min?: string }
export const INCLUDED_KEYS = ['w', 'cat', 'who', 'min'] as const

const INCLUDED_KEY = 'sproutvgc.teams.included'

/** The teams included as last left, which the page opened without any of them puts back. */
export function lastIncluded(): IncludedQuery {
  try {
    const raw = JSON.parse(localStorage.getItem(INCLUDED_KEY) ?? '{}') as Record<string, unknown>
    const out: IncludedQuery = {}
    for (const k of INCLUDED_KEYS) if (typeof raw[k] === 'string') out[k] = raw[k]
    return out
  } catch {
    return {}
  }
}

export function saveIncluded(q: IncludedQuery) {
  try {
    const kept = Object.fromEntries(INCLUDED_KEYS.filter((k) => q[k]).map((k) => [k, q[k]]))
    if (Object.keys(kept).length) localStorage.setItem(INCLUDED_KEY, JSON.stringify(kept))
    else localStorage.removeItem(INCLUDED_KEY)
  } catch {
    // Not remembered, then.
  }
}
