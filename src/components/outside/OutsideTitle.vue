<script setup lang="ts">
import LegalityBanner from '@/components/outside/LegalityBanner.vue'

// A Not legal entry's title on its dex page, `EntryTitle`'s place: its name and the banner saying it's Not legal. No
// favorite star, nor a visit among the recently viewed: nothing outside the dex knows of it.
defineProps<{ name: string }>()
</script>

<template>
  <div class="outside-title">
    <h1>{{ name }}</h1>
    <LegalityBanner />
  </div>
</template>

<style scoped>
.outside-title {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-bottom: 8px;
}
.outside-title h1 {
  margin: 0;
}
</style>
