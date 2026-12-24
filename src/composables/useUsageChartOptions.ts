import { shallowRef, watch } from 'vue'

// Which tournaments a Pokémon's usage chart draws over its months, the same on every Pokémon and remembered: the
// official ones, the unofficial ones, or neither (as it starts).
const KEY = 'sproutvgc.usageChart.v1'

function saved() {
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { official?: unknown; unofficial?: unknown }
    return { official: o.official === true, unofficial: o.unofficial === true }
  } catch {
    return { official: false, unofficial: false }
  }
}
const first = saved()
const official = shallowRef(first.official)
const unofficial = shallowRef(first.unofficial)
watch([official, unofficial], ([o, u]) => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ official: o, unofficial: u }))
  } catch {
    // Storage unavailable: the choice lasts until the page reloads.
  }
})

export function useUsageChartOptions() {
  return { official, unofficial }
}
