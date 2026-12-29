import { computed, onBeforeUnmount, onMounted, readonly, shallowRef } from 'vue'
import { t } from '@/i18n'
import { confirmDialog } from '@/composables/useConfirm'
import { drawersOpen } from '@/composables/drawersOpen'
import { useSimSettings } from '@/composables/useSimSettings'

// The battle simulator's keyboard shortcuts: a part of the page says what a key does there as things stand
// (`useSimKeys`), and shows it on its buttons (`SimKey`). On at first, switched off in the page's Keyboard shortcuts
// (`SimKeys`). The first one ever used in this browser asks whether to leave them on, as it may have been hit by accident.

/** What a key does right now: in words, for the question the first one asks, and done. */
export interface Shortcut {
  does: string
  run: () => void
}

const settings = useSimSettings()
// Phones and tablets have none of it.
const touch = window.matchMedia('(hover: none) and (pointer: coarse)')
const byTouch = shallowRef(touch.matches)
touch.addEventListener('change', () => (byTouch.value = touch.matches))
export const hasKeyboard = computed(() => !byTouch.value)
export const keysOn = computed(() => hasKeyboard.value && settings.value.keys)
const asking = shallowRef(false)
/** The first one's question is open: the battle waits. */
export const keysAsking = readonly(asking)

/** Switched by the reader, who knows of them: nothing to ask. */
export function setKeys(on: boolean) {
  settings.value.keys = on
  settings.value.keysAsked = true
}

/** The key as the shortcuts name it: a number by its place too, for the keyboards that need Shift for one. */
function nameOf(e: KeyboardEvent) {
  if (/^[1-9]$/.test(e.key)) return e.key
  if (e.shiftKey) return null
  const digit = /^Digit([1-9])$/.exec(e.code)
  if (digit) return digit[1]!
  if (e.key === 'm' || e.key === 'M') return 'M'
  return ['Enter', 'Backspace', 'Escape'].includes(e.key) ? e.key : null
}
const TICKS = ['checkbox', 'radio']
/** Whether the key is for something else: a field typed in, a dialog, the button Enter presses, the menu Escape closes. */
function taken(key: string) {
  if (document.querySelector('dialog[open]') || document.documentElement.classList.contains('dialog-open')) return true
  if (drawersOpen.value) return true
  if (key === 'Escape') return !!document.querySelector('.options-menu .pop')
  const el = document.activeElement
  if (!(el instanceof HTMLElement)) return false
  if (el.isContentEditable || el.closest('textarea, select')) return true
  if (el instanceof HTMLInputElement && !TICKS.includes(el.type)) return true
  return key === 'Enter' && !!el.closest('a, button, summary, [tabindex="0"]')
}

/** Listens while the component is there: `find` says what a key does as things stand, if anything. */
export function useSimKeys(find: (key: string) => Shortcut | null) {
  let here = true
  async function onKey(e: KeyboardEvent) {
    if (!keysOn.value || e.repeat || e.isComposing || e.defaultPrevented) return
    if (e.ctrlKey || e.metaKey || e.altKey) return
    const key = nameOf(e)
    if (!key || taken(key)) return
    const shortcut = find(key)
    if (!shortcut) return
    e.preventDefault()
    if (!settings.value.keysAsked) {
      asking.value = true
      const on = await confirmDialog({
        message: t('sim.keys.ask', { key: key === 'Escape' ? 'Esc' : key, does: shortcut.does }),
        confirm: t('sim.keys.leave'),
        cancel: t('sim.keys.off'),
        // Closed without an answer, it's asked again next time.
        decline: () => setKeys(false),
      })
      asking.value = false
      if (!on) return
      setKeys(true)
      if (!here) return
    }
    shortcut.run()
  }
  onMounted(() => window.addEventListener('keydown', onKey))
  onBeforeUnmount(() => {
    here = false
    window.removeEventListener('keydown', onKey)
  })
}
