<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { shareText } from '@/data/meta'
import { natureName } from '@/data/natures'
import { natureTip } from '@/components/natureTip'

// A Pokémon's most common natures as one bar, all of its sets: a segment each, as wide as its share, the most run first
// and deepest, its name in it and its share where there's room (one too narrow for its name widened to it), the rest an
// empty stretch. Its share and what it does on hover or tapped.
const props = defineProps<{
  natures: readonly { key: string; share?: number }[]
  label: string
  /** Its shares told as how many of this many sets (`shareText`), when they're too few for percentages. */
  of?: number
}>()
const rest = computed(() => Math.max(0, 1 - props.natures.reduce((n, x) => n + (x.share ?? 0), 0)))
const box = useTemplateRef<HTMLElement>('box')
const { width } = useElementSize(box)
/** The least width a segment says its share in too, in px. */
const SHARE_ROOM = 110
</script>

<template>
  <div ref="box" class="nature-bar" role="list" :aria-label="label">
    <span
      v-for="(n, i) in natures"
      :key="n.key"
      v-tip:group="natureTip(n.key, shareText(n.share ?? 0, of))"
      class="part"
      role="listitem"
      tabindex="0"
      :aria-label="`${natureName(n.key)}, ${shareText(n.share ?? 0, of)}`"
      :style="{ flexGrow: n.share ?? 0, '--wash': `${45 - i * 14}%` }"
      ><strong>{{ natureName(n.key) }}</strong
      ><span v-if="(n.share ?? 0) * width >= SHARE_ROOM" class="share">{{ shareText(n.share ?? 0, of) }}</span></span
    >
    <span v-if="rest > 0.0005" class="rest" aria-hidden="true" :style="{ flexGrow: rest }"></span>
  </div>
</template>

<style scoped>
.nature-bar {
  display: flex;
  gap: 2px;
  font-size: 0.85em;
  line-height: 24px;
}
.part {
  flex-basis: 0;
  min-width: max-content;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  padding: 0 6px;
  white-space: nowrap;
  cursor: default;
  background: color-mix(in srgb, var(--accent) var(--wash), var(--panel));
}
.share {
  font-variant-numeric: tabular-nums;
}
.rest {
  flex-basis: 0;
  background: color-mix(in srgb, var(--border) 40%, transparent);
}
</style>
