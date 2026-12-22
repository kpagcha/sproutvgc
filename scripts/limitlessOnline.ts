// Online tournaments from Limitless (notes/archived/2026/12/online-tournaments.md): the grassroots events run on play.limitlesstcg.com,
// every one of Pokémon Champions' (Regulation M, from M-A's start), from its documented public API
// (`play.limitlesstcg.com/api`, docs.limitlesstcg.com/developer.html), not the undocumented one the official events
// come from (`limitlessVgc.ts`). Its list of VGC events (paged back to M-A's start) gives each one's format and
// players, so what's left out on those costs no request: Scarlet and Violet's (an SV format, or before M-A), and those
// under `MIN_PLAYERS`; the rest are three requests each (details, standings with every team in them, pairings). An
// event's regulation is its format when that's an M one; `CUSTOM` (every M-D event while Limitless hasn't M-D, and some
// organizers' choice) takes the one in force on its date (`STARTS`), its teams then checked against it (tera types, or
// Pokémon it hasn't, on most of them: SV's, left out for good), a name naming another regulation warned about, and any
// of it overridden by hand (`ONLINE_OVERRIDES`). One with no team lists, or too few of its field's (`MIN_COVERAGE`), is
// left out but kept in the skipped events (`skipped.json`) and read again on the runs within `RECHECK_DAYS` of it, in
// case its lists come later. No API key is needed: one, if given (`LIMITLESS_API_KEY`), only raises the rate limit.
// The requests follow the limit's headers and back off on a 429, and every response is cached; an event once generated
// is kept from its committed files, never requested again. A run reads at most `max` events anew, so the backfill (a few
// thousand) goes on over runs, each from where the last left off.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import type { Known, Match, Round, TeamSlot } from './limitlessVgc.ts'
import { slugOf } from './limitlessVgc.ts'
import { ALIASES, NO_ITEM } from './onlineAliases.ts'

const SITE = 'https://play.limitlesstcg.com'
const API = `${SITE}/api`
export const ONLINE_PROVIDER = { name: 'Limitless', url: `${SITE}/` }

/** The shape of what's generated for an online event: one generated in another is generated again, not kept. */
export const ONLINE_FORMAT = 1
/** The fewest players an event needs to be generated: under 8, two or three rounds among a few, adding nothing to usage
 * and costing requests (the site filters by size past it). */
export const MIN_PLAYERS = 8
/** The least share of its field with a team list an event needs: under it, its usage would lean to whoever's lists are
 * out (a top cut's alone, often). */
export const MIN_COVERAGE = 0.5
/** A team list's Pokémon as the dex has it, if it does (Limitless's own IDs and players' misspellings mapped by hand,
 * `onlineAliases.ts`). */
const speciesOf = (known: Known, id: string) => known.pokemon(ALIASES.pokemon[id] ?? id)
/** Each kind of name in a team list, as `ALIASES` keeps it. */
const KINDS = { item: 'items', ability: 'abilities', nature: 'natures', move: 'moves' } as const
/** How long after an event left out for its team lists it's read again for them: then it's left out for good. */
export const RECHECK_DAYS = 28
/** How often one left out for its team lists is read again meanwhile: once a day, however often the runs are. */
const RECHECK_HOURS = 24
/** How often one left out for good for its team lists is read again, while its regulation is the current one, in case
 * they come after all. */
const LATE_RECHECK_DAYS = 30
/** How often the whole list of events is read again, to find those Limitless lists late (results published days
 * after); between those, each run reads the latest pages alone, until one has nothing new. */
const FULL_LIST_HOURS = 24
/** How long after its start an event not over yet (`isOver`) is waited for: past it, one left unfinished (abandoned,
 * or a bracket Limitless shows unlike the others) is read as it stands. Until then, its pairings are read again on
 * each run. */
const OVER_WITHIN_DAYS = 3
/** The least time between two requests, and how many times one is tried on a 429 or a server's error. */
const GAP_MS = 250
const TRIES = 8
/** Events listed per page. */
const PAGE = 50

/** An online event, as `tournaments/online/index.json` has it: as an official one (`TournamentEvent`), but no Day 2,
 * type nor country, and its organizer, platform and Limitless ID. */
