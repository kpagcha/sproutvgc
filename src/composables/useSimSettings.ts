import { computed, ref, watch } from 'vue'

// The battle simulator's settings, kept in this browser.
const KEY = 'sproutvgc.sim.settings.v1'

/** What a view shows or leaves out, by the part of the page it's on. The rest is always there: names, HP bars, status, items, what's
 * on the field and why something's ruled out. */
export const SHOWN = {
  field: ['types', 'hp', 'speed', 'place'],
  moves: ['damage', 'fails', 'accuracy', 'pp'],
  turn: ['review', 'odds', 'rolls'],
} as const
/** `hp`: its number, over the percent. `place`: who's faster. `fails`: that nothing comes of a move, and why. `accuracy`: priority
 * too. `rolls`: what each roll takes and its chance, in the Rolls panel. */
export type ShownKey = (typeof SHOWN)[keyof typeof SHOWN][number]
export type Shown = Record<ShownKey, boolean>
const KEYS = Object.values(SHOWN).flat() as ShownKey[]

const without = (...out: ShownKey[]) => Object.fromEntries(KEYS.map((k) => [k, !out.includes(k)])) as Shown
/** The views to pick from: all of it, or a calmer battle. */
export const VIEWS = {
  full: without(),
  simple: without('types', 'hp', 'speed', 'accuracy', 'pp'),
}
export type ViewId = keyof typeof VIEWS
/** What's left out with Hints off, whatever the view: the turn is the reader's to work out. */
const HINTS = new Set<ShownKey>(['types', 'speed', 'place', 'damage', 'fails', 'accuracy', 'review', 'odds', 'rolls'])
export const isHint = (k: ShownKey) => HINTS.has(k)

interface Settings {
  /** Asks before a move is aimed at the side it isn't meant for (`aimSlip`). */
  askAim: boolean
  /** Each Pokémon out with its stat changes and what's on it, rather than their count alone. */
  effects: boolean
  /** The rolls of a new battle at random, rather than each as it most likely would. */
  random: boolean
  view: ViewId | 'custom'
  /** The reader's own view, once they've picked Custom: kept while another's picked. */
  custom: Shown | null
  /** Off, the view goes without them (`isHint`). */
  hints: boolean
  /** The keyboard shortcuts (`useSimKeys`). */
  keys: boolean
  /** Asked already, at the first one used, whether to leave them on. */
  keysAsked: boolean
}
function read(): Settings {
  let x: Partial<Settings> | null = null
  try {
    x = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings> | null
  } catch {
    // Storage unavailable or broken: as they are at first.
  }
  const saved = x?.custom
  const custom = saved ? (Object.fromEntries(KEYS.map((k) => [k, saved[k] !== false])) as Shown) : null
  const view = x?.view === 'simple' || (x?.view === 'custom' && custom) ? x.view : 'full'
  return {
    askAim: x?.askAim !== false,
    effects: x?.effects !== false,
    random: x?.random !== false,
    view,
    custom,
    hints: x?.hints !== false,
    keys: x?.keys !== false,
    keysAsked: x?.keysAsked === true,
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

const picked = computed((): Shown => {
  const { view, custom } = settings.value
  return view === 'custom' ? (custom ?? VIEWS.full) : VIEWS[view]
})
const shown = computed(
  () => Object.fromEntries(KEYS.map((k) => [k, picked.value[k] && (settings.value.hints || !isHint(k))])) as Shown,
)
/** What the view picked shows, less the hints when they're off. */
export const useSimShown = () => shown
/** Custom starts as the view it's picked from. */
export function pickView(view: Settings['view']) {
  if (view === 'custom') settings.value.custom ??= { ...picked.value }
  settings.value.view = view
}
