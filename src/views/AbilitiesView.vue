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
import { useActiveQuery } from '@/composables/useActiveQuery'
import {
  debutsIn,
  generationParam,
  genPokemon,
  genText,
  inGeneration,
  outsideIds,
  outsideName,
  outsideText,
} from '@/data/outside'
import GenTabs from '@/components/outside/GenTabs.vue'
import { genAbilityTag, type DexTag } from '@/components/outside/genTags'
import { useGenTab } from '@/components/outside/useGenTab'
import { provideGenTerms } from '@/components/outside/termScope'

// Every ability the regulation has, by name in the reader's language, with its tag when few have it (`RareTag`) and
// its short description; in a generation's tab (`useGenTab`), the ones its games have instead, legal or not, the ones
// the regulation doesn't have with Showdown's text, each with that generation's where it differs, leading to its page
// in that generation.
const route = useActiveQuery()
const { gen, ready } = useGenTab()
const inTab = (id: string) => !gen.value || (ready.value && inGeneration('ability', id, gen.value))
/** Its tag (Signature, Exclusive), as `RareTag` draws it: the regulation's, or in the tab's generation. */
const tagOf = (id: string): DexTag | undefined => {
  if (gen.value) return genAbilityTag(gen.value, id as AbilityId)
  const tag = abilityTag(id as AbilityId)
  return tag && { tag, tip: rareTagTip(tag) }
}
const abilities = computed(() =>
  [
    ...availableIds('ability')
      .filter(inTab)
      .map((id) => ({
        id,
        name: refName(ability(id)),
        text: (gen.value && genText(gen.value, 'ability', id)?.short) || (description('ability', id)?.short ?? ''),
        tag: tagOf(id),
        // Showdown's text, as it is, rather than ours.
        plain: !!gen.value && !!genText(gen.value, 'ability', id),
      })),
    ...(gen.value
      ? outsideIds('ability')
          .filter(inTab)
          .map((id) => ({
            id: id as string as AbilityId,
            name: outsideName('ability', id),
            text: genText(gen.value!, 'ability', id)?.short ?? outsideText('ability', id)?.short ?? '',
            tag: tagOf(id),
            plain: true,
          }))
      : []),
  ].sort((a, b) => a.name.localeCompare(b.name, locale.value)),
)

// The search (`FilterSearch`): its text finds abilities by name (the home page's search links here with it, `?q=`),
// and the Pokémon to filter them by, those it can have (`?f=`, `?fm=`).
const initial = useRoute().query.q
const query = ref(typeof initial === 'string' ? initial : '')
// In a generation's tab, also the abilities new in it (`debut`).
const kinds = computed((): TermKind[] => (gen.value ? ['pokemon', 'debut'] : ['pokemon']))
// In a generation's tab, its search's and filters' Pokémon are its games', legal or not.
const termScope = provideGenTerms(gen)
const filters = useUrlFilters(
  () => kinds.value,
  false,
  () => termScope.value,
)
const preview = shallowRef<TermFilters | null>(null)
type Row = (typeof abilities.value)[number]
const matches = (a: Row, f: Term) =>
  f.kind === 'debut'
    ? !!gen.value && debutsIn('ability', a.id, gen.value)
    : f.kind === 'pokemon' &&
      (gen.value ? (genPokemon(gen.value, f.id)?.abilities ?? []) : POKEMON[f.id].abilities).includes(a.id)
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
/** A row's link: its page in the tab's generation, if any. */
const linkParams = (id: string): Record<string, string> =>
  gen.value ? { gen: generationParam(gen.value), id } : { id }

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()
</script>

<template>
  <!-- The heading and the search, and the list, in panels of their own on phones, one panel on wider screens. -->
  <div class="panels">
    <div class="panel">
      <GenTabs :gen :query="route" :from="3" />
      <!-- Their usage rankings, as they link here: the regulation's, so in the Champions tab alone. -->
      <div class="title-row">
        <h1>{{ t('title.abilities') }}</h1>
        <RouterLink v-if="!gen" :to="{ name: 'abilityRankings' }" class="other-page"
          >{{ t('lists.toMeta') }} ›</RouterLink
        >
      </div>
      <p v-if="gen" class="muted">
        {{ t('abilities.introGen', { games: t(`gen.games.${gen}`), n: abilities.length }) }}
      </p>
      <p v-else class="muted">{{ t('abilities.intro', { reg: REGULATION, n: abilities.length }) }}</p>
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
      />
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
          v-memo="[a.id, a.name, a.text, marksKey(a.parts), a.plain, gen]"
        >
          <dt>
            <AppLink :to="{ name: 'ability', params: linkParams(a.id) }">
              <Marked v-if="a.parts" :p="a.parts" />
              <template v-else>{{ a.name }}</template>
            </AppLink>
            <RareTag
              v-if="a.tag"
              v-tip:group="a.tag.tip"
              class="tag"
              :tag="a.tag.tag"
              :icon="a.tag.icon"
              :tip="a.tag.tip"
            />
          </dt>
          <dd class="muted">
            <template v-if="a.plain">{{ a.text }}</template>
            <DexText v-else :text="a.text" />
          </dd>
        </div>
      </dl>
      <p v-if="!shown.length && (!gen || ready)" class="muted">{{ t('abilities.none') }}</p>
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
