<script setup lang="ts">
import { computed } from 'vue'
import type { Source } from '@/lib/pickData'

// Data that isn't a Pokémon's usage data, said over it: what's missing, then where it's from instead. A quiet callout: small
// text by a thin bar, with no fill; the bar of the warning's color for what's from before Champions or a guess (`rough`).
const props = defineProps<{ source: Source }>()
const text = computed(() => [props.source.lead, props.source.text].filter(Boolean).join(' '))
</script>

<template>
  <p class="source-note" :class="{ rough: source.rough }" role="note">{{ text }}</p>
</template>

<style scoped>
.source-note {
  margin: 0;
  padding: 1px 0 1px 8px;
  font-size: 0.8125rem;
  line-height: 1.4;
  border-left: 2px solid var(--accent);
}
.source-note.rough {
  border-left-color: var(--warn);
}
</style>
