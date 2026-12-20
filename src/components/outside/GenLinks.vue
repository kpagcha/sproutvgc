<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { generationParam, generationsOf, type OutsideKind } from '@/data/outside'

// On an entry's dex page, legal or Not legal: the generations whose games have it, each its number, a link to its
// list's tab for that generation, with the games on hover. Nothing for an entry no generation's games have (the
// Megas new to Champions). The router loads which generations each entry is in before the page opens.
const props = defineProps<{ kind: OutsideKind; id: string }>()
const LIST: Record<OutsideKind, string> = { pokemon: 'pokedex', move: 'moves', ability: 'abilities', item: 'items' }
const gens = computed(() => generationsOf(props.kind, props.id))
</script>

<template>
  <p v-if="gens.length" class="gen-links">
    <span class="muted">{{ t('dex.generations') }}</span>
    <RouterLink
      v-for="g in gens"
      :key="g"
      v-tip="t(`gen.games.${g}`)"
      :to="{ name: LIST[kind], params: { gen: generationParam(g) } }"
      :aria-label="t(`gen.games.${g}`)"
      class="gen tactile num"
      >{{ g }}</RouterLink
    >
  </p>
</template>

<style scoped>
.gen-links {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  margin: 0;
  font-size: 0.875em;
}
.gen-links .muted {
  margin-right: 4px;
}
.gen {
  min-width: 1.7em;
  padding: 0 5px;
  color: var(--text);
  text-align: center;
  text-decoration: none;
  background: var(--panel-alt);
}
</style>
