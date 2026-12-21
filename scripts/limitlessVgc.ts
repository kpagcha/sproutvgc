// Official tournaments from Limitless VGC (notes/reference/usage-stats.md): each event of a regulation, its whole field's
// standings (every player's placing, record, whether they made Day 2 and the top cut, and when they dropped), the team
// each one brought, as whole sets (Pokémon, item, ability, nature, moves; no stat points, which team lists don't have),
// and every round's matches. Which events a regulation has, and of what type, comes from limitlessvgc.com's lists, whose
// event pages link their standings, and from the standings site's own list for an event over there that limitlessvgc.com
// lists under no regulation (it can take weeks to, or never, for one not run on RK9: Special Event Buenos Aires 2026,
// PlayLatam's), by date (`events`); the standings, matches and team lists come from the JSON its standings site
// (standings.limitlessvgc.com) loads, undocumented (`mew.limitlesstcg.com/labs/data/vgc`): one request for the
// standings, one per round for its matches, and one per player for their team list, about a thousand for a Regional.
// So the requests are paced (a few at once, at most 8 a second), say who's asking (`get`'s User-Agent, set by the generator), and are made
// once: every response is cached, and an event once generated is kept from its committed files (the generator's), never
// requested again. Both sites' robots.txt allow everything; RK9's terms forbid scraping, so its lists aren't read.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { OFFICIAL_OVERRIDES } from './officialOverrides.ts'

const SITE = 'https://limitlessvgc.com'
const STANDINGS = 'https://standings.limitlessvgc.com'
const API = 'https://mew.limitlesstcg.com/labs/data/vgc'
export const PROVIDER = { name: 'Limitless VGC', url: 'https://limitlessvgc.com/' }

/** The kinds of event it lists, by its filter's values, with the name we give each. */
const TYPES = {
  regional: 'regional',
  international: 'international',
  worlds: 'worlds',
  special: 'special',
  national: 'national',
  players_cup: 'playersCup',
  mbl: 'masterBallLeague',
} as const
export type EventType = (typeof TYPES)[keyof typeof TYPES]

/** How many requests at once, and the least time between two starting: at most 8 a second, to go easy on the sites. */
const PARALLEL = 4
const GAP_MS = 125
/** The division read: Masters, the one the meta is about. */
const DIVISION = 'MA'
/** The shape of what's generated for an event: an event generated in another is generated again, not kept. */
export const FORMAT = 3

export interface TournamentEvent {
  /** Its name as a slug, with its year (`slugOf`): its page's address. */
  id: string
  /** Its number on Limitless VGC, short, for the IDs of several events picked together; for one limitlessvgc.com
   * doesn't list, its number on the standings site negated. */
  n: number
  /** Its number on the standings site. */
  t: number
  /** The shape it was generated in (`FORMAT`). */
  format: number
  name: string
  /** The day it started, as an ISO date. */
  date: string
  country: string
  /** Every player in its standings, those who made Day 2, and the top cut's. */
  players: number
  day2: number
  topCut: number
  /** Its rounds: Swiss on Day 1 and Day 2, then the top cut's. */
  rounds: number
  type: EventType
  /** What kind of tournament it is, the datasets' category: Limitless VGC lists only official ones. */
  category: 'official'
  regulation: string
  provider: { name: string; url: string }
  /** Its standings on Limitless VGC. */
  url: string
  /** The players whose team lists are there. */
  teams: number
  /** Who won, and the Pokémon they brought, for the list of events to show without loading the standings. */
  winner?: { player: string; country: string; team: string[] }
}

/** An event under way, or over but not generated yet (its team lists may still be coming): as `TournamentEvent`, read
 * again on every run (`live`), its standings as they stand, with how far it's got. */
