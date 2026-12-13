import { shallowRef, watch, type Ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import type { MetaSnapshot } from '@/data/meta'
import { buildsRegulation, eventsOf, loadRegulationBuilds } from '@/data/tournaments'
import type { TournamentBuilds } from '@/lib/commonSet'

// The whole sets the tournaments' team lists have of each Pokémon, for the data shown's regulation (`commonSets`): each
// Pokémon's from the official events; one with none there, from the online ones; and while the regulation has had no
// official event, those of the one before it for a Pokémon with no online sets either. Null until loaded.
export function useTournamentBuilds(snapshot: Ref<MetaSnapshot | undefined>) {
  const builds = shallowRef<TournamentBuilds | null>(null)
  watch(
    () => snapshot.value?.regulation,
    async (reg) => {
      if (!reg) return
      const own = eventsOf(reg).length > 0
      const before = own ? undefined : buildsRegulation(reg)
      const [official, online, earlier] = await Promise.all([
        own ? loadRegulationBuilds(reg) : {},
        loadRegulationBuilds(reg, 'online'),
        before ? loadRegulationBuilds(before.regulation) : {},
      ])
      if (snapshot.value?.regulation !== reg) return
      const out: TournamentBuilds = { ...earlier, ...online, ...official }
      for (const id of Object.keys(out) as PokemonId[]) if (!out[id]?.builds.length) delete out[id]
      builds.value = out
    },
    { immediate: true },
  )
  return builds
}
