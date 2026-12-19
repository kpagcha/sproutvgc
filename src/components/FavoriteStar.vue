<script setup lang="ts">
import { Star } from '@lucide/vue'
import { t } from '@/i18n'

// The star beside a page's title that adds it to the reader's favorites, filled once it's in them: an entry's
// (`EntryTitle`), a tournament's or a player's.
defineProps<{ on: boolean }>()
defineEmits<{ flip: [] }>()
</script>

<template>
  <button
    v-tip="t(on ? 'favorites.remove' : 'favorites.add')"
    type="button"
    class="star"
    :class="{ on }"
    :aria-label="t('favorites.add')"
    :aria-pressed="on"
    @click="$emit('flip')"
  >
    <Star :size="16" :stroke-width="2.5" aria-hidden="true" />
  </button>
</template>

<style scoped>
.star {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  margin: -2px 0;
  padding: 0;
  background: none;
  border: none;
  color: var(--muted);
  cursor: pointer;
}
.star:hover {
  color: var(--text);
}
.star.on {
  color: var(--accent);
}
.star.on .lucide {
  fill: currentColor;
}
</style>
