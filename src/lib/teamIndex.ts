// Every event's teams loaded for the tournaments' timeline's search (`TournamentsView`), indexed to filter them fast:
// tens of thousands of teams, matched again at every filter offered (its count), highlighted (the preview) and picked.
// Each set is indexed once, under its Pokémon, item, ability and moves; each term (a Pokémon, one narrowed to a build,
// an item, an ability, a move) is matched once against the sets under its ID alone, and the teams running them marked
// (memoized until more teams are added). A plain filter (every term to pass) then looks only at the teams of its rarest
// term; any other at every team, each term a lookup.

import { ability, item, move, type PokemonId } from '@/data/dex'
import type { Entrant, EntrantsFile, Slot } from '@/data/tournaments'
import { filterKey, isPlain, passesGroups, positiveFilters } from '@/lib/filterGroups'
import { fold } from '@/lib/search'
import type { Detail, Term, TermFilters } from '@/lib/searchTerms'
import { isBuild } from '@/lib/teamFilters'

/** Whether a set has a term: is its Pokémon (with its details), or has its item, ability or move. */
const setHas = (slot: Slot, t: Term) =>
  t.kind === 'pokemon'
    ? isBuild(slot, t)
    : t.kind === 'item'
      ? slot[1] === t.id
      : t.kind === 'ability'
        ? slot[2] === t.id
        : t.kind === 'move'
          ? (slot[4] as readonly string[]).includes(t.id)
          : false

interface Matched {
  /** Whether each team has it, by its number. */
  bits: Uint8Array
  /** The teams that have it. */
  list: number[]
}

export class TeamIndex {
  /** Every team, by its number here. */
  readonly teams: Entrant[] = []
  /** Each team's event's ID. */
  readonly eventOf: string[] = []
  /** Each team's player's name folded for the search, once one's searched for. */
  private readonly names: string[] = []
  /** Each event's teams, by their numbers, by placing. */
  readonly byEvent = new Map<string, number[]>()
  private readonly sets: Slot[] = []
  private readonly setIds = new Map<Slot, number>()
  /** The teams running each set. */
  private readonly setTeams: number[][] = []
  /** The sets with each ID (Pokémon, item, ability, move). */
  private readonly byWord = new Map<string, number[]>()
  private memo = new Map<string, Matched>()

  /** Whether team `n`'s player's name has `q` (folded). */
  named(n: number, q: string) {
    return (this.names[n] ??= fold(this.teams[n]!.player)).includes(q)
  }

  /** A regulation's events' teams (`loadEntrants`), its sets added as they are, in one go: the fast way, for the
   * tens of thousands of a regulation's online events. */
  addFile(file: EntrantsFile) {
    const offset = this.sets.length
    for (const slot of file.sets) this.addSet(slot)
    for (const [event, entrants] of Object.entries(file.events)) {
      if (this.byEvent.has(event)) continue
      const ids: number[] = []
      for (const s of entrants) {
        const n = this.teams.length
        this.teams.push(s)
        this.eventOf.push(event)
        ids.push(n)
        // A team's sets are each another Pokémon's (Species Clause), so none twice.
        for (const id of s.ids) this.setTeams[offset + id]!.push(n)
      }
      this.byEvent.set(event, ids)
    }
    this.memo.clear()
  }

  /** An event's teams, once (an event under way's, from its standings). */
  add(event: string, entrants: readonly Entrant[]) {
    if (this.byEvent.has(event)) return
    const ids: number[] = []
    for (const s of entrants) {
      const n = this.teams.length
      this.teams.push(s)
      this.eventOf.push(event)
      ids.push(n)
      for (const slot of new Set(s.team)) this.setTeams[this.setIds.get(slot) ?? this.addSet(slot)]!.push(n)
    }
    this.byEvent.set(event, ids)
    this.memo.clear()
  }

