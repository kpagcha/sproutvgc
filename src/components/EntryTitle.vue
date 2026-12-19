<script setup lang="ts">
import { computed, watch } from 'vue'
import type { Ref } from '@/data/dex'
import { refName } from '@/i18n/refName'
import { useFavorites } from '@/composables/useFavorites'
import { useRecent } from '@/composables/useRecent'
import FavoriteStar from '@/components/FavoriteStar.vue'

// An entry page's title: the entry's name, and a star to add it to the reader's favorites (shown on the home page).
// It records the visit too, for the home page's recently viewed. With `meta`, a Pokémon's meta entry's: its star is
// the meta entry's, and the router records the visit (`meta.recent`).
const props = defineProps<{ to: Ref; meta?: boolean }>()

const { isFavorite, toggle, isMetaFavorite, toggleMeta } = useFavorites()
const { visit } = useRecent()
watch(
  () => props.to,
  (to) => !props.meta && visit(to),
  { immediate: true },
)
const on = computed(() => (props.meta ? isMetaFavorite(props.to) : isFavorite(props.to)))
const flip = () => (props.meta ? toggleMeta(props.to) : toggle(props.to))
</script>

<template>
  <div class="entry-title">
    <h1>{{ refName(to) }}</h1>
    <FavoriteStar :on @flip="flip" />
  </div>
</template>

<style scoped>
.entry-title {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 8px;
}
.entry-title h1 {
  margin: 0;
}
</style>
