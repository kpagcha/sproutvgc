// Tournaments, as the meta's data (`meta.ts`): each event's teams, generated from Limitless VGC (`scripts/limitlessVgc.ts`)
// into `generated/tournaments/` (`index.json` the events, `<id>.json` each one's standings, its whole field, and
// `<id>.rounds.json` its matches), and added up here for whichever events are picked, into the shape every page reads
// (`MetaData`). They aren't snapshots generated whole as Smogon's are: any set of a regulation's events can be picked,
// and whose teams count (`players`: everyone, the default; those who made Day 2, `@day2`; the top cut, `@topcut`), so
// each is a snapshot made on demand, its ID naming them (`tournaments-mc` every event of M-C and every player,
// `tournaments-mc~445.446@day2` those two's Day 2). Their sets have no stat points: no spreads nor Speeds.

import { shallowReactive, shallowRef } from 'vue'
import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import type { Build, MetaData, MetaSnapshot, PokemonMeta, Share, TournamentPlayers } from '@/data/meta'
import { listedBuilds } from '@/lib/listedBuilds'

/** What kind of event: Limitless VGC's types. */
export type EventType =
  'regional' | 'international' | 'worlds' | 'special' | 'national' | 'playersCup' | 'masterBallLeague'

/** What kind of tournament, a dataset each: official ones (Limitless VGC's), and the online ones run on Limitless
 * (`scripts/limitlessOnline.ts`), never added to the official ones' unless picked. */
export type TournamentCategory = 'official' | 'online'

/** What every event has, official or online. */
interface EventBase {
  /** Its name as a slug, with its year: its page's address (`regional-nice-2026`). */
  id: string
  /** A number for it, short, for the IDs of several events picked together: its number on Limitless VGC, or an online
   * one's ID's time. */
  n: number
  name: string
  /** The day it started, as an ISO date. */
  date: string
  /** Every player in its standings, and the top cut's (0 with none). */
  players: number
  topCut: number
  /** Its rounds: Swiss (Day 1 and Day 2 for an official one), then the top cut's. */
  rounds: number
  regulation: string
  provider: { name: string; url: string }
  /** Its standings on Limitless VGC, or on Limitless. */
  url: string
  /** The players whose team lists are there. */
  teams: number
  /** Who won, and the Pokémon they brought. */
  winner?: { player: string; country: string; team: PokemonId[] }
}

/** An official event: two days, of a type, where it's held. */
export interface OfficialEvent extends EventBase {
  category: 'official'
  country: string
  /** Those who made Day 2. */
  day2: number
  type: EventType
  /** An event under way, or over but not generated for good yet (`LIVE_EVENTS`): how far it's got, as last read. */
  live?: LiveState
}

/** An online event: one day, run by an organizer on a platform, nowhere in particular. */
export interface OnlineEvent extends EventBase {
  category: 'online'
  /** Its ID on Limitless. */
  key: string
  organizer: { id: number; name: string }
  /** As Limitless has it: `SWITCH`, `SIM`… */
  platform: string
  live?: never
}

export type TournamentEvent = OfficialEvent | OnlineEvent

/** How far an event under way has got: the rounds played or being played, of all its rounds; when its standings last
 * changed, as an ISO time; and whether it's over, its team lists maybe still coming in. */
export interface LiveState {
  /** The round played or being played, counting on into the top cut, and its Swiss rounds. */
  round: number
  rounds: number
  /** In the top cut, its round's matches (1 the final, 2 the semifinals, …; not a power of two, a play-in). */
  cut?: number
  updated: string
  completed?: true
  /** Under way, who's first so far, their record, and their Pokémon once their team list is out. */
  leader?: { player: string; country: string; wins: number; losses: number; team: PokemonId[] }
}

/** A Pokémon as brought: its ID (a Mega's when it holds its stone), item, ability, nature, moves; with no team list,
 * the Pokémon alone (the rest null, no moves). */
export type Slot = [PokemonId, ItemId | null, AbilityId | null, string | null, MoveId[]]

/** A player's placing, as the event file has it, by placing. */
export interface Standing {
  player: string
  country: string
  wins: number
  losses: number
  /** Whether they made Day 2, and the top cut. */
  day2?: true
  topCut?: true
  /** The round they dropped in, if they did. */
  dropped?: number
  team: Slot[]
  /** At an online event, their handle on Limitless (theirs across events; `player` is the name they go by). */
  handle?: string
}

/** A round's matches, each its two players by placing (the second null for a bye) and who won: 1 the first, 2 the
 * second, 0 neither; at an event under way, one still being played has a 1 after them (`pending`). Its phase: 1 Day 1's
 * Swiss, 2 Day 2's, 3 the top cut. */
