<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { availableIds } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { formatTermFilters, parseTermFilters, type TermFilters, type TermKind } from '@/lib/searchTerms'
import { t } from '@/i18n'
import MoveTable, { type ExtraMove } from '@/components/MoveTable.vue'
import { useActiveQuery } from '@/composables/useActiveQuery'
import type { Move } from '@/data/moves'
import { dexMove, inGeneration, outsideIds, outsideName, outsideText } from '@/data/outside'
import GenTabs from '@/components/outside/GenTabs.vue'
import { useGenTab } from '@/components/outside/useGenTab'

// Every move the regulation has, with its numbers and short description; in a generation's tab (`useGenTab`), the
// moves its games have instead, legal or not, the ones the regulation doesn't have given the table as rows of their own.
// The home page's search links here with its query (`?q=`).
const route = useActiveQuery()
const { gen, ready } = useGenTab()
const ids = computed(() =>
  gen.value
    ? ready.value
      ? availableIds('move').filter((id) => inGeneration('move', id, gen.value!))
      : []
    : availableIds('move'),
)
const q = computed(() => (typeof route.value.q === 'string' ? route.value.q : undefined))
// The filters are kept in the URL (`?f=`, `?fm=`), so a move's page can link here with them. A link from before them
// (`?category=`, `?flag=`) is read as theirs.
const router = useRouter()
const kinds: TermKind[] = ['type', 'category', 'flag', 'reach', 'priority', 'pokemon']
const extra = computed((): ExtraMove[] =>
  gen.value && ready.value
    ? outsideIds('move')
        .filter((id) => inGeneration('move', id, gen.value!))
        .map((id) => ({
          id,
          name: outsideName('move', id),
          data: dexMove(id) as Move,
          short: outsideText('move', id)?.short ?? '',
        }))
    : [],
)
const filters = computed<TermFilters>({
  get: () => {
    const { f, category, flag } = route.value
    const old = [category && `category:${String(category)}`, flag && `flag:${String(flag)}`].filter(Boolean).join(',')
    return parseTermFilters(f ?? old, route.value.fm, kinds)
  },
  set: (f) =>
    void router.replace({ query: { ...route.value, category: undefined, flag: undefined, ...formatTermFilters(f) } }),
})
</script>

<template>
  <!-- The heading and the filters, and the table, in panels of their own on phones, one panel on wider screens. -->
  <div class="panels">
    <MoveTable :ids="ids" :extra descriptions panels :kinds :query="q" remember="moves" v-model:filters="filters">
      <GenTabs :gen :query="route" />
      <!-- Their usage rankings, as they link here: the regulation's, so in the Champions tab alone. -->
      <div class="title-row">
        <h1>{{ t('title.moves') }}</h1>
        <RouterLink v-if="!gen" :to="{ name: 'moveRankings' }" class="other-page">{{ t('lists.toMeta') }} ›</RouterLink>
      </div>
      <p v-if="gen" class="muted">
        {{ t('moves.introGen', { games: t(`gen.games.${gen}`), n: ids.length + extra.length }) }}
      </p>
      <p v-else class="muted">{{ t('moves.intro', { reg: REGULATION, n: ids.length }) }}</p>
    </MoveTable>
  </div>
</template>