export interface OnlineEvent {
  /** Its name as a slug, with its year (`slugOf`), told apart from any other by its ID's end. */
  id: string
  /** A number for it, as official events have theirs: its Limitless ID's time (seconds since 1970), made unique. */
  n: number
  /** Its ID on Limitless. */
  key: string
  /** The shape it was generated in (`ONLINE_FORMAT`). */
  format: number
  name: string
  /** The day it started, in UTC, as an ISO date. */
  date: string
  /** Every player in its standings, and its top cut's (0 with none). */
  players: number
  topCut: number
  /** Its rounds: Swiss, then the top cut's. */
  rounds: number
  category: 'online'
  regulation: string
  organizer: { id: number; name: string }
  /** As Limitless has it: `SWITCH`, `SIM`… */
  platform: string
  provider: { name: string; url: string }
  /** Its standings on Limitless. */
  url: string
  /** The players whose team lists are there. */
  teams: number
  winner?: { player: string; country: string; team: string[] }
}

/** A player's placing at an online event, by placing: as an official one's (`Standing`), but no Day 2, and their
 * handle on Limitless (`player`, theirs across events; `name` is what they go by, which can change). */
export interface OnlineStanding {
  handle: string
  player: string
  country: string
  wins: number
  losses: number
  topCut?: true
  dropped?: number
  team: TeamSlot[]
}

/** Why an event was left out, kept to read it again (`lists`, `coverage`, within `RECHECK_DAYS`) or never to
 * (`regulation`: its teams aren't the regulation's; `final`: its lists never came). */
export interface Skipped {
  date: string
  reason: 'lists' | 'coverage' | 'regulation' | 'teams'
  final?: true
  /** When it was last read (ISO date): its date until then. */
  checked?: string
}
/** Why an event is left out for good at once, never read again (but by an override): its teams aren't its
 * regulation's, or it's played by teams of players (a 3v3), several sharing each placing. */
const FOR_GOOD: ReadonlySet<Skipped['reason']> = new Set(['regulation', 'teams'])

/** By hand, by Limitless ID: an event's regulation where its format and date get it wrong, or null to leave it out. */
export type Overrides = Readonly<Record<string, string | null>>

// The API's JSON, the little of it read.
interface ApiListed {
  id: string
  game: string
  format: string | null
  name: string
  /** When it started, in UTC. */
  date: string
  players: number
}
interface ApiDetails extends ApiListed {
  organizer?: { id: number; name: string }
  platform?: string | null
  decklists?: boolean
  phases?: { phase: number; type: string; rounds: number; mode?: string }[]
}
interface ApiSlot {
  id: string
  name?: string
  item?: string | null
  ability?: string | null
  attacks?: string[]
  nature?: string | null
  tera?: string | null
}
interface ApiStanding {
  player: string
  name: string
  country: string | null
  placing: number | null
  record?: { wins: number; losses: number; ties: number }
  decklist?: ApiSlot[] | null
  drop?: number | null
}
interface ApiPairing {
  round: number
  phase: number
  table?: number
  match?: string
  player1: string
  player2?: string | null
  winner?: string | number | null
}

/** An event read: its index entry, its standings by placing, its rounds. */
export interface OnlineRead {
  event: OnlineEvent
  standings: Record<string, OnlineStanding>
  rounds: Record<number, Round>
}

/** What a run made: the events to write (kept ones with their files as they were), and the skipped ones. */
export interface OnlineRun {
  events: (OnlineRead | { kept: OnlineEvent; files: Record<string, string> })[]
  skipped: Record<string, Skipped>
}

type Fetch = (url: string, init: { headers: Record<string, string> }) => Promise<Response>

/** Asked to fetch while it mustn't (`offline`). */
class Offline extends Error {}

export class LimitlessOnline {
  private cache: string
  private fetcher: Fetch
  private headers: Record<string, string>
  private update: boolean
  private offline: boolean
  requests = 0
  /** The names team lists gave that weren't read (misspelled, or what the regulation hasn't), by how many events gave
   * them, for the run's summary. */
  unread = new Map<string, number>()
  constructor(
    cache: string,
    options: { update: boolean; offline: boolean; userAgent: string; key?: string; fetch?: Fetch },
  ) {
    this.cache = cache
    this.update = options.update
    this.offline = options.offline
    this.fetcher = options.fetch ?? ((url, init) => fetch(url, init))
    this.headers = {
      'User-Agent': options.userAgent,
      Accept: 'application/json',
      ...(options.key ? { 'X-Access-Key': options.key } : {}),
    }
  }

