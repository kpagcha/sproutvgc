// The damage calculator's logic: Smogon's calc (`@smogon/calc`, its Champions mechanics, generation 0, where stat
// points are what it takes as EVs), fed a side as the team builder's slot has it (`Member`) with what a battle adds to
// it (`Fighter`: whether it Mega Evolves, its HP, status, stat stages, and what its side of the field has), and a field
// (`Battlefield`: weather, terrain, rooms; doubles, always). Each move's result comes back as its damage range, in HP
// and in percent of the defender's, and the calc's verdict on how many hits it takes (`Hit`). The meta's most common
// set of a Pokémon fills a side picked from a list (`commonSet`), and the meta's most used, at theirs, are what a side's
// moves are measured against (`metaFoes`).

import { calculate, Field, Generations, Move, Pokemon } from '@smogon/calc'
// The calc's own final Speed (stages, Tailwind, Choice Scarf, Iron Ball, paralysis, the weather's and terrain's Speed
// abilities, Unburden), which it doesn't export from its root.
import { getFinalSpeed } from '@smogon/calc/dist/mechanics/util'
// The calc's knockout chance, which `besides` reads its hazards and end-of-turn damage off.
import { getKOChance } from '@smogon/calc/dist/desc'
import {
  ability,
  condition,
  item,
  type AbilityId,
  type ItemId,
  type MoveId,
  type PokemonId,
  type Ref,
} from '@/data/dex'
import ABILITY_NAMES from '@/data/generated/abilities.names.en.json'
import ITEM_NAMES from '@/data/generated/items.names.en.json'
import type { MetaData } from '@/data/meta'
import { isSpread, MOVES } from '@/data/moves'
import { DAMAGE_FIXED, SPECIES_AS } from '@/lib/battleRules'
import { natureEffectOn } from '@/data/natures'
import { POKEMON, STATS } from '@/data/pokemon'
import { chart, TYPES, type TypeId } from '@/data/types'
import { commonMember, isMega, type TournamentBuilds } from '@/lib/commonSet'
import { emptyMember, setsAs, stoneMega, type Member } from '@/lib/team'

const GEN = Generations.get(0)
/** The calc's Gen 9 data, for the moves its Champions data lacks (`unknownMove`). */
const GEN9 = Generations.get(9)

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

// The calc's names: it reads Showdown's IDs, which ours are, but names entries in its descriptions by what it's given.
// The formes it lacks are cosmetic (their species') or Aegislash's, which battles in its Shield Forme until it attacks.
function speciesName(id: PokemonId): string {
  const as = SPECIES_AS[id] ?? (GEN.species.get(id as never) ? id : (POKEMON[id].base ?? id))
  return GEN.species.get(as as never)?.name ?? as
}
const named = <T extends { name: string }>(get: (id: never) => T | undefined, id: string) =>
  get(id as never)?.name ?? id
/** An ability's or item's name as the calc's code checks it by: Showdown's, ours in English, whether or not the calc's
 * data has it (its mechanics name what they work out; `gen-data` checks they cover the regulation). */
const abilityName = (id: AbilityId) =>
  (ABILITY_NAMES as Record<string, string>)[id] ?? named((x) => GEN.abilities.get(x), id)
const itemName = (id: ItemId) => (ITEM_NAMES as Record<string, string>)[id] ?? named((x) => GEN.items.get(x), id)

function pokemonOf(f: Fighter): Pokemon | null {
  const id = battlerOf(f)
  if (!id) return null
  const m = f.member
  const p = POKEMON[id]
  // At every set, its pooled stats: a neutral nature, and the points that give each (the calc takes any number).
  const pooled = f.sets ? f.pooled : undefined
  const mon = new Pokemon(GEN, speciesName(id), {
    // Our data's types and stats, from the same Champions mod, so the two never disagree.
    overrides: {
      types: p.types.map((t) => (t[0]!.toUpperCase() + t.slice(1)) as never) as never,
      baseStats: Object.fromEntries(STATS.map((s, i) => [s, p.stats[i]!])) as never,
    },
    ability: (() => {
      const a = abilityOf(f)
      return a ? abilityName(a) : undefined
    })(),
    abilityOn: f.abilityOn,
    item: m.item ? itemName(m.item) : undefined,
    nature: pooled ? undefined : m.nature ? named((x) => GEN.natures.get(x), m.nature) : undefined,
    evs: Object.fromEntries(STATS.map((s, i) => [s, pooled ? pooled[i]! - p.stats[i]! - (i ? 20 : 75) : m.points[i]!])),
    boosts: Object.fromEntries(BOOSTED.map((s, i) => [s, f.boosts[i]!])),
    status: f.status,
    alliesFainted: f.fainted,
  })
  mon.originalCurHP = Math.max(1, Math.round((mon.maxHP() * f.hp) / 100))
  return mon
}

/** HP left as a whole percent, as the calc shows it: not full until it is (99% for its last point short), and at
 * least 1%. */
export const hpShown = (hp: number) => (hp >= 100 ? 100 : Math.max(1, Math.min(99, Math.round(hp))))

/** The calc's Pokémon for a side, made once per side object: for what works out thousands of hits with the same few
 * sides (`lean`), never changing a side in place. The calc works on copies of it (`calculate` clones). */
const MADE = new WeakMap<Fighter, Pokemon | null>()
function cachedPokemon(f: Fighter): Pokemon | null {
  let p = MADE.get(f)
  if (p === undefined) MADE.set(f, (p = pokemonOf(f)))
  return p
}

