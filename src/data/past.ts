// The spreads the regulation's new Pokémon ran in past games, by Pokémon: generated (`past.json`, `pastSpreads.ts`), with
// none in it for one that wasn't in them, or hardly. Only for `spreadEstimate.ts`, which says when they stand in.

import type { PokemonId } from '@/data/dex'
import type { PastSpreads } from '@/lib/spreadEstimate'

export type PastData = Partial<Record<PokemonId, PastSpreads>>

const FILE = import.meta.glob<PastData>('./generated/past.json', { import: 'default' })

/** Every new Pokémon's spreads in past games: none with no new Pokémon to have them. */
export const loadPast = async (): Promise<PastData> => (await Object.values(FILE)[0]?.()) ?? {}
