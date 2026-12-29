<script setup lang="ts">
import { keysOn } from '@/composables/useSimKeys'

// The key that presses a button, at its start: a keycap, outlined, where a place in the turn's order is a solid square.
// Nothing with the shortcuts off, or on a phone or tablet.
defineProps<{
  /** Its key's as drawn. */
  k: string
  /** Does nothing for now: its room kept, for the button to stay as it is. */
  idle?: boolean
}>()
</script>

<template>
  <kbd v-if="keysOn" class="keycap" :class="{ idle }" aria-hidden="true">{{ k }}</kbd>
</template>

<style scoped>
.keycap {
  flex: none;
  box-sizing: border-box;
  min-width: 18px;
  padding: 3px 4px;
  font:
    11px/1 Verdana,
    sans-serif;
  text-align: center;
  color: inherit;
  border: 1px solid color-mix(in srgb, currentColor 55%, transparent);
  border-radius: 2px;
}
.idle {
  visibility: hidden;
}
</style>