const sideOf = (f: Fighter) => ({
  isReflect: f.side.includes('reflect'),
  isLightScreen: f.side.includes('lightScreen'),
  isAuroraVeil: f.side.includes('auroraVeil'),
  isTailwind: f.side.includes('tailwind'),
  isHelpingHand: f.side.includes('helpingHand'),
  isFriendGuard: f.side.includes('friendGuard'),
  isSteelySpirit: f.side.includes('steelySpirit'),
  isSR: f.side.includes('stealthRock'),
  spikes: f.spikes,
  isSeeded: f.side.includes('leechSeed'),
  isSaltCured: f.side.includes('saltCure'),
  isCharge: f.side.includes('charge'),
})

const calcField = (field: Battlefield, atkSide: ReturnType<typeof sideOf>, defSide: ReturnType<typeof sideOf>) =>
  new Field({
    gameType: 'Doubles',
    weather: field.weather || undefined,
    terrain: field.terrain || undefined,
    isGravity: field.effects.includes('gravity'),
    isMagicRoom: field.effects.includes('magicRoom'),
    isWonderRoom: field.effects.includes('wonderRoom'),
    isFairyAura: field.effects.includes('fairyAura'),
    attackerSide: atkSide,
    defenderSide: defSide,
  })

/** A side's Speed as it battles, as the calc has it: its stat, stage, item, ability, Tailwind and paralysis. */
export function speedOf(f: Fighter, field: Battlefield): number | null {
  const p = pokemonOf(f)
  if (!p) return null
  const side = sideOf(f)
  return getFinalSpeed(GEN, p, calcField(field, side, side), side as never)
}

/** Who of two sides moves first by their Speeds (under Trick Room the slower): `a`, `b`, or a tie. */
export type Lead = 'a' | 'b' | 'tie'
export function leadOf(a: number, b: number, field: Battlefield): Lead {
  if (a === b) return 'tie'
  return a > b !== field.effects.includes('trickRoom') ? 'a' : 'b'
}

/** Whether a side's on the ground, as Showdown's `Pokemon.isGrounded` has it: under Gravity or holding an Iron Ball it is;
 * else not when Flying-type, with Levitate or holding an Air Balloon (items doing nothing in Magic Room). */
function grounded(f: Fighter, field: Battlefield): boolean {
  const item = field.effects.includes('magicRoom') ? null : f.member.item
  if (field.effects.includes('gravity') || item === 'ironball') return true
  const id = battlerOf(f)
  if (id && POKEMON[id]?.types.includes('flying')) return false
  if (abilityOf(f) === 'levitate') return false
  return item !== 'airballoon'
}

/** A move's priority in the battle, as Showdown's `onModifyPriority` handlers change it: Grassy Glide +1 in Grassy
 * Terrain from a grounded user, Gale Wings +1 to Flying moves at full HP, Prankster +1 to status moves, Triage +3 to
 * healing moves. */
export function priorityOf(f: Fighter, move: MoveId, field: Battlefield): number {
  const m = MOVES[move]
  if (!m) return 0
  let p = m.priority
  if (move === 'grassyglide' && field.terrain === 'Grassy' && grounded(f, field)) p += 1
  const ability = abilityOf(f)
  if (ability === 'galewings' && m.type === 'flying' && f.hp === 100) p += 1
  if (ability === 'prankster' && m.category === 'status') p += 1
  if (ability === 'triage' && m.flags.includes('heal')) p += 3
  return p
}

/** Whether a move goes before the other side's move (one at no priority) or after: by its priority, else by Speed. */
export function orderOf(
  attacker: Fighter,
  defender: Fighter,
  move: MoveId,
  field: Battlefield,
): 'first' | 'last' | 'tie' | null {
  const prio = priorityOf(attacker, move, field)
  if (prio) return prio > 0 ? 'first' : 'last'
  const a = speedOf(attacker, field)
  const d = speedOf(defender, field)
  if (a === null || d === null) return null
  const lead = leadOf(a, d, field)
  return lead === 'tie' ? 'tie' : lead === 'a' ? 'first' : 'last'
}

/** The moves whose power hangs on whether the user moves before its target or after (Payback, doubled moving last;
 * Bolt Beak and Fishious Rend, moving first), and Analytic's, moving last: the calc reads the order off the Speeds
 * alone, with no Trick Room nor priority. */
const ORDER_MOVES: readonly MoveId[] = ['payback', 'boltbeak', 'fishiousrend'] as MoveId[]
const ordered = (f: Fighter, move: MoveId) => ORDER_MOVES.includes(move) || abilityOf(f) === 'analytic'

