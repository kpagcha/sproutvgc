<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { locale } from '@/i18n'
import { dexName, isOutside, type DexId } from '@/data/outside'
import LegalityTag from '@/components/LegalityTag.vue'
import OutsideIcon from '@/components/outside/OutsideIcon'

// Pokémon as a row of links to their dex pages, legal or Not legal, each with its icon, by name, a Not legal one
// tagged: `PokemonChips` for a Not legal entry's page. `current`, if among them, is the page's own Pokémon: shown, but
// not a link. `formes` names a species' formes by the forme alone. IDs as strings: Vue can't infer props from the union
// of every Pokémon's.
const props = defineProps<{ ids: readonly string[]; current?: string; formes?: boolean }>()
const mons = computed(() =>
  props.ids
    .map((s) => {
      const id = s as DexId<'pokemon'>
      const full = dexName('pokemon', id)
      const forme = props.formes ? /^.+ \((.+)\)$/.exec(full)?.[1] : undefined
      return { id, full, name: forme ?? full, outside: isOutside('pokemon', id) }
    })
    .sort((a, b) => a.full.localeCompare(b.full, locale.value)),
)
</script>

<template>
  <ul class="pokemon-chips">
    <li v-for="m in mons" :key="m.id">
      <component
        :is="m.id === current ? 'span' : RouterLink"
        :to="m.id === current ? undefined : { name: 'pokemon', params: { id: m.id } }"
        class="chip"
        :class="{ current: m.id === current, outside: m.outside }"
        :aria-current="m.id === current ? 'page' : undefined"
      >
        <OutsideIcon kind="pokemon" :id="m.id" />{{ m.name }}<LegalityTag v-if="m.outside" class="tag" />
      </component>
    </li>
  </ul>
</template>

<style scoped>
/* As `PokemonChips`'. */
.pokemon-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 8px 0 2px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.current {
  background: var(--sel);
  border-color: var(--border-strong);
}
.tag {
  margin-left: 4px;
}
</style>
