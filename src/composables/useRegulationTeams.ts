import { computed, shallowRef, watch, type Ref } from 'vue'
import type { MetaSnapshot } from '@/data/meta'
import { hasTeams, loadTeams, type TeamEntry } from '@/data/teams'
import { eventsOf, type TournamentCategory } from '@/data/tournaments'

// The teams brought to the data shown's regulation's tournaments, for the team builder (what pairs with the team, the
// team at the tournaments): its official events' while it has had any, else its online ones'; for a family's data
// ("All of Regulation M"), every regulation it adds up. Loaded only once `wanted`, as it's a large file; null until
// then and while it loads.
export function useRegulationTeams(snapshot: Ref<MetaSnapshot | undefined>, wanted: Ref<boolean>) {
  const teams = shallowRef<TeamEntry[] | null>(null)
  /** The regulation and category the teams are (or are being) loaded for. */
  let loaded = ''
  const regs = computed(() => (snapshot.value ? (snapshot.value.regulations ?? [snapshot.value.regulation]) : []))
  const category = computed((): TournamentCategory | null => {
    if (regs.value.some((r) => eventsOf(r).length && hasTeams('official', r))) return 'official'
    return regs.value.some((r) => hasTeams('online', r)) ? 'online' : null
  })
  watch(
    [regs, category, wanted],
    async ([rs, cat, want]) => {
      if (!want || !rs.length) return
      const key = `${cat}:${rs.join(',')}`
      if (key === loaded) return
      loaded = key
      if (!cat) return void (teams.value = [])
      teams.value = null
      const found = await Promise.all(rs.filter((r) => hasTeams(cat, r)).map((r) => loadTeams(cat, r)))
      if (loaded === key) teams.value = found.flat()
    },
    { immediate: true },
  )
  return { teams, category }
}