/** How a move does against the other side. */
export interface Hit {
  move: MoveId
  /** Its least and most damage, in HP, and in percent of the defender's whole HP. */
  min: number
  max: number
  minPct: number
  maxPct: number
  /** Every roll, in HP (each hit's added up for a move hitting more than once). */
  rolls: number[]
  /** The defender's HP, whole and left. */
  maxHp: number
  hp: number
  /** The calc's verdict: how many hits it takes and the chance of it ("guaranteed 2HKO"), and the hits as a number. */
  ko: string
  koHits: number
  koChance: number
  /** The calc's one-line account of it, to share ("252+ Atk Incineroar Flare Blitz vs. …"). */
  desc: string
  /** Its recoil or what it drains, if any, as the calc says it. */
  extra: string
  /** It does nothing: a status move, or the defender's immune. */
  none: boolean
  /** For a move returning the damage its user took (`RETALIATION`), the other's move it answers (`HitOptions.answers`,
   * else its hardest of the kind), or null where the other has none to answer, `none` then. */
  answers?: MoveId | null
  /** Why a damaging move does nothing, when it's known: what blocks it (the terrain, the defender's ability or item),
   * or the defender's type it doesn't affect. */
  blocked: { ref: Ref } | { type: TypeId } | null
  /** For a move whose power hangs on the order (Payback, Analytic), the order it was worked out at; a Speed tie as
   * moving last. */
  order: 'first' | 'last' | null
  /** Its priority in the battle (`priorityOf`): Grassy Glide's in Grassy Terrain, Prankster's and the like. */
  priority: number
  /** How many times it hit, as the calc had it. */
  hits: number
  /** It hits both foes in this battle (`spreadIn`), so it can be told to hit one alone (`single`). */
  spread: boolean
  /** With `HitOptions.besides`: HP lost besides the move's own damage once it has hit once, twice… (`besides`). */
  besides?: number[]
}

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
  /** Up to how many hits to work out what's lost besides them (`Hit.besides`): the battle log's. */
  besides?: number
  /** Its numbers alone, without the calc's one-line account nor its recoil's (`desc`, `extra` empty), and the calc's
   * Pokémon made once per side object (`cachedPokemon`): time saved for what works out thousands of hits with the same
   * few sides (the threats, `threats.ts`). */
  lean?: boolean
}

/** The moves whose power hangs on what the calc doesn't know, by what they're doubled on: the user's last move
 * failing (Stomping Tantrum, Temper Flare), the target hitting it first this turn (Avalanche), an ally's Round just
 * before, Fickle Beam's all-out attack (a 30% chance). Their power ours, as Showdown's `basePowerCallback`s and
 * `onBasePower`s have it (`patchOf`). */
export const DOUBLING = {
  stompingtantrum: 'failed',
  temperflare: 'failed',
  avalanche: 'hitFirst',
  round: 'round',
  ficklebeam: 'allOut',
} as Partial<Record<MoveId, 'failed' | 'hitFirst' | 'round' | 'allOut'>>
export const MAX_STOCKPILE = 3
/** The most times Rage Fist counts, its power capped at 350. */
export const MAX_ATTACKED = 6
/** The moves whose damage hangs on the weather or the terrain, as the calc has them: their rows offer the whole
 * field's weather or terrain to set, a shortcut to the field's bar. Weather Ball's type and power, Solar Beam's and
 * Solar Blade's halved in any weather but sun; Terrain Pulse's type and power, Rising Voltage's doubled on a grounded
 * target in Electric Terrain, Misty Explosion's raised in Misty Terrain, Expanding Force's in Psychic Terrain (and
 * hitting both foes), Steel Roller failing with no terrain, Earthquake's and Bulldoze's halved in Grassy Terrain;
 * Grassy Glide's priority there (`priorityOf`). Kept by hand. */
export const FIELD_MOVES = {
  weatherball: 'weather',
  solarbeam: 'weather',
  solarblade: 'weather',
  terrainpulse: 'terrain',
  risingvoltage: 'terrain',
  mistyexplosion: 'terrain',
  expandingforce: 'terrain',
  steelroller: 'terrain',
  earthquake: 'terrain',
  bulldoze: 'terrain',
  grassyglide: 'terrain',
} as Partial<Record<MoveId, 'weather' | 'terrain'>>

/** The moves whose power the side's battle state sets (`Fighter.fainted`, `Fighter.attacked`). */
export const usesFainted = (move: MoveId | null) => move === 'lastrespects'
export const usesAttacked = (move: MoveId | null) => move === 'ragefist'

/** The hits a move can be told to hit: those whose hits vary, 2 to 5; Beat Up's, a hit per party member able to
 * fight, 1 to the four brought. */
export function hitChoices(move: MoveId): readonly number[] | null {
  if (move === 'beatup') return [1, 2, 3, 4]
  return MOVES[move]?.hits === 5 ? [2, 3, 4, 5] : null
}

/** A move as it battles where it hangs on what the calc doesn't know (the calc's own otherwise): Last Respects' 50
 * more per ally fainted, Rage Fist's per time hit (to 350), a doubling move's doubled, Spit Up's 100 per Stockpile
 * layer, and Beat Up, which Showdown gives no power of its own: a hit per party member able to fight (the four brought
 * but those fainted, unless said), each at 5 + that member's base Attack / 10, every one here counted as the user's
 * (the calc knows no other), so exact for its own hit alone. And those its other generations work out but its
 * Champions mechanics don't: Crush Grip's power by the target's HP left (to 120), Dragon Energy's by the user's (to
 * 150), as Showdown's `basePowerCallback`s have them, from the calc's Pokémon (`a`, `d`), whose HP is in points. */
function patchOf(
  f: Fighter,
  move: MoveId,
  opts: HitOptions,
  a: Pokemon,
  d: Pokemon,
): { basePower?: number; multihit?: number } | null {
  const bp = MOVES[move]?.power ?? 0
  if (move === 'crushgrip') {
    const q = 100 * Math.floor((d.curHP() * 4096) / d.maxHP())
    return { basePower: Math.floor(Math.floor((120 * q + 2048 - 1) / 4096) / 100) || 1 }
  }
  if (move === 'dragonenergy') return { basePower: Math.max(1, Math.floor((150 * a.curHP()) / a.maxHP())) }
  if (move === 'lastrespects') return { basePower: 50 + 50 * f.fainted }
  if (move === 'ragefist') return { basePower: Math.min(350, 50 + 50 * f.attacked) }
  if (move === 'spitup') return { basePower: 100 * (opts.stockpile ?? 1) }
  if (move === 'beatup') {
    const id = battlerOf(f)
    const atk = id ? POKEMON[id]!.stats[1]! : 0
    return { basePower: 5 + Math.floor(atk / 10), multihit: opts.hits ?? Math.max(1, 4 - f.fainted) }
  }
  if (DOUBLING[move] && opts.doubled) return { basePower: bp * 2 }
  return null
}

