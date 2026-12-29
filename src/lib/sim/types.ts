// What the battle simulator's worker and its page say to each other: plain data, by Showdown's IDs, which are the dex's
// but for a few conditions' (`showdownId`).

import type { TypeId } from '../../data/types.ts'

export type SideId = 'p1' | 'p2'
/** A Pokémon of the battle: its side and its place in the team brought ("p1:0"), the same all battle. */
export type MonRef = `${SideId}:${number}`

export interface SimSet {
  species: string
  item: string
  ability: string
  nature: string
  moves: string[]
  /** In `STATS` order. */
  points: number[]
}

/** How the battle stands once both sides' leads are in, by Showdown's IDs: the damage calculator's matchup played out. */
export interface Begin {
  weather?: string
  terrain?: string
  /** Trick Room, Gravity and the other rooms. */
  field?: string[]
  sides: Partial<Record<SideId, BeginSide>>
}
export interface BeginSide {
  /** Its first Pokémon's HP, in percent. */
  hp?: number
  status?: string
  boosts?: Record<string, number>
  /** Tailwind, screens, hazards; one more than once for its layers. */
  conditions?: string[]
}

export type RollKind =
  'hit' | 'crit' | 'damage' | 'secondary' | 'hits' | 'target' | 'tie' | 'comesIn' | 'gender' | 'effect' | 'pick'
/** A roll a step made: what it was for, what could come out, and what did. */
export interface Roll {
  /** The same roll of the same step, however its other rolls come out. */
  key: string
  kind: RollKind
  source?: MonRef
  target?: MonRef
  move?: string
  /** What it's of, when not the move's own: an ability, an item, a status. */
  effect?: string
  /** What a secondary effect does: a status, or stat changes. */
  adds?: { id?: string; boosts?: Record<string, number> }
  /** The event it's shown on, or, on a line of its own (`own`), the one it's shown before. */
  line: number
  own: boolean
  /** Each outcome with its chance: `yes` and `no`, a damage roll's 0 (the most) to 15, a number, an ID or a Pokémon. */
  options: { value: string; p: number }[]
  value: string
  /** Chosen by the reader rather than the likeliest. */
  set: boolean
}

export interface MonView {
  ref: MonRef
  species: string
  hp: number
  maxhp: number
  status: string
  /** Bad poison's: the sixteenths of its HP it takes next, while it's out. Sleep's and freeze's: the turns it's lost to it. */
  statusCount?: number
  item: string
  /** Holding nothing any more: what it had, and whether it was used rather than taken from it. */
  gone?: { id: string; used: boolean }
  ability: string
  /** Its ability isn't the one it was brought with (Mega Evolution, Skill Swap). */
  newAbility?: boolean
  boosts: Record<string, number>
  /** On the field, the stats a move gave it in place of its own (Power Split, Power Trick), but Speed: `speed` has it. */
  stats?: Record<string, { own: number; now: number }>
  /** On the field, what's on it but its status and stat changes, and what's to land on its place (Wish, Future Sight). */
  effects?: Lasting[]
  /** On the field, its Speed as it stands (stat changes, Tailwind, its item, ability and status counted), and before any of
   * that. */
  speed?: { now: number; own: number }
  /** Its types, when they aren't its species' own (Protean, Soak). */
  types?: string[]
  /** What's on it that the page needs: its ability at work (Slow Start, Flash Fire), Charge, and `commanding`, out of play
   * in Dondozo's mouth. */
  on: string[]
  /** Its place on the field (0 or 1), kept once it's fainted until another comes in; null on the bench. */
  slot: number | null
  fainted: boolean
}
export interface Lasting {
  id: string
  /** Turns left, if it runs out. */
  turns?: number
  layers?: number
  /** The move it's about: Encore's, Disable's. */
  move?: string
  /** What a substitute has left. */
  hp?: number
}
export interface BattleView {
  turn: number
  mons: MonView[]
  weather: Lasting | null
  terrain: Lasting | null
  field: Lasting[]
  sides: Record<SideId, Lasting[]>
  /** The side that won, a tie, or neither at the last turn a battle has (`TURN_LIMIT`), once it's over. */
  winner: SideId | 'tie' | 'limit' | null
}

