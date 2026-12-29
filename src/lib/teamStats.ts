// The Teams page's numbers (`TeamsView`): of the teams counted, each Pokémon's share, the teams with a core (the
// Pokémon picked, any number), what goes with it most, the compositions (the same six, whatever their sets) and the most
// common cores of a size.

import type { PokemonId } from '@/data/dex'
import type { TeamEntry } from '@/data/teams'
import type { Detail } from '@/lib/searchTerms'
import { isBuild } from '@/lib/teamFilters'
import type { PokemonStat } from '@/lib/tournamentStats'

/** A team's or a group of teams' numbers: how many, their share of all those counted, how many made the top cut, their
 * matches won and lost, and the best placed. */
export interface TeamNumbers {
  n: number
  share: number
  cut: number
  wins: number
  losses: number
  best: TeamEntry
}

/** Win rates only from this many teams up: under it, a few players' runs. */
export const MIN_TEAMS = 5

/** A group's win rate, its matches won of those played; null with none. */
export const winRate = (x: Pick<TeamNumbers, 'wins' | 'losses'>) =>
  x.wins + x.losses ? x.wins / (x.wins + x.losses) : null

/** Whether a team placed better than another: the top cut first, then by placing over the field's size (5th of 1,000
 * before 5th of 30), then the larger event. */
export function betterPlaced(
  a: Pick<TeamEntry, 'event' | 'placing' | 'stage'>,
  b: Pick<TeamEntry, 'event' | 'placing' | 'stage'>,
) {
  if (a.stage !== b.stage) return a.stage > b.stage
  const ra = a.placing / Math.max(1, a.event.players)
  const rb = b.placing / Math.max(1, b.event.players)
  return ra !== rb ? ra < rb : a.event.players > b.event.players
}

/** The numbers of some teams, out of `total`. */
export function numbersOf(teams: readonly TeamEntry[], total: number): TeamNumbers | null {
  if (!teams.length) return null
  let cut = 0
  let wins = 0
  let losses = 0
  let best = teams[0]!
  for (const t of teams) {
    if (t.stage === 2) cut++
    wins += t.won
    losses += t.lost
    if (betterPlaced(t, best)) best = t
  }
  return { n: teams.length, share: total ? teams.length / total : 0, cut, wins, losses, best }
}

