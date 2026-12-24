import type { PokemonId } from '@/data/dex'
import type { Spread } from '@/data/meta'
import { natureEffectOn } from '@/data/natures'
import { POKEMON, STATS } from '@/data/pokemon'
import { statValue } from '@/lib/stats'

/** A spread of a Pokémon, stat by stat: the points put there, its nature's effect on it, and the stat they give. */
export const spreadStats = (id: PokemonId, s: Spread) =>
  STATS.map((stat, i) => {
    const effect = natureEffectOn(s.nature, stat)
    const value = statValue(POKEMON[id].stats[i]!, s.points[i]!, effect, stat === 'hp')
    return { stat, points: s.points[i]!, effect, value }
  })