export interface Round {
  phase: number
  matches: Match[]
}
export type Match = [number, number | null, 0 | 1 | 2] | [number, number | null, 0, 1]
/** Whether a match is still being played. */
export const pending = (m: Match) => m[3] === 1

/** Whether a slot is a whole set, from a team list, not the Pokémon alone. */
export const listed = ([, item, ability, nature, moves]: Slot) => !!(item || ability || nature || moves.length)

/** Whether a player's team counts among `players`. */
const among = (s: Standing, players: TournamentPlayers) =>
  players === 'all' || (players === 'day2' ? !!s.day2 : !!s.topCut)

/** An event by its ID. */
export const eventOf = (id: string): TournamentEvent | undefined => BY_ID.get(id) ?? ONLINE_BY_ID.get(id)

/** Whether an event is under way: its first placing only leads it, no one has won it yet. */
export const underWay = (id: string) => {
  const live = eventOf(id)?.live
  return !!live && !live.completed
}

const INDEX = import.meta.glob<Record<string, TournamentEvent>>('./generated/tournaments/index.json', {
  eager: true,
  import: 'default',
})
// The events under way, as read before the build (`scripts/liveTournaments.ts`, into `generated/live/`, never
// committed): their files the same shape, under a name of their own.
const LIVE_INDEX = import.meta.glob<Record<string, TournamentEvent>>('./generated/live/index.json', {
  eager: true,
  import: 'default',
})
const FILES = import.meta.glob<Record<string, Standing>>(
  [
    './generated/tournaments/*.json',
    './generated/tournaments/online/*.json',
    '!./generated/tournaments/online/index.json',
    '!./generated/tournaments/online/usage.json',
    '!./generated/tournaments/online/players.json',
    '!./generated/tournaments/online/skipped.json',
    '!./generated/tournaments/online/*.rounds.json',
    '!./generated/tournaments/index.json',
    '!./generated/tournaments/usage.json',
    '!./generated/tournaments/upcoming.json',
    '!./generated/tournaments/players.json',
    '!./generated/tournaments/*.rounds.json',
    './generated/live/*.json',
    '!./generated/live/index.json',
    '!./generated/live/*.rounds.json',
  ],
  { import: 'default' },
)
/** An event's standings file, generated (official or online) or live. */
const fileOf = (id: string) =>
  FILES[`./generated/tournaments/${id}.json`] ??
  FILES[`./generated/tournaments/online/${id}.json`] ??
  FILES[`./generated/live/${id}.json`]

/** Every event generated, the latest first: what's added up, set against each other and trended. */
export const EVENTS: readonly TournamentEvent[] = Object.values(Object.values(INDEX)[0] ?? {}).sort((a, b) =>
  b.date.localeCompare(a.date),
)
const BY_N = new Map(EVENTS.map((e) => [e.n, e]))
const GENERATED_IDS = new Set(EVENTS.map((e) => e.id))
/** The events under way, or over but not generated for good yet, the latest first: shown with the rest, each its
 * pages, but kept out of all that adds events up (`EVENTS`), their fields and team lists not whole yet. One generated
 * since left out. */
export const LIVE_EVENTS: readonly (TournamentEvent & { live: LiveState })[] = Object.values(
  Object.values(LIVE_INDEX)[0] ?? {},
)
  .filter((e): e is TournamentEvent & { live: LiveState } => !!e.live && !BY_N.has(e.n) && !GENERATED_IDS.has(e.id))
  .sort((a, b) => b.date.localeCompare(a.date))
const BY_ID = new Map([...EVENTS, ...LIVE_EVENTS].map((e) => [e.id, e]))

// The online events (`generated/tournaments/online/`), thousands of them, loaded only when asked for: never among
// `EVENTS`, so nothing that adds the official ones up counts them unless it asks for them too.
const ONLINE_INDEX = import.meta.glob<Record<string, OnlineEvent>>('./generated/tournaments/online/index.json', {
  import: 'default',
})
const ONLINE_BY_ID = shallowReactive(new Map<string, OnlineEvent>())
/** Where the online events come from, when there are some (generated), without loading them. */
export const ONLINE_PROVIDER = Object.keys(ONLINE_INDEX).length
  ? { name: 'Limitless', url: 'https://play.limitlesstcg.com/' }
  : undefined
