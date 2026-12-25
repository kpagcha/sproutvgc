import type { Directive } from 'vue'

// Placeholders for the art while it loads: a block where each icon and large sprite is to be, as the skeletons' bars.
// Set on the document or the image itself rather than through a component's state, as the long lists' rows are
// memoized and wouldn't render again for it.

/** How long an image takes before its placeholder shows, so one already cached doesn't flicker. */
const WAIT_MS = 100

const vars = new Map<string, string>()

/** Loads the image at `url`, once, and gives the background color for what's drawn from it (icon sheets are
 * backgrounds, which tell nothing of their loading): the placeholder's until it's in, then none. */
export function waitColor(url: string): string {
  let name = vars.get(url)
  if (!name) {
    vars.set(url, (name = `--wait-${vars.size}`))
    const { style } = document.documentElement
    const image = new Image()
    const timer = setTimeout(() => style.setProperty(name!, 'var(--wait-bg)'), WAIT_MS)
    image.onload = image.onerror = () => {
      clearTimeout(timer)
      style.removeProperty(name!)
    }
    image.src = url
  }
  return `var(${name}, transparent)`
}

/** `v-wait` on an `<img>`: its placeholder (`img[data-wait]`) while it loads. */
const sources = new WeakMap<HTMLImageElement, string>()
function watchImage(el: HTMLImageElement) {
  if (sources.get(el) === el.src) return
  sources.set(el, el.src)
  delete el.dataset.wait
  if (el.complete) return
  const timer = setTimeout(() => (el.dataset.wait = ''), WAIT_MS)
  const src = el.src
  const done = () => {
    clearTimeout(timer)
    // Given another image meanwhile, that one's to say.
    if (sources.get(el) === src) delete el.dataset.wait
  }
  el.addEventListener('load', done, { once: true })
  el.addEventListener('error', done, { once: true })
}
/** `v-wait.fade`: no block, for a sprite standing on its own (a side's plate, the one on one): unseen until its image is
 * in, then fading in; given another image, the one it had stays until that one's in. */
function fadeIn(el: HTMLImageElement) {
  if (el.complete) return
  el.style.opacity = '0'
  const done = () => {
    el.style.opacity = ''
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150, easing: 'ease-out' })
  }
  el.addEventListener('load', done, { once: true })
  el.addEventListener('error', done, { once: true })
}
export const vWait: Directive<HTMLImageElement, void, 'fade'> = {
  mounted: (el, { modifiers }) => (modifiers.fade ? fadeIn(el) : watchImage(el)),
  updated: (el, { modifiers }) => void (modifiers.fade || watchImage(el)),
}
