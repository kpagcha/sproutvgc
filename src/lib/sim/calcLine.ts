// A hit of the battle as the damage calculator's line, to share: its two sides and its field made from the battle as the
// move was made. The calculator knows only part of a battle (not Rage Fist's count, say), so its range is held against the
// simulator's own; where they differ, the line has the simulator's. Loaded once one's asked for: the calculator is large.

import { move, pokemon, type AbilityId, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { hit, hitChoices } from '@/lib/damage'
import { BOOSTED, emptyFighter, STATUSES, type Battlefield, type Boosts, type Fighter } from '@/lib/fighter'
import { stoneMega, type Member } from '@/lib/team'
import { refName } from '@/i18n/refName'
import { FIELD_IDS, SIDE_IDS, TERRAIN_IDS, WEATHER_IDS, type Setup } from './setup'
import type { BattleView, MonRef, SideId, Struck } from './types'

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

/** A Pokémon as it stood: what it had lost or gained since it came in, on the set it was brought with. */
function fighterOf(view: BattleView, ref: MonRef, set: Member, helped = false): Fighter {
  const m = view.mons.find((x) => x.ref === ref)!
  const side = ref.slice(0, 2) as SideId
  const mega = m.species === stoneMega(set)
  const member: Member = {
    ...set,
    // Another forme of its own (Aegislash's Blade).
    pokemon: !mega && m.species in POKEMON ? (m.species as PokemonId) : set.pokemon,
    item: (m.item || null) as ItemId | null,
    ability: (m.ability || set.ability) as AbilityId | null,
  }
  const ally = active(view).find((x) => x.ref !== ref && x.ref.startsWith(side))
  return {
    ...emptyFighter(member),
    mega,
    hp: (m.hp / m.maxhp) * 100,
    status: STATUSES.find((s) => s === m.status) ?? '',
    boosts: BOOSTED.map((stat) => m.boosts[stat] ?? 0) as Boosts,
    abilityOn: m.on.includes(m.ability),
    fainted: Math.min(5, view.mons.filter((x) => x.ref.startsWith(side) && x.fainted).length),
    side: [
      ...view.sides[side].flatMap((x) => keyOf(SIDE_IDS, x.id) ?? []).filter((x) => x !== 'stealthRock'),
      ...(m.on.includes('charge') ? (['charge'] as const) : []),
      ...(ally?.ability === 'friendguard' ? (['friendGuard'] as const) : []),
      ...(helped ? (['helpingHand'] as const) : []),
    ],
  }
}

/** Moves that raise their user's Sp. Atk as they start: counted by the calculator, and in the battle already. */
const RAISED = new Set(['meteorbeam', 'electroshot'])
/** A share of its whole HP as the calculator has it, rounded down to a tenth. */
const pct = (n: number, whole: number) => Math.floor((n * 1000) / whole) / 10

/** The line, and whether the calculator's own numbers are in it; null for a move it doesn't know. */
export function calcLine(x: Struck, members: Setup['members']): { text: string; own: boolean } | null {
  const setOf = (ref: MonRef) => members[ref.slice(0, 2) as SideId][Number(ref.slice(3))]
  const [mine, theirs] = [setOf(x.user), setOf(x.target)]
  if (!mine || !theirs) return null
  const id = x.move as MoveId
  const { view } = x
  const side = x.user.slice(0, 2)
  // Alone on the other side, a spread move isn't spread; one that hits its ally too counts it.
  const all = MOVES[id]?.target === 'allAdjacent'
  const reached = active(view).filter((m) => m.ref !== x.user && (all || !m.ref.startsWith(side)))
  const attacker = fighterOf(view, x.user, mine, x.helped)
  if (RAISED.has(id)) attacker.boosts[BOOSTED.indexOf('spa')]!--
  const h = hit(attacker, fighterOf(view, x.target, theirs), id, fieldOf(view), {
    crit: x.crit,
    single: reached.length < 2,
    ...(hitChoices(id) && { hits: x.hits }),
  })
  if (!h) return null
  if (h.desc && h.min === x.min && h.max === x.max) return { text: h.desc, own: true }
  const whole = view.mons.find((m) => m.ref === x.target)!.maxhp
  // Its move's power may be what it had wrong; one it says does nothing has no line.
  const named = (ref: MonRef) => refName(pokemon(view.mons.find((m) => m.ref === ref)!.species as PokemonId))
  const who = h.desc
    ? h.desc.replace(/: \d+-\d+ \(.*$/, '').replace(/ \(\d+ BP\)/, '')
    : `${named(x.user)} ${refName(move(id))} vs. ${named(x.target)}`
  const ko = x.ko === 1 ? ' -- guaranteed OHKO' : x.ko ? ` -- ${Math.round(x.ko * 1000) / 10}% chance to OHKO` : ''
  return { text: `${who}: ${x.min}-${x.max} (${pct(x.min, whole)} - ${pct(x.max, whole)}%)${ko}`, own: false }
}
