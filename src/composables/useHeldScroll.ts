import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

// A page whose parts change height under the reader: getting shorter, it'd leave the window past its end, and the browser
// would pull the view up. So `el` keeps the height the view as scrolled needs, no more: what it lacks is room at its foot,
// which goes once the reader has scrolled up: not at each frame of it, as laying the page out again makes it stutter.
// While `on`.
export function useHeldScroll(el: Readonly<Ref<HTMLElement | null>>, on: Readonly<Ref<boolean>>) {
  let held = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  function set(box: HTMLElement, to: number) {
    if (to === held) return
    held = to
    box.style.minHeight = to ? `${to}px` : ''
  }
  /** Its height now, and how much of it the view needs. */
  function measure(box: HTMLElement) {
    const height = box.offsetHeight
    const top = box.getBoundingClientRect().top + window.scrollY
    const under = document.documentElement.scrollHeight - top - height
    const needed = Math.ceil(window.scrollY + window.innerHeight - under - top)
    return { height, needed: Math.max(0, Math.min(height, needed)) }
  }
  /** No more than the view needs. */
  function trim() {
    clearTimeout(timer)
    const box = el.value
    if (box) set(box, on.value ? measure(box).needed : 0)
  }
  /** While scrolling: all its height as soon as it lacks any, set once, then trimmed when the scroll is over. */
  function hold() {
    const box = el.value
    if (!box || !on.value) return
    const { height, needed } = measure(box)
    if (needed > held) set(box, height)
    clearTimeout(timer)
    timer = setTimeout(trim, 150)
  }
  onMounted(() => {
    window.addEventListener('scroll', hold, { passive: true })
    window.addEventListener('resize', trim)
  })
  onBeforeUnmount(() => {
    clearTimeout(timer)
    window.removeEventListener('scroll', hold)
    window.removeEventListener('resize', trim)
  })
  watch(on, trim, { flush: 'post' })
}
