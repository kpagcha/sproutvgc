// The entries the dex shows besides the regulation's, Not legal: the Pokémon, moves, abilities and items of every
// generation's games that the regulation doesn't have (`src/data/generated/outside/`, by `npm run gen-data`), in the
// dex's tabs per generation (`/dex/gen4/pokemon`). For the dex alone: nothing else knows they exist. The shared records (`POKEMON`, `MOVES`, `ITEMS`, `ABILITIES`, the
// learnsets, `refName`'s names) never hold them, and ESLint allows this module only in the dex's views and
// `src/components/outside/` (`eslint.config.ts`).
//
// Their IDs are branded (`OutsideId`), so one can't go where a shared ID is expected without a cast. The dex's views
// read both sets through the accessors here (`dexPokemon`, `dexMove`, …), the legal record first.

import { shallowRef } from 'vue'
import type { AbilityId, ItemId, MoveId, PokemonId, Ref } from '@/data/dex'
import { refName } from '@/i18n/refName'
import type { Ability } from '@/data/abilities'
import { ABILITIES } from '@/data/abilities'
import type { Item } from '@/data/items'
import { ITEMS } from '@/data/items'
import type { Move } from '@/data/moves'
import { MOVES } from '@/data/moves'
import type { Pokemon } from '@/data/pokemon'
import { POKEMON } from '@/data/pokemon'

/** The categories with Not legal entries. */
export type OutsideKind = 'pokemon' | 'move' | 'ability' | 'item'
declare const brand: unique symbol
/** A Not legal entry's ID. */
export type OutsideId<K extends OutsideKind> = string & { readonly [brand]: K }
/** An entry the dex shows, legal or Not legal. */
export interface DexIds {
  pokemon: PokemonId | OutsideId<'pokemon'>
  move: MoveId | OutsideId<'move'>
  ability: AbilityId | OutsideId<'ability'>
  item: ItemId | OutsideId<'item'>
}
export type DexId<K extends OutsideKind> = DexIds[K]

/** A Pokémon as the dex shows it, legal or Not legal: what it refers to may be either. */
export interface DexPokemon extends Omit<Pokemon, 'abilities' | 'base' | 'battleOnly' | 'item' | 'prevo' | 'evos'> {
  abilities: DexId<'ability'>[]
  base?: DexId<'pokemon'>
  battleOnly?: DexId<'pokemon'>
  item?: DexId<'item'>
  /** For a Not legal Pokémon, legal or Not legal ones; for a legal one, legal ones only. */
  prevo?: DexId<'pokemon'>
  evos?: DexId<'pokemon'>[]
}
export interface DexMove extends Omit<Move, 'learners'> {
  learners?: DexId<'pokemon'>[]
}
export interface DexAbility extends Omit<Ability, 'holders'> {
  holders?: DexId<'pokemon'>[]
}
export interface DexItem extends Omit<Item, 'category' | 'megas' | 'users'> {
  /** Not every Not legal item has one. */
  category?: Item['category']
  megas?: Partial<Record<DexId<'pokemon'>, DexId<'pokemon'>>>
  users?: DexId<'pokemon'>[]
}

/** Showdown's text of a Not legal entry, as it is: ours is written for the regulation's entries alone. */
export interface ShowdownText {
  short: string
  long: string
}

interface Records {
  ids: { [K in OutsideKind]: Set<OutsideId<K>> }
  pokemon: Record<string, DexPokemon>
  move: Record<string, DexMove>
  ability: Record<string, DexAbility>
  item: Record<string, DexItem>
  /** The Pokémon that can have each Not legal ability, legal or Not legal. */
  holders: Record<string, DexId<'pokemon'>[]>
  /** Showdown's English names. */
  names: Record<OutsideKind, Record<string, string>>
  text: Record<Exclude<OutsideKind, 'pokemon'>, Record<string, ShowdownText>>
}

/** The Not legal records once loaded (`loadOutside`); reactive, so what reads them updates when they arrive. */
const records = shallowRef<Records | null>(null)
let loading: Promise<void> | undefined

