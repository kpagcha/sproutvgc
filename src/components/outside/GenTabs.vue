<script setup lang="ts">
import { computed } from 'vue'
import type { LocationQuery } from 'vue-router'
import { t } from '@/i18n'
import { GENERATIONS, generationParam, type Generation } from '@/data/outside'
import ScrollRow from '@/components/ScrollRow.vue'

// The dex lists' tabs, a page each (`useGenTab`): Champions, the regulation's entries, then each generation by number
// and its games, newest first, in one row that scrolls sideways when it doesn't fit. `from` leaves out the generations
// before it, which had none of the list's entries (abilities came in Gen 3). The query (the search, the filters) is
// kept. An entry's page has its own pages in a drop-down instead (`GenMenu`).
const props = defineProps<{ gen: Generation | null; query: LocationQuery; from?: Generation }>()
const tabs = computed(() => [
  { gen: null, label: t('dex.champions') },
  ...GENERATIONS.filter((g) => g >= (props.from ?? 1)).map((g) => ({ gen: g, label: t(`gen.games.${g}`) })),
])
const to = (g: Generation | null) => ({ params: { gen: g ? generationParam(g) : '' }, query: props.query })
</script>

<template>
  <nav class="gen-tabs" :aria-label="t('dex.games')">
    <ScrollRow>
      <RouterLink
        v-for="tab in tabs"
        :key="tab.gen ?? 0"
        :to="to(tab.gen)"
        class="tab tactile"
        :class="{ on: tab.gen === gen }"
        :aria-current="tab.gen === gen ? 'page' : undefined"
      >
        <b v-if="tab.gen" class="num">{{ tab.gen }}</b>
        <span>{{ tab.label }}</span>
      </RouterLink>
    </ScrollRow>
  </nav>
</template>

<style scoped>
/* A little smaller than the page's buttons, so the whole row fits a laptop's width, its tabs stretched to fill the row
   when there's room over (`ScrollRow` keeps its children at their own width: this wins over it). */
.gen-tabs {
  --gap: 5px;
  margin-bottom: 10px;
}
.gen-tabs .tab {
  flex: 1 0 auto;
  justify-content: center;
}
.tab {
  display: inline-flex;
  align-items: baseline;
  gap: 4px;
  padding: 1px 6px;
  font-size: 0.82em;
  color: var(--muted);
  text-decoration: none;
  white-space: nowrap;
  background: var(--panel-alt);
}
.tab:hover,
.tab.on {
  color: var(--text);
}
.tab b {
  color: var(--text);
}
/* The tab shown: filled with the selection color and shadowed as a button, so it stands out from the rest (over
   `.tactile`'s own wash); its text's weight as theirs, so the row doesn't shift as tabs change. */
.gen-tabs .tab.tactile.on {
  color: var(--text);
  background: var(--sel);
  box-shadow: var(--hard-sm);
}
</style>