/** A move the calc's Champions data lacks though the regulation has it (Dragon Energy, Crush Grip, Thunder Cage…): its
 * Gen 9 data, with our numbers over it, given to the calc whole as overrides (which its copies keep); without them it'd
 * have no type, and the calc nothing to go on. */
function unknownMove(move: MoveId): Record<string, unknown> | undefined {
  if (GEN.moves.get(move as never)) return undefined
  const m = MOVES[move]
  if (!m) return undefined
  const old = GEN9.moves.get(move as never)
  return {
    ...old,
    name: old?.name ?? move,
    type: m.type[0]!.toUpperCase() + m.type.slice(1),
    category: m.category[0]!.toUpperCase() + m.category.slice(1),
    basePower: m.power,
    target: m.target,
    priority: m.priority,
    flags: { ...old?.flags, ...Object.fromEntries(m.flags.map((f) => [f, 1])) },
  }
}

/** Whether a move hits both foes in the battle: a spread move (Earthquake, Heat Wave…), or Expanding Force in Psychic
 * Terrain from a grounded user (its target `allAdjacentFoes` there, as Showdown's `onModifyMove` and the calc have it). */
export function spreadIn(f: Fighter, move: MoveId, field: Battlefield): boolean {
  const m = MOVES[move]
  if (!m) return false
  return isSpread(m) || (move === 'expandingforce' && field.terrain === 'Psychic' && grounded(f, field))
}

/** A move whose target stays one Pokémon's, whatever the calc sets it to: for `single`, no spread reduction (×0.75),
 * which the calc reads off the target, and Expanding Force's ×1.5 in Psychic Terrain kept, which its branch pushes as
 * it sets the target to both foes. The calc works on a copy (`calculate` calls `clone`, which rebuilds the move from its
 * name), so the copy is pinned, and its own copies in turn. Leans on the calc's internals (0.12.0); checked by hand
 * once: Expanding Force in Psychic Terrain hitting one foe is 80 × 1.5 × 1.3, with no ×0.75. */
function pinnedSingle(mv: Move): Move {
  Object.defineProperty(mv, 'target', { get: () => 'normal', set() {}, configurable: true })
  const clone = Move.prototype.clone
  mv.clone = () => pinnedSingle(clone.call(mv))
  return mv
}

/** The moves returning the damage their user took this turn, as Showdown's `damageCallback`s have them: Counter twice a
 * physical hit's, Mirror Coat twice a special one's, Metal Burst and Comeuppance 1.5 times either's. */
export const RETALIATION = {
  counter: { category: 'physical', by: 2 },
  mirrorcoat: { category: 'special', by: 2 },
  metalburst: { category: null, by: 1.5 },
  comeuppance: { category: null, by: 1.5 },
} as Partial<Record<MoveId, { category: 'physical' | 'special' | null; by: number }>>
/** The damaging moves whose damage is set rather than rolled, which the calc doesn't work out (`fixedHit`): those above,
 * Super Fang's half the target's HP left, Endeavor's the target's HP left down to the user's. */
const FIXED = new Set<string>(DAMAGE_FIXED)
/** Whether a move's damage is set rather than rolled (`fixedHit`): no critical hit changes it. */
export const isFixed = (move: MoveId) => FIXED.has(move)

/** The other's moves a move returning the damage its user took can answer: its damaging ones of the kind, but those
 * returning damage themselves. */
export function answerable(move: MoveId, other: Fighter): MoveId[] {
  const r = RETALIATION[move]
  if (!r) return []
  return other.member.moves.filter(
    (mv, i, all): mv is MoveId =>
      !!mv &&
      all.indexOf(mv) === i &&
      MOVES[mv]?.category !== 'status' &&
      // Not another retaliation: two answering each other would have nothing to start from.
      !RETALIATION[mv] &&
      (!r.category || MOVES[mv]?.category === r.category),
  )
}

/** Set damage, worked out from the HP of the two (Super Fang, Endeavor) or from the hit the user took (Counter and the
 * like: each roll of the other's move, as much as the user had left, times the move's own), the defender's type immune
 * to the move's still doing nothing. Its verdict ours, as the calc's reads it. */
