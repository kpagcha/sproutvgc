<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { locale } from '@/i18n'
import { dexName, generationParam, type DexId, type Generation } from '@/data/outside'
import OutsideIcon from '@/components/outside/OutsideIcon'

// Pokémon as a row of links to their dex pages, legal or Not legal, each with its icon, by name: `PokemonChips` for a
// Not legal entry's page. `current`, if among them, is the page's own Pokémon: shown, but
// not a link. `formes` names a species' formes by the forme alone. With `gen`, on a page of that generation's, each
// leads to its page in that generation (the caller gives those its games have). IDs as strings: Vue can't infer props
// from the union of every Pokémon's.
const props = defineProps<{ ids: readonly string[]; current?: string; formes?: boolean; gen?: Generation | null }>()
const linkTo = (id: string) => ({
  name: 'pokemon',
  params: { id, ...(props.gen && { gen: generationParam(props.gen) }) },
})
const mons = computed(() =>
  props.ids
    .map((s) => {
      const id = s as DexId<'pokemon'>
      const full = dexName('pokemon', id)
      const forme = props.formes ? /^.+ \((.+)\)$/.exec(full)?.[1] : undefined
      return { id, full, name: forme ?? full }
    })
    .sort((a, b) => a.full.localeCompare(b.full, locale.value)),
)
</script>

<template>
  <ul class="pokemon-chips">
    <li v-for="m in mons" :key="m.id">
      <component
        :is="m.id === current ? 'span' : RouterLink"
        :to="m.id === current ? undefined : linkTo(m.id)"
        class="chip"
        :class="{ current: m.id === current }"
        :aria-current="m.id === current ? 'page' : undefined"
      >
        <OutsideIcon kind="pokemon" :id="m.id" />{{ m.name }}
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
</style>