/** Loads the Not legal entries, once. */
export function loadOutside(): Promise<void> {
  return (loading ??= Promise.all([
    import('@/data/generated/outside/outside.json'),
    import('@/data/generated/outside/pokemon.data.json'),
    import('@/data/generated/outside/moves.data.json'),
    import('@/data/generated/outside/abilities.data.json'),
    import('@/data/generated/outside/items.data.json'),
    import('@/data/generated/outside/abilities.holders.json'),
    import('@/data/generated/outside/pokemon.names.en.json'),
    import('@/data/generated/outside/moves.names.en.json'),
    import('@/data/generated/outside/abilities.names.en.json'),
    import('@/data/generated/outside/items.names.en.json'),
    import('@/data/generated/outside/moves.text.json'),
    import('@/data/generated/outside/abilities.text.json'),
    import('@/data/generated/outside/items.text.json'),
  ]).then(
    ([ids, pokemon, moves, abilities, items, holders, pokemonNames, moveNames, abilityNames, itemNames, ...text]) => {
      const set = <K extends OutsideKind>(list: string[]) => new Set(list as OutsideId<K>[])
      const [moveText, abilityText, itemText] = text.map((m) => m.default as Record<string, ShowdownText>)
      records.value = {
        ids: {
          pokemon: set(ids.default.pokemon),
          move: set(ids.default.moves),
          ability: set(ids.default.abilities),
          item: set(ids.default.items),
        },
        pokemon: pokemon.default as unknown as Record<string, DexPokemon>,
        move: moves.default as unknown as Record<string, DexMove>,
        ability: abilities.default as unknown as Record<string, DexAbility>,
        item: items.default as unknown as Record<string, DexItem>,
        holders: holders.default as unknown as Record<string, DexId<'pokemon'>[]>,
        names: {
          pokemon: pokemonNames.default,
          move: moveNames.default,
          ability: abilityNames.default,
          item: itemNames.default,
        },
        text: { move: moveText!, ability: abilityText!, item: itemText! },
      }
    },
  ))
}

/** Whether the Not legal entries are loaded. */
export const outsideLoaded = () => records.value !== null

/** Whether an ID is one of the dex's Not legal entries (false until they're loaded). */
export function isOutside<K extends OutsideKind>(kind: K, id: string): id is OutsideId<K> {
  return !!(records.value?.ids[kind] as Set<string> | undefined)?.has(id)
}

/** The Not legal entries of a category, in ID order (none until they're loaded). */
export function outsideIds<K extends OutsideKind>(kind: K): OutsideId<K>[] {
  return [...((records.value?.ids[kind] ?? []) as Set<OutsideId<K>>)]
}

/** A Not legal entry's name: Showdown's English one, in every language for now. */
export function outsideName(kind: OutsideKind, id: OutsideId<OutsideKind>): string {
  return records.value?.names[kind][id] ?? id
}

/** An entry's name, legal (in the reader's language) or Not legal. */
export function dexName<K extends OutsideKind>(kind: K, id: DexId<K>): string {
  return isOutside(kind, id) ? outsideName(kind, id) : refName({ kind, id } as Ref)
}

/** Showdown's text of a Not legal move, ability or item. */
export function outsideText(
  kind: Exclude<OutsideKind, 'pokemon'>,
  id: OutsideId<OutsideKind>,
): ShowdownText | undefined {
  return records.value?.text[kind][id]
}

// Over both sets, the legal record first: for the dex's views alone.
const either = <T>(legal: Record<string, T>, kind: OutsideKind, id: string): T | undefined =>
  legal[id] ?? (records.value?.[kind] as Record<string, T> | undefined)?.[id]
export const dexPokemon = (id: DexId<'pokemon'>): DexPokemon | undefined => either(POKEMON, 'pokemon', id)
export const dexMove = (id: DexId<'move'>): DexMove | undefined => either(MOVES, 'move', id)
export const dexAbility = (id: DexId<'ability'>): DexAbility | undefined => either(ABILITIES, 'ability', id)
export const dexItem = (id: DexId<'item'>): DexItem | undefined => either(ITEMS, 'item', id)