/** The online events once loaded (`loadOnlineEvents`), the latest first; none until then. */
export const ONLINE_EVENTS = shallowRef<readonly OnlineEvent[]>([])
let onlineLoad: Promise<readonly OnlineEvent[]> | undefined
/** Every online event, loaded once. */
export function loadOnlineEvents(): Promise<readonly OnlineEvent[]> {
  return (onlineLoad ??= (Object.values(ONLINE_INDEX)[0]?.() ?? Promise.resolve<Record<string, OnlineEvent>>({})).then(
    (index) => {
      const list = Object.values(index).sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n)
      for (const e of list) if (!BY_ID.has(e.id)) ONLINE_BY_ID.set(e.id, e)
      ONLINE_EVENTS.value = list
      return list
    },
  ))
}
/** An event by its ID, the online ones loaded first if it isn't an official one: for a route to an event's page. */
export async function ensureEvent(id: string): Promise<TournamentEvent | undefined> {
  return eventOf(id) ?? (await loadOnlineEvents(), eventOf(id))
}

/** An event still to come, as Limitless VGC lists it: its type told by its name, its regulation once announced, and
 * its page there and the official one (venue, registration) when listed. */
export interface UpcomingEvent {
  n: number
  name: string
  /** The day it starts, as an ISO date. */
  date: string
  country: string
  type?: EventType
  regulation?: string
  url: string
  info?: string
}

const UPCOMING_INDEX = import.meta.glob<Record<string, UpcomingEvent>>('./generated/tournaments/upcoming.json', {
  eager: true,
  import: 'default',
})
/** How long after its start an event still counts as to come: one under way, its standings not in yet. */
const UNDER_WAY_DAYS = 4
/** The events still to come, the soonest first: as of when the data was generated, so those started more than a few
 * days ago, or generated since, left out. */
export const UPCOMING: readonly UpcomingEvent[] = (() => {
  const since = new Date(Date.now() - UNDER_WAY_DAYS * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  return Object.values(Object.values(UPCOMING_INDEX)[0] ?? {})
    .filter((e) => e.date >= since && !BY_N.has(e.n) && !LIVE_EVENTS.some((l) => l.n === e.n))
    .sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n)
})()

/** A regulation's builds of a Pokémon, every official event of it added up: its sets from team lists, and its most
 * common whole builds, each with its share of them. */
export interface RegulationBuilds {
  sets: number
  builds: Build[]
}

/** Which events count where a reader can pick (a Pokémon's tournaments and builds): the official ones by default, the
 * online ones, or both. */
export type EventsPicked = TournamentCategory | 'both'

type BuildsFile = Record<
  string,
  [sets: number, builds: [ItemId | null, AbilityId | null, string | null, MoveId[], number][]]
>
const BUILDS_FILES = import.meta.glob<BuildsFile>(
  ['./generated/tournaments/builds/*.json', './generated/tournaments/online/builds/*.json'],
  { import: 'default' },
)

/** Each regulation's builds, by Pokémon, loaded once per category (`tournaments/builds/<regulation>.json`, the online
 * ones' under `online/`, generated from every event's teams): for a Pokémon's meta page to show them whatever data it
 * shows, without loading the standings. Empty for a regulation with no events. Both: the two added up, each build's
 * share over the sets of both (of each one's most common builds, those kept). */
const regulationBuilds = new Map<string, Promise<Partial<Record<PokemonId, RegulationBuilds>>>>()
export function loadRegulationBuilds(
  regulation: string,
  picked: EventsPicked = 'official',
): Promise<Partial<Record<PokemonId, RegulationBuilds>>> {
  const key = `${picked}:${regulation}`
  let p = regulationBuilds.get(key)
  if (!p) {
    if (picked === 'both')
      p = Promise.all([loadRegulationBuilds(regulation), loadRegulationBuilds(regulation, 'online')]).then(([a, b]) =>
        addBuilds(a, b),
      )
    else {
      const dir = picked === 'online' ? 'online/' : ''
      const file = BUILDS_FILES[`./generated/tournaments/${dir}builds/${regulationKey(regulation)}.json`]
      p = file
        ? file().then((f) =>
            Object.fromEntries(
              Object.entries(f).map(([id, [sets, builds]]) => [
                id,
                {
                  sets,
                  builds: builds.map(([item, ability, nature, moves, share]) => ({
                    item,
                    ability,
                    nature,
                    moves,
                    share,
                  })),
                },
              ]),
            ),
          )
        : Promise.resolve({})
    }
    regulationBuilds.set(key, p)
  }
  return p
}

/** A Pokémon's sets at a regulation's events of a category, in parts: the teams with it, its sets from team lists, how
 * many of them run each item, ability, move and nature (by ID), and how many of its teams have each of its most common
 * teammates. */
