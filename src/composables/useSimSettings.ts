import { ref, watch } from 'vue'

// The battle simulator's settings, kept in this browser.
const KEY = 'sproutvgc.sim.settings.v1'
interface Settings {
  /** Asks before a move is aimed at the side it isn't meant for (`aimSlip`). */
  askAim: boolean
  /** Each Pokémon out with its stat changes and what's on it, rather than their count alone. */
  effects: boolean
  /** The rolls of a new battle at random, rather than each as it most likely would. */
  random: boolean
}
function read(): Settings {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> | null
    return { askAim: x?.askAim !== false, effects: x?.effects !== false, random: x?.random !== false }
  } catch {
    return { askAim: true, effects: true, random: true }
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
