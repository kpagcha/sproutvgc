<script setup lang="ts">
import { t } from '@/i18n'
import type { Crumb } from '@/lib/crumbs'

// The pages above this one (`crumbsOf`), each a link, on the back row: the way back, and what the page is part of. The
// page itself isn't among them. Several are a trail of plain links, no box around them (in one, they read as a single
// button); one alone is a button. The last one is cut short when they don't fit.
defineProps<{ crumbs: Crumb[] }>()
</script>

<template>
  <nav class="crumbs font-display" :class="{ alone: crumbs.length === 1 }" :aria-label="t('nav.breadcrumbs')">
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
.sep {
  padding: 0 8px;
  color: var(--muted);
}
a {
  display: flow-root;
  align-content: center;
  align-self: stretch;
  padding: 4px 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Inside its box, which would cut the ring of a focused one. */
a:focus-visible {
  outline-offset: -2px;
}
.alone {
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--panel);
  box-shadow: var(--shadow);
}
.alone a {
  padding: 3px 10px;
  color: var(--muted);
}
.alone a:hover {
  background: var(--panel-alt);
  color: var(--text);
  text-decoration: none;
}
</style>