  /** When the next request may start. */
  private next = 0
  /** A URL's JSON: one request at a time, `GAP_MS` apart, waiting out the rate limit when its headers say it's spent
   * (or on a 429, for as long as it says), retried on a server's error. */
  private async fetch(url: string): Promise<string> {
    if (this.offline) throw new Offline(url)
    for (let attempt = 1; ; attempt++) {
      await sleep(this.next - Date.now())
      this.next = Date.now() + GAP_MS
      this.requests++
      const res = await this.fetcher(url, { headers: this.headers }).catch((error: Error) => error)
      if (res instanceof Response) {
        const wait = waitOf(res)
        if (res.ok) {
          if (wait !== null && remainingOf(res) === 0) this.next = Math.max(this.next, Date.now() + wait)
          return await res.text()
        }
        if (res.status === 404) throw new Error(`Limitless has no ${url}`)
        if (res.status === 429 && attempt < TRIES) {
          const ms = wait ?? 60_000 * attempt
          console.log(`Limitless's rate limit reached: waiting ${Math.ceil(ms / 1000)} s`)
          this.next = Date.now() + ms
          continue
        }
        if (res.status < 500 || attempt === TRIES) throw new Error(`${url}: HTTP ${res.status}`)
      } else if (attempt === TRIES) throw new Error(`${url}: ${res.message}`)
      this.next = Date.now() + 2000 * attempt
    }
  }

  /** A URL's JSON through the cache, read again when `fresh` (and online). */
  private async cached<T>(path: string, file: string, fresh = false): Promise<T> {
    const at = join(this.cache, file)
    if ((fresh && !this.offline) || !existsSync(at)) {
      const body = await this.fetch(`${API}/${path}`)
      JSON.parse(body)
      mkdirSync(dirname(at), { recursive: true })
      writeFileSync(at, body)
      return JSON.parse(body) as T
    }
    return JSON.parse(readFileSync(at, 'utf8')) as T
  }

  /**
   * Every VGC event listed from the latest back to `since` (an ISO date). Updating, the whole list is read again once
   * every `FULL_LIST_HOURS` (the cached pages replaced); between those, the latest pages alone, until one has nothing
   * that isn't `known` (left out of the cache, so a page there, moved on since, loses none of its events), and the rest
   * through the cache. Not updating, the cache alone (offline, as far as it goes).
   */
  async listed(since: string, known: (e: ApiListed) => boolean): Promise<ApiListed[]> {
    const all: ApiListed[] = []
    const path = (page: number) => `tournaments?game=VGC&limit=${PAGE}&page=${page}`
    const done = (list: ApiListed[]) => list.length < PAGE || list.every((e) => e.date.slice(0, 10) < since)
    const take = (list: ApiListed[]) => all.push(...list.filter((e) => e.game === 'VGC' || !e.game))
    const online = this.update && !this.offline
    const marker = join(this.cache, 'lists', 'full.txt')
    const last = existsSync(marker) ? Date.parse(readFileSync(marker, 'utf8').trim()) : NaN
    const full = online && !(Date.now() - last < FULL_LIST_HOURS * 3600_000)
    if (online && !full)
      for (let page = 1; ; page++) {
        const list = JSON.parse(await this.fetch(`${API}/${path(page)}`)) as ApiListed[]
        take(list)
        if (done(list) || list.every(known)) break
      }
    for (let page = 1; ; page++) {
      let list: ApiListed[]
      try {
        list = await this.cached<ApiListed[]>(path(page), `lists/${page}.json`, full)
      } catch (error) {
        if (error instanceof Offline) break
        throw error
      }
      take(list)
      if (done(list)) break
    }
    if (full) {
      mkdirSync(dirname(marker), { recursive: true })
      writeFileSync(marker, new Date().toISOString())
    }
    console.log(`Limitless's list of events read ${full ? 'whole' : online ? 'from its latest' : 'from the cache'}`)
    // One listed on two pages, as the list moved on while it was read, once.
    return [...new Map(all.map((e) => [e.id, e])).values()].filter((e) => e.date.slice(0, 10) >= since)
  }

  /** An event's details, standings and pairings, through the cache (`fresh`, read again). */
  private async read(key: string, fresh: boolean) {
    const details = await this.cached<ApiDetails>(`tournaments/${key}/details`, `events/${key}/details.json`, fresh)
    const standings = await this.cached<ApiStanding[]>(
      `tournaments/${key}/standings`,
      `events/${key}/standings.json`,
      fresh,
    )
    const pairings = await this.cached<ApiPairing[]>(
      `tournaments/${key}/pairings`,
      `events/${key}/pairings.json`,
      fresh,
    )
    return { details, standings, pairings }
  }

