<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from '@lucide/vue'
import { t } from '@/i18n'
import { AREAS, type AreaId } from '@/lib/areas'
import { searchFocus } from '@/composables/useSearch'
import { AREA_ICONS } from '@/components/areaIcons'
import NavDrawer from '@/components/NavDrawer.vue'

// Narrower screens' navigation, at the screen's foot under the thumb: the areas, each opening its pages in the drawer
// over the page (with the theme, settings and account at its side), and in the middle the search.
const route = useRoute()
const drawer = useTemplateRef<{ show: (area: AreaId) => void }>('drawer')
const before = computed(() => AREAS.slice(0, 2))
const after = computed(() => AREAS.slice(2))
</script>

<template>
  <nav class="tabs" :aria-label="t('nav.areas')">
    <button
      v-for="a in before"
      :key="a.id"
      type="button"
      class="tab"
      :class="{ on: route.meta.area === a.id }"
      aria-haspopup="dialog"
      @click="drawer?.show(a.id)"
    >
      <component :is="AREA_ICONS[a.id]" :size="22" aria-hidden="true" />{{ t(a.label) }}
    </button>
    <RouterLink to="/" class="tab" :class="{ on: route.name === 'home' }" @click="searchFocus = true">
      <Search :size="22" aria-hidden="true" />{{ t('nav.search') }}
    </RouterLink>
    <button
      v-for="a in after"
      :key="a.id"
      type="button"
      class="tab"
      :class="{ on: route.meta.area === a.id }"
      aria-haspopup="dialog"
      @click="drawer?.show(a.id)"
    >
      <component :is="AREA_ICONS[a.id]" :size="22" aria-hidden="true" />{{ t(a.label) }}
    </button>
    <NavDrawer ref="drawer" no-toggle />
  </nav>
</template>

<style scoped>
.tabs {
  position: fixed;
  inset: auto 0 0;
  z-index: 80;
  display: flex;
  height: var(--tabs-room);
  margin: 0;
  padding-bottom: env(safe-area-inset-bottom, 0px);
  background: var(--rail);
  border: 0;
}
:root:root:root .tabs {
  border: 0;
}
.tab {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  padding: 0;
  font: inherit;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.tab:hover {
  text-decoration: none;
}
.tab.on {
  font-weight: 700;
  background: var(--panel);
}
</style>
