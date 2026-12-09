// A tournament's teams filtered by what they have (`FilterSearch` on its standings and rounds, `?f=`): a Pokémon (one
// narrowed to a build, the one Pokémon with an item, ability or moves: `?f=pokemon:incineroar~item:sitrusberry`), an
// item, an ability or a move.

import { ability, item, move, type PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import type { Slot } from '@/data/tournaments'
import { filterKey } from '@/lib/filterGroups'
import { DETAIL_KINDS, toTerm, type Detail, type Term } from '@/lib/searchTerms'

/** What a team can be filtered by. */
export const TEAM_KINDS = ['pokemon', 'item', 'ability', 'move'] as const

/** Whether a set has a detail: its item, ability, or among its moves. */
const hasDetail = ([, it, ab, , moves]: Slot, d: Detail) =>
  d.kind === 'item' ? it === d.id : d.kind === 'ability' ? ab === d.id : moves.includes(d.id as Slot[4][number])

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
    for (const [p, it, ab, , moves] of s.team) {
      if (p !== pid) continue
      if (it) add(item(it))
      if (ab) add(ability(ab))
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

/** A slot of the Teams page's cores explorer: a Pokémon, in the core or blacked out, narrowed to a build where it has
 * details. */
export interface CoreSlot {
  id: PokemonId
  on: boolean
  with?: readonly Detail[]
}

/** The core in `?core=`: its slots split by `,`, a blacked-out one `-` before it, a build's details after it, each after
 * a `~` as a filter's are (`staraptor~move:finalgambit,-incineroar`); those the regulation doesn't have left out, as
 * are repeats, six at most. */
export function parseCore(core: unknown): CoreSlot[] {
  const out: CoreSlot[] = []
  for (const x of String(core ?? '').split(',')) {
    const [head = '', ...rest] = x.split('~')
    const on = !head.startsWith('-')
    const id = head.replace(/^-/, '') as PokemonId
    if (!POKEMON[id] || out.some((s) => s.id === id)) continue
    const found: Detail[] = []
    for (const r of rest) {
      const [kind = '', did = ''] = r.split(':')
      const d = (DETAIL_KINDS as readonly string[]).includes(kind) ? toTerm(kind, did) : null
      if (d && !found.some((y) => y.kind === d.kind && y.id === d.id)) found.push(d as Detail)
    }
    out.push(found.length ? { id, on, with: found } : { id, on })
    if (out.length === 6) break
  }
  return out
}

/** The core as `?core=` takes it, undefined when empty. */
export const formatCore = (slots: readonly CoreSlot[]) =>
  slots.length
    ? slots.map((s) => `${s.on ? '' : '-'}${s.id}` + (s.with ?? []).map((d) => `~${filterKey(d)}`).join('')).join(',')
    : undefined