export interface LiveEvent extends TournamentEvent {
  live: {
    /** The round played or being played, counting on into the top cut, and its Swiss rounds (the standings site's
     * `rounds`, which leaves the top cut out). */
    round: number
    rounds: number
    /** In the top cut, its round's matches (1 the final, 2 the semifinals, …; not a power of two, a play-in). */
    cut?: number
    /** When its standings last changed, as an ISO time. */
    updated: string
    /** Over: its standings final, though not all its team lists may be in. */
    completed?: true
    /** Under way, who's first so far, their record, and their Pokémon if known. */
    leader?: { player: string; country: string; wins: number; losses: number; team: string[] }
  }
}

/** An event still to come, as Limitless VGC's list of them has it: no players nor standings yet, its regulation only
 * once announced, and its type told by its name (the list has no type of its own). */
export interface UpcomingEvent {
  /** Its number on Limitless VGC, which it keeps once it's over. */
  n: number
  name: string
  /** The day it starts, as an ISO date. */
  date: string
  country: string
  type?: EventType
  regulation?: string
  /** Its page on Limitless VGC, and the official one, its venue and registration, when the list links it. */
  url: string
  info?: string
}

/** A Pokémon as brought: its ID (a Mega's when it holds its Mega Stone, as Smogon's stats count it), then its item,
 * ability and nature (Showdown IDs, null when the list doesn't say), then its moves. Without a team list, the Pokémon
 * alone (the rest null, no moves). */
export type TeamSlot = [pokemon: string, item: string | null, ability: string | null, nature: string | null, string[]]

export interface Standing {
  placing: number
  player: string
  country: string
  wins: number
  losses: number
  /** Whether they made Day 2, and the top cut. */
  day2?: true
  topCut?: true
  /** The round they dropped in, if they did. */
  dropped?: number
  team: TeamSlot[]
}

/** A round's matches, each its two players by placing (the second null for a bye) and who won: 1 the first, 2 the
 * second, 0 neither (a tie, or not played); a match of an event under way still being played has a 1 after them
 * (neither won yet). Its phase: 1 Day 1's Swiss, 2 Day 2's, 3 the top cut. */
export interface Round {
  phase: number
  matches: Match[]
}
export type Match = [number, number | null, 0 | 1 | 2] | [number, number | null, 0, 1]

/** What the dex has, to check the site's names against: a Pokémon's ID by its Limitless ID, or whether an ID exists. */
export interface Known {
  pokemon: (id: string) => string | undefined
  moves: ReadonlySet<string>
  items: ReadonlySet<string>
  abilities: ReadonlySet<string>
  natures: ReadonlySet<string>
  /** The Mega a Pokémon holding an item becomes, when the item is its Mega Stone. */
  mega: (pokemon: string, item: string) => string | undefined
  /** A Mega's own stone, the item it must hold (the online events' lists, whose item may be misspelled). */
  stone?: (pokemon: string) => string | undefined
}

type Get = (url: string) => Promise<Buffer | null>

/** What's known of an event before its standings are read: from limitlessvgc.com's list of a regulation's events, or
 * for one under way, its list of those to come and the standings site's. */
export type EventInfo = Omit<TournamentEvent, 'teams' | 't' | 'format' | 'day2' | 'topCut' | 'rounds'>

// The standings site's JSON, the little of it read.
interface ApiTournament {
  round: number
  completed: number
  /** Its Swiss rounds (not the top cut's, which `round` counts on into); when its standings last changed, in UTC. */
  rounds?: number
  updated_at?: string
  type?: string
  city?: string
  country?: string | null
}
/** An event as the standings site's list of them has it. */
export interface ApiListed {
  id: number
  type: string
  city: string
  country: string | null
  /** Its days, where it's held ("October 31–November 1, 2026"). */
  date?: string
  /** When it started, in UTC ("2026-10-24 14:30:00"). */
  utc_start: string
  started: number
  completed: number
}
interface ApiStanding {
  tp_id: number
  name: string
  country: string | null
  /** None for a player disqualified. */
  placement: number | null
  wins: number
  losses: number
  day2: number
  topcut: number
  dropped: number
  drop_round: number | null
  teamlist: number
  team: string | null
}
interface ApiSlot {
  id: string
  item: string | null
  ability: string | null
  nature: string | null
  moves: string[]
}
/** A match, its two players by their number in the event (as the standings' `tp_id`; the second none for a bye) and
 * the winner's (another, -1, when neither won). */
