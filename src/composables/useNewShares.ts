import { computed, shallowRef, watch, type Ref } from 'vue'
import type { MetaSnapshot } from '@/data/meta'
import { isNew } from '@/data/regulationNews'
import { regulationShares } from '@/data/tournaments'
import type { NewShares } from '@/lib/newShares'

/** Those loaded last, shared by every page and picker, so one opened later has them at once. */
const loaded = shallowRef<{ regulation: string; shares: NewShares } | null>(null)

// While the data shown stands in for a new regulation (the one before's, without its new Pokémon), its new Pokémon's
// share of its tournaments' teams (`regulationShares`: the official ones' once it has any, else the online ones'), to
// be placed among the most used by (`mostUsed`): none with any other data. `loading` until they're in.
export function useNewShares(snapshot: Readonly<Ref<MetaSnapshot | undefined>>) {
  const regulation = computed(() => (snapshot.value?.standIn ? snapshot.value.regulation : undefined))
  const current = computed(() => (loaded.value?.regulation === regulation.value ? loaded.value : null))
  watch(
    regulation,
    async (r) => {
      if (!r || loaded.value?.regulation === r) return
      // Not loaded (offline): none, so the data shown is gone by alone.
      const all = await regulationShares(r).catch((): NewShares => ({}))
      if (regulation.value !== r) return
      const shares = Object.fromEntries(Object.entries(all).filter(([id]) => isNew('pokemon', id))) as NewShares
      loaded.value = { regulation: r, shares }
    },
    { immediate: true },
  )
  const shares = computed<NewShares>(() => current.value?.shares ?? {})
  const loading = computed(() => !!regulation.value && !current.value)
  return { shares, loading }
}
