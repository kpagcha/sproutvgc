import { ref, watch } from 'vue'

// The battle simulator's settings, kept in this browser.
const KEY = 'sproutvgc.sim.settings.v1'
interface Settings {
  /** Asks before a move is aimed at the side it isn't meant for (`aimSlip`). */
  askAim: boolean
}
function read(): Settings {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> | null
    return { askAim: x?.askAim !== false }
  } catch {
    return { askAim: true }
  }
}
const settings = ref(read())
watch(
  settings,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // Storage unavailable: they last for this page load.
    }
  },
  { deep: true },
)
export const useSimSettings = () => settings