  /**
   * A run: every Pokémon Champions event listed (from `starts`' earliest, or `since` when later), those kept from before
   * taken as they are, those left out before read again while they may yet pass, and at most `max` events read anew (0,
   * no limit), the latest first, so a run stopped or capped has the latest in and the backfill goes on back from where
   * it stopped. The addresses kept are taken before any is given, so an event keeps its address when another, read
   * later, shares its name. `taken`, the official events' addresses, which none may share. A Pokémon the dex hasn't, or what a
   * regulation hasn't in a team list, is left out, said so, never stopping the run (these aren't ours to fix).
   */
  async run(options: {
    starts: Readonly<Record<string, string>>
    overrides: Overrides
    before: ReadonlyMap<string, { event: OnlineEvent; files: Record<string, string> }>
    skippedBefore: Readonly<Record<string, Skipped>>
    taken: ReadonlySet<string>
    known: Known
    /** A regulation's legal Pokémon, if known, for the check of a `CUSTOM` event's teams. */
    rosterOf: (regulation: string) => ReadonlySet<string> | undefined
    max: number
    /** The earliest date (ISO) of the events read anew: those before it aren't requested, those kept stay. */
    since?: string
    /** How long (ms) the run reads events anew: past it, those left wait for the next run, what's read written. */
    budget?: number
    now?: number
  }): Promise<OnlineRun> {
    const { starts, overrides, known, rosterOf, max, budget } = options
    // Those kept follow the overrides too, one set since they were generated changing their regulation (or, null,
    // leaving them out) without reading them again.
    const before = new Map<string, { event: OnlineEvent; files: Record<string, string> }>()
    for (const [key, kept] of options.before) {
      const regulation = key in overrides ? overrides[key] : kept.event.regulation
      if (regulation) before.set(key, { ...kept, event: { ...kept.event, regulation } })
    }
    const now = options.now ?? Date.now()
    const started = Date.now()
    const today = new Date(now).toISOString().slice(0, 10)
    const current = regulationOf({ format: 'CUSTOM', date: today }, starts)
    const earliest = Object.values(starts).sort()[0]!
    const since = options.since && options.since > earliest ? options.since : earliest
    const skipped: Record<string, Skipped> = {}
    const events: OnlineRun['events'] = []
    const ids = new Set(options.taken)
    const ns = new Set<number>()
    let listed: ApiListed[]
    try {
      // Known: kept, left out before, or never read (too small, Scarlet and Violet's).
      listed = await this.listed(
        since,
        (e) =>
          before.has(e.id) ||
          e.id in options.skippedBefore ||
          e.players < MIN_PLAYERS ||
          (!(e.id in overrides) && !regulationOf(e, starts)),
      )
    } catch (error) {
      // Without the list (Limitless down), the events kept stay as they were.
      console.warn(`Limitless's list of events couldn't be read, the online events left as they were: ${error}`)
      return {
        events: [...before.values()].map(({ event, files }) => ({ kept: event, files })),
        skipped: { ...options.skippedBefore },
      }
    }
    const byKey = new Map(listed.map((e) => [e.id, e]))
    // Those kept, and those left out before, stay whether or not the list still has them (it may not, offline).
    for (const [key, { event }] of before) if (!byKey.has(key)) byKey.set(key, { ...toListed(event) })
    for (const [key, s] of Object.entries(options.skippedBefore)) if (!byKey.has(key)) skipped[key] = s

    for (const { event } of before.values()) {
      ids.add(event.id)
      ns.add(event.n)
    }
    let read = 0
    let waiting = 0
    let underWay = 0
    // By day, not time: an event kept knows only its day, so a run that keeps them all (`--update-showdown`) writes the
    // index in the same order as one that reads them anew, and the two don't conflict.
    const day = (e: ApiListed) => e.date.slice(0, 10)
    for (const e of [...byKey.values()].sort((a, b) => day(b).localeCompare(day(a)) || b.id.localeCompare(a.id))) {
      const key = e.id
      const kept = before.get(key)
      if (kept) {
        events.push({ kept: kept.event, files: kept.files })
        continue
      }
      const date = e.date.slice(0, 10)
      if (date < since) {
        if (key in options.skippedBefore) skipped[key] = options.skippedBefore[key]!
        continue
      }
      let regulation = key in overrides ? overrides[key]! : regulationOf(e, starts)
      if (!regulation || e.players < MIN_PLAYERS) continue
      const was = options.skippedBefore[key]
      // Left out before: read again only when due (an override set since reads it at once). Its teams not its
      // regulation's, or a team event, never; its team lists not in, once a day within `RECHECK_DAYS`, then once a month
      // while its regulation is the current one.
      if (was && !(key in overrides)) {
        const ago = now - Date.parse(was.checked ?? was.date)
        const due = FOR_GOOD.has(was.reason)
          ? false
          : was.final
            ? regulation === current && ago >= LATE_RECHECK_DAYS * 86400_000
            : ago >= RECHECK_HOURS * 3600_000
        if (!due) {
          skipped[key] = was
          continue
        }
      }
      const age = now - Date.parse(e.date)
      if (age < 0) continue
      if ((max && read >= max) || (budget && Date.now() - started > budget)) {
        waiting++
        if (was) skipped[key] = was
        continue
      }
      read++
      let got: Awaited<ReturnType<LimitlessOnline['read']>>
      try {
        // Read before and not over then (neither kept nor left out), its responses are read again, while it may yet
        // end: past that, the cache's are taken as they are.
        const pending = existsSync(join(this.cache, `events/${key}/pairings.json`))
        got = await this.read(key, !!was || (pending && age < (OVER_WITHIN_DAYS + 1) * 86400_000))
      } catch (error) {
        if (!(error instanceof Offline)) throw error
        if (was) skipped[key] = was
        continue
      }
      // Under way: the next run.
      if (!isOver(got.details, got.pairings) && age < OVER_WITHIN_DAYS * 86400_000) {
        underWay++
        if (was) skipped[key] = was
        continue
      }
      // An M format older than the regulation in force on its date (one set to M-C while Limitless had no M-D): the
      // dated one, when most of its teams have Pokémon the format's hasn't and the dated one has.
      const dated = regulationOf({ format: 'CUSTOM', date }, starts)
      if (!(key in overrides) && dated && regulation !== dated && (starts[regulation] ?? '') < (starts[dated] ?? '')) {
        const lists = got.standings.filter((p) => Array.isArray(p.decklist) && p.decklist.length)
        const share = (roster: ReadonlySet<string> | undefined) =>
          roster && lists.length
            ? lists.filter((p) => p.decklist!.some((x) => !roster.has(speciesOf(known, x.id) ?? `?${x.id}`))).length /
              lists.length
            : 0
        if (share(rosterOf(regulation)) > 0.5 && share(rosterOf(dated)) <= 0.5) {
          console.log(`Limitless's ${e.name} (${key}) set to Regulation ${regulation}, its teams ${dated}'s: ${dated}`)
          regulation = dated
        }
      }
      const result = this.build(e, regulation, got, known, rosterOf(regulation), !(key in overrides))
      if (result === null) {
        if (was) skipped[key] = was
        continue
      }
      if ('skip' in result) {
        const reason = result.skip
        const final = !FOR_GOOD.has(reason) && now - Date.parse(e.date) > RECHECK_DAYS * 86400_000
        skipped[key] = { date, reason, ...(final ? { final: true as const } : {}), checked: today }
        if (FOR_GOOD.has(reason) || !was) console.log(`Limitless's ${e.name} (${key}) left out: ${result.why}`)
        continue
      }
      // Styled letters (𝗡𝗲𝗺𝗲, fullwidth) as plain ones; a name with nothing left (emoji alone) its ID's end.
      let id = slugOf(e.name.normalize('NFKD'), date)
      if (id.startsWith('-')) id = `event-${key.slice(-6)}${id}`
      if (ids.has(id)) id = `${id}-${key.slice(-6)}`
      if (ids.has(id)) throw new Error(`Two tournaments would be ${id}: tell them apart in limitlessOnline.ts`)
      ids.add(id)
      let n = parseInt(key.slice(0, 8), 16) || 1
      while (ns.has(n)) n++
      ns.add(n)
      result.event.id = id
      result.event.n = n
      events.push(result)
    }
    if (this.unread.size)
      console.warn(
        `Online team lists' names left out (by events; the misspellings among them worth an entry in scripts/onlineAliases.ts): ${[
          ...this.unread,
        ]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
          .map(([slip, n]) => (n > 1 ? `${slip} ×${n}` : slip))
          .join(', ')}`,
      )
    if (waiting)
      console.log(
        `${waiting} online events left to read on the next runs (${max && read >= max ? `at most ${max} a run` : 'out of time'})`,
      )
    if (underWay) console.log(`${underWay} online events under way, read again on the next runs`)
    return { events, skipped }
  }