/** How many teams have each Pokémon, the most first. */
export function usageOf(teams: readonly TeamEntry[]): Map<PokemonId, number> {
  const n = new Map<PokemonId, number>()
  for (const t of teams) for (const p of new Set(t.team.map(([x]) => x))) n.set(p, (n.get(p) ?? 0) + 1)
  return new Map([...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
}

/** A Pokémon's numbers over the teams counted (the tournaments' Pokémon tab), as an event's Pokémon tab has them, but its
 * win rate from each team's own matches won and lost, and its best placing the best placed of its teams (`betterPlaced`), `best` that
 * team's place among them all, to sort by. */
export interface TeamsPokemonStat extends PokemonStat {
  bestTeam: TeamEntry
  /** How many of its teams made the top cut. */
  cut: number
}

/** Each Pokémon on the teams counted, the most used first. */
export function pokemonStatsOf(teams: readonly TeamEntry[]): TeamsPokemonStat[] {
  const rank = new Map(
    [...teams].sort((a, b) => (betterPlaced(a, b) ? -1 : betterPlaced(b, a) ? 1 : 0)).map((x, i) => [x, i] as const),
  )
  const total = teams.length || 1
  const stats = new Map<PokemonId, TeamsPokemonStat>()
  for (const x of teams) {
    for (const id of new Set(x.team.map(([p]) => p))) {
      let s = stats.get(id)
      if (!s) {
        s = { id, teams: 0, usage: 0, wins: 0, losses: 0, winRate: null, best: Infinity, bestTeam: x, cut: 0 }
        stats.set(id, s)
      }
      s.teams++
      s.wins += x.won
      s.losses += x.lost
      if (x.stage === 2) s.cut++
      const r = rank.get(x)!
      if (r < s.best) {
        s.best = r
        s.bestTeam = x
      }
    }
  }
  return [...stats.values()]
    .map((s) => ({ ...s, usage: s.teams / total, winRate: winRate(s) }))
    .sort((x, y) => y.teams - x.teams || x.id.localeCompare(y.id))
}

/** A Pokémon of a core, narrowed to a build where it has details: the one Pokémon with an item, ability or moves. */
export interface CoreMember {
  id: PokemonId
  with?: readonly Detail[]
}

/** The teams with every Pokémon of a core, each at its build. */
export function withCore(teams: readonly TeamEntry[], core: readonly CoreMember[]) {
  if (!core.length) return [...teams]
  const terms = core.map((m) => ({ kind: 'pokemon' as const, id: m.id, with: m.with }))
  return teams.filter((t) => terms.every((f) => t.team.some((x) => isBuild(x, f))))
}

/** What goes with a core: the other Pokémon on its teams, each with how many and their share of them, the most first. */
export function companionsOf(coreTeams: readonly TeamEntry[], core: readonly PokemonId[]) {
  const n = coreTeams.length
  const of = new Set(core)
  return [...usageOf(coreTeams)].filter(([p]) => !of.has(p)).map(([id, k]) => ({ id, n: k, share: n ? k / n : 0 }))
}

/** A composition: the same six, a group of teams, its Pokémon in the order given (`order`, the most used first). */
export interface Composition extends TeamNumbers {
  key: string
  mons: PokemonId[]
  teams: TeamEntry[]
}

/** The teams grouped by their six, the most common first, each group's teams the best placed first; `order` the
 * Pokémon's places, for the six to read in one order everywhere. */
export function compositionsOf(
  teams: readonly TeamEntry[],
  total: number,
  order: ReadonlyMap<PokemonId, number>,
): Composition[] {
  const groups = new Map<string, TeamEntry[]>()
  for (const t of teams) {
    const g = groups.get(t.key)
    if (g) g.push(t)
    else groups.set(t.key, [t])
  }
  return [...groups]
    .map(([key, list]) => {
      const sorted = [...list].sort((a, b) => (betterPlaced(a, b) ? -1 : betterPlaced(b, a) ? 1 : 0))
      return {
        key,
        mons: sortMons(
          list[0]!.team.map(([p]) => p),
          order,
        ),
        teams: sorted,
        ...numbersOf(sorted, total)!,
      }
    })
    .sort((a, b) => b.n - a.n || b.cut - a.cut || a.key.localeCompare(b.key))
}

/** Pokémon in the order given (the most used first), those not in it last. */
export const sortMons = (mons: readonly PokemonId[], order: ReadonlyMap<PokemonId, number>) =>
  [...mons].sort((a, b) => (order.get(a) ?? 1e9) - (order.get(b) ?? 1e9) || a.localeCompare(b))

/** The sizes of core the page offers. */
export const CORE_SIZES = [2, 3, 4, 5] as const

/** The most common cores of a size among the teams, each with its numbers, the most common first, `top` of them. */
export function topCores(
  teams: readonly TeamEntry[],
  size: number,
  total: number,
  order: ReadonlyMap<PokemonId, number>,
  top = 30,
): { key: string; mons: PokemonId[]; numbers: TeamNumbers }[] {
  const counts = new Map<string, TeamEntry[]>()
  for (const t of teams) {
    const mons = [...new Set(t.team.map(([p]) => p))].sort()
    for (const c of subsets(mons, size)) {
      const key = c.join(',')
      const g = counts.get(key)
      if (g) g.push(t)
      else counts.set(key, [t])
    }
  }
  return [...counts]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([key, list]) => ({
      key,
      mons: sortMons(key.split(',') as PokemonId[], order),
      numbers: numbersOf(list, total)!,
    }))
}

/** Every subset of a size of a list, in its order. */
function subsets<T>(list: readonly T[], size: number): T[][] {
  const out: T[][] = []
  const pick: T[] = []
  const go = (from: number) => {
    if (pick.length === size) return void out.push([...pick])
    for (let i = from; i <= list.length - (size - pick.length); i++) {
      pick.push(list[i]!)
      go(i + 1)
      pick.pop()
    }
  }
  go(0)
  return out
}

/** How well each Pokémon goes with a team being built (`mons`, each a Mega its own): of the teams with each of them, the
 * share that bring it too, averaged over those of them on any team; the team's own left out. Unlike a core's
 * companions (`companionsOf`), it holds up as the team fills, when few teams or none have all of it. */
export function pairsWith(teams: readonly TeamEntry[], mons: readonly PokemonId[]): Map<PokemonId, number> {
  const out = new Map<PokemonId, number>()
  const of = new Set(mons)
  const counted = [...of].map((m) => teams.filter((t) => t.team.some(([p]) => p === m))).filter((x) => x.length)
  for (const withM of counted)
    for (const [id, k] of usageOf(withM))
      if (!of.has(id)) out.set(id, (out.get(id) ?? 0) + k / withM.length / counted.length)
  return new Map([...out].sort((a, b) => b[1] - a[1]))
}

/** The teams closest to a team being built: those with at least `min` of its Pokémon, the most of them first, then the
 * best placed; each with how many of them it has. */
export function closestTeams(teams: readonly TeamEntry[], mons: readonly PokemonId[], min: number) {
  const of = new Set(mons)
  return teams
    .map((t) => ({ team: t, shared: new Set(t.team.map(([p]) => p).filter((p) => of.has(p))).size }))
    .filter((x) => x.shared >= min)
    .sort((a, b) => b.shared - a.shared || (betterPlaced(a.team, b.team) ? -1 : betterPlaced(b.team, a.team) ? 1 : 0))
}

/** The change most teams made to a full team: of those with all but one of its Pokémon (`near`), the one they left out
 * and the one they have instead, from `min` teams up. */
export function commonChange(near: readonly TeamEntry[], mons: readonly PokemonId[], min = 3) {
  const of = new Set(mons)
  const changes = new Map<string, { out: PokemonId; in: PokemonId; teams: TeamEntry[] }>()
  for (const team of near) {
    const has = new Set(team.team.map(([p]) => p))
    const out = mons.find((p) => !has.has(p))
    const other = [...has].find((p) => !of.has(p))
    if (!out || !other) continue
    const key = `${out}>${other}`
    const c = changes.get(key)
    if (c) c.teams.push(team)
    else changes.set(key, { out, in: other, teams: [team] })
  }
  const best = [...changes.values()].sort((a, b) => b.teams.length - a.teams.length)[0]
  return best && best.teams.length >= min ? best : null
}

/** The largest part of a team being built that teams have brought together (two Pokémon at least), the one on the most
 * teams of its size: its Pokémon and those teams; none when no two of them were ever together. */
export function largestCore(
  teams: readonly TeamEntry[],
  mons: readonly PokemonId[],
): { mons: PokemonId[]; teams: TeamEntry[] } | null {
  const ids = [...new Set(mons)]
  const sets = teams.map((t) => new Set(t.team.map(([p]) => p)))
  for (let size = ids.length; size >= 2; size--) {
    let best: { mons: PokemonId[]; teams: TeamEntry[] } | null = null
    for (const part of subsets(ids, size)) {
      const found = teams.filter((_, i) => part.every((p) => sets[i]!.has(p)))
      if (found.length && (!best || found.length > best.teams.length)) best = { mons: part, teams: found }
    }
    if (best) return best
  }
  return null
}
