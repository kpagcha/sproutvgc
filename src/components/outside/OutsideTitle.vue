<script setup lang="ts">
// A dex page's title for a Not legal entry, or for any entry as a generation had it, `EntryTitle`'s place: its name
// alone. No favorite star, nor a visit among the recently viewed: nothing outside the dex knows of it. A Not legal
// one's Champions page says so above its panels (`OutsideNote`); a generation's page names its games in its drop-down
// (`GenMenu`).
defineProps<{ name: string }>()
</script>

<template>
  <h1 class="outside-title">{{ name }}</h1>
</template>

<style scoped>
.outside-title {
  margin: 0 0 8px;
}
</style>
