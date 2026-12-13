import { computed, shallowRef, watch, type Ref } from 'vue'
import type { MetaSnapshot } from '@/data/meta'
import { hasTeams, loadTeams, type TeamEntry } from '@/data/teams'
import { eventsOf, type TournamentCategory } from '@/data/tournaments'

// The teams brought to the data shown's regulation's tournaments, for the team builder (what pairs with the team, the
// team at the tournaments): its official events' while it has had any, else its online ones'. Loaded only once
// `wanted`, as it's a large file; null until then and while it loads.
export function useRegulationTeams(snapshot: Ref<MetaSnapshot | undefined>, wanted: Ref<boolean>) {
  const teams = shallowRef<TeamEntry[] | null>(null)
  /** The regulation and category the teams are (or are being) loaded for. */
  let loaded = ''
  const category = computed((): TournamentCategory | null => {
    const reg = snapshot.value?.regulation
    if (!reg) return null
    if (eventsOf(reg).length && hasTeams('official', reg)) return 'official'
    return hasTeams('online', reg) ? 'online' : null
  })
  watch(
    [() => snapshot.value?.regulation, category, wanted],
    async ([reg, cat, want]) => {
      if (!want || !reg) return
      const key = `${cat}:${reg}`
      if (key === loaded) return
      loaded = key
      if (!cat) return void (teams.value = [])
      teams.value = null
      const found = await loadTeams(cat, reg)
      if (loaded === key) teams.value = found
    },
    { immediate: true },
  )
  return { teams, category }
}
