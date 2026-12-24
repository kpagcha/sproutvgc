import { computed, shallowRef, watch } from 'vue'
import { REGULATION } from '@/data/format'
import { GENERATED_SNAPSHOTS } from '@/data/meta'

// Which tournaments a Pokémon's usage chart draws over its months, the official ones, the unofficial ones, both or
// neither, the same on every Pokémon. Until the reader picks, neither, or both while the current regulation has no usage
// data (`noUsageYet`); each pick is remembered.
const KEY = 'sproutvgc.usageChart.v1'
type Picked = { official?: boolean; unofficial?: boolean }

/** Whether the current regulation has no usage data yet: its tournaments are all there is of it. */
const noUsageYet = computed(
  () => !GENERATED_SNAPSHOTS.some((s) => s.kind !== 'tournament' && s.regulation === REGULATION),
)

function saved(): Picked {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>
    return {
      ...(typeof o.official === 'boolean' && { official: o.official }),
      ...(typeof o.unofficial === 'boolean' && { unofficial: o.unofficial }),
    }
  } catch {
    return {}
  }
}
const picked = shallowRef(saved())
watch(picked, (p) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p))
  } catch {
    // Storage unavailable: the choice lasts until the page reloads.
  }
})
const option = (key: keyof Picked) =>
  computed({
    get: () => picked.value[key] ?? noUsageYet.value,
    set: (on) => (picked.value = { ...picked.value, [key]: on }),
  })
const official = option('official')
const unofficial = option('unofficial')

export function useUsageChartOptions() {
  return { official, unofficial, noUsageYet }
}