export interface OnlineParts {
  teams: number
  sets: number
  items: Partial<Record<ItemId, number>>
  abilities: Partial<Record<AbilityId, number>>
  moves: Partial<Record<MoveId, number>>
  natures: Record<string, number>
  teammates: Partial<Record<PokemonId, number>>
}
/** A regulation's online sets in parts: its events and teams, and each Pokémon's (`OnlineParts`). */
export interface OnlineSets {
  events: number
  teams: number
  pokemon: Partial<Record<PokemonId, OnlineParts>>
}
type SetsFile = Record<string, [number, number, ...Record<string, number>[]]>
const SETS_FILES = import.meta.glob<SetsFile>(
  ['./generated/tournaments/sets/*.json', './generated/tournaments/online/sets/*.json'],
  { import: 'default' },
)
/** Whether a regulation has online sets in parts, with no load. */
export const hasOnlineSets = (regulation: string) =>
  !!SETS_FILES[`./generated/tournaments/online/sets/${regulationKey(regulation)}.json`]
/** A regulation's sets in parts (`tournaments/sets/<regulation>.json`, the online events' under `online/`, generated
 * from every event's teams), loaded once: null for a regulation with none. */
const setsInParts = new Map<string, Promise<OnlineSets | null>>()
export const loadOnlineSets = (regulation: string) => loadSets(regulation, 'online')
export function loadSets(regulation: string, category: TournamentCategory): Promise<OnlineSets | null> {
  const key = `${category}:${regulation}`
  let p = setsInParts.get(key)
  if (!p) {
    const dir = category === 'online' ? 'online/' : ''
    const file = SETS_FILES[`./generated/tournaments/${dir}sets/${regulationKey(regulation)}.json`]
    p = file
      ? file().then(({ $, ...mons }) => ({
          teams: $![0],
          events: $![1],
          pokemon: Object.fromEntries(
            Object.entries(mons).map(
              ([id, [teams, sets, items = {}, abilities = {}, moves = {}, natures = {}, teammates = {}]]) => [
                id,
                { teams, sets, items, abilities, moves, natures, teammates },
              ],
            ),
          ),
        }))
      : Promise.resolve(null)
    setsInParts.set(key, p)
  }
  return p
}

/** The items a Pokémon's sets run at a regulation's tournaments, most common first, and how many sets they're of. */
export interface TournamentItems {
  sets: number
  items: Share<ItemId>[]
}
/** Each Pokémon's items at a regulation's tournaments, the official events' and the online ones' sets added up: what the
 * solvers go by while the regulation has no usage data of its own. Empty with no events. */
export async function loadTournamentItems(regulation: string): Promise<Partial<Record<PokemonId, TournamentItems>>> {
  const official = tournamentSnapshot(
    regulation,
    eventsOf(regulation).map((e) => e.id),
  )
  const [events, online] = await Promise.all([official ? loadTournaments(official) : {}, loadOnlineSets(regulation)])
  const counts = new Map<PokemonId, { sets: number; items: Map<ItemId, number> }>()
  const add = (id: PokemonId, sets: number, items: readonly (readonly [ItemId, number])[]) => {
    let c = counts.get(id)
    if (!c) counts.set(id, (c = { sets: 0, items: new Map() }))
    c.sets += sets
    for (const [it, n] of items) c.items.set(it, (c.items.get(it) ?? 0) + n)
  }
  for (const [id, m] of Object.entries(events) as [PokemonId, PokemonMeta][])
    add(
      id,
      m.teams ?? 0,
      (m.items ?? []).map((x) => [x.id, (x.share ?? 0) * (m.teams ?? 0)] as const),
    )
  for (const [id, p] of Object.entries(online?.pokemon ?? {}) as [PokemonId, OnlineParts][])
    add(id, p.sets, Object.entries(p.items) as [ItemId, number][])
  const out: Partial<Record<PokemonId, TournamentItems>> = {}
  for (const [id, { sets, items }] of counts)
    if (sets)
      out[id] = {
        sets,
        items: [...items].sort((a, b) => b[1] - a[1]).map(([it, n]) => ({ id: it, share: n / sets })),
      }
  return out
}

/** A player of an event in short, for the timeline's search: their placing, name, record, how far they made it (0 Day 1
 * or the Swiss, 1 Day 2, 2 the top cut) and their six. */
export interface Entrant {
  placing: number
  player: string
  wins: number
  losses: number
  made: 0 | 1 | 2
  team: Slot[]
}
/** A regulation's events' players in short (`loadEntrants`): every set its teams run, once, and each event's players,
 * by ID, their sets also by their place in `sets` (`ids`), to index them by without looking each up. */
export interface EntrantsFile {
  sets: readonly Slot[]
  events: Record<string, (Entrant & { ids: readonly number[] })[]>
}
type SearchFile = { $words: string[]; $sets: number[][] } & Record<string, (string | number)[][]>
const SEARCH_FILES = import.meta.glob<SearchFile>(
  ['./generated/tournaments/search/*.json', './generated/tournaments/online/search/*.json'],
  { import: 'default' },
)
/** A regulation's events of a category, their players in short, by event ID (`tournaments/search/<regulation>.json`,
 * `tournaments/online/search/`, written by `scripts/tournamentSearch.ts`), loaded once: none for one with no events. */