  /**
   * An event read into its index entry, standings and rounds, or why it's left out: no placings yet (null: next run),
   * no team lists or too few, or, unless its regulation was set by hand (`check`), a `CUSTOM` one
   * whose teams aren't its regulation's (tera types, or Pokémon `roster` hasn't, on most of them).
   */
  build(
    listed: ApiListed,
    regulation: string,
    { details, standings: all, pairings }: { details: ApiDetails; standings: ApiStanding[]; pairings: ApiPairing[] },
    known: Known,
    roster: ReadonlySet<string> | undefined,
    check: boolean,
  ): OnlineRead | { skip: Skipped['reason']; why: string } | null {
    const pokemonOf = (id: string) => speciesOf(known, id)
    const field = all.filter((p): p is ApiStanding & { placing: number } => typeof p.placing === 'number')
    // Over (`isOver`), or past the wait for it and taken as it stands: a match left undecided counts for neither player.
    if (!field.length) return null
    if (new Set(field.map((p) => p.placing)).size < field.length)
      return { skip: 'teams', why: 'played by teams of players, several sharing a placing' }
    const withLists = field.filter((p) => Array.isArray(p.decklist) && p.decklist.length)
    if (details.decklists === false || !withLists.length) return { skip: 'lists', why: 'no team lists' }
    const coverage = withLists.length / field.length
    if (coverage < MIN_COVERAGE)
      return { skip: 'coverage', why: `team lists for ${Math.round(coverage * 100)}% of its players` }
    if (check && (listed.format ?? 'CUSTOM') === 'CUSTOM') {
      const tera = withLists.filter((p) => p.decklist!.some((s) => s.tera)).length / withLists.length
      const foreign = roster
        ? withLists.filter((p) => p.decklist!.some((s) => !roster.has(pokemonOf(s.id) ?? `?${s.id}`))).length /
          withLists.length
        : 0
      if (tera > 0.5 || foreign > 0.5)
        return {
          skip: 'regulation',
          why: `its teams aren't Regulation ${regulation}'s (${Math.round(tera * 100)}% with tera types, ${Math.round(foreign * 100)}% with Pokémon it hasn't)`,
        }
      const named = nameRegulation(listed.name)
      if (named && named !== regulation)
        console.warn(
          `Limitless's ${listed.name} (${listed.id}) names Regulation ${named}, its date ${regulation}: an override, if it's ${named}'s (scripts/onlineOverrides.ts)`,
        )
    }

    // What its team lists name that the dex or the regulation hasn't, once each, for the run's summary (`unread`).
    const slips = new Set<string>()
    /** A name as the dex's ID, through the aliases kept by hand; null, and noted, when it isn't one the regulation has. */
    const checkId = (
      set: ReadonlySet<string>,
      what: 'item' | 'ability' | 'nature' | 'move',
      name: string | null | undefined,
    ) => {
      let id = name && !/:\s*$/.test(name) ? toId(name) : null
      if (id !== null && what === 'item' && NO_ITEM.has(id)) id = null
      if (id !== null) id = ALIASES[KINDS[what]][id] ?? id
      if (id === null || set.has(id)) return id
      slips.add(`${what} "${id}"`)
      return null
    }
    const standings: Record<string, OnlineStanding> = {}
    const placingOf = new Map<string, number>()
    for (const p of [...field].sort((a, b) => a.placing - b.placing)) {
      if (standings[p.placing]) throw new Error(`Limitless's ${listed.name} has placing ${p.placing} twice`)
      placingOf.set(p.player, p.placing)
      const team: TeamSlot[] = []
      for (const s of p.decklist ?? []) {
        const pokemon = pokemonOf(s.id)
        if (!pokemon) {
          slips.add(`Pokémon "${s.id}"`)
          continue
        }
        // A Mega holds its own stone, whatever the list spells it.
        const stone = known.stone?.(pokemon)
        const item = stone ?? checkId(known.items, 'item', s.item)
        team.push([
          (item && known.mega(pokemon, item)) || pokemon,
          item,
          checkId(known.abilities, 'ability', s.ability),
          checkId(known.natures, 'nature', s.nature),
          (s.attacks ?? []).flatMap((m) => checkId(known.moves, 'move', m) ?? []),
        ])
      }
      standings[p.placing] = {
        handle: p.player,
        player: p.name || p.player,
        country: p.country ?? '',
        wins: p.record?.wins ?? 0,
        losses: p.record?.losses ?? 0,
        ...(p.drop ? { dropped: p.drop } : {}),
        team,
      }
    }

    const rounds = roundsOf(pairings, details.phases ?? [], placingOf)
    const cutRounds = Object.values(rounds).filter((r) => r.phase === 3)
    for (const r of cutRounds)
      for (const [a, b] of r.matches) for (const p of [a, b]) if (p !== null && standings[p]) standings[p].topCut = true

    for (const slip of slips) this.unread.set(slip, (this.unread.get(slip) ?? 0) + 1)
    const first = standings[1]
    const event: OnlineEvent = {
      id: '',
      n: 0,
      key: listed.id,
      format: ONLINE_FORMAT,
      name: listed.name.trim(),
      date: listed.date.slice(0, 10),
      players: field.length,
      topCut: Object.values(standings).filter((s) => s.topCut).length,
      rounds: Object.keys(rounds).length,
      category: 'online',
      regulation,
      organizer: { id: details.organizer?.id ?? 0, name: details.organizer?.name ?? '' },
      platform: details.platform ?? '',
      provider: ONLINE_PROVIDER,
      url: `${SITE}/tournament/${listed.id}/standings`,
      teams: withLists.length,
      ...(first && { winner: { player: first.player, country: first.country, team: first.team.map(([p]) => p) } }),
    }
    return { event, standings, rounds }
  }
}

