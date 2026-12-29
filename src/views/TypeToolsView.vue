<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import '@/styles/look.css'
import FolderTabs from '@/components/FolderTabs.vue'
import TypeMatchupsView from '@/views/TypeMatchupsView.vue'
import TypeChartView from '@/views/TypeChartView.vue'

// The type matchups and the type chart, one page: its title, then a tab each, folder tabs on a rule across the page
// (as the damage calculator's), each tab a child route, a page of its own (`/tools/types/matchups`,
// `/tools/types/chart`) with its own title for search, the types picked (`atk`, `def`) carried from one to the other. The tab drawn here, not by a nested `RouterView`, which would empty as the page slides
// away to another (its route then has no child): kept as it was while the route is another page's.
type Tab = 'matchups' | 'chart'
const route = useRoute()
const router = useRouter()
const tab = shallowRef<Tab>('matchups')
watch(
  () => route.name,
  (name) => {
    if (name === 'chart' || name === 'matchups') tab.value = name
  },
  { immediate: true },
)
const picks = computed(() => {
  const { atk, def, meta } = route.query
  return { atk, def, meta }
})
const tabs = computed(() => [
  {
    value: 'matchups' as const,
    label: t('nav.matchups'),
    href: router.resolve({ name: 'matchups', query: picks.value }).href,
  },
  {
    value: 'chart' as const,
    label: t('title.chart'),
    href: router.resolve({ name: 'chart', query: picks.value }).href,
  },
])
const toTab = (to: Tab) => {
  if (to !== tab.value) void router.push({ name: to, query: picks.value })
}
</script>

<template>
  <div class="look">
    <h1 class="types-title">{{ t('title.matchups') }}</h1>
    <div class="types-tabs page-tabs">
      <FolderTabs :model-value="tab" :label="t('title.matchups')" :options="tabs" @update:model-value="toTab" />
    </div>
    <TypeMatchupsView v-if="tab === 'matchups'" />
    <TypeChartView v-else />
  </div>
</template>

<style scoped>
.types-title {
  margin: 4px 0 8px;
}
.types-tabs {
  margin-bottom: 12px;
}
</style>