const searchLoads = new Map<string, Promise<EntrantsFile>>()
export function loadEntrants(regulation: string, category: TournamentCategory): Promise<EntrantsFile> {
  const path = `./generated/tournaments/${category === 'online' ? 'online/' : ''}search/${regulationKey(regulation)}.json`
  let p = searchLoads.get(path)
  if (!p) {
    const file = SEARCH_FILES[path]
    p = file
      ? file().then(({ $words, $sets, ...events }) => {
          const word = (i: number) => (i ? $words[i - 1]! : null)
          const sets = $sets.map(([mon, item, ability, nature, ...moves]): Slot => [
            word(mon!) as PokemonId,
            word(item!) as ItemId | null,
            word(ability!) as AbilityId | null,
            word(nature!),
            moves.map((m) => word(m) as MoveId),
          ])
          return {
            sets,
            events: Object.fromEntries(
              Object.entries(events).map(([id, rows]) => [
                id,
                rows.map(([placing, player, wins, losses, made, ...team]) => ({
                  placing: placing as number,
                  player: player as string,
                  wins: wins as number,
                  losses: losses as number,
                  made: made as 0 | 1 | 2,
                  team: (team as number[]).map((i) => sets[i]!),
                  ids: team as number[],
                })),
              ]),
            ),
          }
        })
      : Promise.resolve({ sets: [], events: {} })
    searchLoads.set(path, p)
  }
  return p
}
/** An event under way's players in short, from its standings so far. */
export const liveEntrants = (id: string): Promise<Entrant[]> =>
  loadStandings(id).then((all) =>
    all.map((s) => ({
      placing: s.placing,
      player: s.player,
      wins: s.wins,
      losses: s.losses,
      made: s.topCut ? 2 : s.day2 ? 1 : 0,
      team: s.team,
    })),
  )

/** Two sets of builds added up: each Pokémon's sets together, each build's share of them. */
export function addBuilds(
  a: Partial<Record<PokemonId, RegulationBuilds>>,
  b: Partial<Record<PokemonId, RegulationBuilds>>,
): Partial<Record<PokemonId, RegulationBuilds>> {
  const out: Partial<Record<PokemonId, RegulationBuilds>> = {}
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)]) as Set<PokemonId>) {
    const x = a[id]
    const y = b[id]
    const sets = (x?.sets ?? 0) + (y?.sets ?? 0)
    const counts = new Map<string, { build: Build; n: number }>()
    for (const [r, of] of [
      [x, x?.sets ?? 0],
      [y, y?.sets ?? 0],
    ] as const)
      for (const build of r?.builds ?? []) {
        const k = buildParam(build)
        const c = counts.get(k) ?? { build, n: 0 }
        c.n += build.share * of
        counts.set(k, c)
      }
    out[id] = {
      sets,
      builds: listedBuilds(
        [...counts.values()].sort((p, q) => q.n - p.n),
        sets,
      ).map(({ build, n }) => ({ ...build, share: Math.round((n / sets) * 1e4) / 1e4 })),
    }
  }
  return out
}

/** A build in a link (its page's `?b=`): item, ability, nature and moves, by `~`, its moves by `.`, sorted, each
 * empty when not said (`sitrusberry~intimidate~careful~fakeout.knockoff.partingshot.protect`). */
export const buildParam = (b: Pick<Build, 'item' | 'ability' | 'nature' | 'moves'>) =>
  [b.item ?? '', b.ability ?? '', b.nature ?? '', [...b.moves].sort().join('.')].join('~')

/** The build a link names, if it names one. */
export function buildOfParam(param: string): Omit<Build, 'share'> | undefined {
  const parts = param.split('~')
  if (parts.length !== 4) return undefined
  const [it, ab, nature, moves] = parts as [string, string, string, string]
  return {
    item: (it || null) as ItemId | null,
    ability: (ab || null) as AbilityId | null,
    nature: nature || null,
    moves: (moves ? moves.split('.') : []) as MoveId[],
  }
}

/** Whether a set is a Pokémon's build: that Pokémon, with the same item, ability, nature and moves. */
export const isSetOf = (slot: Slot, pokemon: PokemonId, b: Omit<Build, 'share'>) =>
  slot[0] === pokemon &&
  listed(slot) &&
  slot[1] === b.item &&
  slot[2] === b.ability &&
  slot[3] === b.nature &&
  buildParam({ item: null, ability: null, nature: null, moves: slot[4] }) ===
    buildParam({ item: null, ability: null, nature: null, moves: b.moves })

