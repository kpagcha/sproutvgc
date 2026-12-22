<script setup lang="ts">
import { onBeforeUnmount, onUpdated, shallowRef, useTemplateRef, watch } from 'vue'
import { ChevronLeft, ChevronRight } from '@lucide/vue'
import { t } from '@/i18n'

// A row of buttons or chips on one line, scrolling sideways when they don't fit, with no scrollbar: the edge where
// more is cut off fades out, and on screens with a mouse an arrow there brings in the next one cut off, the wheel
// scrolling it too while over it (no arrows on phones' widths), and it can be dragged. On touch screens, a swipe. Its children are laid out with a gap of `--gap` (6px).
const props = defineProps<{
  /** On phones (as wide as 720px), its children wrap onto more lines instead. */
  wrapOnPhones?: boolean
  /** What the arrows bring in one at a time, a selector within it, when not its children (the chips of a tree). */
  stepBy?: string
  /** The wheel over it left to the page: for something tall, such as a chart, that the page is scrolled past. */
  noWheel?: boolean
  /** The arrows bring in as many as fit rather than one: for a long row, such as a chart's points. */
  byPage?: boolean
}>()

const track = useTemplateRef<HTMLElement>('track')
const canLeft = shallowRef(false)
const canRight = shallowRef(false)
function update() {
  const el = track.value
  if (!el) return
  canLeft.value = el.scrollLeft > 1
  canRight.value = el.scrollLeft + el.clientWidth < el.scrollWidth - 1
}
let observer: ResizeObserver | undefined
watch(
  track,
  (el) => {
    observer?.disconnect()
    if (!el) return
    observer = new ResizeObserver(update)
    observer.observe(el)
    update()
  },
  { flush: 'post' },
)
onUpdated(update)
onBeforeUnmount(() => observer?.disconnect())

/** Brings in the next child (or `stepBy`) cut off on that side, whole; with `byPage`, as many as fit from it on. */
function step(dir: -1 | 1) {
  const el = track.value
  if (!el) return
  const kids = [...(props.stepBy ? el.querySelectorAll(props.stepBy) : el.children)] as HTMLElement[]
  const left = el.scrollLeft
  const right = left + el.clientWidth
  // Each one's span along the track's content, nested or not.
  const origin = el.getBoundingClientRect().left - left
  const spans = kids.map((c) => {
    const r = c.getBoundingClientRect()
    return { start: r.left - origin, end: r.right - origin }
  })
  const target =
    dir > 0
      ? spans.filter((s) => s.end > right + 1).sort((a, b) => a.end - b.end)[0]
      : spans.filter((s) => s.start < left - 1).sort((a, b) => b.start - a.start)[0]
  if (!target) return
  // Past the edge's fade, so the one brought in shows whole: at the far edge it came from, or, by the page, at the other.
  const x = dir > 0 !== !!props.byPage ? target.end - el.clientWidth + FADE : target.start - FADE
  el.scrollTo({ left: x, behavior: 'smooth' })
}
const FADE = 24

