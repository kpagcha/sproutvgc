// A side as it battles, and the field: what the damage calculator (`damage.ts`) works on, and what a link holds of it
// (`calcState.ts`). Apart from the calculator, whose library is large, for what needs no more than this: the battle
// simulator, the team builder. `damage.ts` has all of it too.

import type { AbilityId, MoveId, PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { emptyMember, stoneMega, type Member } from '@/lib/team'

export const STATUSES = ['', 'brn', 'par', 'psn', 'tox', 'slp', 'frz'] as const
export type Status = (typeof STATUSES)[number]

/** The stats a stage can raise or lower, in `STATS` order but for HP. */
export const BOOSTED = ['atk', 'def', 'spa', 'spd', 'spe'] as const
export type Boosted = (typeof BOOSTED)[number]
export type Boosts = [number, number, number, number, number]
export const STAGE_MIN = -6
export const STAGE_MAX = 6

/** What a side of the field can have that changes the damage its Pokémon deal or take, or how fast it is, in groups:
 * its screens and Tailwind; its ally's help (Helping Hand, Friend Guard, Steely Spirit; Plus or Minus beside it is
 * `abilityOn` below); the hazards it switched in on (Spikes' layers are `spikes`), counted before a knockout; and
 * what's on the Pokémon itself (Leech Seed and Salt Cure, at the end of each turn; Charge, for its next Electric move). */
export const SIDE_GROUPS = {
  side: ['tailwind', 'reflect', 'lightScreen', 'auroraVeil'],
  ally: ['helpingHand', 'friendGuard', 'steelySpirit'],
  hazards: ['stealthRock'],
  on: ['leechSeed', 'saltCure', 'charge'],
} as const
export type SideGroup = keyof typeof SIDE_GROUPS
export const SIDE_EFFECTS = Object.values(SIDE_GROUPS).flat()
export type SideEffect = (typeof SIDE_GROUPS)[SideGroup][number]
export const MAX_SPIKES = 3

/** One side: its set, and what a battle adds to it. */
export interface Fighter {
  member: Member
  /** It Mega Evolves (when it holds its stone). */
  mega: boolean
  /** Its HP left, in percent: not rounded, so a whole number of its HP points (typed, or stepped) comes back exactly. */
  hp: number
  status: Status
  boosts: Boosts
  /** Its ability's condition is met (Flash Fire triggered, Stakeout's target switching in, Intimidate on entry...). */
  abilityOn: boolean
  /** Its allies fainted, for Supreme Overlord and Last Respects. */
  fainted: number
  /** The times it's been hit, for Rage Fist. */
  attacked: number
  side: SideEffect[]
  /** The layers of Spikes it switched in on. */
  spikes: number
  /** At its average build: its stats the meta's sets of it pooled by usage (`pooledStats`), its nature, its stat points
   * or both averaged (`own` the part that's its own). */
  sets: boolean
  /** At its average build, the part that's its own rather than averaged: its nature (its points those of the sets with
   * it) or its stat points (its nature's effect the sets' mean); neither, both averaged. */
  own?: 'nature' | 'points'
  /** Its moves' options against the other (a critical hit, one target alone…), by the move: a move picked again finds
   * them as left. */
  hitOpts?: Partial<Record<MoveId, HitOptions>>
  /** Those stats, in `STATS` order, as the page works them out from the meta shown (`atSets`); never kept. */
  pooled?: readonly number[]
}

export const WEATHERS = ['', 'Sun', 'Rain', 'Sand', 'Snow'] as const
export type Weather = (typeof WEATHERS)[number]
export const TERRAINS = ['', 'Electric', 'Grassy', 'Psychic', 'Misty'] as const
export type Terrain = (typeof TERRAINS)[number]
/** What's on the whole field besides the weather and terrain, any of them at once: Gravity and the rooms, Trick Room
 * (the slower moving first, which the calc doesn't know: the order is ours), and an ally's Fairy Aura. */
export const FIELD_EFFECTS = ['gravity', 'magicRoom', 'wonderRoom', 'trickRoom', 'fairyAura'] as const
export type FieldEffect = (typeof FIELD_EFFECTS)[number]

export interface Battlefield {
  weather: Weather
  terrain: Terrain
  effects: FieldEffect[]
}

export const emptyFighter = (member: Member = emptyMember()): Fighter => ({
  member,
  mega: !!stoneMega(member),
  hp: 100,
  status: '',
  boosts: [0, 0, 0, 0, 0],
  abilityOn: false,
  fainted: 0,
  attacked: 0,
  side: [],
  spikes: 0,
  sets: false,
})

export const emptyField = (): Battlefield => ({ weather: '', terrain: '', effects: [] })

/** The weather or terrain an ability sets as its Pokémon comes in. */
export const SETS_FIELD: Partial<Record<AbilityId, Partial<Battlefield>>> = {
  drizzle: { weather: 'Rain' },
  drought: { weather: 'Sun' },
  sandstream: { weather: 'Sand' },
  snowwarning: { weather: 'Snow' },
  grassysurge: { terrain: 'Grassy' },
  electricsurge: { terrain: 'Electric' },
  psychicsurge: { terrain: 'Psychic' },
  mistysurge: { terrain: 'Misty' },
}

/** The abilities whose effect waits on something the calc can't see, for which a side says whether it's met. */
export const CONDITIONAL_ABILITIES: readonly AbilityId[] = [
  'flashfire',
  'stakeout',
  'electromorphosis',
  'plus',
  'minus',
  'unburden',
  'analytic',
  'slowstart',
] as AbilityId[]

/** The Pokémon a side battles as: its Mega when it Mega Evolves, else itself. */
export const battlerOf = (f: Fighter): PokemonId | null => (f.mega && stoneMega(f.member)) || f.member.pokemon

/** Its ability as it battles: a Mega's own (the sheet registers the one it changes from). */
export function abilityOf(f: Fighter): AbilityId | null {
  const mega = f.mega ? stoneMega(f.member) : null
  return (mega && POKEMON[mega]?.abilities[0]) || f.member.ability
}

/** HP left as a whole percent, as the calc shows it: not full until it is (99% for its last point short), and at
 * least 1%. */
export const hpShown = (hp: number) => (hp >= 100 ? 100 : Math.max(1, Math.min(99, Math.round(hp))))

/** A hit's options, as its row has them. */
export interface HitOptions {
  crit?: boolean
  /** How many times it hits, for a move whose hits vary (Beat Up's, its party members able to fight). */
  hits?: number
  /** A spread move (Earthquake, Heat Wave…) hitting one target alone, the other gone or out of reach: no doubles'
   * spread reduction (×0.75), for this move alone, everything else still a double battle. */
  single?: boolean
  /** A move whose power doubles on something before it (`DOUBLING`), doubled. */
  doubled?: boolean
  /** Spit Up's Stockpile layers, 1 unless said. */
  stockpile?: number
  /** For a move returning the damage its user took (`RETALIATION`), the other's move it answers. */
  answers?: MoveId
  /** Its numbers alone, without the calc's one-line account nor its recoil's (`desc`, `extra` empty), and the calc's
   * Pokémon made once per side object (`cachedPokemon`): time saved for what works out thousands of hits with the same
   * few sides (the threats, `threats.ts`). */
  lean?: boolean
}

/** The most times Rage Fist counts, its power capped at 350. */
export const MAX_ATTACKED = 6
