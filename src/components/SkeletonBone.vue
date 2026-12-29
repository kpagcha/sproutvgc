<script setup lang="ts">
// A placeholder for what's still loading, pulsing as the tables' are (`SkeletonRows`): in a line of text, a bar as wide as
// the text to come, the line keeping its height; with a height, a block that tall. Hidden from screen readers.
withDefaults(defineProps<{ width?: string; height?: string }>(), { width: '100%' })
</script>

<template>
  <span class="bone" :class="{ block: height }" :style="{ width, height }" aria-hidden="true"></span>
</template>

<style scoped>
.bone {
  display: inline-block;
  max-width: 100%;
  height: 0.8em;
  vertical-align: middle;
  background: var(--bone);
  border-radius: 2px;
  opacity: 0.6;
  animation: pulse 1.2s ease-in-out infinite alternate;
}
.bone.block {
  display: block;
  background: var(--border);
}
@keyframes pulse {
  to {
    opacity: 0.25;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bone {
    animation: none;
  }
}
</style>
