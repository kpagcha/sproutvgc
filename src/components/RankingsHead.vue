<script setup lang="ts">
import { shallowRef, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import FavoritesMenu from '@/components/FavoritesMenu.vue'

// A rankings page's heading: its title, and the data shown (the slot: its `MetaDialog` and what goes with it) on the
// title's line, after it, where it fits there whole; else on a line of its own under it. Whether it fits is the title's
// width and its own, each as wide as its content, against the heading's, so it doesn't change with where it's placed.
// With `favorites` (the page's route name), the reader's favorites of its kind after the title (`FavoritesMenu`). The
// `end` slot, a way to a page above it (the Teams page's to the tournaments), at the title line's end, always on it: the
// data then beside the title only where all three fit, and on phones on a line of its own.
defineProps<{ title: string; favorites?: string }>()

const head = useTemplateRef<HTMLElement>('head')
const name = useTemplateRef<HTMLElement>('name')
const source = useTemplateRef<HTMLElement>('source')
const end = useTemplateRef<HTMLElement>('end')
const beside = shallowRef(true)
const GAP = 16
function measure() {
  if (!head.value || !name.value || !source.value) return
  const after = end.value ? GAP + end.value.offsetWidth : 0
  beside.value = name.value.offsetWidth + GAP + source.value.offsetWidth + after <= head.value.clientWidth
}
useResizeObserver([head, name, source, end], measure)
</script>

<template>
  <div ref="head" class="rankings-head" :class="{ beside }" :style="{ '--gap': `${GAP}px` }">
    <div ref="name" class="name">
      <h1>{{ title }}</h1>
      <FavoritesMenu v-if="favorites" in-panel :page="favorites" />
    </div>
    <div v-if="$slots.default" ref="source" class="source-slot" :class="{ ended: $slots.end }"><slot /></div>
    <div v-if="$slots.end" ref="end" class="end-slot"><slot name="end" /></div>
  </div>
</template>

<style scoped>
.rankings-head {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px var(--gap);
  margin-bottom: 12px;
}
.name {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: none;
  max-width: 100%;
}
h1 {
  margin: 0;
}
.source-slot {
  flex: none;
  max-width: 100%;
  order: 1;
}
.beside .source-slot {
  order: 0;
}
/* The way to the page above, at the title line's end. */
.end-slot {
  flex: none;
  margin-left: auto;
  font-weight: bold;
}
@media (max-width: 720px) {
  .rankings-head {
    margin-bottom: 8px;
  }
  .source-slot.ended {
    order: 1;
    flex-basis: 100%;
  }
}
</style>
