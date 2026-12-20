<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { areaOf, sectionOf } from '@/lib/areas'

// The header's second row: the current area's sections, the one the page is in underlined; a section whose pages have
// no tabs linking them (`apart`: the tiers) a link per page in its place. It scrolls sideways when they don't fit.
const route = useRoute()
const area = computed(() => areaOf(route.meta.area))

// The dex's lists keep the generation they're shown for (`/dex/gen5/pokemon` → `/dex/gen5/moves`): their routes'
// optional `gen` segment, carried from one to another. The abilities have none before Gen 3, so from Gen 1's or 2's
// they open on the regulation's.
const GEN_LISTS = new Set(['pokedex', 'moves', 'abilities', 'items'])
function paramsOf(s: { route: string; params?: Record<string, string> }) {
  const gen = route.params.gen
  if (s.params || typeof gen !== 'string' || !gen || !GEN_LISTS.has(s.route)) return s.params
  return s.route === 'abilities' && ['gen1', 'gen2'].includes(gen) ? undefined : { gen }
}
</script>

<template>
  <nav v-if="area" class="area-nav font-display" :aria-label="t('nav.sections')">
    <template v-for="s in area.sections" :key="s.key">
      <template v-if="s.apart">
        <RouterLink
          v-for="sub in s.subs"
          :key="sub.route"
          :to="{ name: sub.route }"
          :class="{ active: route.name === sub.route }"
        >
          {{ t(sub.title ?? sub.label) }}
        </RouterLink>
      </template>
      <RouterLink
        v-else
        :to="{ name: s.route, params: paramsOf(s) }"
        :class="{ active: sectionOf(route) === s.key, soon: s.soon }"
      >
        {{ t(s.label) }}
      </RouterLink>
    </template>
  </nav>
</template>

<style scoped>
.area-nav {
  display: flex;
  gap: 4px;
  overflow-x: auto;
  scrollbar-width: none;
  font-size: 0.9em;
}
.area-nav a {
  flex: none;
  padding: 6px 8px 4px;
  color: var(--muted);
  white-space: nowrap;
  border-bottom: 3px solid transparent;
}
.area-nav a:hover {
  color: var(--text);
  text-decoration: none;
}
.area-nav a.active {
  color: var(--text);
  border-bottom-color: var(--accent);
}
/* Not built yet: fainter. */
.area-nav a.soon:not(.active) {
  opacity: 0.7;
}
</style>
