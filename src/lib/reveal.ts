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
/** Something just shown, whole if it fits. */
export function revealAll(el: HTMLElement | null | undefined) {
  el?.scrollIntoView?.({ block: 'nearest', behavior: behavior() })
}
