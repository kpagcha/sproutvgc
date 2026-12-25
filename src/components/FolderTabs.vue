<script setup lang="ts" generic="T extends string">
import { computed } from 'vue'

// Views of what's under them, as folder tabs on the page standing on the next panel's top edge: the one shown in
// `--tab-bg` (the panel's color unless the page says otherwise), outlined as panels are, covering the panel's border
// under it so the two are one shape; the others plain text on the page. A choice of one, as radio buttons are. On
// phones, they share the width. One `apart` stands at the far end, outlined dashed while not shown: a view of a
// different kind from the rest (the whole of what the others split). A `tip` says more of one on hover. Tabs that are pages of their own (an `href` each)
// are links: a plain click picks it as a button does (the page carrying what it carries), any other (a new tab, a
// copied link) is the link's own; the one shown marked as the current page rather than checked.
const props = defineProps<{
  label: string
  options: readonly { value: T; label: string; apart?: boolean; href?: string; tip?: string }[]
}>()
const model = defineModel<T>({ required: true })
/** A tab's tip only where there's hover: a tap picks it. */
const canHover = window.matchMedia('(hover: hover)').matches
const links = computed(() => props.options.some((o) => o.href))
function follow(e: MouseEvent, value: T) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  model.value = value
}
</script>

<template>
  <nav v-if="links" class="folder-tabs" :aria-label="label">
    <a
      v-for="o in options"
      :key="o.value"
      :href="o.href"
      class="tab"
      :class="{ on: model === o.value, apart: o.apart }"
      :aria-current="model === o.value ? 'page' : undefined"
      @click="follow($event, o.value)"
    >
      {{ o.label }}
    </a>
  </nav>
  <div v-else class="folder-tabs" role="radiogroup" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      v-tip="canHover && o.tip"
      type="button"
      role="radio"
      class="tab"
      :class="{ on: model === o.value, apart: o.apart }"
      :aria-checked="model === o.value"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>

<style scoped>
.folder-tabs {
  display: flex;
  gap: 4px;
  padding-inline: 8px;
}
.tab {
  position: relative;
  z-index: 1;
  white-space: nowrap;
  margin-bottom: -2px;
  padding: 6px 14px 8px;
  font: inherit;
  font-weight: bold;
  color: var(--muted);
  text-decoration: none;
  background: none;
  border: 2px solid transparent;
  border-bottom: none;
  cursor: pointer;
}
.tab:hover {
  color: var(--text);
}
.tab.on {
  color: var(--text);
  background: var(--tab-bg, var(--panel));
  border-color: var(--ink);
}
.tab.apart {
  margin-left: auto;
}
/* Not shown: outlined dashed on its top and sides, its sides reaching down to the panel's edge. */
.tab.apart:not(.on) {
  border-color: var(--border-strong);
  border-style: dashed dashed none;
}
@media (max-width: 720px) {
  .tab {
    flex: 1;
    padding-inline: 8px;
    text-align: center;
  }
}
</style>
