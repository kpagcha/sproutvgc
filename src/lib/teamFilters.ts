// A tournament's teams filtered by what they have (`FilterSearch` on its standings and rounds, `?f=`): a Pokémon (one
// narrowed to a build, the one Pokémon with an item, ability, nature or moves: `?f=pokemon:incineroar~item:sitrusberry`), an
// item, an ability or a move.

import { ability, item, move, type AbilityId, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import type { Build } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import { buildParam, listed, type Slot } from '@/data/tournaments'
import { filterKey } from '@/lib/filterGroups'
import { listedBuilds } from '@/lib/listedBuilds'
import { toDetail, type Detail, type Term } from '@/lib/searchTerms'

/** What a team can be filtered by. */
export const TEAM_KINDS = ['pokemon', 'item', 'ability', 'move'] as const

/** Whether a set has a detail: its item, ability or nature, or among its moves. */
const hasDetail = ([, it, ab, nat, moves]: Slot, d: Detail) =>
  d.kind === 'item'
    ? it === d.id
    : d.kind === 'ability'
      ? ab === d.id
      : d.kind === 'nature'
        ? nat === d.id
        : moves.includes(d.id as Slot[4][number])

/** Whether a set is a Pokémon filter's: that Pokémon, with every one of its details. */
export const isBuild = (slot: Slot, f: Term) => slot[0] === f.id && (f.with ?? []).every((d) => hasDetail(slot, d))

/** Whether a team passes a filter. */
export function teamHas(team: readonly Slot[], f: Term) {
  if (f.kind === 'pokemon') return team.some((x) => isBuild(x, f))
  if (f.kind === 'item') return team.some(([, it]) => it === f.id)
  if (f.kind === 'ability') return team.some(([, , ab]) => ab === f.id)
  if (f.kind === 'move') return team.some(([, , , , moves]) => (moves as string[]).includes(f.id))
  return false
}

/** A Pokémon filter's builds on the teams given (the teams with it), from their team lists (one narrowed to a build,
 * its sets that are), those listed (`listedBuilds`), the most run first, each's moves the most run first, as its meta page has them; and its teammates
 * on those teams, the most often with it first, `top` of them. */
export function buildsAndMates(
  teams: readonly { team: readonly Slot[] }[],
  f: Term,
  top: number,
): { builds: (Build & { teams: number })[]; mates: { id: PokemonId; share: number }[] } {
  const id = f.id as PokemonId
  const withIt = teams.filter((s) => teamHas(s.team, f))
  const sets = withIt.flatMap((s) => s.team.filter((x) => isBuild(x, f) && listed(x)))
  const moveCount = new Map<MoveId, number>()
  for (const [, , , , moves] of sets) for (const m of moves) moveCount.set(m, (moveCount.get(m) ?? 0) + 1)
  const tally = new Map<string, { slot: Slot; n: number }>()
  for (const slot of sets) {
    const [, item, ability, nature, moves] = slot
    const key = buildParam({ item, ability, nature, moves })
    const x = tally.get(key)
    if (x) x.n++
    else tally.set(key, { slot, n: 1 })
  }
  const builds = listedBuilds(
    [...tally.values()].sort((a, b) => b.n - a.n),
    sets.length,
  ).map(({ slot: [, item, ability, nature, moves], n }) => ({
    item: item as ItemId | null,
    ability: ability as AbilityId | null,
    nature,
    moves: [...moves].sort((x, y) => (moveCount.get(y) ?? 0) - (moveCount.get(x) ?? 0)),
    share: n / sets.length,
    teams: n,
  }))
  const mateCount = new Map<PokemonId, number>()
  for (const s of withIt)
    for (const p of new Set(s.team.map(([x]) => x))) if (p !== id) mateCount.set(p, (mateCount.get(p) ?? 0) + 1)
  const mates = [...mateCount]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top)
    .map(([mate, n]) => ({ id: mate, share: n / withIt.length }))
  return { builds, mates }
}

/** What a Pokémon's sets in the teams given (an event's standings, or every event's) run, to narrow its filter by: its items, abilities and moves, the most run
 * first. */
export function detailsIn(standings: readonly { team: readonly Slot[] }[], pid: PokemonId): Detail[] {
  const n = new Map<string, { d: Detail; n: number }>()
  const add = (d: Detail) => {
    const key = filterKey(d)
    const x = n.get(key)
    if (x) x.n++
    else n.set(key, { d, n: 1 })
  }
  for (const s of standings)
    for (const [p, it, ab, nat, moves] of s.team) {
      if (p !== pid) continue
      if (it) add(item(it))
      if (ab) add(ability(ab))
      if (nat) add({ kind: 'nature', id: nat })
      for (const m of moves) add(move(m))
    }
  return [...n.values()].sort((a, b) => b.n - a.n).map((x) => x.d)
}

/** A Pokémon's most common whole builds in the teams given, item, ability and moves together (its sets with a team list),
 * each as the details to narrow it to, with how many sets run it: those on two or more, the most first, `top` at most. */
export function buildsIn(standings: readonly { team: readonly Slot[] }[], pid: PokemonId, top = 3) {
  const n = new Map<string, { with: Detail[]; n: number }>()
  for (const s of standings)
    for (const [p, it, ab, , moves] of s.team) {
      if (p !== pid || !moves.length) continue
      const ms = [...moves].sort()
      const key = [it, ab, ...ms].join('|')
      const x = n.get(key)
      if (x) x.n++
      else
        n.set(key, {
          with: [...(it ? [item(it)] : []), ...(ab ? [ability(ab)] : []), ...moves.map((m) => move(m))],
          n: 1,
        })
    }
  return [...n.values()]
    .filter((x) => x.n > 1)
    .sort((a, b) => b.n - a.n)
    .slice(0, top)
}

/** A slot of the Teams page's cores explorer: a Pokémon, narrowed to a build where it has details. */
export interface CoreSlot {
  id: PokemonId
  with?: readonly Detail[]
}

/** The core in `?core=`: its slots split by `,`, a build's details after it, each after a `~` as a filter's are
 * (`staraptor~move:finalgambit,incineroar`); those the regulation doesn't have left out, as are repeats and an older
 * link's blacked-out ones (`-` before it), six at most. */
export function parseCore(core: unknown): CoreSlot[] {
  const out: CoreSlot[] = []
  for (const x of String(core ?? '').split(',')) {
    const [head = '', ...rest] = x.split('~')
    const id = head as PokemonId
    if (!POKEMON[id] || out.some((s) => s.id === id)) continue
    const found: Detail[] = []
    for (const r of rest) {
      const [kind = '', did = ''] = r.split(':')
      const d = toDetail(kind, did)
      if (d && !found.some((y) => y.kind === d.kind && y.id === d.id)) found.push(d)
    }
    out.push(found.length ? { id, with: found } : { id })
    if (out.length === 6) break
  }
  return out
}

/** The core as `?core=` takes it, undefined when empty. */
export const formatCore = (slots: readonly CoreSlot[]) =>
  slots.length ? slots.map((s) => s.id + (s.with ?? []).map((d) => `~${filterKey(d)}`).join('')).join(',') : undefined