interface ApiMatch {
  player1: number
  player2: number | null
  winner: number | null
  /** Whether it's over: 0 for one still being played, at an event under way. */
  completed?: number
}

/** Asked to fetch while it mustn't (`offline`): what the event would have needed. */
class Offline extends Error {}

export class LimitlessVgc {
  private cache: string
  private get: Get
  /** Whether to read the lists of events again, for new ones, rather than take them from the cache. */
  private update: boolean
  /** Whether to make no requests at all, generating from the cache alone: an event it hasn't whole is left out. */
  private offline: boolean
  /** The requests made so far this run. */
  requests = 0
  constructor(cache: string, get: Get, options: { update: boolean; offline: boolean }) {
    this.cache = cache
    this.get = get
    this.update = options.update
    this.offline = options.offline
  }

  /** When the next request may start, so that they start `GAP_MS` apart at least, however many are waiting. */
  private next = 0
  private async fetch(url: string): Promise<string> {
    if (this.offline) throw new Offline(url)
    const start = Math.max(Date.now(), this.next)
    this.next = start + GAP_MS
    await new Promise((wait) => setTimeout(wait, Math.max(0, start - Date.now())))
    this.requests++
    const body = await this.get(url)
    if (!body) throw new Error(`Limitless VGC has no ${url}`)
    return body.toString('utf8')
  }

  /** A URL's body, through the cache unless `fresh` (and online). */
  private async cached(url: string, file: string, fresh = false): Promise<string> {
    const path = join(this.cache, file)
    if ((fresh && !this.offline) || !existsSync(path)) {
      const body = await this.fetch(url)
      mkdirSync(dirname(path), { recursive: true })
      writeFileSync(path, body)
      return body
    }
    return readFileSync(path, 'utf8')
  }

  /** The standings site's JSON, its `message`, through the cache. */
  private async api<T>(path: string, file: string, fresh = false): Promise<T> {
    const body = JSON.parse(await this.cached(`${API}/${path}`, `api/${file}`, fresh)) as { ok: boolean; message: T }
    if (!body.ok) throw new Error(`Limitless VGC's ${path}: ${JSON.stringify(body.message)}`)
    return body.message
  }

