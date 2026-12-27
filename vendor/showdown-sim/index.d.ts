// What the app uses of `index.js`, which `scripts/battleSim.ts` builds. Kept by hand.

export interface SimEntry {
  id: string
  name: string
  target?: string
}
export interface SimEffectState {
  duration?: number
  layers?: number
  hp?: number
  move?: string
  sourceEffect?: { id: string } | null
  /** Wish's and a future move's, counted from 0. */
  startingTurn?: number
  endingTurn?: number
}
export interface SimActiveMove extends SimEntry {
  status?: string
  volatileStatus?: string
  sideCondition?: string
  slotCondition?: string
  weather?: string
  terrain?: string
  exists: boolean
  accuracy: number | true
  flags: Record<string, 1 | undefined>
  category: string
  type: string
  priority: number
  ohko?: boolean | string
  alwaysHit?: boolean
  ignoreAbility?: boolean
  ignoreAccuracy?: boolean
  ignoreEvasion?: boolean
}
export interface SimPokemon {
  fullname: string
  position: number
  species: SimEntry & { baseSpecies: string; types: string[] }
  getTypes(): string[]
  baseSpecies: SimEntry
  hp: number
  maxhp: number
  status: string
  /** Bad poison's `stage`; sleep's turns, those left (`time`) of `startTime`. */
  statusState: { stage?: number; time?: number; startTime?: number }
  item: string
  /** Used, not taken. */
  lastItem: string
  ability: string
  boosts: Record<string, number>
  volatiles: Record<string, SimEffectState>
  abilityState: { counter?: number }
  fainted: boolean
  hasType(type: string): boolean
  hasItem(id: string): boolean
  isActive: boolean
  moveSlots: { id: string; pp: number; maxpp: number; disabledSource?: string }[]
  side: SimSide
  hasAbility(id: string): boolean
  getAbility(): { onStart?: unknown; onSwitchIn?: unknown; flags: Record<string, 1 | undefined> }
  sethp(hp: number): void
  setStatus(status: string, source: SimPokemon | null, effect: null, ignoreImmunities: boolean): boolean
  setBoost(boosts: Record<string, number>): void
  getHealth: unknown
  trapped: boolean | 'hidden'
  /** Who it looks like (Zoroark's), if anyone. */
  illusion: SimPokemon | null
  storedStats: Record<string, number>
  /** Its own, before a move changed them (Power Split). Mega Evolution changes both; Transform, the others alone. */
  baseStoredStats: Record<string, number>
  transformed: boolean
  /** Who's at a place a move is aimed at, by Showdown's numbers. */
  getAtLoc(targetLoc: number): SimPokemon | null
  getStat(stat: string): number
  /** What it Mega Evolves into, by name, while it can. */
  canMegaEvo: string | false | null
  set: { item?: string; ability?: string }
  /** The moves it's gone for since it came in. */
  activeMoveActions: number
  /** Its Speed as the turn's order has it: the more, the sooner, under Trick Room too. */
  getActionSpeed(): number
  damage(amount: number, source?: SimPokemon | null, effect?: { effectType?: string } | null): number
  getMoves(): { id: string; disabled?: boolean | string }[]
}
export interface SimMoveRequest {
  moves: { id: string; move: string; pp?: number; maxpp?: number; target?: string; disabled?: boolean | string }[]
  trapped?: boolean
  canMegaEvo?: boolean
  canMegaEvoX?: boolean
  canMegaEvoY?: boolean
}
export interface SimSide {
  id: 'p1' | 'p2'
  pokemon: SimPokemon[]
  pokemonLeft: number
  active: (SimPokemon | null)[]
  sideConditions: Record<string, { duration?: number; layers?: number }>
  slotConditions: Record<string, SimEffectState>[]
  activeRequest: {
    wait?: boolean
    teamPreview?: boolean
    forceSwitch?: boolean[]
    active?: (SimMoveRequest | null)[]
  } | null
  choice: { error: string }
  addSideCondition(id: string, source: SimPokemon): boolean
  removeSlotCondition(target: SimPokemon, id: string): boolean
}
export interface RollTag {
  kind: 'hit' | 'crit' | 'damage' | 'secondary' | 'hits' | 'target' | 'silent'
  source?: SimPokemon
  target?: SimPokemon
  move?: SimEntry
  chance?: number
  /** What a secondary effect does. */
  added?: SimEffect & { self?: SimEffect }
}
export interface SimEffect {
  status?: string
  volatileStatus?: string
  boosts?: Record<string, number>
}
export class Battle {
  constructor(options: { formatid: string; seed: number[] })
  log: string[]
  add(...parts: unknown[]): void
  damage: (amount: number) => unknown
  singleEvent(
    id: string,
    effect: unknown,
    state: unknown,
    target: unknown,
    source?: unknown,
    sourceEffect?: unknown,
    relayVar?: unknown,
  ): unknown
  dex: {
    conditions: { get(id: string): unknown }
    getActiveMove(id: string): SimActiveMove
    species: { get(id: string): { baseStats: Record<string, number>; abilities: Record<string, string> } }
  }
  runEvent(id: string, target: SimPokemon, source: SimPokemon | null, effect: unknown, value: unknown): unknown
  spreadModify(baseStats: Record<string, number>, set: object): Record<string, number>
  /** An action of the turn as its time comes: a move's, a switch's, and the battle's own. */
  runAction(action: { choice: string; pokemon?: SimPokemon; priority?: number }): unknown
  addMove(...parts: unknown[]): void
  turn: number
  queue: { list: { choice: string }[] }
  actions: {
    runMegaEvo(pokemon: SimPokemon): boolean
    useMove(move: SimActiveMove, pokemon: SimPokemon, options?: { target?: SimPokemon }): boolean
  }
  requestState: '' | 'teampreview' | 'move' | 'switch'
  ended: boolean
  winner?: string
  /** Null until `setPlayer`. */
  sides: SimSide[]
  field: {
    weather: string
    weatherState: { duration?: number }
    terrain: string
    terrainState: { duration?: number }
    pseudoWeather: Record<string, { duration?: number }>
    setWeather(id: string, source: SimPokemon): boolean
    setTerrain(id: string, source: SimPokemon): boolean
    addPseudoWeather(id: string, source: SimPokemon): boolean
  }
  effect: { id: string; effectType?: string; name?: string } | null
  effectState: { target?: unknown; source?: unknown }
  event: { id: string; target?: unknown; source?: unknown }
  activeMove: SimEntry | null
  activePokemon: SimPokemon | null
  activeTarget: SimPokemon | null
  setPlayer(side: 'p1' | 'p2', options: { name: string; team: object[] }): void
  choose(side: 'p1' | 'p2', input: string): boolean
  restart(send?: () => void): void
}
export const State: {
  serializeBattle(battle: Battle): object
  deserializeBattle(state: string | object): Battle
}
/** Where each random roll goes: `random` as Showdown's (`[0, m)`, or `[m, n)`), `chance` whether what has that
 * probability happens, `sample` one of a list, and `tie` the order of those tied, in place. */
export const hook: {
  random(battle: Battle, m?: number, n?: number, tag?: RollTag): number
  chance(battle: Battle, p: number, tag?: RollTag): boolean
  sample<T>(battle: Battle, items: readonly T[], tag?: RollTag): T
  /** The Pokémon coming in, while the order their abilities go in is sorted. */
  comingIn: SimPokemon[] | null
  tie(battle: Battle, list: unknown[], start: number, end: number): void
}
export const Dex: {
  species: { get(id: string): { gender: '' | 'M' | 'F' | 'N'; genderRatio: { M: number; F: number } } }
}
export const FORMAT: string
