<script setup lang="ts">
import Marked from '@/components/Marked'
import { computed, ref, shallowRef, useId } from 'vue'
import { useRoute } from 'vue-router'
import { abilityTag } from '@/data/abilities'
import { ability, availableIds, type AbilityId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { REGULATION } from '@/data/format'
import { locale, t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { fold, marksKey, split } from '@/lib/search'
import { passesGroups } from '@/lib/filterGroups'
import type { Term, TermFilters, TermKind } from '@/lib/searchTerms'
import { useGradualRows } from '@/composables/useGradualRows'
import { useUrlFilters } from '@/composables/useUrlFilters'
import AppLink from '@/components/AppLink'
import DexText from '@/components/DexText'
import FilterSearch from '@/components/FilterSearch.vue'
import RareTag, { rareTagTip } from '@/components/RareTag'
import LegalityTag from '@/components/LegalityTag.vue'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { outsideIds, outsideName, outsideText } from '@/data/outside'
import OutsideSwitch from '@/components/outside/OutsideSwitch.vue'
import { useOutsideSwitch } from '@/components/outside/useOutsideSwitch'

// Every ability the regulation has, by name in the reader's language, with its tag when few have it (`RareTag`) and
// its short description; with the switch on (`useOutsideSwitch`), the ones it doesn't have too, among them, tagged,
// with Showdown's.
const { on: showOutside, ready } = useOutsideSwitch(useActiveQuery())
const abilities = computed(() =>
  [
    ...availableIds('ability').map((id) => ({
      id,
      name: refName(ability(id)),
      text: description('ability', id)?.short ?? '',
      tag: abilityTag(id),
      outside: false,
    })),
    ...(ready.value
      ? outsideIds('ability').map((id) => ({
          id: id as string as AbilityId,
          name: outsideName('ability', id),
          text: outsideText('ability', id)?.short ?? '',
          tag: undefined,
          outside: true,
        }))
      : []),
  ].sort((a, b) => a.name.localeCompare(b.name, locale.value)),
)

// The search (`FilterSearch`): its text finds abilities by name (the home page's search links here with it, `?q=`),
// and the Pokémon to filter them by, those it can have (`?f=`, `?fm=`).
const initial = useRoute().query.q
const query = ref(typeof initial === 'string' ? initial : '')
const KINDS = ['pokemon'] as const
const kinds = computed((): TermKind[] => (showOutside.value ? [...KINDS, 'legality'] : [...KINDS]))
const filters = useUrlFilters(() => kinds.value)
const preview = shallowRef<TermFilters | null>(null)
type Row = (typeof abilities.value)[number]
const matches = (a: Row, f: Term) =>
  f.kind === 'legality'
    ? (f.id === 'notLegal') === a.outside
    : f.kind === 'pokemon' && POKEMON[f.id].abilities.includes(a.id)
const passes = (a: Row, f: TermFilters) => passesGroups(f, (x) => matches(a, x))
const count = (f: TermFilters) => abilities.value.filter((a) => passes(a, f)).length
const named = computed(() => {
  const q = fold(query.value.trim())
  return q ? abilities.value.filter((a) => split(a.name, q) && passes(a, filters.value)).length : 0
})
const shown = computed(() => {
  const q = preview.value ? '' : fold(query.value.trim())
  return abilities.value.flatMap((a) => {
    if (!passes(a, preview.value ?? filters.value)) return []
    const parts = q ? split(a.name, q) : null
    return !q || parts ? [{ ...a, parts }] : []
  })
})
const drawn = useGradualRows(shown)

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <!-- The heading and the search, and the list, in panels of their own on phones, one panel on wider screens. -->
  <div class="panels">
    <div class="panel">
      <!-- Their usage rankings, as they link here. -->
      <div class="title-row">
        <h1>{{ t('title.abilities') }}</h1>
        <RouterLink :to="{ name: 'abilityRankings' }" class="other-page">{{ t('lists.toMeta') }} ›</RouterLink>
      </div>
      <p class="muted">{{ t('abilities.intro', { reg: REGULATION }) }}</p>
      <FilterSearch
        :rows-at="termRows"
        v-model:text="query"
        v-model:filters="filters"
        v-model:preview="preview"
        class="list-search"
        :subject="t('filter.subject.abilities')"
        :name-count="named"
        :kinds
        :count
      >
        <template #end><OutsideSwitch v-model="showOutside" /></template>
      </FilterSearch>
    </div>
    <div class="panel" :class="{ previewing: preview }">
      <div :id="termRows" class="term-rows bleed"></div>
      <!-- Hidden while it's empty, not taken out: its rows' memo (`v-memo`) outlives it, and taken out and put back, they'd be drawn from rows already gone. -->
      <dl v-show="shown.length" class="entries">
        <!-- Each entry drawn again only when what it shows changes, not with every change to the page (the search's text,
             its options, the count it shows). -->
        <div
          v-for="a in drawn"
          :key="a.id"
          class="entry"
          :class="{ outside: a.outside }"
          v-memo="[a.id, a.name, a.text, marksKey(a.parts), a.outside]"
        >
          <dt>
            <AppLink :to="{ name: 'ability', params: { id: a.id } }">
              <Marked v-if="a.parts" :p="a.parts" />
              <template v-else>{{ a.name }}</template>
            </AppLink>
            <RareTag v-if="a.tag" v-tip:group="rareTagTip(a.tag)" class="tag" :tag="a.tag" />
            <LegalityTag v-if="a.outside" class="tag" />
          </dt>
          <dd class="muted">
            <template v-if="a.outside">{{ a.text }}</template>
            <DexText v-else :text="a.text" />
          </dd>
        </div>
      </dl>
      <p v-if="!shown.length" class="muted">{{ t('abilities.none') }}</p>
    </div>
  </div>
</template>

<style scoped>
.list-search {
  margin-bottom: 12px;
}
.previewing .entries {
  opacity: 0.75;
}
.entries {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 6px 16px;
  margin: 0;
}
/* Each entry its name and what it does, laid out by the list's grid. */
.entry {
  display: contents;
}
.entries dt {
  font-weight: bold;
}
.entries dd {
  margin: 0;
}
.tag {
  margin-left: 6px;
}
/* One the regulation doesn't have: muted, as the news' gone entries. */
.entry.outside > * {
  opacity: 0.7;
}
/* One column on phones: the name above its description. */
@media (max-width: 560px) {
  .entries {
    grid-template-columns: 1fr;
    gap: 2px;
  }
  .entries dd {
    margin-bottom: 8px;
  }
}
</style>