const ROUNDS = import.meta.glob<Record<number, Round>>(
  [
    './generated/tournaments/*.rounds.json',
    './generated/tournaments/online/*.rounds.json',
    './generated/live/*.rounds.json',
  ],
  { import: 'default' },
)

/** An event's rounds, by number, loaded once. */
const rounds = new Map<string, Promise<Record<number, Round>>>()
export function loadRounds(id: string): Promise<Record<number, Round>> {
  let p = rounds.get(id)
  if (!p) {
    const file =
      ROUNDS[`./generated/tournaments/${id}.rounds.json`] ??
      ROUNDS[`./generated/tournaments/online/${id}.rounds.json`] ??
      ROUNDS[`./generated/live/${id}.rounds.json`]
    if (!file) return Promise.reject(new Error(`No rounds for the event "${id}"`))
    rounds.set(id, (p = file()))
  }
  return p
}

/** An event's Pokémon in a few numbers, as `usage.json` has them: the teams (with a Pokémon known) of the whole field,
 * Day 2 and the top cut, and for each Pokémon how many of each had it, then its best placing, then its teams' matches
 * won and lost over the event (no byes, nor matches neither won). */
export interface EventUsage {
  teams: [all: number, day2: number, topCut: number]
  pokemon: Partial<
    Record<PokemonId, [all: number, day2: number, topCut: number, best: number, wins: number, losses: number]>
  >
}

/** Every event's Pokémon in a few numbers, by event, loaded once: for an event's to be set against those before it
 * without loading their standings. */
const USAGE = import.meta.glob<Record<string, EventUsage>>(
  ['./generated/tournaments/usage.json', './generated/tournaments/online/usage.json'],
  { import: 'default' },
)
const usage = new Map<TournamentCategory, Promise<Record<string, EventUsage>>>()
/** Every event's of a category (official by default). */
export function loadEventUsage(category: TournamentCategory = 'official'): Promise<Record<string, EventUsage>> {
  let p = usage.get(category)
  if (!p) {
    const file = USAGE[`./generated/tournaments/${category === 'online' ? 'online/' : ''}usage.json`]
    usage.set(category, (p = file?.() ?? Promise.resolve({})))
  }
  return p
}

/** The events an event's Pokémon are set against: the earlier ones of its regulation (not those on its own dates), or,
 * for its regulation's first, the regulation's before it (the latest whose events were all earlier). Its regulation
 * named when it's another. Official events alone: an online one has none, so no trends (many, small and uneven, their
 * changes would be noise), nor is it ever among the events before. */
export function baselineOf(event: TournamentEvent): { events: TournamentEvent[]; regulation?: string } {
  if (event.category !== 'official') return { events: [] }
  const before = EVENTS.filter((e) => e.category === 'official' && e.date < event.date)
  const own = before.filter((e) => e.regulation === event.regulation)
  if (own.length || !before.length) return { events: own }
  const regulation = before[0]!.regulation
  return { events: before.filter((e) => e.regulation === regulation), regulation }
}

/** The standings loaded so far, by event, for what's named after a player as soon as theirs are in (a player's page's
 * title). */
const loadedStandings = shallowReactive(new Map<string, (Standing & { placing: number })[]>())
/** A player of an event, by placing, once its standings are loaded. */
export const playerOf = (id: string, placing: number) => loadedStandings.get(id)?.find((s) => s.placing === placing)

/** An event's standings, its players by placing, loaded once. */
const standings = new Map<string, Promise<(Standing & { placing: number })[]>>()
export function loadStandings(id: string): Promise<(Standing & { placing: number })[]> {
  let p = standings.get(id)
  if (!p) {
    const file = fileOf(id)
    if (!file) return Promise.reject(new Error(`No data for the event "${id}"`))
    p = file().then((f) => {
      const all = Object.entries(f)
        .map(([placing, s]) => ({ ...s, placing: Number(placing) }))
        .sort((a, b) => a.placing - b.placing)
      loadedStandings.set(id, all)
      return all
    })
    standings.set(id, p)
  }
  return p
}

/** The events of an event's regulation in the days before it, official and online (these of `minPlayers` or more, once
 * their list is loaded, `loadOnlineEvents`): the meta it was played in. */
export function leadUpTo(event: TournamentEvent, days: number, minPlayers: number): TournamentEvent[] {
  const end = Date.parse(event.date)
  return [...EVENTS, ...ONLINE_EVENTS.value].filter(
    (e) =>
      e.regulation === event.regulation &&
      e.date < event.date &&
      end - Date.parse(e.date) <= days * 86400000 &&
      (e.category !== 'online' || e.players >= minPlayers),
  )
}

/** A regulation's events of a category, the latest first. */
export const eventsOf = (regulation: string, category: TournamentCategory = 'official') =>
  EVENTS.filter((e) => e.regulation === regulation && e.category === category)

