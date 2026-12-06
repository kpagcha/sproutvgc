import { computed, shallowRef, watch, type Ref } from 'vue'
import type { MetaSnapshot } from '@/data/meta'
import { loadOnlineSets, type OnlineSets } from '@/data/tournaments'
import { newcomersShown } from '@/lib/newcomers'

// The online sets of the regulation shown, while its newcomers are told (`newcomersShown`: online events and no
// official one yet), loaded on their own: null until they're in, and otherwise.
export function useNewcomers(snapshot: Readonly<Ref<MetaSnapshot | undefined>>) {
  const regulation = computed(() => {
    const r = snapshot.value?.regulation
    return newcomersShown(r) ? r : undefined
  })
  const sets = shallowRef<OnlineSets | null>(null)
  watch(
    regulation,
    async (r) => {
      sets.value = null
      if (!r) return
      const s = await loadOnlineSets(r)
      if (regulation.value === r) sets.value = s
    },
    { immediate: true },
  )
  return { regulation, sets }
}