/** An event's regulation from its format (an M one), else, `CUSTOM` or none, the one in force on its date (`starts`):
 * none for an SV format, or before the earliest start. */
export function regulationOf(e: Pick<ApiListed, 'format' | 'date'>, starts: Readonly<Record<string, string>>) {
  const format = (e.format ?? 'CUSTOM').toUpperCase()
  if (/^M-[A-Z]$/.test(format)) return format
  if (format !== 'CUSTOM') return null
  const date = e.date.slice(0, 10)
  return (
    Object.entries(starts)
      .filter(([, start]) => start <= date)
      .sort((a, b) => b[1].localeCompare(a[1]))[0]?.[0] ?? null
  )
}

/** The regulation an event's name names, if any: "(REG M-D)", "Reg MD", "Regulation H". */
export function nameRegulation(name: string): string | null {
  const m = name.match(/\breg(?:ulation)?\.?\s*(?:set\s*)?(m\s*-?\s*[a-z]|[a-l])\b/i)
  if (!m) return null
  const code = m[1]!.replace(/[\s-]/g, '').toUpperCase()
  return code.length === 2 ? `${code[0]}-${code[1]}` : code
}

/**
 * Whether an event is over, as Limitless has no word for it: every match decided, each Swiss phase's rounds all played,
 * and its top cut's final played: a coded bracket's `T2-1`, a double one's `F` (and its reset, `R`, if played), or,
 * uncoded (a round per stage), every round of it.
 */