function fixedHit(
  attacker: Fighter,
  defender: Fighter,
  move: MoveId,
  field: Battlefield,
  opts: HitOptions,
): Hit | null {
  const a = pokemonOf(attacker)
  const d = pokemonOf(defender)
  if (!a || !d) return null
  const maxHp = d.maxHP()
  const hp = d.curHP()
  const base = {
    move,
    maxHp,
    hp,
    hits: 1,
    desc: '',
    extra: '',
    order: null,
    priority: priorityOf(attacker, move, field),
    spread: spreadIn(attacker, move, field),
  }
  const nothing = { min: 0, max: 0, minPct: 0, maxPct: 0, rolls: [0], ko: '', koHits: 0, koChance: 0, none: true }
  const type = MOVES[move]!.type
  const immune = d.types.map((x) => toId(x) as TypeId).find((x) => TYPES.includes(x) && chart(type, x) === 0)
  if (immune) return { ...base, ...nothing, blocked: { type: immune } }
  let rolls: number[]
  let answers: MoveId | null | undefined
  const r = RETALIATION[move]
  if (r) {
    const can = answerable(move, defender)
    const taken = (mv: MoveId) => hit(defender, attacker, mv, field)
    answers = opts.answers && can.includes(opts.answers) ? opts.answers : (bestHit(can.map(taken))?.move ?? null)
    const h = answers ? taken(answers) : null
    if (!h || h.none) return { ...base, ...nothing, blocked: null, answers: null }
    const left = a.curHP()
    rolls = h.rolls.map((x) => Math.floor(Math.min(x, left) * r.by))
  } else if (move === 'superfang') rolls = [Math.max(1, Math.floor(hp / 2))]
  else rolls = [Math.max(0, hp - a.curHP())]
  const min = Math.min(...rolls)
  const max = Math.max(...rolls)
  if (max === 0) return { ...base, ...nothing, blocked: null, answers }
  // Its knockout: in one hit, or for a retaliation, the same hit answered again turn after turn.
  let ko = ''
  let koHits = 0
  let koChance = 0
  for (let n = 1; n <= (r ? 4 : 1) && !koHits; n++) {
    const c = chanceOver(rolls, n, hp)
    if (!c) continue
    koHits = n
    koChance = c
    const what = n === 1 ? 'OHKO' : `${n}HKO`
    ko = c >= 1 ? `guaranteed ${what}` : `${(c * 100).toFixed(1)}% chance to ${what}`
  }
  return {
    ...base,
    min,
    max,
    minPct: Math.floor((min * 1000) / maxHp) / 10,
    maxPct: Math.floor((max * 1000) / maxHp) / 10,
    rolls,
    ko,
    koHits,
    koChance,
    none: false,
    blocked: null,
    answers,
  }
}

/** The chance `n` hits, each any of its rolls alike, add up to `hp` or more. */
function chanceOver(rolls: readonly number[], n: number, hp: number): number {
  let sums = new Map<number, number>([[0, 1]])
  for (let i = 0; i < n; i++) {
    const next = new Map<number, number>()
    for (const [s, p] of sums)
      for (const x of rolls) {
        const t = Math.min(hp, s + x)
        next.set(t, (next.get(t) ?? 0) + p / rolls.length)
      }
    sums = next
  }
  return sums.get(hp) ?? 0
}

/** What one side's move does to the other, on this field. */
export function hit(
  attacker: Fighter,
  defender: Fighter,
  move: MoveId,
  field: Battlefield,
  opts: HitOptions = {},
): Hit | null {
  if (!MOVES[move]) return null
  if (FIXED.has(move)) return fixedHit(attacker, defender, move, field, opts)
  // A move whose power hangs on the order, at the order the battle has (Trick Room, priority): the calc reads it off
  // the two Speeds, so where they'd say otherwise, they're set apart by Speed stages (which nothing else here reads).
  let order: Hit['order'] = null
  if (ordered(attacker, move)) {
    const o = orderOf(attacker, defender, move, field)
    order = o === 'first' ? 'first' : 'last'
    const as = speedOf(attacker, field)
    const ds = speedOf(defender, field)
    if (as !== null && ds !== null && (as > ds ? 'first' : 'last') !== order) {
      const by = order === 'first' ? STAGE_MAX : STAGE_MIN
      const atSpe = (f: Fighter, spe: number): Fighter => ({
        ...f,
        boosts: [f.boosts[0], f.boosts[1], f.boosts[2], f.boosts[3], spe],
      })
      attacker = atSpe(attacker, by)
      defender = atSpe(defender, -by)
    }
  }
  const a = opts.lean ? cachedPokemon(attacker) : pokemonOf(attacker)
  const d = opts.lean ? cachedPokemon(defender) : pokemonOf(defender)
  if (!a || !d) return null
  return {
    ...hitOf(a, d, move, field, sideOf(attacker), sideOf(defender), opts, patchOf(attacker, move, opts, a, d)),
    order,
    priority: priorityOf(attacker, move, field),
    spread: spreadIn(attacker, move, field),
  }
}

