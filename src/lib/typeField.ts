// The Pokémon players use, for the type matchups to stand a Pokémon's types and moves against (`TypeField`): those over
// `MIN_SHARE` usage in the meta's data shown and, while it's another regulation's standing in for one with no data of its
// own yet, those on over `MIN_SHARE` of the teams at the regulation's tournaments too (Regieleki, new to it), its
// official events and the online ones of `MIN_PLAYERS` players or more, as the tournaments' pages count them.

import { available, pokemon, type AbilityId, type MoveId, type PokemonId } from '@/data/dex'
import type { MetaData, MetaSnapshot } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { loadEntrants } from '@/data/tournaments'
import type { Multiplier, TypeId } from '@/data/types'
import { deals, FIXED, moveType, takes } from '@/lib/teamCoverage'

export const MIN_SHARE = 0.01
const MIN_PLAYERS = 20
/** The share of a Pokémon's sets running a move for it to count. */
const MIN_MOVE = 0.2

export interface FieldMon {
  id: PokemonId
  types: readonly TypeId[]
  /** Its most common ability, a Mega's own. */
  ability: AbilityId | null
  /** Its damaging moves, the most common of each type. */
  moves: { type: TypeId; id: MoveId; share: number }[]
  /** Its share of teams: what they're in the order of. */
  share: number
  /** Known from the tournaments alone. */
  tournaments: boolean
}

type Shares<T extends string> = readonly { id: T; share?: number }[]
function monOf(
  id: PokemonId,
  share: number,
  abilities: Shares<AbilityId>,
  moves: Shares<MoveId>,
  tournaments: boolean,
): FieldMon {
  const { types, mega, abilities: own } = POKEMON[id]
  const ability = (mega ? own[0] : abilities[0]?.id) ?? null
  const by = new Map<TypeId, FieldMon['moves'][number]>()
  for (const { id: m, share: s = 0 } of moves) {
    const data = MOVES[m]
    if (!data || data.category === 'status' || FIXED.has(m) || s < MIN_MOVE) continue
    const type = moveType(data.type, ability)
    if ((by.get(type)?.share ?? 0) < s) by.set(type, { type, id: m, share: s })
  }
  return { id, types, ability, moves: [...by.values()], share, tournaments }
}

/** Each Pokémon's teams, abilities and moves at a regulation's tournaments, and how many teams there were. */
async function tournamentCounts(regulation: string) {
  const files = await Promise.all([loadEntrants(regulation, 'official'), loadEntrants(regulation, 'online')])
  let teams = 0
  const mons = new Map<PokemonId, { teams: number; sets: number; a: Map<AbilityId, number>; m: Map<MoveId, number> }>()
  const add = <T>(m: Map<T, number>, x: T) => m.set(x, (m.get(x) ?? 0) + 1)
  files.forEach(({ events }, online) => {
    for (const players of Object.values(events)) {
      if (online && players.length < MIN_PLAYERS) continue
      for (const { team } of players) {
        if (!team.length) continue
        teams++
        for (const [id, , ability, , moves] of team) {
          let c = mons.get(id)
          if (!c) mons.set(id, (c = { teams: 0, sets: 0, a: new Map(), m: new Map() }))
          c.teams++
          if (ability) add(c.a, ability)
          if (moves.length) c.sets++
          for (const m of moves) add(c.m, m)
        }
      }
    }
  })
  return { teams, mons }
}
const sharesOf = <T extends string>(counts: Map<T, number>, of: number): Shares<T> =>
  [...counts].sort((a, b) => b[1] - a[1]).map(([id, n]) => ({ id, share: n / of }))

/** The Pokémon players use, the most used first. */
export async function loadField(snapshot: MetaSnapshot, data: MetaData): Promise<FieldMon[]> {
  const out = (Object.entries(data) as [PokemonId, NonNullable<MetaData[PokemonId]>][])
    .filter(([id, m]) => POKEMON[id] && (m.usage ?? 0) > MIN_SHARE)
    .map(([id, m]) => monOf(id, m.usage!, m.abilities ?? [], m.moves ?? [], false))
  if (snapshot.standIn) {
    const known = new Set(out.map((m) => m.id))
    const { teams, mons } = await tournamentCounts(snapshot.regulation)
    for (const [id, c] of mons) {
      if (known.has(id) || !POKEMON[id] || !available(pokemon(id)) || c.teams / teams <= MIN_SHARE) continue
      out.push(monOf(id, c.teams / teams, sharesOf(c.a, c.sets), sharesOf(c.m, c.sets), true))
    }
  }
  return out.sort((a, b) => b.share - a.share)
}

/** The best a moveset's types do to one. */
export const youHit = (atk: readonly TypeId[], m: FieldMon) =>
  Math.max(0, ...atk.map((a) => takes(a, m.types, m.ability))) as Multiplier
/** The best its moves do to a Pokémon's types. */
export const hitsYou = (m: FieldMon, def: readonly TypeId[]) =>
  Math.max(0, ...m.moves.map((x) => deals(x.type, def, m.ability))) as Multiplier

/** Those a moveset hits super effectively only with `type` in it: the ones it would gain, or lose without it. */
export function gainedWith(type: TypeId, atk: readonly TypeId[], mons: readonly FieldMon[]): FieldMon[] {
  const without = atk.filter((a) => a !== type)
  return mons.filter((m) => takes(type, m.types, m.ability) >= 2 && youHit(without, m) < 2)
}
