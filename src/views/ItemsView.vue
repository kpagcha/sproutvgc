<script setup lang="ts">
import { computed, ref, shallowRef, useId } from 'vue'
import { useRoute } from 'vue-router'
import { availableIds, item, type ItemId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { ITEM_KINDS, ITEMS } from '@/data/items'
import { locale, t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { fold, split } from '@/lib/search'
import { passesGroups } from '@/lib/filterGroups'
import type { TermFilters, TermKind } from '@/lib/searchTerms'
import { useUrlFilters } from '@/composables/useUrlFilters'
import ItemList, { type ExtraItem } from '@/components/ItemList.vue'
import SectionNav from '@/components/SectionNav.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import type { ItemCategory } from '@/data/itemCategories'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { cellStyle } from '@/lib/sprites'
import {
  debutsIn,
  dexItem,
  generationParam,
  genText,
  inGeneration,
  outsideIds,
  outsideName,
  outsideText,
  OUTSIDE_SHEETS,
} from '@/data/outside'
import GenTabs from '@/components/outside/GenTabs.vue'
import { useGenTab } from '@/components/outside/useGenTab'

// Every item the regulation has, by kind (held items, berries, Mega Stones; in other generations Z-Crystals, evolution
// items, fossils, Poké Balls, TRs and others too), with its short description (`ItemList`), a row of links to the kinds
// stuck to the top while there's more than one;
// in a generation's tab (`useGenTab`), the ones its games have instead, legal or not, the ones the regulation doesn't
// have with Showdown's text, each with that generation's where it differs, leading to its page in that generation.
const route = useActiveQuery()
const { gen, ready } = useGenTab()
const inTab = (id: string) => !gen.value || (ready.value && inGeneration('item', id, gen.value))
const items = computed(() =>
  [
    ...availableIds('item')
      .filter(inTab)
      .map((id) => ({
        id,
        name: refName(item(id)),
        kind: ITEMS[id].kind,
        category: ITEMS[id].category as ItemCategory | undefined,
        outside: false,
        extra: undefined as ExtraItem | undefined,
        text: gen.value ? genText(gen.value, 'item', id)?.short : undefined,
      })),
    ...(gen.value
      ? outsideIds('item')
          .filter(inTab)
          .map((oid) => {
            const data = dexItem(oid)!
            const name = outsideName('item', oid)
            return {
              id: oid as string as ItemId,
              name,
              kind: data.kind,
              category: data.category,
              outside: true,
              extra: {
                name,
                text: outsideText('item', oid)?.short ?? '',
                icon: cellStyle('items', data.icon, 1, OUTSIDE_SHEETS.item),
              },
              text: genText(gen.value!, 'item', oid)?.short,
            }
          })
      : []),
  ].sort((a, b) => a.name.localeCompare(b.name, locale.value)),
)

// The search (`FilterSearch`): its text finds items by name (the home page's search links here with it, `?q=`), and
// what they're for to filter them by (`?f=`, `?fm=`).
const initial = useRoute().query.q
const query = ref(typeof initial === 'string' ? initial : '')
// In a generation's tab, also the items new in it (`debut`).
const kinds = computed((): TermKind[] => (gen.value ? ['itemCategory', 'debut'] : ['itemCategory']))
const filters = useUrlFilters(() => kinds.value)
const preview = shallowRef<TermFilters | null>(null)
type Row = (typeof items.value)[number]
const passes = (it: Row, f: TermFilters) =>
  passesGroups(f, (x) =>
    x.kind === 'debut'
      ? !!gen.value && debutsIn('item', it.id, gen.value)
      : x.kind === 'itemCategory' && it.category === x.id,
  )
const count = (f: TermFilters) => items.value.filter((it) => passes(it, f)).length
const named = computed(() => {
  const q = fold(query.value.trim())
  return q ? items.value.filter((it) => split(it.name, q) && passes(it, filters.value)).length : 0
})
const groups = computed(() => {
  const q = preview.value ? '' : fold(query.value.trim())
  const shown = items.value.flatMap((it) => {
    if (!passes(it, preview.value ?? filters.value)) return []
    const parts = q ? split(it.name, q) : null
    return !q || parts ? [{ ...it, parts }] : []
  })
  return ITEM_KINDS.map((kind) => ({ kind, items: shown.filter((it) => it.kind === kind) })).filter(
    (g) => g.items.length,
  )
})

const sections = computed(() =>
  groups.value.length > 1 ? groups.value.map((g) => ({ id: `items-${g.kind}`, label: t(`items.kind.${g.kind}`) })) : [],
)

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <!-- Its kinds, a row of links stuck to the top, the one being read marked. -->
  <SectionNav v-if="sections.length" :sections />
  <!-- The heading and the search, and the list, in panels of their own on phones, one panel on wider screens. -->
  <div class="panels">
    <div class="panel">
      <GenTabs :gen :query="route" />
      <!-- Their usage rankings, as they link here: the regulation's, so in the Champions tab alone. -->
      <div class="title-row">
        <h1>{{ t('title.items') }}</h1>
        <RouterLink v-if="!gen" :to="{ name: 'itemRankings' }" class="other-page">{{ t('lists.toMeta') }} ›</RouterLink>
      </div>
      <p v-if="gen" class="muted">{{ t('items.introGen', { games: t(`gen.games.${gen}`), n: items.length }) }}</p>
      <p v-else class="muted">{{ t('items.intro', { reg: REGULATION, n: items.length }) }}</p>
      <FilterSearch
        :rows-at="termRows"
        v-model:text="query"
        v-model:filters="filters"
        v-model:preview="preview"
        class="list-search"
        :subject="t('filter.subject.items')"
        :name-count="named"
        :kinds
        :count
      />
    </div>
    <div class="panel" :class="{ previewing: preview }">
      <div :id="termRows" class="term-rows bleed"></div>
      <section v-for="g in groups" :id="`items-${g.kind}`" :key="g.kind">
        <h2>{{ t(`items.kind.${g.kind}`) }}</h2>
        <ItemList :items="g.items" :gen="gen ? generationParam(gen) : undefined" />
      </section>
      <p v-if="!groups.length && (!gen || ready)" class="muted">{{ t('items.none') }}</p>
    </div>
  </div>
</template>

<style scoped>
.list-search {
  margin-bottom: 12px;
}
/* Room above a kind scrolled to for the row of links stuck to the top. */
section {
  scroll-margin-top: 48px;
}
.previewing section {
  opacity: 0.75;
}
section + section {
  margin-top: 16px;
}
</style>
