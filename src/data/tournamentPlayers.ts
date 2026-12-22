// The official tournaments' players across every event generated (`generated/tournaments/players/`, a file per
// regulation with its events' alone, written by `scripts/tournamentPlayers.ts`): each one by a slug of their name, with
// their name and country as their latest event has them and their events, the latest first: placing, record, how far
// they made it and their six's Pokémon. Events under way aren't in it, as nothing that adds events up counts them until
// they're generated for good. The online
// events' players apart (`generated/tournaments/online/players/`), by their Limitless handle (lowercased) rather than
// a slug, never matched to official players: loaded with the online events, on asking (`loadOnlinePlayers`). The Players
// tab loads only the regulations its window takes (`loadPlayersIn`); a player's page, every one.

import { shallowReactive, shallowRef } from 'vue'
import type { PokemonId } from '@/data/dex'
import { fold } from '@/lib/search'
import { EVENTS, loadOnlineEvents, type TournamentCategory, type TournamentEvent } from '@/data/tournaments'

type Row = [name: string, country: string, events: [number, number, number, number, 0 | 1 | 2, PokemonId[]][]]

/** How far a player made it at an event. */
export type Stage = 'day1' | 'day2' | 'topCut'
const STAGES: readonly Stage[] = ['day1', 'day2', 'topCut']

/** A player's run at one event. */
export interface PlayerRun {
  event: TournamentEvent
  placing: number
  wins: number
  losses: number
  stage: Stage
  team: PokemonId[]
}

/** A player across the events, with their numbers added up. */
export interface TournamentPlayer {
  slug: string
  name: string
  country: string
  /** Their events, the latest first. */
  runs: PlayerRun[]
  wins: number
  losses: number
  day2s: number
  topCuts: number
  /** Their best placing, and where (the latest of those at it). */
  best: PlayerRun
}

const BY_N: ReadonlyMap<number, TournamentEvent> = new Map(EVENTS.map((e) => [e.n, e]))

function playerOf(
  slug: string,
  [name, country, events]: Row,
  byN: ReadonlyMap<number, TournamentEvent> = BY_N,
): TournamentPlayer | undefined {
  const runs = events.flatMap(([n, placing, wins, losses, stage, team]): PlayerRun[] => {
    const event = byN.get(n)
    return event ? [{ event, placing, wins, losses, stage: STAGES[stage]!, team }] : []
  })
  if (!runs.length) return undefined
  // The latest first, put back in order when they're of several files.
  runs.sort((a, b) => b.event.date.localeCompare(a.event.date) || b.event.n - a.event.n)
  const sum = (f: (r: PlayerRun) => number) => runs.reduce((n, r) => n + f(r), 0)
  return {
    slug,
    name,
    country,
    runs,
    wins: sum((r) => r.wins),
    losses: sum((r) => r.losses),
    day2s: sum((r) => (r.stage !== 'day1' ? 1 : 0)),
    topCuts: sum((r) => (r.stage === 'topCut' ? 1 : 0)),
    best: runs.reduce((b, r) => (r.placing < b.placing ? r : b)),
  }
}

type Part = Record<string, Row>
const PARTS: Record<TournamentCategory, Record<string, () => Promise<Part>>> = {
  official: import.meta.glob<Part>('./generated/tournaments/players/*.json', { import: 'default' }),
  online: import.meta.glob<Part>('./generated/tournaments/online/players/*.json', { import: 'default' }),
}

/** The players of a category's files given, by slug or handle: each one's events of them all, the latest first. */
async function playersFrom(category: TournamentCategory, paths: string[]): Promise<Map<string, TournamentPlayer>> {
  const [events, ...parts] = await Promise.all([
    category === 'online' ? loadOnlineEvents() : EVENTS,
    ...paths.map((path) => PARTS[category][path]!()),
  ])
  const byN = category === 'online' ? new Map(events.map((e) => [e.n, e])) : BY_N
  const rows = new Map<string, Row>()
  for (const part of parts)
    for (const [slug, row] of Object.entries(part)) {
      const before = rows.get(slug)
      rows.set(slug, before ? [row[0], row[1], [...before[2], ...row[2]]] : row)
    }
  const out = new Map<string, TournamentPlayer>()
  for (const [slug, row] of rows) {
    const p = playerOf(slug, row, byN)
    if (!p) continue
    out.set(slug, p)
  }
  return out
}

