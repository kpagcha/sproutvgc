// The meta's most used Pokémon, each at its most common Speed: what a Pokémon's own Speeds are read among.

import type { PokemonId } from '@/data/dex'
import type { MetaData } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import type { OnlineSets, RegulationBuilds } from '@/data/tournaments'
import { natureEffect, speedBuilds, speedStat } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'

export interface MetaSpeed {
  id: PokemonId
  speed: number
  usage: number
  /** Worked out from its nature at the tournaments, with no data shown of it: their team lists give no points. */
  estimated: boolean
}

/** Its Speed from its tournament builds: the most run effect of their natures on it, and the points that nature mostly
 * goes with in the meta, none when it lowers Speed, else all of them. */
function estimate(id: PokemonId, b: RegulationBuilds | undefined): number | undefined {
  const shares: Record<NatureEffect, number> = { up: 0, neutral: 0, down: 0 }
  for (const x of b?.builds ?? []) if (x.nature) shares[natureEffect(x.nature)] += x.share
  const effect = (Object.keys(shares) as NatureEffect[]).reduce((a, e) => (shares[e] > shares[a] ? e : a))
  if (!shares[effect]) return undefined
  return speedStat(POKEMON[id].stats[5]!, effect === 'down' ? 0 : MAX_POINTS, effect)
}

/**
 * Every Pokémon with a Speed known, the most used first: as the data shown has its sets, or, with none of it (new to a
 * regulation with no data of its own yet), as its online tournaments do, by its share of their teams.
 */
export function metaSpeeds(
  data: MetaData,
  online?: { sets: OnlineSets; builds: Partial<Record<PokemonId, RegulationBuilds>> } | null,
): MetaSpeed[] {
  const list: MetaSpeed[] = []
  for (const [key, m] of Object.entries(data)) {
    const id = key as PokemonId
    const b = POKEMON[id] && m?.usage && m.speeds ? speedBuilds(m.speeds)[0] : undefined
    if (b)
      list.push({ id, speed: speedStat(POKEMON[id].stats[5]!, b.points, b.effect), usage: m!.usage!, estimated: false })
  }
  if (online)
    for (const [key, p] of Object.entries(online.sets.pokemon)) {
      const id = key as PokemonId
      if (data[id] || !POKEMON[id] || !p) continue
      const speed = estimate(id, online.builds[id])
      if (speed !== undefined) list.push({ id, speed, usage: p.teams / online.sets.teams, estimated: true })
    }
  return list.sort((a, b) => b.usage - a.usage)
}
