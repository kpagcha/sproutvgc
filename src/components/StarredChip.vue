<script setup lang="ts">
import { computed } from 'vue'
import type { StarredPage } from '@/composables/useFavorites'
import { t } from '@/i18n'
import type { NamedLocation } from '@/lib/links'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'

// A tournament or a player starred, as a chip leading to their page, in the style of the other favorites' chips
// (`EntryChip`, `PageChip`): their name as it was when starred, a player's flag, an online one's marked.
const props = defineProps<{ item: StarredPage }>()
const to = computed((): NamedLocation =>
  props.item.fav === 'tournament'
    ? { name: 'tournament', params: { id: props.item.id } }
    : { name: props.item.online ? 'onlinePlayerRecord' : 'playerRecord', params: { player: props.item.id } },
)
</script>

<template>
  <AppLink :to class="starred-chip"
    ><CountryFlag v-if="item.fav === 'player' && item.country" :code="item.country" />{{ item.name
    }}<span v-if="item.online" class="muted online">{{ t('tournaments.online') }}</span></AppLink
  >
</template>

<style scoped>
/* As `PageChip`'s. */
.starred-chip {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 10px;
  color: var(--text);
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.starred-chip:hover {
  text-decoration: none;
  background: var(--hover);
  border-color: var(--border-strong);
}
.online {
  font-size: 0.8em;
}
</style>
