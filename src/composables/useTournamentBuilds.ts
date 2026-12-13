import { shallowRef, watch, type Ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import type { MetaSnapshot } from '@/data/meta'
import { addBuilds, buildsRegulation, eventsOf, loadRegulationBuilds } from '@/data/tournaments'
import type { TournamentBuilds } from '@/lib/commonSet'

/** A regulation's whole sets: each Pokémon's from the official events, one with none there from the online ones; and
 * while it has had no official event (`fallback`), those of the one before it for a Pokémon with no online sets
 * either. */
async function buildsOf(reg: string, fallback: boolean): Promise<TournamentBuilds> {
  const own = eventsOf(reg).length > 0
  const before = own || !fallback ? undefined : buildsRegulation(reg)
  const [official, online, earlier] = await Promise.all([
    own ? loadRegulationBuilds(reg) : {},
    loadRegulationBuilds(reg, 'online'),
    before ? loadRegulationBuilds(before.regulation) : {},
  ])
  const out: TournamentBuilds = { ...earlier, ...online, ...official }
  for (const id of Object.keys(out) as PokemonId[]) if (!out[id]?.builds.length) delete out[id]
  return out
}

// The whole sets the tournaments' team lists have of each Pokémon, for the data shown's regulation (`commonSets`,
// `buildsOf`); for a family's data ("All of Regulation M"), every regulation it adds up, their sets added up. Null
// until loaded.
export function useTournamentBuilds(snapshot: Ref<MetaSnapshot | undefined>) {
  const builds = shallowRef<TournamentBuilds | null>(null)
  watch(
    () => snapshot.value && (snapshot.value.regulations ?? [snapshot.value.regulation]).join(','),
    async (key) => {
      if (!key) return
      const regs = key.split(',')
      const each = await Promise.all(regs.map((r) => buildsOf(r, regs.length === 1)))
      if (snapshot.value && (snapshot.value.regulations ?? [snapshot.value.regulation]).join(',') !== key) return
      builds.value = each.reduce((a, b) => addBuilds(a, b))
    },
    { immediate: true },
  )
  return builds
}
