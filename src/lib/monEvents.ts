// How a Pokémon does at the tournaments, from every event's few numbers (`usage.json`, `loadEventUsage`), no standings
// nor teams loaded: its numbers over some events, its usage's change against the events before them, and each event's
// own (`EventRow`), for its meta page's overview and its page at the tournaments to say the same. The filter picks which
// events count, never what an event is set against: that's the events before it (`baselineOf`), whatever is picked.

import type { PokemonId } from '@/data/dex'
import { pastRoster } from '@/data/meta'
import { baselineOf, type EventUsage, type TournamentEvent } from '@/data/tournaments'
import { locale, t } from '@/i18n'
import { betterPlaced } from '@/lib/teamStats'
import { windowBefore, type TeamsWho, type TeamWindow, type TrendEvents } from '@/lib/teamWindow'

export type UsageByEvent = Record<string, EventUsage>

/** Of an event's counts, those of the teams that count: an online event has no Day 2, its top cut past it. */
const counted = (n: readonly number[], who: TeamsWho) =>
  who === 'all' ? (n[0] ?? 0) : who === 'day2' ? Math.max(n[1] ?? 0, n[2] ?? 0) : (n[2] ?? 0)

/** Its teams at some events, pooled, and all of those there. */
function pooled(id: PokemonId, usage: UsageByEvent, events: readonly TournamentEvent[], who: TeamsWho) {
  let n = 0
  let teams = 0
  for (const e of events) {
    const u = usage[e.id]
    if (!u) continue
    teams += counted(u.teams, who)
    n += counted(u.pokemon[id] ?? [], who)
  }
  return { n, teams, share: teams ? n / teams : 0 }
}

/** What events set against are, in a few words: "Regulation M-B", an event's name, "the previous 3 events". */
export const beforeLabel = (b: { events: readonly TournamentEvent[]; regulation?: string }) =>
  b.regulation
    ? t('tournaments.trendBeforeReg', { reg: b.regulation })
    : b.events.length === 1
      ? b.events[0]!.name
      : t('tournaments.trendBefore', { n: b.events.length })

/** The days some events (the latest first) span, for the trends of a week: "24 – 30 Dec". */
const daysOf = (events: readonly TournamentEvent[]) =>
  new Intl.DateTimeFormat(locale.value, { day: 'numeric', month: 'short', timeZone: 'UTC' }).formatRange(
    new Date(`${events.at(-1)!.date}T00:00:00Z`),
    new Date(`${events[0]!.date}T00:00:00Z`),
  )
/** The two weeks a window's trends compare, when they do: "24 – 30 Dec vs 17 – 23 Dec". */
export const weeksLabel = (b: TrendEvents) =>
  b.weeks ? t('tournaments.trendWeeks', { now: daysOf(b.now), before: daysOf(b.events) }) : undefined

/** A share and what it's set against: the events' before, in a few words. */
export interface Before {
  share: number
  label: string
  /** The latest week's share, when that's what is set against it (the week before's), `label` naming the two. */
  now?: number
}

/** Its usage over the events before a window's (`windowBefore`, as the Pokémon tab's trends), of the events of `pool`;
 * null with none. */
export function monBefore(
  id: PokemonId,
  usage: UsageByEvent,
  window: TeamWindow,
  shown: readonly TournamentEvent[],
  pool: readonly TournamentEvent[],
  who: TeamsWho = 'all',
): Before | null {
  const b = windowBefore(window, shown, pool)
  const p = pooled(id, usage, b.events, who)
  if (!p.teams) return null
  if (!b.weeks) return { share: p.share, label: beforeLabel(b) }
  const now = pooled(id, usage, b.now, who)
  return now.teams ? { share: p.share, now: now.share, label: weeksLabel(b)! } : null
}

/** Its numbers over some events, as its page at the tournaments has them: its teams and their share, the top cut's among
 * them and among everyone's, its matches won and lost, and its best placing (`betterPlaced`). */
export interface MonNumbers {
  n: number
  total: number
  share: number
  /** The share of its teams, and of all teams, that made the top cut. */
  cut: number
  fieldCut: number
  wins: number
  losses: number
  best: Placed
}
/** A placing at an event, and how far it made it. */
export interface Placed {
  event: TournamentEvent
  placing: number
  stage: 0 | 1 | 2
  player?: string
}

/** Its best placing at an event, if it was there. */
export function bestAt(id: PokemonId, usage: UsageByEvent, event: TournamentEvent): Placed | null {
  const x = usage[event.id]?.pokemon[id]
  return x ? { event, placing: x[3], stage: x[2] ? 2 : x[1] ? 1 : 0 } : null
}

/** Its numbers over some events, everyone's teams counting; null when on none. */
export function monNumbers(id: PokemonId, usage: UsageByEvent, events: readonly TournamentEvent[]): MonNumbers | null {
  const all = pooled(id, usage, events, 'all')
  const cut = pooled(id, usage, events, 'topcut')
  let wins = 0
  let losses = 0
  let best: Placed | null = null
  for (const e of events) {
    const x = usage[e.id]?.pokemon[id]
    const placed = bestAt(id, usage, e)
    if (!x || !placed) continue
    wins += x[4]
    losses += x[5]
    if (!best || betterPlaced(placed, best)) best = placed
  }
  return best
    ? {
        n: all.n,
        total: all.teams,
        share: all.share,
        cut: cut.n / all.n,
        fieldCut: cut.teams / all.teams,
        wins,
        losses,
        best,
      }
    : null
}

