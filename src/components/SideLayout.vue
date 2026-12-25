<script setup lang="ts">
import { onBeforeUnmount, ref, useTemplateRef, watch } from 'vue'

// A page's main panel and a column of secondary panels beside it from 1100px (the Pokémon tabs' trends and
// standouts), stuck in view under what's stuck to the top (`--band-height`) as the main panel scrolls, at most the
// window's height, scrolling on its own when taller; where there's more of it above or below, its edge fades out rather
// than cutting off. A row of links to the page's panels (`SectionNav`) knows its panels by `data-side-col`, and scrolls
// the column to them. Narrower, the column under the main panel; with `sideFirst`, over it (the Events tab's summary).
// A page can make the column wider (`--side-width`).
defineProps<{ sideFirst?: boolean }>()

const side = useTemplateRef<HTMLElement>('side')
/** Whether there's more of it above, and below, what's in view. */
const above = ref(false)
const below = ref(false)
function edges() {
  const el = side.value
  if (!el) return
  above.value = el.scrollTop > 1
  below.value = el.scrollTop + el.clientHeight < el.scrollHeight - 1
}
let frame = 0
const onScroll = () => {
  if (!frame)
    frame = requestAnimationFrame(() => {
      frame = 0
      edges()
    })
}
// As it scrolls, and as it or its panels change size (the window, a list unfolding, a panel coming or going).
const resized = new ResizeObserver(onScroll)
const added = new MutationObserver(() => observe(side.value))
function observe(el: HTMLElement | null | undefined) {
  resized.disconnect()
  if (!el) return
  resized.observe(el)
  for (const child of el.children) resized.observe(child)
  onScroll()
}
watch(side, (el, was) => {
  was?.removeEventListener('scroll', onScroll)
  added.disconnect()
  if (el) {
    el.addEventListener('scroll', onScroll, { passive: true })
    added.observe(el, { childList: true })
  }
  observe(el)
})
onBeforeUnmount(() => {
  side.value?.removeEventListener('scroll', onScroll)
  resized.disconnect()
  added.disconnect()
  cancelAnimationFrame(frame)
})
</script>

<template>
  <div class="side-layout" :class="{ 'side-first': sideFirst }">
    <div class="main-col"><slot /></div>
    <aside v-if="$slots.side" ref="side" class="side-col" :class="{ above, below }" data-side-col>
      <slot name="side" />
    </aside>
  </div>
</template>

<style scoped>
@media (max-width: 1099px) {
  .side-layout.side-first {
    display: flex;
    flex-direction: column;
  }
  .side-first > .side-col {
    order: -1;
  }
}
@media (min-width: 1100px) {
  .side-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) var(--side-width, 16rem);
    align-items: start;
    gap: 0 16px;
  }
  .side-col {
    --fade-top: 0px;
    --fade-bottom: 0px;
    position: sticky;
    top: calc(var(--band-height, 0px) + 12px);
    max-height: calc(100dvh - var(--band-height, 0px) - 24px);
    overflow-y: auto;
    overscroll-behavior: contain;
    /* Room for the panels' shadow inside the scrolling column. */
    padding: 0 8px 8px 0;
    scrollbar-width: thin;
    /* Its edges fading where there's more of it past them, subtly: never gone, a little less there. */
    mask-image: linear-gradient(
      to bottom,
      var(--edge-top, #000),
      #000 var(--fade-top),
      #000 calc(100% - var(--fade-bottom)),
      var(--edge-bottom, #000)
    );
  }
  .side-col.above {
    --fade-top: 16px;
    --edge-top: rgb(0 0 0 / 0.45);
  }
  .side-col.below {
    --fade-bottom: 24px;
    --edge-bottom: rgb(0 0 0 / 0.45);
  }
  .side-col > :deep(:last-child) {
    margin-bottom: 0;
  }
}
</style>
