<script setup lang="ts">
import { nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'

// A page's sections as a row of links stuck to the top of the screen, the one being read marked as the page scrolls
// (each section an element with the `id` given): the last whose top has passed a line a third of the way down the
// screen, or the last of all at the page's bottom, checked as the page scrolls and as it changes size. Clicking one
// scrolls to it. The row scrolls sideways where they don't fit, keeping the one marked in view. The page gives its
// sections room above them for the row (`scroll-margin-top`), and whatever else sticks to the top goes under it
// (`--sticky-offset`).
// `attached`, it's a bar under tabs (a tournament's, `BandTabs` bare) in the panel's color, outlined as panels are, which
// the tab shown opens into; on wide screens stuck under them as they stick (`--tabs-h`, their height); on phones not
// stuck at all, the tabs' bar taking over at the top with the row in it again (`inBar`, outlined the same, not stuck);
// under tabs stuck on phones too (`noBar`, the rankings'), stuck under them there as well. Its slot, at the row's
// end, holds what the page keeps at hand as it scrolls (the team builder's Megas), never scrolled away with the links.
const props = defineProps<{
  sections: readonly { id: string; label: string }[]
  attached?: boolean
  inBar?: boolean
  noBar?: boolean
}>()

const active = shallowRef<string | null>(null)
const row = useTemplateRef<HTMLElement>('row')
// The section a glide is headed to, marked until it lands (below).
let heading: string | null = null

function update() {
  if (heading) {
    active.value = heading
    return
  }
  const line = window.innerHeight / 3
  let current: string | null = props.sections[0]?.id ?? null
  for (const s of props.sections) {
    const el = document.getElementById(s.id)
    if (el && el.getBoundingClientRect().top <= line) current = s.id
  }
  const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2
  if (bottom && props.sections.length) current = props.sections[props.sections.length - 1]!.id
  active.value = current
}

let frame = 0
function onScroll() {
  if (frame) return
  frame = requestAnimationFrame(() => {
    frame = 0
    update()
  })
}
window.addEventListener('scroll', onScroll, { passive: true })
window.addEventListener('resize', onScroll)
// And as the page grows or shrinks (what's under a section loading): a page short enough to be at its bottom marks its
// last section until then.
const resized = new ResizeObserver(onScroll)
resized.observe(document.documentElement)
onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  resized.disconnect()
  cancelAnimationFrame(frame)
})
watch(
  () => props.sections.map((s) => s.id).join(),
  () => void nextTick(update),
  { immediate: true },
)

// The marked one kept in view in the row, by the row's own scroll alone.
watch(active, async (id) => {
  await nextTick()
  const link = row.value?.querySelector<HTMLElement>(`[data-id="${id}"]`)
  if (!row.value || !link) return
  const r = row.value
  if (link.offsetLeft < r.scrollLeft) r.scrollLeft = link.offsetLeft
  else if (link.offsetLeft + link.offsetWidth > r.scrollLeft + r.clientWidth)
    r.scrollLeft = link.offsetLeft + link.offsetWidth - r.clientWidth
})

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')

// Where the page has to be for the section's top to sit under what's stuck to the top (its `scroll-margin-top`),
// within what the page can scroll to.
function targetOf(el: HTMLElement): number {
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0
  const max = document.documentElement.scrollHeight - window.innerHeight
  return Math.max(0, Math.min(max, el.getBoundingClientRect().top + window.scrollY - margin))
}

// A glide of our own rather than the browser's smooth scroll: what the page skips laying out until it's near the screen
// (a long table's rows, `content-visibility`; panels filling in as they come near) takes its real height as the scroll
// passes it, moving the section from where a smooth scroll was headed, so it'd stop short or, past a screen or so, the
// browser's would be a jump. The target is read again every frame, so the glide lands on the section wherever it ends
// up. The reader scrolling meanwhile (a wheel, a touch, a key) stops it there. While it glides, the section it's
// headed to is the one marked, not each one it passes.
let glide = 0
const STOP_EVENTS = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const
function stopGlide() {
  if (glide) cancelAnimationFrame(glide)
  glide = 0
  heading = null
  for (const e of STOP_EVENTS) window.removeEventListener(e, stopGlide)
}
onBeforeUnmount(stopGlide)

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2)