  /** A set, filed under its Pokémon, item, ability and moves (none of them the same ID). */
  private addSet(slot: Slot) {
    const id = this.sets.length
    this.setIds.set(slot, id)
    this.sets.push(slot)
    this.setTeams.push([])
    const [mon, it, ab, , moves] = slot
    this.file(mon, id)
    if (it) this.file(it, id)
    if (ab) this.file(ab, id)
    for (const m of moves) this.file(m, id)
    return id
  }
  private file(word: string, id: number) {
    const list = this.byWord.get(word)
    if (list) list.push(id)
    else this.byWord.set(word, [id])
  }

  /** The teams with a term. */
  private matched(t: Term): Matched {
    const key = filterKey(t)
    let m = this.memo.get(key)
    if (m) return m
    m = { bits: new Uint8Array(this.teams.length), list: [] }
    for (const id of this.byWord.get(t.id) ?? [])
      if (setHas(this.sets[id]!, t))
        for (const n of this.setTeams[id]!)
          if (!m.bits[n]) {
            m.bits[n] = 1
            m.list.push(n)
          }
    this.memo.set(key, m)
    return m
  }

  /** Whether team `n` passes the filters. */
  passes(f: TermFilters, n: number) {
    return passesGroups(f, (t) => this.matched(t).bits[n] === 1)
  }

  /** The teams that may pass the filters, to test each of: plainly, those of their rarest term; else null, every one. */
  candidates(f: TermFilters): readonly number[] | null {
    if (!isPlain(f)) return null
    let best: number[] | null = null
    for (const t of positiveFilters(f)) {
      const { list } = this.matched(t)
      if (!best || list.length < best.length) best = list
    }
    return best
  }

  /** The teams of the events given passing the filters (and, with `q`, whose player's name has it), by event, by
   * placing. */
  passing(f: TermFilters, events: ReadonlySet<string>, q = ''): Map<string, number[]> {
    const out = new Map<string, number[]>()
    const take = (n: number) => {
      const e = this.eventOf[n]!
      if (!events.has(e) || (q && !this.named(n, q)) || !this.passes(f, n)) return
      const list = out.get(e)
      if (list) list.push(n)
      else out.set(e, [n])
    }
    const some = this.candidates(f)
    if (some) {
      for (const n of some) take(n)
      // Numbered by placing within each event, as added.
      for (const list of out.values()) list.sort((a, b) => a - b)
    } else for (const e of events) for (const n of this.byEvent.get(e) ?? []) take(n)
    return out
  }

  /** How many of the events given have a team passing the filters. */
  eventsPassing(f: TermFilters, events: ReadonlySet<string>): number {
    const some = this.candidates(f)
    if (!some) {
      let n = 0
      for (const e of events) if ((this.byEvent.get(e) ?? []).some((t) => this.passes(f, t))) n++
      return n
    }
    const seen = new Set<string>()
    for (const t of some) {
      const e = this.eventOf[t]!
      if (events.has(e) && !seen.has(e) && this.passes(f, t)) seen.add(e)
    }
    return seen.size
  }

  /** What a Pokémon's sets run in the events given, to narrow its filter to a build by: its items, abilities, natures and moves,
   * the most run first. */
  detailsOf(pid: PokemonId, events: ReadonlySet<string>): Detail[] {
    const n = new Map<string, { d: Detail; n: number }>()
    const add = (d: Detail, by: number) => {
      const key = filterKey(d)
      const x = n.get(key)
      if (x) x.n += by
      else n.set(key, { d, n: by })
    }
    for (const id of this.byWord.get(pid) ?? []) {
      const [p, it, ab, nat, moves] = this.sets[id]!
      if (p !== pid) continue
      const by = this.setTeams[id]!.filter((t) => events.has(this.eventOf[t]!)).length
      if (!by) continue
      if (it) add(item(it), by)
      if (ab) add(ability(ab), by)
      if (nat) add({ kind: 'nature', id: nat }, by)
      for (const m of moves) add(move(m), by)
    }
    return [...n.values()].sort((a, b) => b.n - a.n).map((x) => x.d)
  }
}
