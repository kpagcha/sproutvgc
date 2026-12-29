import { shallowRef, watch } from 'vue'
import type { SpeedMode } from '@/lib/teamSpeed'

// How the team builder's Speed chart shows the team, one choice wherever it's drawn (its panel, and the pinned slot's
// dock on phones). Remembered.
const KEY = 'sproutvgc.builder.speedMode'
const SPEED_MODES: readonly SpeedMode[] = ['none', 'tailwind', 'trickroom', 'both']
function saved(): SpeedMode {
  try {
    const s = localStorage.getItem(KEY)
    return SPEED_MODES.find((m) => m === s) ?? 'none'
  } catch {
    // Storage unavailable: the default.
    return 'none'
  }
}
const speedMode = shallowRef<SpeedMode>(saved())
watch(speedMode, (v) => {
  try {
    localStorage.setItem(KEY, v)
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
})

export const useChartModes = () => ({ speedMode })