function go(id: string) {
  const el = document.getElementById(id)
  if (!el) return
  stopGlide()
  const from = window.scrollY
  const distance = Math.abs(targetOf(el) - from)
  if (reduced.matches || distance < 2) {
    window.scrollTo({ top: targetOf(el), behavior: 'instant' })
    return
  }
  // Longer the further it goes, but never slow: a third of a second to under a second.
  const duration = Math.min(900, 300 + Math.sqrt(distance) * 8)
  const start = performance.now()
  heading = id
  active.value = id
  for (const e of STOP_EVENTS) window.addEventListener(e, stopGlide, { passive: true })
  const step = (now: number) => {
    const p = Math.min(1, (now - start) / duration)
    const to = targetOf(el)
    window.scrollTo({ top: from + (to - from) * ease(p), behavior: 'instant' })
    if (p < 1) glide = requestAnimationFrame(step)
    else {
      // Once more on the next frame, for what laid out as it landed.
      glide = requestAnimationFrame(() => {
        window.scrollTo({ top: targetOf(el), behavior: 'instant' })
        stopGlide()
        update()
      })
    }
  }
  glide = requestAnimationFrame(step)
}
</script>

<template>
  <nav class="section-nav" :class="{ attached, 'in-bar': inBar, 'no-bar': noBar }">
    <div ref="row" class="row">
      <a
        v-for="s in sections"
        :key="s.id"
        :href="`#${s.id}`"
        :data-id="s.id"
        class="link"
        :class="{ on: active === s.id }"
        :aria-current="active === s.id ? 'location' : undefined"
        @click.prevent="go(s.id)"
        >{{ s.label }}</a
      >
    </div>
    <div v-if="$slots.default" class="end"><slot /></div>
  </nav>
</template>

<style scoped>
/* Stuck to the top on the page's color, a line under it, over what scrolls under it; the links, then what's at its end. */
.section-nav {
  display: flex;
  align-items: center;
  gap: 8px;
  position: sticky;
  top: 0;
  z-index: 5;
  margin: 0 0 12px;
  background: var(--bg);
  border-bottom: 1px solid var(--border);
}
/* Attached under tabs: no line of its own, the row a bar outlined and shadowed as panels are; on wide screens stuck
   under the tabs. */
.section-nav.attached {
  background: none;
  border-bottom: none;
}
/* Right under bare tabs, its top tucked under their bottom edge (they're over it), as a panel's is (retro.css), so the
   seam where they meet, on screens that draw it between pixels, is over the row's own color rather than a faint line;
   3px, for its shadow to start where theirs ends; stuck, tucked as much. */
.band-tabs.bare + .section-nav.attached {
  z-index: 2;
  margin-top: -3px;
}
.section-nav.attached .row {
  padding: 0 4px;
  background: var(--panel);
  border: 2px solid var(--ink);
  border-top: none;
  box-shadow: var(--hard);
}
@media (min-width: 721px) {
  .section-nav.attached {
    top: var(--tabs-h, 0px);
  }
  .band-tabs.bare + .section-nav.attached {
    top: calc(var(--tabs-h, 0px) - 3px);
  }
}
@media (max-width: 720px) {
  .section-nav.attached {
    position: static;
  }
  .section-nav.attached.no-bar {
    position: sticky;
    top: calc(var(--tabs-h, 0px) - 3px);
  }
}
.section-nav.in-bar {
  position: static;
  margin: 0;
  background: none;
  border-bottom: none;
}
/* In the tabs' bar, outlined as it is attached on the page, under the tabs' switch. */
.section-nav.in-bar .row {
  padding: 0 4px;
  background: var(--panel);
  border: 2px solid var(--ink);
  border-top: none;
}
.row {
  flex: 1;
  min-width: 0;
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
}
.end {
  flex: none;
  display: flex;
  align-items: center;
}
.row::-webkit-scrollbar {
  display: none;
}
.link {
  flex: none;
  padding: 8px 10px 6px;
  font-size: 0.9em;
  color: var(--muted);
  text-decoration: none;
  white-space: nowrap;
  border-bottom: 2px solid transparent;
}
.link:hover {
  color: var(--text);
}
.link.on {
  color: var(--text);
  border-bottom-color: var(--accent);
}
</style>
