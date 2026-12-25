// What a move would do in the battle as it stands, by the damage calculator: its two sides and its field made from the
// battle's view and the sets brought.

import type { AbilityId, ItemId, MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import {
  BOOSTED,
  emptyFighter,
  hit,
  STATUSES,
  type Battlefield,
  type Boosts,
  type Fighter,
  type Hit,
} from '@/lib/damage'
import type { TypeId } from '@/data/types'
import { stoneMega, type Member } from '@/lib/team'
import { FIELD_IDS, SIDE_IDS, TERRAIN_IDS, WEATHER_IDS } from './setup'
import type { BattleView, MonRef, MoveOption, SideId } from './types'

/** The key a table gives an ID, the other way round. */
const keyOf = <K extends string>(table: Partial<Record<K, string>>, id: string | undefined) =>
  id ? (Object.keys(table) as K[]).find((k) => table[k] === id) : undefined

const active = (view: BattleView) =>
  view.mons.filter((m) => m.slot !== null && !m.fainted && !m.on.includes('commanding'))

function fieldOf(view: BattleView): Battlefield {
  const effects = view.field.flatMap((x) => keyOf(FIELD_IDS, x.id) ?? [])
  return {
    weather: keyOf(WEATHER_IDS, view.weather?.id) ?? '',
    terrain: keyOf(TERRAIN_IDS, view.terrain?.id) ?? '',
    effects: active(view).some((m) => m.ability === 'fairyaura') ? [...effects, 'fairyAura'] : effects,
  }
}

const ONCE = new Set(['protean', 'libero'])

/** A Pokémon as it stands: what it's lost or gained since it came in, on the set it was brought with. */
function fighterOf(view: BattleView, ref: MonRef, set: Member, evolves: boolean): Fighter {
  const m = view.mons.find((x) => x.ref === ref)!
  const side = ref.slice(0, 2) as SideId
  const member: Member = {
    ...set,
    item: (m.item || null) as ItemId | null,
    ability: (m.ability || set.ability) as AbilityId | null,
  }
  // Its type changed once already, it does nothing more until it switches out: the calc would have it on every move.
  if (m.types && ONCE.has(m.ability)) member.ability = null
  const ally = active(view).find((x) => x.ref !== ref && x.ref.startsWith(side))
  return {
    ...emptyFighter(member),
    ...(m.types && { types: m.types as TypeId[] }),
    mega: evolves || m.species === stoneMega(member),
    hp: (m.hp / m.maxhp) * 100,
    status: STATUSES.find((s) => s === m.status) ?? '',
    boosts: BOOSTED.map((stat) => m.boosts[stat] ?? 0) as Boosts,
    abilityOn: m.on.includes(m.ability),
    fainted: Math.min(5, view.mons.filter((x) => x.ref.startsWith(side) && x.fainted).length),
    side: [
      ...view.sides[side].flatMap((x) => keyOf(SIDE_IDS, x.id) ?? []),
      ...(m.on.includes('charge') ? (['charge'] as const) : []),
      ...(ally?.ability === 'friendguard' ? (['friendGuard'] as const) : []),
    ],
  }
}

export interface Expected {
  target: MonRef
  hit: Hit
}
/** A move's damage to each Pokémon it could hit: the opponents, and its ally where it's one it can't spare (Earthquake)
 * or can be aimed at (`ally`). None for a move that deals none. */
export function expectedOf(
  view: BattleView,
  members: Record<SideId, readonly Member[]>,
  user: MonRef,
  move: MoveOption,
  evolves: boolean,
  ally = false,
): Expected[] {
  const id = move.id as MoveId
  if (!MOVES[id] || MOVES[id].category === 'status') return []
  const setOf = (ref: MonRef) => members[ref.slice(0, 2) as SideId][Number(ref.slice(3))]
  const own = setOf(user)
  if (!own) return []
  const foes = active(view).filter((m) => m.ref.slice(0, 2) !== user.slice(0, 2))
  const beside = active(view).filter((m) => m.ref !== user && m.ref.slice(0, 2) === user.slice(0, 2))
  const all = move.target === 'allAdjacent'
  const targets = [...foes, ...(all || ally ? beside : [])]
  const single = (all ? targets : foes).length < 2
  const field = fieldOf(view)
  const attacker = fighterOf(view, user, own, evolves)
  return targets.flatMap(({ ref }) => {
    const set = setOf(ref)
    const h = set && hit(attacker, fighterOf(view, ref, set, false), id, field, { single })
    return h ? [{ target: ref, hit: h }] : []
  })
}