function hitOf(
  a: Pokemon,
  d: Pokemon,
  move: MoveId,
  field: Battlefield,
  atkSide: ReturnType<typeof sideOf>,
  defSide: ReturnType<typeof sideOf>,
  opts: HitOptions,
  patch: ReturnType<typeof patchOf>,
): Omit<Hit, 'order' | 'priority' | 'spread'> {
  const unknown = unknownMove(move)
  const mv = new Move(GEN, (unknown?.name as string | undefined) ?? named((x) => GEN.moves.get(x), move), {
    isCrit: !!opts.crit,
    ...(opts.hits && { hits: opts.hits }),
    ...((patch || unknown) && { overrides: { ...unknown, ...patch } }),
    ability: a.ability,
    item: a.item,
  })
  const r = calculate(GEN, a, d, opts.single ? pinnedSingle(mv) : mv, calcField(field, atkSide, defSide))
  const maxHp = r.defender.maxHP()
  const hp = r.defender.curHP()
  const dmg = r.damage
  // A move hitting more than once: each roll its hits added up, as the calc's range does.
  const rolls: number[] =
    typeof dmg === 'number'
      ? [dmg]
      : Array.isArray(dmg[0])
        ? (dmg[0] as number[]).map((_, i) => (dmg as number[][]).reduce((s, h) => s + h[i]!, 0))
        : [...(dmg as number[])]
  const [min, max] = r.range()
  const none = max === 0
  let ko = ''
  let koHits = 0
  let koChance = 0
  let desc = ''
  let extra = ''
  if (!none) {
    try {
      const k = r.kochance()
      ko = k.text
      koHits = k.n
      koChance = k.chance ?? 0
    } catch {
      // A case the calc can't put a verdict on: the range alone.
    }
    if (!opts.lean)
      try {
        desc = r.desc()
        extra = [r.recoil().text, r.recovery().text].filter(Boolean).join(' · ')
      } catch {
        desc = ''
      }
  }
  return {
    move,
    min,
    max,
    blocked: none ? blockedBy(r.rawDesc, r.move.type, r.defender.types) : null,
    // Rounded down to a tenth, as the calc's own line has them.
    minPct: Math.floor((min * 1000) / maxHp) / 10,
    maxPct: Math.floor((max * 1000) / maxHp) / 10,
    rolls,
    maxHp,
    hp,
    hits: r.move.hits,
    ko,
    koHits,
    koChance,
    desc,
    extra,
    none,
    ...(opts.besides && !none && { besides: besides(r, opts.besides) }),
  }
}

/** What the defender loses besides the move's damage by the time it has hit once, twice… up to `hits`, as the calc counts
 * it towards a knockout: hazards, and each turn's end (sand, burn, Leftovers…; what the last one would heal left out),
 * less than 0 for more healed than lost. The calc says it only in words, so it's found by asking its own knockout
 * chance: at a set damage a hit, the most HP that many hits knock out, less their damage. */
function besides(r: ReturnType<typeof calculate>, hits: number): number[] {
  const maxHp = r.defender.maxHP()
  // Just under a one-hit KO, which the calc answers before counting anything else; far over what a turn's end heals.
  const each = maxHp - 1
  const d = r.defender.clone()
  const within = (hp: number, n: number) => {
    d.curHP = () => hp
    const k = getKOChance(r.gen, r.attacker, d, r.move, r.field, each, false)
    return k.n > 0 && k.n <= n
  }
  return Array.from({ length: hits }, (_, i) => {
    const n = i + 1
    let lo = 1
    let hi = (2 * n + 2) * maxHp
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2)
      if (within(mid, n)) lo = mid
      else hi = mid - 1
    }
    return lo - n * each
  })
}