const loads = new Map<string, Promise<Map<string, TournamentPlayer>>>()
/** The players of some regulations' events of a category, each with their runs at those alone; a failed load is tried
 * again on the next asking. */
export function loadPlayersIn(
  category: TournamentCategory,
  regulations: readonly string[],
): Promise<Map<string, TournamentPlayer>> {
  const files = new Set(regulations.map((r) => `/${r.toLowerCase().replace(/[^a-z0-9]/g, '')}.json`))
  const paths = Object.keys(PARTS[category])
    .filter((path) => files.has(path.slice(path.lastIndexOf('/'))))
    .sort()
  const key = `${category}:${paths.join()}`
  let load = loads.get(key)
  if (!load) {
    loads.set(key, (load = playersFrom(category, paths)))
    load.catch(() => loads.delete(key))
  }
  return load
}

/** Every player, by slug, loaded once; and, once in, for what's named after one (a player's page's title). */
export const loadedPlayers = shallowReactive(new Map<string, TournamentPlayer>())
let players: Promise<Map<string, TournamentPlayer>> | undefined
export function loadPlayers(): Promise<Map<string, TournamentPlayer>> {
  return (players ??= playersFrom('official', Object.keys(PARTS.official)).then((all) => {
    for (const [slug, p] of all) loadedPlayers.set(slug, p)
    return loadedPlayers
  }))
}

/** Every online player, by handle, loaded once with the online events. */
export const loadedOnlinePlayers = shallowReactive(new Map<string, TournamentPlayer>())
let onlinePlayers: Promise<Map<string, TournamentPlayer>> | undefined
export function loadOnlinePlayers(): Promise<Map<string, TournamentPlayer>> {
  return (onlinePlayers ??= playersFrom('online', Object.keys(PARTS.online)).then((all) => {
    for (const [handle, p] of all) loadedOnlinePlayers.set(handle, p)
    return loadedOnlinePlayers
  }))
}
/** A category's players. */
export const loadPlayersOf = (category: TournamentCategory) =>
  category === 'online' ? loadOnlinePlayers() : loadPlayers()

/** A player in short, for the site's search: their slug (an online one's handle), and how many events they've played. */
export interface PlayerName {
  id: string
  name: string
  country: string
  events: number
  online: boolean
  /** Their name, folded for the search. */
  folded: string
}
const NAME_FILES = import.meta.glob<Record<string, [name: string, country: string, events: number]>>(
  ['./generated/tournaments/playerNames.json', './generated/tournaments/online/playerNames.json'],
  { import: 'default' },
)
/** Every player's name, the official ones first, each category's by how many events they've played; none until loaded
 * (`loadPlayerNames`). */
export const PLAYER_NAMES = shallowRef<readonly PlayerName[]>([])
let names: Promise<void> | undefined
export function loadPlayerNames(): Promise<void> {
  const load = async (path: string, online: boolean) =>
    Object.entries((await NAME_FILES[path]?.()) ?? {})
      .map(([id, [name, country, events]]): PlayerName => ({ id, name, country, events, online, folded: fold(name) }))
      .sort((a, b) => b.events - a.events)
  return (names ??= Promise.all([
    load('./generated/tournaments/playerNames.json', false),
    load('./generated/tournaments/online/playerNames.json', true),
  ]).then((all) => void (PLAYER_NAMES.value = all.flat())))
}

/** A player's key: their name, its case and spacing aside, and their country, as the generator tells players apart. */
const keyOf = (name: string, country: string) => `${name.trim().replace(/\s+/g, ' ').toLowerCase()}\u0000${country}`
const SLUGS = new Map<string, string>()
/** A player's slug by their name and country, as an event's standings have them, once the players are in. */
export function slugOfPlayer(name: string, country: string): string | undefined {
  if (!SLUGS.size) for (const p of loadedPlayers.values()) SLUGS.set(keyOf(p.name, p.country), p.slug)
  return SLUGS.get(keyOf(name, country))
}