export interface MoveOption {
  id: string
  pp?: number
  maxpp?: number
  disabled: boolean
  /** What rules it out, by its ID (a Choice item, Taunt); `pp`, none left; `itself`, its own doing (Fake Out past its first
   * turn). */
  why?: string
  /** Showdown's target kind: `normal`, `adjacentAlly`, `allAdjacentFoes`… */
  target?: string
  /** Its chance to hit each it could, in percent, where it can miss: as it stands, and its user Mega Evolved first. */
  accuracy?: Partial<Record<MonRef, number>>
  megaAccuracy?: Partial<Record<MonRef, number>>
  /** Its priority as it stands (Prankster, Grassy Glide), when it isn't 0; the same, Mega Evolved. */
  priority?: number
  megaPriority?: number
}
/** What a Pokémon on the field, or its place there, has to choose. */
export type SlotAsk =
  | {
      kind: 'move'
      mon: MonRef
      moves: MoveOption[]
      canSwitch: boolean
      /** What keeps it from switching to the ones on its bench, by its ID, none when that isn't known; `lock`, a move it has to go on
       * with. */
      stuck?: { by?: string; lock?: boolean }
      mega: 'mega' | 'megax' | 'megay' | null
      /** Its Speed once Mega Evolved, as things stand. */ megaSpeed?: number
    }
  /** Who comes in for it; with `revives`, the fainted Pokémon its Revival Blessing brings back. */
  | { kind: 'switch'; mon: MonRef; revives?: boolean }
  | { kind: 'none' }
export interface Ask {
  sides: Record<SideId, { slots: SlotAsk[]; bench: MonRef[] }>
}

/** What a slot does: a move (at Showdown's target place: 1 and 2 the foes', -1 and -2 its own side's), a switch, or
 * nothing (no Pokémon left to come in). */
export type Action =
  { do: 'move'; move: string; target?: number; mega?: boolean } | { do: 'switch'; to: MonRef } | { do: 'pass' }
export type Actions = Record<SideId, Action[]>

/** One line of what happened. */
export interface LogEvent {
  type: string
  /** Part of how the battle was set to start (the damage calculator's), rather than of what happened. */
  given?: boolean
  /** Under the move, switch or turn's end before it. */
  minor: boolean
  who?: MonRef
  target?: MonRef
  side?: SideId
  /** What it is: a move, an ability, an item, a status, a weather. */
  id?: string
  /** The priority a move was made at, when it isn't 0. */
  priority?: number
  /** The move it's about: the one Disable or Spite is on, or Forewarn told of. Symbiosis's, the item given. */
  move?: string
  /** An item gone: eaten, or eaten to weaken a hit. */
  how?: 'eat' | 'weaken'
  /** A move that fails, of its own user rather than on one. */
  own?: boolean
  /** An ability come by in the battle rather than one at work. */
  now?: boolean
  /** What caused it, when the line says. */
  from?: string
  hp?: number
  before?: number
  maxhp?: number
  stat?: string
  n?: number
  species?: string
  types?: string[]
}

/** A round of choices and what came of them: a turn, or the switches in the middle or at the end of one. */
export interface Step {
  turn: number
  kind: 'start' | 'move' | 'switch'
  actions: Actions | null
  /** The outcomes chosen, by their rolls' keys. */
  chosen: Record<string, string>
  /** Its other rolls at random: how many times it's been rolled again. None, each as it most likely would. */
  luck?: number
  rolls: Roll[]
  events: LogEvent[]
  after: BattleView
}
export interface Session {
  steps: Step[]
  /** What's to be chosen next; null once it's over. */
  ask: Ask | null
  /** Steps a change to an earlier one left impossible, so gone. */
  dropped: number
  /** A step just played, or asked to be seen again (`watch`): the battle as it stood at each of its events. */
  frames?: { step: number; views: BattleView[] }
}

/** What a battle is made of: played again, it comes out the same. */
export interface Script {
  teams: Record<SideId, SimSet[]>
  begin: Begin | null
  /** The start, with no actions, then each step. */
  steps: { actions: Actions | null; chosen: Record<string, string>; luck?: number }[]
  /** What its random rolls come from, with the step, its `luck` and the roll's key: so they come out the same played again,
   * and changing one leaves the others. */
  seed: number
}

export type Command =
  | { do: 'load'; script: Script }
  | { do: 'play'; actions: Actions; chosen?: Record<string, string>; luck?: number }
  /** The last step again with the same choices, its random rolls others. */
  | { do: 'reroll' }
  | { do: 'roll'; step: number; key: string; value: string | null }
  | { do: 'back'; steps: number }
  | { do: 'watch'; step: number }

/** A turn asked about without playing it, with the outcomes chosen for it: the rolls it'd make, or `runs` goes at it with
 * every other roll left to chance. */
