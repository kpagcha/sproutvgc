import type { PokemonId } from '@/data/dex'
import type { MetaData } from '@/data/meta'

/** A new regulation's new Pokémon's share of its tournaments' teams, while the data shown stands in for it (the
 * regulation before's, without them): their usage until it has data of its own (`useNewShares`). */
export type NewShares = Partial<Record<PokemonId, number>>

/** A new Pokémon's share, when it's what its usage is: none for one the data shown has. */
export const newShareOf = (id: PokemonId, data: MetaData | null | undefined, news: NewShares): number | undefined =>
  data?.[id] ? undefined : news[id]

/** The Pokémon of the data shown, the most used first, a new regulation's new ones (`news`) placed among them by their
 * share. */
export function mostUsed(data: MetaData, news: NewShares = {}): PokemonId[] {
  const ranked = (Object.entries(data) as [PokemonId, NonNullable<MetaData[PokemonId]>][])
    .sort((a, b) => a[1].rank - b[1].rank)
    .map(([id, m]) => ({ id, usage: m.usage ?? 0 }))
  const added = (Object.entries(news) as [PokemonId, number][])
    .filter(([id]) => !data[id])
    .map(([id, usage]) => ({ id, usage }))
  // Stable: the data's own order kept, each new Pokémon after those used as much.
  const all = added.length ? [...ranked, ...added].sort((a, b) => b.usage - a.usage) : ranked
  return all.map((m) => m.id)
}
