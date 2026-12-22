<script setup lang="ts">
import { useTemplateRef, watchEffect } from 'vue'
import { useElementSize } from '@vueuse/core'
import SectionNav from '@/components/SectionNav.vue'

// The row of links to a rankings page's panels, stuck to the top; the rankings themselves are the navigation's to list
// (`SiteRail`, `SiteTabs`). Its height set on the page (`--stuck-h`), for its table's header to stick under it.
export type RankingList = 'pokemon' | 'moves' | 'items' | 'abilities'

defineProps<{ current: RankingList; sections?: readonly { id: string; label: string }[] }>()

const nav = useTemplateRef<{ $el: HTMLElement }>('nav')
const { height } = useElementSize(() => nav.value?.$el, undefined, { box: 'border-box' })
watchEffect(() => nav.value?.$el.parentElement?.style.setProperty('--stuck-h', `${height.value}px`))
</script>

<template>
  <SectionNav v-if="sections?.length" ref="nav" :sections />
</template>