// The wheel scrolls it sideways while there's more that way; at its ends, the page scrolls as usual.
function onWheel(e: WheelEvent) {
  const el = track.value
  if (props.noWheel || !el || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  if ((e.deltaY > 0 && !canRight.value) || (e.deltaY < 0 && !canLeft.value)) return
  e.preventDefault()
  el.scrollLeft += e.deltaY
}

// Dragged sideways with the mouse, from anywhere on it, its links and buttons too: a drag from `DRAG_FROM` px, which
// then doesn't click what it started on. Touch scrolls it on its own.
const DRAG_FROM = 5
const dragging = shallowRef(false)
let drag: { x: number; left: number } | null = null
let dragged = false
function dragStart(e: PointerEvent) {
  dragged = false
  if (e.pointerType !== 'mouse' || e.button !== 0 || !track.value || !(canLeft.value || canRight.value)) return
  drag = { x: e.clientX, left: track.value.scrollLeft }
}
function dragMove(e: PointerEvent) {
  const el = track.value
  if (!drag || !el) return
  // Let go of outside the row, before the drag took the pointer.
  if (!(e.buttons & 1)) return dragEnd()
  const by = e.clientX - drag.x
  if (!dragging.value) {
    if (Math.abs(by) < DRAG_FROM) return
    dragging.value = dragged = true
    el.setPointerCapture(e.pointerId)
  }
  el.scrollLeft = drag.left - by
}
function dragEnd() {
  drag = null
  dragging.value = false
  // The click that ends a drag comes right after; any later one is its own.
  setTimeout(() => (dragged = false))
}
function onClick(e: MouseEvent) {
  if (!dragged) return
  e.preventDefault()
  e.stopPropagation()
}
/** The browser's own dragging of a link or an image, which would take over from it. */
function onNativeDrag(e: DragEvent) {
  if (drag) e.preventDefault()
}
</script>

<template>
  <div class="scroll-row" :class="{ 'wrap-on-phones': props.wrapOnPhones }">
    <div
      ref="track"
      class="track"
      :class="{ 'fade-left': canLeft, 'fade-right': canRight, draggable: canLeft || canRight, dragging }"
      @scroll.passive="update"
      @wheel="onWheel"
      @pointerdown="dragStart"
      @pointermove="dragMove"
      @pointerup="dragEnd"
      @pointercancel="dragEnd"
      @dragstart="onNativeDrag"
      @click.capture="onClick"
    >
      <slot />
    </div>
    <button
      v-if="canLeft"
      type="button"
      class="btn tactile arrow left"
      tabindex="-1"
      :aria-label="t('scroll.back')"
      @click.stop.prevent="step(-1)"
    >
      <ChevronLeft :size="16" aria-hidden="true" />
    </button>
    <button
      v-if="canRight"
      type="button"
      class="btn tactile arrow right"
      tabindex="-1"
      :aria-label="t('scroll.more')"
      @click.stop.prevent="step(1)"
    >
      <ChevronRight :size="16" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.scroll-row {
  position: relative;
  min-width: 0;
  max-width: 100%;
}
/* Room under and after its children for their shadows, which the scrolling would otherwise cut off. */
.track {
  position: relative;
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: var(--gap, 6px);
  padding: 0 4px 4px 0;
  overflow-x: auto;
  overscroll-behavior-x: contain;
  scrollbar-width: none;
}
.track::-webkit-scrollbar {
  display: none;
}
/* Dragged, its text isn't selected. */
.track.draggable {
  user-select: none;
}
.track.dragging,
.track.dragging :slotted(*) {
  cursor: grabbing;
}
.track > :slotted(*) {
  flex: none;
}
.track.fade-left {
  mask-image: linear-gradient(to right, transparent, #000 24px);
}
.track.fade-right {
  mask-image: linear-gradient(to left, transparent, #000 24px);
}
.track.fade-left.fade-right {
  mask-image: linear-gradient(to right, transparent, #000 24px, #000 calc(100% - 24px), transparent);
}
/* The arrows, over the faded edges, centered on the children (not their shadows' room). */
.arrow {
  position: absolute;
  top: calc(50% - 2px);
  z-index: 1;
  min-height: 0;
  padding: 2px;
  /* Centered by `translate`, not `transform`, which buttons' hover and press take over. */
  translate: 0 -50%;
}
.arrow.left {
  left: 0;
}
.arrow.right {
  right: 0;
}
/* Touch screens swipe it, and on phones' widths the faded edges say there's more: no arrows. */
@media (hover: none), (max-width: 720px) {
  .arrow {
    display: none;
  }
}
@media (max-width: 720px) {
  .wrap-on-phones > .track {
    flex-wrap: wrap;
    overflow-x: visible;
    mask-image: none;
  }
  .wrap-on-phones > .arrow {
    display: none;
  }
}
</style>