/** The generations, 1 to 9: the dex's tabs, each the entries its games have. */
export const GENERATIONS = [9, 8, 7, 6, 5, 4, 3, 2, 1] as const
export type Generation = (typeof GENERATIONS)[number]
/** A generation from a dex list's path (`gen4` in `/dex/gen4/pokemon`), if it names one. */
export const parseGeneration = (v: unknown): Generation | null => GENERATIONS.find((g) => `gen${g}` === v) ?? null
/** A generation's part of a dex list's path. */
export const generationParam = (g: Generation) => `gen${g}`

/** The generations each entry is in, legal or Not legal, a bit each (Gen 1's the lowest), once loaded. */
const generations = shallowRef<Record<OutsideKind, Record<string, number>> | null>(null)
let loadingGenerations: Promise<void> | undefined
/** Loads which generations each entry is in, once. */
export function loadGenerations(): Promise<void> {
  return (loadingGenerations ??= import('@/data/generated/outside/generations.json').then((m) => {
    const g = m.default as Record<string, Record<string, number>>
    generations.value = { pokemon: g.pokemon!, move: g.moves!, ability: g.abilities!, item: g.items! }
  }))
}
export const generationsLoaded = () => generations.value !== null
/** Whether a generation's games have an entry (false until loaded). */
export const inGeneration = (kind: OutsideKind, id: string, gen: Generation): boolean =>
  !!((generations.value?.[kind][id] ?? 0) & (1 << (gen - 1)))
/** The generations whose games have an entry, oldest first (none until loaded). */
export const generationsOf = (kind: OutsideKind, id: string): Generation[] =>
  [...GENERATIONS].reverse().filter((g) => inGeneration(kind, id, g))

/** The Pokémon that can have an ability, legal or Not legal: for a Not legal ability. */
export const outsideHolders = (id: OutsideId<'ability'>): DexId<'pokemon'>[] => records.value?.holders[id] ?? []

/** A Pokémon in an evolutionary family (`outside/families.json`): what it evolves from, and, Not legal, its name and
 * its icon's cell on the Not legal sheet. */
export interface FamilyMember {
  prevo?: string
  name?: string
  icon?: number
}
/** Every evolutionary family across both sets, once loaded: small, for any Pokémon's page, legal or Not legal. */
const families = shallowRef<Record<string, FamilyMember> | null>(null)
let loadingFamilies: Promise<void> | undefined
/** Loads every evolutionary family, once. */
export function loadFamilies(): Promise<void> {
  return (loadingFamilies ??= import('@/data/generated/outside/families.json').then((m) => {
    families.value = m.default as Record<string, FamilyMember>
  }))
}
/** The Pokémon in evolutionary families, by ID (none until loaded). */
export const familyMembers = (): Readonly<Record<string, FamilyMember>> => families.value ?? {}

/** A Pokémon's gen5 sprite, a 96×96 image: the legal ones' folder holds the Not legal ones' too. */
export const outsideSpriteUrl = (id: OutsideId<'pokemon'>) => `${import.meta.env.BASE_URL}sprites/pokemon/${id}.png`
/** The Not legal entries' icon sheets, laid out as the legal ones (`sprites.json`). */
export const OUTSIDE_SHEETS = {
  pokemon: `${import.meta.env.BASE_URL}sprites/outside-pokemon.webp`,
  item: `${import.meta.env.BASE_URL}sprites/outside-items.webp`,
}

let learnsets: Promise<Record<string, DexId<'move'>[]>> | undefined

/**
 * The Not legal Pokémon's moves, legal and Not legal, loaded once; and a legal Pokémon's Not legal moves, were it to
 * have any (Champions' learnsets list none), for a Not legal move's learners. A legal Pokémon's own page reads the
 * shared learnsets alone.
 */
export function loadOutsideLearnsets(): Promise<Record<string, DexId<'move'>[]>> {
  return (learnsets ??= import('@/data/generated/outside/pokemon.learnsets.json').then(
    (m) => m.default as unknown as Record<string, DexId<'move'>[]>,
  ))
}