  /**
   * Every event of a regulation, oldest first: those limitlessvgc.com lists under it, by their number there, and those
   * over on the standings site that it lists under none of `regulations` (theirs told by the standings their pages
   * link: `generated`'s, by their number there, else read from the page), by their number there negated, each under
   * the regulation of `regulations` started last by its start (each one's first listed event), or the one set by hand
   * (`OFFICIAL_OVERRIDES`).
   */
  async events(
    regulation: string,
    regulations: readonly string[],
    generated: ReadonlyMap<number, number>,
  ): Promise<number[]> {
    const lists = new Map<string, Map<number, EventInfo>>()
    for (const r of regulations) lists.set(r, await this.listed(r))
    if (!this.covered) {
      this.covered = new Set()
      for (const list of lists.values())
        for (const [n, info] of list) {
          const t = generated.get(n) ?? (await this.standingsNumber(n, info))
          if (t) this.covered.add(t)
        }
    }
    const covered = this.covered
    const starts = [...lists]
      .flatMap(([r, list]) => (list.size ? [[r, [...list.values()].map((e) => e.date).sort()[0]!] as const] : []))
      .sort((a, b) => b[1].localeCompare(a[1]))
    const unlisted = (await this.standingsList())
      .filter((l) => l.completed && !covered.has(l.id) && TYPE_OF[l.type])
      .filter((l) => {
        const date = standingsInfo(l, regulation).date
        return (OFFICIAL_OVERRIDES[l.id] ?? starts.find(([, start]) => start <= date)?.[0]) === regulation
      })
      .map((l) => standingsInfo(l, regulation))
    for (const info of unlisted)
      console.log(`Limitless VGC's ${info.name} is on the standings site alone: taken from there`)
    return [...lists.get(regulation)!.values(), ...unlisted]
      .sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n)
      .map((e) => e.n)
  }

  /** The standings site's events limitlessvgc.com lists, by their number there, once read (`events`). */
  private covered?: Set<number>

  /** The standings site's list of its events: read again when updating, else through the cache. */
  private async standingsList(): Promise<ApiListed[]> {
    return this.api<ApiListed[]>('tournaments', 'lists/standings.json', this.update)
  }

  /** The number on the standings site of an event limitlessvgc.com lists, from the link on its page, if it has one. */
  private async standingsNumber(n: number, info: Pick<EventInfo, 'name'>): Promise<number | undefined> {
    const page = await this.cached(`${SITE}/tournaments/${n}`, `events/${n}.html`)
    const t = Number(page.match(/standings\.limitlessvgc\.com\/(\d+)\/standings/)?.[1])
    if (!t) console.warn(`Limitless VGC's ${info.name} links no standings yet`)
    return t || undefined
  }

  /** The events still to come, soonest first, from its list of them: read again when updating, else through the cache;
   * nothing offline with none cached. */
  async upcoming(): Promise<UpcomingEvent[] | null> {
    let html: string
    try {
      html = await this.cached(`${SITE}/tournaments/upcoming`, 'lists/upcoming.html', this.update)
    } catch (error) {
      if (error instanceof Offline) return null
      throw error
    }
    const events: UpcomingEvent[] = []
    for (const row of html.split(/(?=<tr data-date=)/).slice(1)) {
      const m = row.match(
        /^<tr data-date="([\d-]+)" data-country="([^"]*)"\s+data-name="([^"]*)" data-format="([^"]*)"[\s\S]*?<a href="\/tournaments\/(\d+)">/,
      )
      if (!m) continue
      const name = decode(m[3]!)
      const info = row.split('</tr>')[0]!.match(/<a href="(https?:\/\/[^"]+)"/)?.[1]
      const type = typeOf(name)
      events.push({
        n: Number(m[5]),
        name,
        date: m[1]!,
        country: m[2]!,
        ...(type && { type }),
        ...(m[4] && { regulation: m[4].toUpperCase() }),
        url: `${SITE}/tournaments/${m[5]}`,
        ...(info && { info: decode(info) }),
      })
    }
    return events.sort((a, b) => a.date.localeCompare(b.date) || a.n - b.n)
  }

  /**
   * An event, its standings and its rounds, or nothing while it isn't over (its standings aren't final) or, offline,
   * while the cache hasn't all of it. Stops on any Pokémon the dex doesn't have when `strict` (the current regulation's:
   * most likely a name of ours to fix); else leaves it out, saying so (a past regulation's, which may have what the dex
   * no longer does). An item, ability, move or nature the regulation hasn't is a player's slip on their team list, not
   * ours: left out, said so, either way.
   */
  async event(
    n: number,
    regulation: string,
    known: Known,
    strict: boolean,
  ): Promise<{ event: TournamentEvent; standings: Standing[]; rounds: Record<number, Round> } | null> {
    let info: EventInfo | undefined
    try {
      // One limitlessvgc.com doesn't list (`events`), from the standings site's list.
      if (n < 0) {
        const l = (await this.standingsList()).find((e) => e.id === -n)
        if (!l) throw new Error(`Limitless VGC's standings site has no event ${-n}`)
        info = standingsInfo(l, regulation)
      } else {
        info = (await this.listed(regulation)).get(n)
        if (!info) throw new Error(`Limitless VGC doesn't list event ${n} under Regulation ${regulation}`)
      }
      return await this.read(n, info, regulation, known, strict)
    } catch (error) {
      if (!(error instanceof Offline)) throw error
      console.warn(`Limitless VGC's ${info?.name ?? `event ${n}`} isn't all in the cache: left out (offline)`)
      return null
    }
  }

  private async read(n: number, info: EventInfo, regulation: string, known: Known, strict: boolean) {
    // Its page links its standings, by their number there; one it doesn't list is by that number already.
    const t = n < 0 ? -n : await this.standingsNumber(n, info)
    if (!t) throw new Error(`Limitless VGC's ${info.name} links no standings`)
    // Until it's over, its state is read again each run; once it is, what's cached is final.
    const cachedOver = (() => {
      const path = join(this.cache, `api/${t}/tournament.json`)
      return (
        existsSync(path) && (JSON.parse(readFileSync(path, 'utf8')) as { message: ApiTournament }).message.completed
      )
    })()
    const tournament = await this.api<ApiTournament>(
      `tournament?id=${t}&division=${DIVISION}`,
      `${t}/tournament.json`,
      !cachedOver,
    )
    if (!tournament.completed) {
      console.warn(`Limitless VGC's ${info.name} isn't over yet: left out until it is`)
      return null
    }
    return this.field(t, tournament, info, regulation, known, strict, `${t}`, !cachedOver)
  }

  /** The events on the standings site under way, and those over within the last `days` days, but for those generated
   * already (`skip`, by their number there): what `liveEvent` reads. */
  async underWay(skip: ReadonlySet<number>, days: number): Promise<ApiListed[]> {
    const listed = await this.api<ApiListed[]>('tournaments', 'live/tournaments.json', true)
    const since = Date.now() - days * 24 * 60 * 60 * 1000
    return listed.filter(
      (l) => l.started && !skip.has(l.id) && (!l.completed || Date.parse(`${l.utc_start.replace(' ', 'T')}Z`) >= since),
    )
  }

  /** An event under way (or just over, not generated yet), as it stands: its standings, its rounds so far (a match
   * still being played marked so) and the team lists published so far, read again on every call but for the team lists,
   * which don't change once published. Kept apart from the cache of the events generated (`api/live/`), so a final
   * read of it once it's over isn't of these. Not strict: what the dex hasn't is left out, said so. */
  async liveEvent(t: number, info: EventInfo, regulation: string, known: Known) {
    const tournament = await this.api<ApiTournament>(
      `tournament?id=${t}&division=${DIVISION}`,
      `live/${t}/tournament.json`,
      true,
    )
    const read = await this.field(t, tournament, info, regulation, known, false, `live/${t}`, true)
    const updated = tournament.updated_at ? new Date(`${tournament.updated_at.replace(' ', 'T')}Z`) : new Date()
    const first = read.standings.find((s) => s.placing === 1)
    const current = read.rounds[tournament.round]
    const event: LiveEvent = {
      ...read.event,
      live: {
        round: tournament.round,
        rounds: tournament.rounds ?? tournament.round,
        ...(current?.phase === 3 ? { cut: current.matches.length } : {}),
        updated: updated.toISOString(),
        ...(tournament.completed ? { completed: true as const } : {}),
        ...(!tournament.completed &&
          first && {
            leader: {
              player: first.player,
              country: first.country,
              wins: first.wins,
              losses: first.losses,
              team: first.team.map(([p]) => p),
            },
          }),
      },
    }
    // Under way, no one has won yet.
    if (!tournament.completed) delete event.winner
    return { ...read, event }
  }

  /** An event's standings, team lists and rounds, as read into `dir` of the cache (`fresh`, read again), its team lists
   * always into its own. */
  private async field(
    t: number,
    tournament: ApiTournament,
    info: EventInfo,
    regulation: string,
    known: Known,
    strict: boolean,
    dir: string,
    fresh: boolean,
  ) {
    const q = `tournamentId=${t}&division=${DIVISION}`
    const all = await this.api<ApiStanding[]>(`standings?${q}`, `${dir}/standings.json`, fresh)
    // Its standings, those disqualified left out (they have no placing): their matches stay, their opponents' results
    // standing, against no one.
    const field = all.filter((p): p is ApiStanding & { placement: number } => p.placement !== null)
    if (field.length < all.length)
      console.log(`Limitless VGC's ${info.name}: ${all.length - field.length} disqualified, left out of the standings`)
    const lists = field.filter((p) => p.teamlist).length
    const uncached = field.filter((p) => p.teamlist && !existsSync(join(this.cache, `api/${t}/teams/${p.tp_id}.json`)))
    if (uncached.length && !this.offline) {
      console.log(
        `Limitless VGC's ${info.name}: ${uncached.length} team lists to fetch, about ${Math.ceil((uncached.length * GAP_MS) / 60000)} minutes`,
      )
      // Fetched a few at once into the cache, then read from it in order below.
      await inParallel(uncached, (p) =>
        this.api(`teamlist?tournamentId=${t}&playerId=${p.tp_id}`, `${t}/teams/${p.tp_id}.json`),
      )
    }
    // Its rounds' pairings, likewise.
    await inParallel(
      Array.from({ length: tournament.round }, (_, i) => i + 1),
      (r) => this.api(`pairings?${q}&round=${r}`, `${dir}/pairings/${r}.json`, fresh),
    )

    const unknown = new Set<string>()
    const slips = new Set<string>()
    // A list leaving one out has its label alone ("Held Item:").
    const check = (set: ReadonlySet<string>, what: string, name: string | null) => {
      const id = name && !/:\s*$/.test(name) ? toId(name) : null
      if (id === null || set.has(id)) return id
      slips.add(`${what} "${id}"`)
      return null
    }
    const pokemonOf = (limitless: string) => {
      const id = known.pokemon(limitless)
      if (!id) unknown.add(`Pokémon "${limitless}"`)
      return id
    }

    const standings: Standing[] = []
    const placingOf = new Map<number, number>()
    for (const p of [...field].sort((a, b) => a.placement - b.placement)) {
      if (standings.some((s) => s.placing === p.placement))
        throw new Error(`Limitless VGC's ${info.name} has placing ${p.placement} twice`)
      placingOf.set(p.tp_id, p.placement)
      const slots = p.teamlist
        ? await this.api<ApiSlot[]>(`teamlist?tournamentId=${t}&playerId=${p.tp_id}`, `${t}/teams/${p.tp_id}.json`)
        : null
      const team: TeamSlot[] = []
      if (slots) {
        for (const s of slots) {
          const pokemon = pokemonOf(s.id)
          if (!pokemon) continue
          const item = check(known.items, 'item', s.item)
          team.push([
            (item && known.mega(pokemon, item)) || pokemon,
            item,
            check(known.abilities, 'ability', s.ability),
            check(known.natures, 'nature', s.nature),
            s.moves.flatMap((m) => check(known.moves, 'move', m) ?? []),
          ])
        }
      } else {
        // No team list: the Pokémon alone, as its standings name them.
        for (const s of (p.team ?? '').split(',').filter(Boolean)) {
          const pokemon = pokemonOf(s)
          if (pokemon) team.push([pokemon, null, null, null, []])
        }
      }
      standings.push({
        placing: p.placement,
        player: p.name,
        country: p.country ?? '',
        wins: p.wins,
        losses: p.losses,
        ...(p.day2 ? { day2: true as const } : {}),
        ...(p.topcut ? { topCut: true as const } : {}),
        ...(p.dropped && p.drop_round ? { dropped: p.drop_round } : {}),
        team,
      })
    }

    // Its rounds, each's matches by the players' placings, and its phase, from who plays it (the pairings don't say):
    // the top cut's when only the top cut's players do, Day 2's when only Day 2's, else Day 1's.
    const rounds: Record<number, Round> = {}
    const byPlacing = new Map(standings.map((st) => [st.placing, st]))
    for (let r = 1; r <= tournament.round; r++) {
      const matches = await this.api<ApiMatch[]>(`pairings?${q}&round=${r}`, `${dir}/pairings/${r}.json`)
      const at = (id: number | null) => (id === null ? null : (placingOf.get(id) ?? null))
      const pairs = matches.flatMap(({ player1, player2, winner, completed }): Match[] => {
        const a = at(player1)
        if (a === null) return []
        if (completed === 0) return [[a, at(player2), 0, 1]]
        const won = winner === player1 ? 1 : winner !== null && winner === player2 ? 2 : 0
        return [[a, at(player2), won]]
      })
      const playing = pairs.flatMap(([a, b]) => (b === null ? [a] : [a, b])).map((p) => byPlacing.get(p))
      const phase = !playing.length
        ? 0
        : playing.every((st) => st?.topCut)
          ? 3
          : playing.every((st) => st?.day2)
            ? 2
            : 1
      rounds[r] = { phase, matches: pairs }
    }

    if (unknown.size) {
      const msg = `Limitless VGC's ${info.name} (Regulation ${regulation}) names what the dex hasn't: ${[...unknown].join(', ')}`
      if (strict) throw new Error(msg)
      console.warn(`${msg} (left out)`)
    }
    if (slips.size)
      console.warn(
        `Limitless VGC's ${info.name}: team lists name what Regulation ${regulation} hasn't, left out: ${[...slips].join(', ')}`,
      )
    const first = standings.find((s) => s.placing === 1)
    const winner = first && { player: first.player, country: first.country, team: first.team.map(([p]) => p) }
    const event: TournamentEvent = {
      ...info,
      t,
      format: FORMAT,
      players: standings.length,
      day2: standings.filter((s) => s.day2).length,
      topCut: standings.filter((s) => s.topCut).length,
      rounds: tournament.round,
      url: `${STANDINGS}/${t}/standings`,
      teams: lists,
      ...(winner && { winner }),
    }
    return { event, standings, rounds }
  }

  /** The regulation's events as its lists give them, one list per type of event (its format on the site is "m-c"),
   * read once a run: through the cache, unless updating. */
  private lists = new Map<string, Map<number, EventInfo>>()
  private async listed(regulation: string) {
    let byEvent = this.lists.get(regulation)
    if (!byEvent) {
      byEvent = new Map()
      for (const [type, name] of Object.entries(TYPES)) {
        const html = await this.cached(
          `${SITE}/tournaments?time=all&type=${type}&format=${format(regulation)}&region=all`,
          `lists/${format(regulation)}-${type}.html`,
          this.update,
        )
        for (const row of html.split(/(?=<tr data-date=)/).slice(1)) {
          const m = row.match(
            /^<tr data-date="([\d-]+)" data-country="([^"]*)"\s+data-name="([^"]*)" data-format="[^"]*"\s+data-players="(\d+)"[\s\S]*?<a href="\/tournaments\/(\d+)">/,
          )
          if (!m) continue
          const id = Number(m[5])
          byEvent.set(id, {
            id: slugOf(decode(m[3]!), m[1]!),
            n: id,
            name: decode(m[3]!),
            date: m[1]!,
            country: m[2]!,
            players: Number(m[4]),
            type: name,
            category: 'official' as const,
            regulation,
            provider: PROVIDER,
            url: `${SITE}/tournaments/${id}`,
          })
        }
      }
      this.lists.set(regulation, byEvent)
    }
    return byEvent
  }
}

