<script setup lang="ts">
import { computed } from 'vue'
import { usePokemonImages } from '@/composables/usePokemonImages'
import { homeUrl, spriteUrl, type Pokemon } from '@/data/pokemon'

// A Pokémon's large image, legal or Not legal: its Pokémon HOME render or its pixel sprite, as the reader picks in
// Settings; its sprite with no render, and with neither its icon (the slot). Its size is the page's to give.
const props = defineProps<{
  id: string
  mon: Pick<Pokemon, 'noHome' | 'noSprite'>
  alt: string
}>()
const { images } = usePokemonImages()
const home = computed(() => images.value === 'home' && !props.mon.noHome)
const src = computed(() => (home.value ? homeUrl(props.id) : spriteUrl(props.id)))
</script>

<template>
  <!-- A new element per image (its key), so the one before never lingers while the next loads. -->
  <img
    v-if="home || !mon.noSprite"
    :key="src"
    :class="{ pixel: !home }"
    :src
    :alt
    :width="home ? 384 : 96"
    :height="home ? 384 : 96"
    draggable="false"
  />
  <span v-else class="icon-sprite"><slot /></span>
</template>
