import { shallowRef } from 'vue'

const KEY = 'sproutvgc.calc.conditionsMore'
function read(): Record<string, boolean> {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return v && typeof v === 'object' ? (v as Record<string, boolean>) : {}
  } catch {
    return {}
  }
}

/** The damage calculator's less common conditions unfolded or not, as last left: the field's, or each side's (`of`).
 * Unfolded anyway at first when `on`, one of them being on. */
export function useConditionsMore(of: 'field' | 'a' | 'b', on = false) {
  const open = shallowRef(!!read()[of] || on)
  function toggle() {
    open.value = !open.value
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), [of]: open.value }))
    } catch {
      // Storage unavailable: folded again next time.
    }
  }
  return { open, toggle }
}
