<script setup lang="ts">
import { t } from '@/i18n'
import type { Crumb } from '@/lib/crumbs'

// The pages above this one (`crumbsOf`), each a link, in one chip on the back row: the way back, and what the page is
// part of. The page itself isn't among them. The last one is cut short when they don't fit.
defineProps<{ crumbs: Crumb[] }>()
</script>

<template>
  <nav class="crumbs font-display" :aria-label="t('nav.breadcrumbs')">
    <ol>
      <li v-for="(c, i) in crumbs" :key="i">
        <span v-if="i" class="sep" aria-hidden="true">›</span>
        <RouterLink :to="c.to">{{ c.label }}</RouterLink>
      </li>
    </ol>
  </nav>
</template>

<style scoped>
.crumbs {
  display: flex;
  min-width: 0;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--panel);
  box-shadow: var(--shadow);
  color: var(--muted);
}
ol {
  display: flex;
  min-width: 0;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  flex: none;
  align-items: center;
}
li:last-child {
  flex: 0 1 auto;
  min-width: 0;
}
a {
  display: flow-root;
  align-content: center;
  align-self: stretch;
  padding: 3px 10px;
  overflow: hidden;
  color: inherit;
  text-overflow: ellipsis;
  white-space: nowrap;
}
a:hover {
  background: var(--panel-alt);
  color: var(--text);
  text-decoration: none;
}
/* Inside the chip, which would cut the ring of a focused one. */
a:focus-visible {
  outline-offset: -2px;
}
</style>
