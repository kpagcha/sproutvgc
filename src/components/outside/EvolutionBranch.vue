<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { dexName, generationParam, type DexId, type Generation } from '@/data/outside'
import type { Branch } from '@/components/outside/evolutions'
import OutsideIcon from '@/components/outside/OutsideIcon'

// One stage of an evolutionary family (`EvolutionTree`) and, to its right, what it evolves into, each joined to it by a
// line: one evolution on the same line, several stacked, the line branching to each. The page's own (`current`) shown
// but not a link. A Not legal one by the name and icon it comes with (`evolutionTree`), the records not needed. With
// `gen`, each leads to its page in that generation.
const props = defineProps<{ branch: Branch; current: string; gen?: Generation | null }>()
const id = computed(() => props.branch.id as DexId<'pokemon'>)
const to = computed(() => ({
  name: 'pokemon',
  params: { id: id.value, ...(props.gen && { gen: generationParam(props.gen) }) },
}))
</script>

<template>
  <div class="branch">
    <component
      :is="id === current ? 'span' : RouterLink"
      :to="id === current ? undefined : to"
      class="chip"
      :class="{ current: id === current }"
      :aria-current="id === current ? 'page' : undefined"
    >
      <span v-if="branch.icon" class="sheet-icon" :style="branch.icon" aria-hidden="true"></span>
      <OutsideIcon v-else kind="pokemon" :id />{{ branch.name ?? dexName('pokemon', id) }}
    </component>
    <ul v-if="branch.kids.length" class="kids" :class="{ one: branch.kids.length === 1 }">
      <li v-for="k in branch.kids" :key="k.id" class="kid">
        <EvolutionBranch :branch="k" :current :gen />
      </li>
    </ul>
  </div>
</template>

<style scoped>
/* A stage, its evolutions centered on it to its right. */
.branch {
  display: flex;
  align-items: center;
}
/* As `PokemonChips`'. */
.chip {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0 8px 0 2px;
  white-space: nowrap;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.current {
  background: var(--sel);
  border-color: var(--border-strong);
}
/* The lines: from the stage to its evolutions' column, down that column from the first's middle to the last's, and
   across to each. */
.kids {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 4px;
  margin: 0;
  padding: 0 0 0 12px;
  list-style: none;
}
.kids::before,
.kid::before,
.kid::after {
  content: '';
  position: absolute;
  left: 0;
  border: 0 solid var(--border-strong);
}
.kids::before {
  top: 50%;
  width: 12px;
  border-top-width: 1px;
}
.kid {
  position: relative;
  padding-left: 12px;
}
.kid::before {
  top: 50%;
  width: 12px;
  border-top-width: 1px;
}
.kid::after {
  top: -2px;
  bottom: -2px;
  border-left-width: 1px;
}
.kid:first-child::after {
  top: 50%;
}
.kid:last-child::after {
  bottom: 50%;
}
.one > .kid::after {
  display: none;
}
</style>
