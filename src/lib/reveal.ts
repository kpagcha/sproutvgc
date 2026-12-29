// Scrolling only when what's next is out of sight, and only as far as needed, so the page stays where the reader has it.

const behavior = (): ScrollBehavior =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'

/** A part to work in from its top, taller than the screen as it may be: to its top (its `scroll-margin`) when that's
 * past the screen's, or so near its foot (`room`, in px) that hardly anything of it shows. */
export function revealTop(el: HTMLElement | null | undefined, room = 200) {
  if (!el) return
  const { top } = el.getBoundingClientRect()
  const over = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  if (top < over - 1 || top > window.innerHeight - room) el.scrollIntoView?.({ block: 'start', behavior: behavior() })
}
/** `from`'s top through `to`'s bottom in the middle of the screen; when that's taller than the screen, its top at the
 * screen's. Nearly there already, it stays. The browser's own scroll, which stays smooth while the page renders. */
export function revealMiddle(from: HTMLElement | null | undefined, to: HTMLElement | null | undefined) {
  if (!from || !to) return
  const { top } = from.getBoundingClientRect()
  const height = to.getBoundingClientRect().bottom - top
  const by = top - Math.max(12, (window.innerHeight - height) / 2)
  if (Math.abs(by) > 24) window.scrollTo({ top: window.scrollY + by, behavior: behavior() })
}
/** Something just shown, whole if it fits. */
export function revealAll(el: HTMLElement | null | undefined) {
  el?.scrollIntoView?.({ block: 'nearest', behavior: behavior() })
}
