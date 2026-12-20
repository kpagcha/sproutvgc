<script setup lang="ts">
import type { Branch } from '@/components/outside/evolutions'
import EvolutionBranch from '@/components/outside/EvolutionBranch.vue'
import ScrollRow from '@/components/ScrollRow.vue'
import type { Generation } from '@/data/outside'

// A Pokémon's whole evolutionary family on its dex page (`evolutionTree`, `evolutions.ts`), in its shape: from the first stage, each
// stage's evolutions to its right, branching where there are several (Eevee's, Gloom's two). `current`, the page's own,
// is shown but not a link. With `gen`, on a page of that generation's, each leads to its page in that generation. A
// family wider than the page slides sideways rather than squeezing its chips (`ScrollRow`).
defineProps<{ tree: Branch; current: string; gen?: Generation | null }>()
</script>

<template>
  <ScrollRow class="evolution-tree" step-by=".chip">
    <EvolutionBranch :branch="tree" :current :gen />
  </ScrollRow>
</template>