const toId = (s: string | undefined) => (s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
/** What the calc says kept a damaging move from doing anything, as it returns early on it: the defender's ability or
 * item, Psychic Terrain against priority, or else the defender's type. */
function blockedBy(
  desc: { defenderAbility?: string; defenderItem?: string; terrain?: string },
  moveType: string,
  types: readonly string[],
): Hit['blocked'] {
  if (desc.defenderAbility) return { ref: ability(toId(desc.defenderAbility) as AbilityId) }
  if (desc.defenderItem) return { ref: item(toId(desc.defenderItem) as ItemId) }
  if (desc.terrain === 'Psychic') return { ref: condition('psychicterrain') }
  const atk = toId(moveType) as TypeId
  const immune = types.map((x) => toId(x) as TypeId).find((x) => TYPES.includes(x) && chart(atk, x) === 0)
  return immune ? { type: immune } : null
}

/** How many of a hit it takes to knock out, as the calc says (up to 9), else never. */
const hitsToKo = (h: Hit) => (h.none || !h.koHits ? Infinity : h.koHits)

/** A side's hardest-hitting move: the one that knocks out in the fewest hits, then the likeliest to, then the most. */
export function bestHit(hits: readonly (Hit | null)[]): Hit | null {
  let best: Hit | null = null
  for (const h of hits) {
    if (!h || h.none) continue
    const by = best ? hitsToKo(h) - hitsToKo(best) || best.koChance - h.koChance || best.maxPct - h.maxPct : -1
    if (by < 0) best = h
  }
  return best
}

/** A side's hardest hit on the other, each of its moves at the options set on its row (`hitOpts`: a critical hit, one
 * target alone…), so it's never at odds with the rows. */
export const hardestHit = (x: Fighter, y: Fighter, field: Battlefield): Hit | null =>
  bestHit(x.member.moves.map((m) => (m ? hit(x, y, m, field, x.hitOpts?.[m]) : null)))

/** The two sides trading their hardest hits, one on one: each one's move, who moves first (a priority move before
 * one with less, else by Speed), and who's likelier to knock the other out first, by its real chance (`chance`), if
 * either does within the calc's reach. */
export interface OneOnOne {
  a: Hit | null
  b: Hit | null
  first: Lead
  /** The likelier winner; `tie` when it's down to the Speed tie, `even` when it's too close to call (`EVEN`), none when
   * neither knocks the other out. */
  winner: Lead | 'even' | null
  /** Certain, whatever the rolls. */
  sure: boolean
  /** `a`'s chance to win it, 0 to 1: a half when neither can. */
  chance: number
}
/** How far from a half a chance is still too close to call. */
export const EVEN = 0.05
/** The turns played for the chance, and how many of them the calc counts turns' ends for (past them, as the last). */
const DUEL_TURNS = 30
const CALC_TURNS = 9

/** The chance a hit has knocked out by each turn, used every turn (at 0, none yet): its rolls added up, with what else
 * the defender loses (`Hit.besides`; past what's given, as much a turn as the last). Super Fang and Endeavor never do. */
export function faintedBy(h: Hit | null, turns: number): number[] {
  const out = [0]
  if (!h || h.none || h.move === 'superfang' || h.move === 'endeavor') return Array<number>(turns + 1).fill(0)
  const given = h.besides ?? []
  const last = given.at(-1) ?? 0
  const step = given.length > 1 ? last - given.at(-2)! : 0
  let sums = new Map<number, number>([[0, 1]])
  let fainted = 0
  for (let n = 1; n <= turns; n++) {
    if (sums.size) {
      const needed = h.hp - (given[n - 1] ?? last + step * (n - given.length))
      const next = new Map<number, number>()
      for (const [s, p] of sums)
        for (const x of h.rolls) {
          const q = p / h.rolls.length
          if (s + x >= needed) fainted += q
          else next.set(s + x, (next.get(s + x) ?? 0) + q)
        }
      sums = next
      if (!sums.size) fainted = 1
    }
    // The calc's own chance from its knockout on: finer for a move of several hits, whose rolls here are added up.
    const own = h.koChance && n >= h.koHits ? h.koChance : 0
    out.push(n === h.koHits && own ? own : Math.max(fainted, own))
  }
  return out
}

/** The chance the side fainting the other by `x` does it before `y` does, moving first or second. */
function winsBy(x: readonly number[], y: readonly number[], first: boolean): number {
  let p = 0
  for (let n = 1; n < x.length; n++) p += (x[n]! - x[n - 1]!) * (1 - y[first ? n - 1 : n]!)
  return p
}

export function oneOnOne(a: Fighter, b: Fighter, field: Battlefield): OneOnOne | null {
  const sa = speedOf(a, field)
  const sb = speedOf(b, field)
  if (sa === null || sb === null) return null
  const ha = hardestHit(a, b, field)
  const hb = hardestHit(b, a, field)
  return duelOf(a, b, field, ha, hb, sa, sb, {
    a: ha ? a.hitOpts?.[ha.move] : undefined,
    b: hb ? b.hitOpts?.[hb.move] : undefined,
  })
}
/** `oneOnOne` from each side's hardest hit, at the options it was worked out with, and Speed already worked out. */
export function duelOf(
  a: Fighter,
  b: Fighter,
  field: Battlefield,
  ha: Hit | null,
  hb: Hit | null,
  sa: number,
  sb: number,
  opts: { a?: HitOptions; b?: HitOptions } = {},
): OneOnOne {
  const pa = ha ? priorityOf(a, ha.move, field) : 0
  const pb = hb ? priorityOf(b, hb.move, field) : 0
  const first: Lead = pa !== pb ? (pa > pb ? 'a' : 'b') : leadOf(sa, sb, field)
  const base = { a: ha, b: hb, first }
  const na = ha ? hitsToKo(ha) : Infinity
  const nb = hb ? hitsToKo(hb) : Infinity
  if (na === Infinity && nb === Infinity) return { ...base, winner: null, sure: false, chance: 0.5 }
  // Certain from the hits alone: a sure knockout the other's can't come before. Most are, with nothing to play out.
  const sureFor = (k: 'a' | 'b') => {
    const [won, n, m] = k === 'a' ? [ha, na, nb] : [hb, nb, na]
    return won?.koChance === 1 && (m > n || (m === n && first === k))
  }
  if (sureFor('a')) return { ...base, winner: 'a', sure: true, chance: 1 }
  if (sureFor('b')) return { ...base, winner: 'b', sure: true, chance: 0 }
  const played = (x: Fighter, y: Fighter, h: Hit | null, o?: HitOptions) =>
    faintedBy(h && hit(x, y, h.move, field, { ...o, lean: true, besides: CALC_TURNS }), DUEL_TURNS)
  const fa = played(a, b, ha, opts.a)
  const fb = played(b, a, hb, opts.b)
  /** `a`'s chance, moving first or not, out of the battles one of them wins. */
  const at = (aFirst: boolean) => {
    const wa = winsBy(fa, fb, aFirst)
    const wb = winsBy(fb, fa, !aFirst)
    return wa + wb ? wa / (wa + wb) : 0.5
  }
  /** Certain after all when a knockout not sure at first is by the time the other's could come. */
  const called = (chance: number): OneOnOne => {
    if (chance > 1 - 1e-9) return { ...base, winner: 'a', sure: true, chance: 1 }
    if (chance < 1e-9) return { ...base, winner: 'b', sure: true, chance: 0 }
    return { ...base, winner: likelier(chance), sure: false, chance }
  }
  if (first === 'tie') {
    const [ahead, behind] = [at(true), at(false)]
    const chance = (ahead + behind) / 2
    if (ahead > 0.9 && behind < 0.1) return { ...base, winner: 'tie', sure: false, chance }
    return called(chance)
  }
  return called(at(first === 'a'))
}
const likelier = (chance: number) => (Math.abs(chance - 0.5) <= EVEN ? 'even' : chance > 0.5 ? 'a' : 'b')

/** A side's stats as it battles, after its nature, points and stages (its Speed with them, before its item's). */
export function statsOf(f: Fighter): Record<(typeof STATS)[number], number> | null {
  const p = pokemonOf(f)
  if (!p) return null
  return { ...p.stats, hp: p.maxHP() } as Record<(typeof STATS)[number], number>
}

/** Whether the meta shown has a side's sets pooled, so it can be at every set: its battler's entry's (a stone
 * holder's, its Mega's). */
const pooledOf = (f: Fighter, data: MetaData | null | undefined) => {
  const id = setsAs(f.member)
  return (id && data?.[id]?.pooled) || null
}
export const canPool = (f: Fighter, data: MetaData | null | undefined) => !!pooledOf(f, data)

/** What of a side is averaged over its sets: its nature, its stat points, or both (`Fighter.own`). */
export const averaged = (f: Fighter) => ({
  nature: !!f.sets && f.own !== 'nature',
  points: !!f.sets && f.own !== 'points',
})

/** A side at its average build: what the nature (one of the two) or both averaged become. Averaging a part, the other
 * stays as it is; neither left averaged, it's at its own. */
export function withAverage(f: Fighter, part: 'nature' | 'points', on: boolean): Pick<Fighter, 'sets' | 'own'> {
  const a = averaged(f)
  const next = { ...a, [part]: on }
  if (!next.nature && !next.points) return { sets: false, own: undefined }
  return { sets: true, own: next.nature && next.points ? undefined : next.nature ? 'points' : 'nature' }
}

/** A side's stat points and each stat's nature multiplier at its average build (`PokemonMeta.pooled`): averaged, the
 * sets' (its points those of the sets with its nature, where the meta has them), else its own. */
function pooledParts(f: Fighter, data: MetaData | null | undefined) {
  const pool = pooledOf(f, data)
  if (!pool) return null
  const a = averaged(f)
  const nature = f.member.nature
  const ofNature = (a.points && !a.nature && nature && pool.natures?.[nature]) || null
  const points = ofNature ?? (a.points ? pool.points : f.member.points)
  const mult = a.nature
    ? pool.mult
    : STATS.map((stat) => {
        const e = nature ? natureEffectOn(nature, stat) : 'neutral'
        return e === 'up' ? 1.1 : e === 'down' ? 0.9 : 1
      })
  return { points, mult, ofNature: ofNature ? nature : null }
}

/** A side's stats at its average build, for the Pokémon it battles as, rounded to whole stats. */
export function pooledStats(f: Fighter, data: MetaData | null | undefined): number[] | null {
  const parts = pooledParts(f, data)
  const id = battlerOf(f)
  if (!parts || !id) return null
  return POKEMON[id].stats.map((base, i) =>
    i ? Math.round((base + 20 + parts.points[i]!) * parts.mult[i]!) : Math.round(base + 75 + parts.points[0]!),
  )
}

/** At its average build, for its stat points to show: its points (the sets' means where averaged, then locked), the
 * stats they give, and, its nature averaged, each stat's mean multiplier; else none. */
export interface PooledView {
  points: readonly number[]
  stats: readonly number[]
  /** Its stat points averaged: shown as given, taking no input. */
  lockPoints: boolean
  /** Its nature averaged: each stat's mean nature multiplier, its points giving the stat through it. */
  mult: readonly number[] | null
  /** Its points averaged over the sets with its nature (the meta having them), that nature. */
  ofNature: string | null
}
export function pooledView(f: Fighter, data: MetaData | null | undefined): PooledView | undefined {
  const parts = f.sets ? pooledParts(f, data) : null
  const stats = parts && pooledStats(f, data)
  if (!parts || !stats) return undefined
  const a = averaged(f)
  return {
    points: parts.points,
    stats,
    lockPoints: a.points,
    mult: a.nature ? parts.mult : null,
    ofNature: parts.ofNature,
  }
}

/** A side as it battles in the meta shown: at every set, its pooled stats on it (`pooled`); else as it is. */
export function atSets(f: Fighter, data: MetaData | null | undefined): Fighter {
  if (!f.sets) return f.pooled ? { ...f, pooled: undefined } : f
  return { ...f, pooled: pooledStats(f, data) ?? undefined }
}

/** A set of a Pokémon as a side, a Mega Mega Evolving. */
export const setFighter = (id: PokemonId, member: Member): Fighter => ({ ...emptyFighter(member), mega: isMega(id) })

/** A Pokémon's most common set (`commonMember`: the tournaments', else the ladder's parts), a Mega Mega Evolving. */
export const commonSet = (
  id: PokemonId,
  data: MetaData | null | undefined,
  builds?: TournamentBuilds | null,
): Fighter => setFighter(id, commonMember(id, data, builds))

/** The meta's most used Pokémon, at their most common sets, up to `n`, each with its usage. */
export function metaFoes(
  data: MetaData | null | undefined,
  n: number,
  builds?: TournamentBuilds | null,
): { id: PokemonId; usage: number; set: Fighter }[] {
  if (!data) return []
  return (Object.keys(data) as PokemonId[])
    .filter((id) => POKEMON[id] && data[id]?.usage)
    .sort((a, b) => data[b]!.usage! - data[a]!.usage!)
    .slice(0, n)
    .map((id) => ({ id, usage: data[id]!.usage!, set: commonSet(id, data, builds) }))
}

/** The verdict's kind, to color it by: a one-hit KO, two hits, three or more, or nothing. */
export type KoKind = 'ohko' | 'two' | 'more' | 'none'
export function koKind(h: Hit | null | undefined): KoKind {
  if (!h || h.none) return 'none'
  if (h.koHits === 1) return 'ohko'
  if (h.koHits === 2) return 'two'
  return 'more'
}

/** Whether a move damages at all: not a status move. */
export const damaging = (id: MoveId | null): id is MoveId => !!id && !!MOVES[id] && MOVES[id].category !== 'status'
