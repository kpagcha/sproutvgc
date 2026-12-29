import { onBeforeUnmount, onMounted, watch, type Ref } from 'vue'

// A page whose parts change height under the reader: getting shorter, it'd leave the window past its end, and the browser
// would pull the view up. So `el` keeps the height the view as scrolled needs, no more: what it lacks is room at its foot,
// which goes as the reader scrolls up. While `on`.
export function useHeldScroll(el: Readonly<Ref<HTMLElement | null>>, on: Readonly<Ref<boolean>>) {
  function hold() {
    const box = el.value
    if (!box) return
    if (!on.value) return void (box.style.minHeight = '')
    const height = box.offsetHeight
    const top = box.getBoundingClientRect().top + window.scrollY
    const under = document.documentElement.scrollHeight - top - height
    const needed = window.scrollY + window.innerHeight - under - top
    box.style.minHeight = `${Math.max(0, Math.min(height, Math.ceil(needed)))}px`
  }
  onMounted(() => {
    window.addEventListener('scroll', hold, { passive: true })
    window.addEventListener('resize', hold)
  })
  onBeforeUnmount(() => {
    window.removeEventListener('scroll', hold)
    window.removeEventListener('resize', hold)
  })
  watch(on, hold, { flush: 'post' })
}