/** Its usage at an event: its share of the teams there, how many, its share at the events before it (none for the first
 * event of all, nor for online events: `baselineOf`), and the top cut's teams with it, of all of them. */
export interface EventRow {
  event: TournamentEvent
  usage: number
  teams: number
  before: Before | null
  cut: number
  cutOf: number
}

/** A row per event it was brought to, in the order given. */
export function eventRows(
  id: PokemonId,
  usage: UsageByEvent,
  events: readonly TournamentEvent[],
  who: TeamsWho = 'all',
): EventRow[] {
  return events.flatMap((event) => {
    const here = pooled(id, usage, [event], who)
    if (!here.n) return []
    const b = baselineOf(event)
    const p = pooled(id, usage, b.events, who)
    const [cut, cutOf] = [usage[event.id]!.pokemon[id]![2], usage[event.id]!.teams[2]]
    return [
      {
        event,
        usage: here.share,
        teams: here.n,
        before: p.teams ? { share: p.share, label: beforeLabel(b) } : null,
        cut,
        cutOf,
      },
    ]
  })
}

/** A point of its usage over the events: an official event, or a week of online ones. */
export interface TrendPoint {
  key: string
  regulation: string
  /** The event's day, or the week's Monday. */
  date: string
  /** The event, none for a week. */
  event?: TournamentEvent
  /** How many events, and their teams. */
  events: number
  teams: number
  usage: number
  /** Whether the events picked are among it. */
  on: boolean
}

/** The fewest teams a week of online events has to be a point: under it, an event or two. */
const WEEK_TEAMS = 100
const DAY = 86400000
/** The Monday of a day's week, as an ISO date (the epoch was a Thursday). */
function mondayOf(date: string) {
  const day = Date.parse(`${date}T00:00:00Z`) / DAY
  return new Date((day - ((day + 3) % 7)) * DAY).toISOString().slice(0, 10)
}

/** Its usage over the events given, whatever is picked (`shown`), the earliest first, a regulation at a time: a point per
 * official event and per week of online ones, those too small to say much alone. A regulation it wasn't legal in left
 * out, whatever teams have it there: an illegal list, or an event under the wrong regulation. */
export function trendOf(
  id: PokemonId,
  usage: UsageByEvent,
  events: readonly TournamentEvent[],
  shown: ReadonlySet<string>,
  who: TeamsWho = 'all',
): TrendPoint[] {
  const groups = new Map<string, TournamentEvent[]>()
  for (const e of events) {
    if (!usage[e.id]) continue
    const key = e.category === 'online' ? `${e.regulation}:${mondayOf(e.date)}` : e.id
    const g = groups.get(key)
    if (g) g.push(e)
    else groups.set(key, [e])
  }
  const start = new Map<string, string>()
  const legal = new Set<string>()
  const points = [...groups].flatMap(([key, list]): TrendPoint[] => {
    const first = list[0]!
    const online = first.category === 'online'
    const p = pooled(id, usage, list, who)
    // The floor on everyone's teams, whoever counts, so the weeks shown don't change with it.
    if (!p.teams || (online && pooled(id, usage, list, 'all').teams < WEEK_TEAMS)) return []
    const { regulation } = first
    const date = online ? mondayOf(first.date) : first.date
    if (!start.has(regulation) || date < start.get(regulation)!) start.set(regulation, date)
    if (pastRoster(regulation)?.includes(id) ?? true) legal.add(regulation)
    return [
      {
        key,
        regulation,
        date,
        ...(online ? {} : { event: first }),
        events: list.length,
        teams: p.teams,
        usage: p.share,
        on: list.some((e) => shown.has(e.id)),
      },
    ]
  })
  return points
    .filter((p) => legal.has(p.regulation))
    .sort(
      (a, b) =>
        start.get(a.regulation)!.localeCompare(start.get(b.regulation)!) ||
        a.regulation.localeCompare(b.regulation) ||
        a.date.localeCompare(b.date) ||
        Number(!!a.event) - Number(!!b.event),
    )
}

/** Its usage at some events added up (a month's), with how many teams they had; none with no teams, or, for online
 * events, too few of them to say much (as a week's). */
export function shareAt(id: PokemonId, usage: UsageByEvent, events: readonly TournamentEvent[]) {
  const p = pooled(id, usage, events, 'all')
  const least = events[0]?.category === 'online' ? WEEK_TEAMS : 1
  return p.teams >= least ? { usage: p.share, teams: p.teams } : undefined
}

/** A change in points, signed: "+13.1". */
export const points = (x: number) =>
  (x * 100).toLocaleString(locale.value, {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
/** A share's change since before, "new" from none. */
export const changeText = (now: number, before: number) => (!before && now ? t('usage.new') : points(now - before))
/** Which way it went, as a class. */
export const shiftOf = (now: number, before: number | undefined) =>
  before === undefined || before === now ? '' : now > before ? 'rise' : 'fall'

/** The formatters of `eventDate`, kept: making one is slow, and a page names a hundred days or more. */
const dateFormats = new Map<string, Intl.DateTimeFormat>()
/** An event's day, in the reader's language. */
export function eventDate(date: string, year = true) {
  const key = `${locale.value}:${year}`
  let format = dateFormats.get(key)
  if (!format) {
    format = new Intl.DateTimeFormat(locale.value, {
      day: 'numeric',
      month: 'short',
      ...(year && { year: 'numeric' }),
      timeZone: 'UTC',
    })
    dateFormats.set(key, format)
  }
  return format.format(new Date(`${date}T00:00:00Z`))
}