/**
 * An event's name as a slug, for its page's address: lowercased, accents dropped, what's after a comma left out (a
 * Regional's state, an International's city: "Regional Louisville, KY" is `regional-louisville`, "NAIC 2026, New
 * Orleans" is `naic-2026`), the World Championships `worlds`, and its year added when the name hasn't one
 * (`regional-nice-2026`, `worlds-2026`). Two events of one name and year are told apart by the generator.
 */
export function slugOf(name: string, date: string): string {
  const slug = name
    .split(',')[0]!
    .normalize('NFD')
    .toLowerCase()
    .replace(/world championships?/, 'worlds')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return /\b\d{4}\b/.test(slug) ? slug : `${slug}-${date.slice(0, 4)}`
}

/** An event's type by its name, for the list of those to come, which has no type of its own: "Regional Puebla",
 * "Special Event Lima", "LAIC 2026–27, São Paulo", "World Championships 2027". */
function typeOf(name: string): EventType | undefined {
  if (/^regional\b/i.test(name)) return 'regional'
  if (/^special event\b/i.test(name)) return 'special'
  if (/\b[A-Z]{2}IC\b/.test(name) || /international/i.test(name)) return 'international'
  if (/world championships?/i.test(name)) return 'worlds'
  if (/players'? cup/i.test(name)) return 'playersCup'
  if (/master ball league/i.test(name)) return 'masterBallLeague'
  if (/national/i.test(name)) return 'national'
  return undefined
}

/** An event's type by the standings site's. */
export const TYPE_OF: Partial<Record<string, EventType>> = {
  regional: 'regional',
  international: 'international',
  worlds: 'worlds',
  special: 'special',
  national: 'national',
}

/** How the standings site's types are named, for an event it alone names (it has its city alone). */
const TYPE_NAMES: Partial<Record<string, string>> = {
  regional: 'Regional',
  special: 'Special Event',
  international: 'International',
  national: 'National Championships',
  worlds: 'World Championships',
}

const MONTHS = [
  'january',
  'february',
  'march',
  'april',
  'may',
  'june',
  'july',
  'august',
  'september',
  'october',
  'november',
  'december',
]

/** The day an event on the standings site starts where it's held, from its days ("October 31–November 1, 2026"), else
 * its start in UTC (a day early for one held east of it). */
function startOf(l: ApiListed): string {
  const m = l.date?.match(/^([A-Za-z]+) (\d{1,2})\b.*\b(\d{4})$/)
  const month = m ? MONTHS.indexOf(m[1]!.toLowerCase()) : -1
  return m && month >= 0
    ? `${m[3]}-${String(month + 1).padStart(2, '0')}-${m[2]!.padStart(2, '0')}`
    : l.utc_start.slice(0, 10)
}

/** What's known of an event from the standings site's list alone (one limitlessvgc.com doesn't list): named after its
 * type and city ("Special Event Buenos Aires"), its `n` its number there negated, its page its standings. */
export function standingsInfo(l: ApiListed, regulation: string): EventInfo {
  const name = `${TYPE_NAMES[l.type] ?? `${l.type.charAt(0).toUpperCase()}${l.type.slice(1)}`} ${l.city}`
  const date = startOf(l)
  return {
    id: slugOf(name, date),
    n: -l.id,
    name,
    date,
    country: l.country ?? '',
    players: 0,
    type: TYPE_OF[l.type] ?? 'regional',
    category: 'official',
    regulation,
    provider: PROVIDER,
    url: `${STANDINGS}/${l.id}/standings`,
  }
}

/** `task` on each of `items`, `PARALLEL` at a time, failing as soon as one does. */
async function inParallel<T>(items: readonly T[], task: (item: T) => Promise<unknown>): Promise<void> {
  let i = 0
  const worker = async () => {
    while (i < items.length) await task(items[i++]!)
  }
  await Promise.all(Array.from({ length: Math.min(PARALLEL, items.length) }, worker))
}

/** A regulation's format on the site: "M-C" is "m-c". */
const format = (regulation: string) => regulation.toLowerCase()

/** Showdown's IDs, its accents dropped first ("Naïve" is `naive`). */
const toId = (s: string) =>
  s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

/** The HTML entities the site's text uses. */
const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([\da-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