/** The regulation whose events give a regulation's builds: its own once it has any; until then the one before it (the
 * latest event's before `since`, the day it started, when known), named as a fallback. None without events before. */
export function buildsRegulation(
  regulation: string,
  since?: string,
): { regulation: string; fallback: boolean } | undefined {
  if (eventsOf(regulation).length) return { regulation, fallback: false }
  const before = EVENTS.find(
    (e) => e.category === 'official' && e.regulation !== regulation && (!since || e.date < since),
  )
  return before && { regulation: before.regulation, fallback: true }
}

const PREFIX = 'tournaments-'
const regulationKey = (regulation: string) => regulation.toLowerCase().replace(/[^a-z0-9]/g, '')

/** The snapshot of every event of a regulation, as the meta's default list has it (`VITE_META_SETS`). */
export const tournamentSnapshotId = (regulation: string) => `${PREFIX}${regulationKey(regulation)}`

/** The snapshots made so far, by ID, so that the same events are the same snapshot. */
const made = new Map<string, MetaSnapshot>()

/** Whose teams count, in a snapshot's ID: nothing for everyone. */
const PLAYERS_ID: Record<TournamentPlayers, string> = { all: '', day2: '@day2', topCut: '@topcut' }
/** Whose teams count, the default first: a tournament dataset's subsets. */
export const TOURNAMENT_PLAYERS: readonly TournamentPlayers[] = ['all', 'day2', 'topCut']

/** The snapshot of some of a regulation's events (every one, when they're all of them), the teams of `players`
 * counting, or none without events. */
export function tournamentSnapshot(
  regulation: string,
  events: readonly string[],
  players: TournamentPlayers = 'all',
): MetaSnapshot | undefined {
  const all = eventsOf(regulation)
  const picked = all.filter((e) => events.includes(e.id))
  if (!picked.length) return undefined
  const which =
    picked.length === all.length
      ? ''
      : `~${picked
          .map((e) => e.n)
          .sort((a, b) => a - b)
          .join('.')}`
  const id = `${tournamentSnapshotId(regulation)}${which}${PLAYERS_ID[players]}`
  let s = made.get(id)
  if (!s) {
    s = {
      id,
      kind: 'tournament',
      provider: picked[0]!.provider,
      regulation,
      from: picked.at(-1)!.date,
      to: picked[0]!.date,
      period: 'event',
      teams: picked.reduce(
        (n, e) =>
          n +
          (players === 'all' ? e.players : players === 'day2' ? (e.category === 'official' ? e.day2 : 0) : e.topCut),
        0,
      ),
      events: picked.map((e) => e.id),
      players,
      capabilities: ['usage', 'moves', 'items', 'abilities', 'teammates', 'natures', 'builds'],
    }
    made.set(id, s)
  }
  return s
}

/** The snapshot an ID names (`tournaments-mc`, `tournaments-mc~445.446@day2`), if its regulation has those events. */
export function tournamentSnapshotOf(id: string): MetaSnapshot | undefined {
  const m = id.match(/^tournaments-([a-z0-9]+)(?:~([\d.-]+))?(@day2|@topcut)?$/)
  if (!m) return undefined
  const regulation = EVENTS.find((e) => regulationKey(e.regulation) === m[1])?.regulation
  if (!regulation) return undefined
  const all = eventsOf(regulation)
  const events = m[2] ? m[2].split('.').flatMap((n) => BY_N.get(Number(n))?.id ?? []) : all.map((e) => e.id)
  const players = TOURNAMENT_PLAYERS.find((p) => PLAYERS_ID[p] === (m[3] ?? '')) ?? 'all'
  const s = tournamentSnapshot(regulation, events, players)
  // Only the ID it'd have: an ID naming events it hasn't, or naming them all, isn't one.
  return s?.id === id ? s : undefined
}

/** The events a tournament snapshot adds up. */
export const snapshotEvents = (s: MetaSnapshot): TournamentEvent[] =>
  (s.events ?? []).flatMap((id) => BY_ID.get(id) ?? [])

/** As many of each list as Smogon's are kept: its top ones, less than 1% left out; every move, for its movepool. */
const KEEP = { list: 10, min: 0.01 }

const loaded = new Map<string, Promise<MetaData>>()

/** A tournament snapshot's data, its events' teams added up (those of the players it counts): each Pokémon's share of
 * the teams and of its teammates', and of its sets from team lists, each item, ability, nature, move and whole build.
 * Loaded once. */