export type Question =
  /** What each of a Pokémon's moves would do as things stand, itself Mega Evolved first or not. */
  | { do: 'expected'; mon: MonRef; mega: boolean }
  | { do: 'rolls'; actions: Actions; chosen: Record<string, string> }
  /** What each outcome of a damage roll does there, the rest coming out as chosen. */
  | { do: 'damages'; actions: Actions; chosen: Record<string, string>; key: string }
  | { do: 'order'; actions: Actions; chosen: Record<string, string> }
  /** What a hit of a step already played, its event's, could have dealt. */
  | { do: 'hit'; step: number; event: number }
  | { do: 'odds'; actions: Actions; chosen: Record<string, string>; runs: number }
  /** The fewest outcomes to set for each of `plan` to have fainted, or not, by the turn's end, out of a go's (`go`) where
   * it was so. */
  | {
      do: 'way'
      actions: Actions
      chosen: Record<string, string>
      plan: [MonRef, boolean][]
      go: Record<string, string>
    }
/** What a move does as its time comes in the turn. */
export interface Done {
  /** The move made: Encore's, not always the one chosen. */
  move?: string
  /** What keeps it from moving: a flinch, sleep. */
  cant?: string
  /** Whom it's on by then, those that draw it (Follow Me) in place of whom it was aimed at. */
  targets: MonRef[]
  on: Expected[]
  /** It fails, on no one (Sucker Punch on one that doesn't attack), or what it does is already so. */
  fails?: Pick<Expected, 'by' | 'already'>
}
/** A Pokémon's place in the turn: none when it faints, or leaves, before its time comes. */
export interface Turn {
  mon: MonRef
  place: number | null
  fainted: boolean
  /** Its move's, abilities counted. */
  priority: number
  /** Tied in Speed with another as it went. */
  tied: boolean
  /** What its move does by then, if it gets to make it. */
  does?: Done
}
/** What a hit takes, in percent of its target's whole HP and in HP, and whether that's its last. */
export interface Dealt {
  pct: number
  hp: number
  ko: boolean
  /** What held its target on at 1 HP (Focus Sash, Sturdy). */
  by?: string
}
/** What a move does is so already: its effect is on (`true`), or the one it's made on, or its user, has the type or the ability
 * it gives, or both have the same ability. */
export type AlreadySo = true | { type: TypeId } | { ability: string } | 'sameAbility'
/** What a move would do to one, made before anyone else acts, in percent of its whole HP. */
export interface Expected {
  target: MonRef
  min: number
  max: number
  /** The chance it's knocked out. */
  ko: number
  /** Nothing comes of it: by its type, or `by` an ability, an item, a terrain… (its ID). */
  none?: boolean
  by?: string
  /** A substitute or Disguise takes the hit. */
  taken?: boolean
  /** It was set to miss. */
  missed?: boolean
  /** It's sent back (Magic Bounce). */
  back?: boolean
  /** What it does is already so (Taunt, Tailwind up, Soak on a Water type). */
  already?: AlreadySo
  /** It heals it instead (Pollen Puff on an ally). */
  heals?: number
}
/** A status move is only there where nothing would come of it: on whom, or, for one on a side or the field, `fails`. */
export interface MoveExpected {
  on: Expected[]
  fails?: Pick<Expected, 'by' | 'back' | 'already'>
}
/** A move's damage to one in a turn played, all its hits of it added up, over its damage rolls. */
export interface Struck {
  user: MonRef
  target: MonRef
  move: string
  /** The battle as the move was made. */
  view: BattleView
  /** How many times it hit. */
  hits: number
  crit: boolean
  /** Helping Hand on its user. */
  helped: boolean
  /** The least and the most it could deal, before what HP the target had left, or what held it on. */
  min: number
  max: number
  /** The target's HP before it. */
  hp: number
  /** The chance, over its damage rolls, that it takes all of it; none for one of several hits, where that isn't worked out. */
  ko?: number
}
export interface Answer {
  /** Null when it can't be told: not a move's, or one with no damage roll. */
  hit?: Struck | null
  /** By the move's ID. */
  expected?: Record<string, MoveExpected>
  /** By the outcome's value. */
  damages?: Record<string, Dealt>
  order?: Turn[]
  rolls?: Roll[]
  /** Each go's Pokémon fainted by the turn's end, of those out as it began. */
  fainted?: MonRef[][]
  /** Each go's outcomes, by their rolls' keys, and those rolls. */
  made?: Record<string, string>[]
  kinds?: Roll[]
  /** Outcomes to set, none when it comes out so as they stand; null when it couldn't be made to. */
  way?: Record<string, string> | null
  /** Whether one came in partway through (after a Parting Shot), the first on its bench. */
  cameIn?: boolean
}
