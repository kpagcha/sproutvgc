import { availableIds, type PokemonId } from '@/data/dex'
import { rareTag, type RareTag } from '@/data/moves'
import { t } from '@/i18n'
import {
  dexAbility,
  dexMove,
  dexName,
  dexPokemon,
  genPokemon,
  inGeneration,
  learnsetOf,
  outsideIds,
  type DexId,
  type Generation,
} from '@/data/outside'
import { pokemonIconStyle } from '@/components/outside/OutsideIcon'

// The rarity tags (`RareTag`: Signature, Exclusive) of the dex's moves and abilities as a generation had them, legal or
// Not legal: Signature whatever the generation (only one evolutionary family has it in any game, `signature` in the
// data), Exclusive when only one species has it in that generation's games (its learnsets, its Pokémon's abilities),
// each with the Pokémon it's of. As the generator works them out for the regulation (`fewLearners`, `fewHolders` in
// `gen-data.ts`), over that generation's Pokémon instead. On a Not legal entry's Champions page, its signature alone:
// whether only one Pokémon has it says nothing of a regulation that doesn't have it.

/** A tag as `RareTag` draws it given its icon and what it means: the Pokémon it's of may be Not legal. */
export interface DexTag {
  tag: RareTag
  icon?: Record<string, string>
  tip: string
}

/** Kept when this few species have it, as the generator does (`FEW_LEARNERS`). */
const FEW = 3

function dexTag(
  entry: RareTag['entry'],
  signature: boolean | undefined,
  few: readonly string[] | undefined,
  gen: Generation | null,
  own?: string,
): DexTag | undefined {
  // A signature one's Pokémon its own family's when it's among them (`own`, the data's first: Palkia's Spacial Rend,
  // which Arceus and Darkrai learned by event in Diamond and Pearl too).
  if (own && few?.includes(own)) few = [own, ...few.filter((p) => p !== own)]
  const tag = rareTag(entry, signature, few as PokemonId[] | undefined)
  if (!tag) return undefined
  const of = tag.of as DexId<'pokemon'> | undefined
  const name = of && dexName('pokemon', of)
  const tip = !of
    ? t(`${entry}.tagTip.signatureOfNone`)
    : tag.kind === 'signature'
      ? t(`${entry}.tagTip.signature`, { name: name! })
      : t(`${entry}.tagTip.exclusiveIn`, { name: name!, games: t(`gen.games.${gen!}`) })
  return { tag, tip, icon: of && pokemonIconStyle(of, 0.5) }
}

/** A generation's Pokémon, legal or Not legal. */
const pokemonIn = (g: Generation) =>
  [...availableIds('pokemon'), ...outsideIds('pokemon')].filter((p) => inGeneration('pokemon', p, g))
/** Each entry's Pokémon, by species: what has it, grouped. */
type BySpecies = Map<string, Map<string, string[]>>
function add(map: BySpecies, entry: string, pokemon: DexId<'pokemon'>) {
  const species = dexPokemon(pokemon)?.base ?? pokemon
  const bySpecies = map.get(entry) ?? new Map<string, string[]>()
  map.set(entry, bySpecies)
  bySpecies.set(species, [...(bySpecies.get(species) ?? []), pokemon])
}

const moveFew = new Map<Generation, BySpecies>()
/** A move's tag in a generation, from its learnsets there (`loadGenLearnsets`). Formes a battle brings out and those
 * that only look different count as their species, as the generator has them; a species stands for its forme that
 * learns it when only one does (Bitter Malice, Hisuian Zoroark's). */
export function genMoveTag(
  g: Generation,
  sets: Record<string, DexId<'move'>[]>,
  id: DexId<'move'>,
): DexTag | undefined {
  let map = moveFew.get(g)
  if (!map) {
    map = new Map()
    for (const p of pokemonIn(g)) {
      const mon = dexPokemon(p)!
      if (mon.battleOnly || mon.cosmetic) continue
      for (const m of learnsetOf(sets, p)) add(map, m, p)
    }
    moveFew.set(g, map)
  }
  const bySpecies = map.get(id)
  const few =
    bySpecies && bySpecies.size <= FEW
      ? [...bySpecies].map(([species, formes]) => (formes.length === 1 ? formes[0]! : species))
      : undefined
  const record = dexMove(id)
  return dexTag('move', record?.signature, few, g, record?.learners?.[0])
}

const abilityFew = new Map<Generation, BySpecies>()
/** An ability's tag in a generation, from its Pokémon's abilities there: a species' Megas count as it, but a Mega's
 * own ability is shown as its. */
export function genAbilityTag(g: Generation, id: DexId<'ability'>): DexTag | undefined {
  let map = abilityFew.get(g)
  if (!map) {
    map = new Map()
    for (const p of pokemonIn(g)) {
      if (dexPokemon(p)!.cosmetic) continue
      for (const a of genPokemon(g, p)!.abilities) add(map, a, p)
    }
    abilityFew.set(g, map)
  }
  const bySpecies = map.get(id)
  const few =
    bySpecies && bySpecies.size <= FEW
      ? [...bySpecies].map(([species, formes]) => (formes.includes(species) ? species : formes[0]!))
      : undefined
  const record = dexAbility(id)
  return dexTag('ability', record?.signature, few, g, record?.holders?.[0])
}

/** A Not legal move's or ability's tag on its Champions page: its signature alone, with the Pokémon it's of. */
export const outsideTag = (entry: RareTag['entry'], id: string): DexTag | undefined => {
  const record = entry === 'move' ? dexMove(id as DexId<'move'>) : dexAbility(id as DexId<'ability'>)
  if (!record?.signature) return undefined
  const few =
    entry === 'move' ? (record as { learners?: string[] }).learners : (record as { holders?: string[] }).holders
  return dexTag(entry, true, few, null)
}