export function isOver(details: ApiDetails, pairings: readonly ApiPairing[]) {
  const phases = details.phases ?? []
  if (!phases.length || !pairings.length) return false
  if (pairings.some((m) => m.player2 && (m.winner === undefined || m.winner === null))) return false
  return phases.every((p) => {
    const inPhase = pairings.filter((m) => m.phase === p.phase)
    const rounds = new Set(inPhase.map((m) => m.round)).size
    if (!inPhase.length) return false
    if (/swiss/i.test(p.type)) return rounds >= p.rounds
    if (inPhase.some((m) => m.match === 'T2-1' || m.match === 'F')) return true
    return !inPhase.some((m) => m.match) && rounds >= p.rounds
  })
}

/**
 * Its rounds in order, each its matches by the players' placings: its Swiss phases' by their round, then its top cut's
 * (a phase that isn't Swiss), whose live bracket Limitless counts as one round, so split into the bracket's rounds by
 * who plays whom: a match is a round after the last either of its two played in. 1 for Swiss, 3 the top cut, as an
 * official event's rounds (no Day 2).
 */
export function roundsOf(
  pairings: readonly ApiPairing[],
  phases: readonly { phase: number; type: string }[],
  placingOf: ReadonlyMap<string, number>,
): Record<number, Round> {
  const isCut = (phase: number) => {
    const p = phases.find((x) => x.phase === phase)
    return !!p && !/swiss/i.test(p.type)
  }
  const at = (player: string | null | undefined) => (player ? (placingOf.get(player) ?? null) : null)
  const toMatch = (m: ApiPairing): Match | null => {
    const a = at(m.player1)
    if (a === null) return null
    const b = at(m.player2)
    const w = String(m.winner ?? '')
    return [a, b, w === m.player1 ? 1 : m.player2 && w === m.player2 ? 2 : 0]
  }
  const ordered = [...pairings].sort(
    (x, y) => x.phase - y.phase || x.round - y.round || (x.table ?? 0) - (y.table ?? 0),
  )
  const out: Record<number, Round> = {}
  let next = 1
  for (const phase of [...new Set(ordered.map((m) => m.phase))]) {
    const inPhase = ordered.filter((m) => m.phase === phase)
    if (!isCut(phase)) {
      for (const r of [...new Set(inPhase.map((m) => m.round))]) {
        const matches = inPhase
          .filter((m) => m.round === r)
          .map(toMatch)
          .filter((m): m is Match => m !== null)
        if (matches.length) out[next++] = { phase: 1, matches }
      }
      continue
    }
    // The bracket. A SINGLE_BRACKET phase has every match in one round, its stage in its code ("T8-3": the Top 8's
    // third match): the stages from the widest, each's matches by their number. A SINGLE_ELIMINATION one has no codes
    // but a round per stage, its matches by table.
    const code = (m: ApiPairing) => /^T(\d+)-(\d+)$/.exec(m.match ?? '')
    const coded = inPhase.every((m) => code(m))
    const stageOf = (m: ApiPairing) => (coded ? -Number(code(m)![1]) : m.round)
    const slotOf = (m: ApiPairing) => (coded ? Number(code(m)![2]) : (m.table ?? 0))
    for (const stage of [...new Set(inPhase.map(stageOf))].sort((x, y) => x - y)) {
      const matches = inPhase
        .filter((m) => stageOf(m) === stage)
        .sort((x, y) => slotOf(x) - slotOf(y))
        .map(toMatch)
        .filter((m): m is Match => m !== null)
      if (matches.length) out[next++] = { phase: 3, matches }
    }
  }
  return out
}

