<script setup lang="ts">
import type { Branch } from '@/components/outside/evolutions'
import EvolutionBranch from '@/components/outside/EvolutionBranch.vue'
import type { Generation } from '@/data/outside'

// A Pokémon's whole evolutionary family on its dex page (`evolutionTree`, `evolutions.ts`), in its shape: from the first stage, each
// stage's evolutions to its right, branching where there are several (Eevee's, Gloom's two). `current`, the page's own,
// is shown but not a link. With `gen`, on a page of that generation's, each leads to its page in that generation.
defineProps<{ tree: Branch; current: string; gen?: Generation | null }>()
</script>

<template>
  <div class="evolution-tree">
    <EvolutionBranch :branch="tree" :current :gen />
  </div>
</template>

<style scoped>
/* On a narrow screen, a family wider than the page scrolls sideways rather than squeezing its chips. */
.evolution-tree {
  max-width: 100%;
  overflow-x: auto;
}
</style>
