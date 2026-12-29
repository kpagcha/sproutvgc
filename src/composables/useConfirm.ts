import { shallowRef } from 'vue'
import type { MoveId } from '@/data/dex'

export interface ConfirmOptions {
  message: string
  /** The move the message starts with: its type's and category's badges before it. */
  move?: MoveId
  /** Label of the confirming button. */
  confirm: string
  /** What the message is about, a line each under it. */
  details?: string[]
  /** Label of the other button, Cancel unless given; Esc and a click outside choose it too. */
  cancel?: string
  /** What's done when that button itself is pressed, not when the question is closed some other way. */
  decline?: () => void
  /** Style the confirming button as destructive, and focus Cancel first. */
  danger?: boolean
  /** Text to type before it can be confirmed, whatever its case. */
  type?: string
  /** A checkbox not to be asked again, and what's done when it's confirmed with it ticked. */
  never?: { label: string; set: () => void }
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void
}

/** The open request, rendered by the single ConfirmDialog in App.vue. */
export const pending = shallowRef<Pending | null>(null)

/** A styled replacement for `window.confirm`: resolves true if the user confirms. */
export function confirmDialog(opts: ConfirmOptions): Promise<boolean> {
  pending.value?.resolve(false)
  return new Promise((resolve) => {
    pending.value = { ...opts, resolve }
  })
}
