// What changes places glides from where it was (the type matchups' board, the type chart's rows and columns): measured
// before the change and after it, then moved by `transform` alone.

const calm = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Measures them where they are; called once they've moved, with those there then, each glides from where the one of its
 * `key` was (itself, unless given). */
export function glide(
  els: Iterable<HTMLElement>,
  key: (el: HTMLElement) => unknown = (el) => el,
): (after: Iterable<HTMLElement>) => void {
  if (calm.matches) return () => {}
  const was = new Map([...els].map((el) => [key(el), el.getBoundingClientRect()]))
  return (after) => {
    const moved = [...after].flatMap((el) => {
      const a = was.get(key(el))
      if (!a) return []
      const b = el.getBoundingClientRect()
      const [x, y] = [a.x - b.x, a.y - b.y]
      return Math.abs(x) + Math.abs(y) > 1 ? [{ el, x, y }] : []
    })
    for (const { el, x, y } of moved)
      el.animate([{ transform: `translate(${x}px, ${y}px)` }, { transform: 'none' }], {
        duration: 320,
        easing: 'cubic-bezier(0.4, 0, 0.2, 1)',
      })
  }
}
