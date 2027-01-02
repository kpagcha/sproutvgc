// The meta's most used Pokémon, each at its most common Speed: what a Pokémon's own Speeds are read among.

import type { PokemonId } from '@/data/dex'
import type { MetaData } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import type { PastData } from '@/data/past'
import { isNew } from '@/data/regulationNews'
import { speedBuilds, speedStat } from '@/lib/speed'
import { withSpreads } from '@/lib/tournamentMeta'

export interface MetaSpeed {
  id: PokemonId
  speed: number
  usage: number
  /** With no data shown of it: its natures are the tournaments', its points its past ones or an estimate. */
  estimated: boolean
}

/**
 * Every Pokémon with a Speed known, the most used first: as the data shown has its sets, or, with none of it (new to a
 * regulation with no data of its own yet), at the natures it runs at the
 * tournaments, its points its past ones or an estimate (`withSpreads`), by its share of their teams.
 */
export function metaSpeeds(data: MetaData, tournaments?: { data: MetaData; past: PastData } | null): MetaSpeed[] {
  const list: MetaSpeed[] = []
  for (const [key, m] of Object.entries(data)) {
    const id = key as PokemonId
    const b = POKEMON[id] && m?.usage && m.speeds ? speedBuilds(m.speeds)[0] : undefined
    if (b)
      list.push({ id, speed: speedStat(POKEMON[id].stats[5]!, b.points, b.effect), usage: m!.usage!, estimated: false })
  }
  if (tournaments)
    for (const [key, m] of Object.entries(tournaments.data)) {
      const id = key as PokemonId
      if (data[id] || !isNew('pokemon', id) || !m?.usage) continue
      const b = speedBuilds(withSpreads(id, m, data, tournaments.past).speeds ?? [])[0]
      if (b)
        list.push({ id, speed: speedStat(POKEMON[id].stats[5]!, b.points, b.effect), usage: m.usage, estimated: true })
    }
  return list.sort((a, b) => b.usage - a.usage)
}