/** A kept event as its list entry, for one the list no longer has. */
const toListed = (e: OnlineEvent): ApiListed => ({
  id: e.key,
  game: 'VGC',
  format: e.regulation,
  name: e.name,
  date: `${e.date}T00:00:00.000Z`,
  players: e.players,
})

/** The online players across every event (`tournaments/online/players/`), by their Limitless handle (lowercased),
 * each with the name and country of their latest event and their events, the latest first: `[event number, placing,
 * wins, losses, how far they made it (0 Swiss, 2 the top cut), their six's Pokémon]`, as the official players' rows. */
export function onlinePlayersOf(
  events: readonly { n: number; date: string; standings: Record<string, OnlineStanding> }[],
): Record<string, [string, string, [number, number, number, number, number, string[]][]]> {
  const byHandle = new Map<string, [string, string, [number, number, number, number, number, string[]][]]>()
  for (const e of [...events].sort((a, b) => b.date.localeCompare(a.date) || b.n - a.n))
    for (const [placing, s] of Object.entries(e.standings)) {
      const key = s.handle.toLowerCase()
      let row = byHandle.get(key)
      if (!row) byHandle.set(key, (row = [s.player.trim().replace(/\s+/g, ' '), s.country, []]))
      row[2].push([e.n, Number(placing), s.wins, s.losses, s.topCut ? 2 : 0, s.team.map(([mon]) => mon)])
    }
  return Object.fromEntries([...byHandle].sort((a, b) => a[0].localeCompare(b[0])))
}

/** How long the rate limit's headers say to wait (`Retry-After`, or the reset of `X-RateLimit-Reset` /
 * `RateLimit-Reset`, in seconds from now or as a time), if they say. */
function waitOf(res: Response): number | null {
  const after = res.headers.get('retry-after')
  if (after) {
    const s = Number(after)
    if (Number.isFinite(s)) return s * 1000
    const at = Date.parse(after)
    if (Number.isFinite(at)) return Math.max(0, at - Date.now())
  }
  const reset = Number(res.headers.get('x-ratelimit-reset') ?? res.headers.get('ratelimit-reset') ?? NaN)
  if (!Number.isFinite(reset)) return null
  // A time (seconds since 1970) or how long from now.
  return reset > 1e9 ? Math.max(0, reset * 1000 - Date.now()) : reset * 1000
}

/** The requests left before the limit, if the headers say. */
function remainingOf(res: Response): number | null {
  const n = Number(res.headers.get('x-ratelimit-remaining') ?? res.headers.get('ratelimit-remaining') ?? NaN)
  return Number.isFinite(n) ? n : null
}

const sleep = (ms: number) => new Promise((wait) => setTimeout(wait, Math.max(0, ms)))

/** Showdown's IDs, its accents dropped first. */
const toId = (s: string) =>
  s
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
