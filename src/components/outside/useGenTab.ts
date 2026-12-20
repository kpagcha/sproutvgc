import { computed, onActivated, onDeactivated, shallowRef, watch, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { generationsLoaded, loadGenerations, loadOutside, outsideLoaded, parseGeneration } from '@/data/outside'

// The dex lists' tab (`GenTabs`), a path each: Champions, the regulation's entries, at the bare path
// (`/dex/pokemon`), or a generation's (`/dex/gen4/pokemon`), whose games' entries it then shows, legal or Not legal.
// A generation's tab loads the Not legal entries and which generations each entry is in; `ready` once they're in. On a
// page kept alive while away, it follows the route only while the page is shown, as `useActiveQuery` does.
export function useGenTab() {
  const route = useRoute()
  const param = shallowRef(route.params.gen)
  let active = true
  watch(
    () => route.params.gen,
    (g) => {
      if (active) param.value = g
    },
  )
  onActivated(() => {
    active = true
    param.value = route.params.gen
  })
  onDeactivated(() => (active = false))
  const gen = computed(() => parseGeneration(param.value))
  watchEffect(() => {
    if (gen.value) void Promise.all([loadOutside(), loadGenerations()])
  })
  const ready = computed(() => !!gen.value && outsideLoaded() && generationsLoaded())
  return { gen, ready }
}