export function loadTournaments(s: MetaSnapshot): Promise<MetaData> {
  let p = loaded.get(s.id)
  if (!p) {
    p = Promise.all(
      (s.events ?? []).map((id) => {
        const file = FILES[`./generated/tournaments/${id}.json`]
        if (!file) throw new Error(`No data for the event "${id}"`)
        return file()
      }),
    ).then((files) =>
      addUp(
        files.flatMap((f) =>
          // Those with a Pokémon known, as `usage.json` counts them: a team no one knows anything of says nothing.
          Object.values(f)
            .filter((st) => st.team.length && among(st, s.players ?? 'all'))
            .map((st) => st.team),
        ),
      ),
    )
    loaded.set(s.id, p)
  }
  return p
}

/** Counts by key. */
class Tally<K> extends Map<K, number> {
  add(k: K) {
    this.set(k, (this.get(k) ?? 0) + 1)
  }
  /** The most common, as shares of `total`, those under the minimum left out, at most `n`. */
  top(total: number, n: number): { id: K; share: number }[] {
    return [...this]
      .sort((a, b) => b[1] - a[1])
      .map(([id, c]) => ({ id, share: round(c / total) }))
      .filter((x) => x.share >= KEEP.min)
      .slice(0, n)
  }
}

interface Counts {
  /** The teams it's on, and its sets from team lists among them, what its lists' shares are of. */
  sets: number
  listed: number
  items: Tally<ItemId>
  abilities: Tally<AbilityId>
  natures: Tally<string>
  moves: Tally<MoveId>
  teammates: Tally<PokemonId>
  builds: Tally<string>
}

function addUp(teams: Slot[][]): MetaData {
  const counts = new Map<PokemonId, Counts>()
  for (const team of teams) {
    for (const [pokemon, item, ability, nature, moves] of team) {
      let c = counts.get(pokemon)
      if (!c) {
        c = {
          sets: 0,
          listed: 0,
          items: new Tally(),
          abilities: new Tally(),
          natures: new Tally(),
          moves: new Tally(),
          teammates: new Tally(),
          builds: new Tally(),
        }
        counts.set(pokemon, c)
      }
      c.sets++
      for (const [other] of team) if (other !== pokemon) c.teammates.add(other)
      if (!listed([pokemon, item, ability, nature, moves])) continue
      c.listed++
      if (item) c.items.add(item)
      if (ability) c.abilities.add(ability)
      if (nature) c.natures.add(nature)
      for (const m of moves) c.moves.add(m)
      c.builds.add(JSON.stringify([item, ability, nature, [...moves].sort()]))
    }
  }
  const data: MetaData = {}
  ;[...counts]
    .sort((a, b) => b[1].sets - a[1].sets || a[0].localeCompare(b[0]))
    .forEach(([pokemon, c], i) => {
      const meta: PokemonMeta = {
        rank: i + 1,
        usage: round(c.sets / teams.length),
        teams: c.listed,
        moves: c.moves.top(c.listed, Infinity) as Share<MoveId>[],
        items: c.items.top(c.listed, KEEP.list),
        abilities: c.abilities.top(c.listed, KEEP.list),
        natures: c.natures.top(c.listed, KEEP.list),
        teammates: c.teammates.top(c.sets, KEEP.list),
        builds: listedBuilds(
          [...c.builds].map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n),
          c.listed,
        ).map(({ id, n }) => {
          const [item, ability, nature, moves] = JSON.parse(id) as [
            ItemId | null,
            AbilityId | null,
            string | null,
            MoveId[],
          ]
          return { item, ability, nature, moves, share: round(n / c.listed) }
        }),
      }
      data[pokemon] = meta
    })
  return data
}

/** Shares to 4 decimals (0.01%), as the generated ones. */
const round = (x: number) => Math.round(x * 1e4) / 1e4

/** Each Pokémon's share of a regulation's tournament teams: its official events' once it has any (`usage.json`), its
 * online ones' until then (`loadOnlineSets`). Empty with neither. */
export async function regulationShares(regulation: string): Promise<Partial<Record<PokemonId, number>>> {
  const official = eventsOf(regulation)
  const out: Partial<Record<PokemonId, number>> = {}
  if (official.length) {
    const usage = await loadEventUsage()
    let teams = 0
    const count: Partial<Record<PokemonId, number>> = {}
    for (const e of official) {
      const u = usage[e.id]
      if (!u) continue
      teams += u.teams[0]
      for (const [id, n] of Object.entries(u.pokemon) as [PokemonId, NonNullable<EventUsage['pokemon'][PokemonId]>][])
        count[id] = (count[id] ?? 0) + n[0]
    }
    for (const [id, n] of Object.entries(count) as [PokemonId, number][]) if (teams) out[id] = n / teams
    return out
  }
  const sets = await loadOnlineSets(regulation)
  if (!sets?.teams) return out
  for (const [id, p] of Object.entries(sets.pokemon) as [PokemonId, OnlineParts][]) out[id] = p.teams / sets.teams
  return out
}
