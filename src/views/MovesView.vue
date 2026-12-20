<script setup lang="ts">
import { computed, shallowRef, watchEffect } from 'vue'
import { useRouter } from 'vue-router'
import { availableIds } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { formatTermFilters, parseTermFilters, type TermFilters, type TermKind } from '@/lib/searchTerms'
import { locale, t, typeName } from '@/i18n'
import MoveTable, { type ExtraMove } from '@/components/MoveTable.vue'
import { useActiveQuery } from '@/composables/useActiveQuery'
import type { Move } from '@/data/moves'
import { description } from '@/i18n/descriptions'
import {
  debutsIn,
  dexMove,
  dexName,
  generationParam,
  genMove,
  genText,
  inGeneration,
  isOutside,
  loadGenLearnsets,
  outsideIds,
  type DexId,
  type DexMove,
  outsideText,
} from '@/data/outside'
import GenTabs from '@/components/outside/GenTabs.vue'
import { genMoveTag } from '@/components/outside/genTags'
import { useGenTab } from '@/components/outside/useGenTab'

// Every move the regulation has, with its numbers and short description; in a generation's tab (`useGenTab`), the
// moves its games have instead, legal or not, each as that generation had it (`genMove`, its text there where it
// differs), given the table as rows of their own, leading to their pages in that generation.
// The home page's search links here with its query (`?q=`).
const route = useActiveQuery()
const { gen, ready } = useGenTab()
const ids = computed(() => (gen.value ? [] : availableIds('move')))
const q = computed(() => (typeof route.value.q === 'string' ? route.value.q : undefined))
// The filters are kept in the URL (`?f=`, `?fm=`), so a move's page can link here with them. A link from before them
// (`?category=`, `?flag=`) is read as theirs.
const router = useRouter()
// By the Pokémon that learn them, Champions' alone: their learnsets there. By whom they hit, from Gen 3, which brought
// double battles. In a generation's tab, also the moves new in it (`debut`).
// By gimmick (Z-Moves, Max Moves) in the tabs that have them, Gens 7 and 8.
const kinds = computed((): TermKind[] =>
  !gen.value
    ? ['type', 'category', 'flag', 'reach', 'priority', 'pokemon']
    : gen.value >= 3
      ? [
          'type',
          'category',
          'flag',
          'reach',
          'priority',
          ...(gen.value === 7 || gen.value === 8 ? (['gimmick'] as const) : []),
          'debut',
        ]
      : ['type', 'category', 'flag', 'priority', 'debut'],
)
const list = (names: string[]) => new Intl.ListFormat(locale.value, { type: 'conjunction' }).format(names)
/** A battle gimmick's move: which, and how it's had (as its page says it). */
function gimmickOf(id: string, m: DexMove): ExtraMove['gimmick'] {
  const type = typeName(m.type)
  const name = dexName('move', id as DexId<'move'>)
  if (m.zCrystal) {
    const item = dexName('item', m.zCrystal)
    const tip = m.zFrom ? t('move.zFrom', { move: dexName('move', m.zFrom), item }) : t('move.zType', { type, item })
    return { kind: 'zmove', tip }
  }
  if (m.max) return { kind: 'maxmove', tip: t(m.category === 'status' ? 'move.maxStatus' : 'move.max', { type, name }) }
  if (m.gmax) {
    const pokemon = m.gmax.map((p) => dexName('pokemon', p))
    return {
      kind: 'gmaxmove',
      tip: t(pokemon.length > 1 ? 'move.gmaxTipMany' : 'move.gmaxTip', { pokemon: list(pokemon), type, name }),
    }
  }
  return undefined
}
// Their tags (Signature, Exclusive) in that generation, once its learnsets are in.
const genSets = shallowRef<{ gen: number; sets: Record<string, DexId<'move'>[]> } | null>(null)
watchEffect(async () => {
  const g = gen.value
  if (!g || !ready.value || genSets.value?.gen === g) return
  const sets = await loadGenLearnsets(g)
  if (gen.value === g) genSets.value = { gen: g, sets }
})
const extra = computed((): ExtraMove[] => {
  const g = gen.value
  if (!g || !ready.value) return []
  const sets = genSets.value?.gen === g ? genSets.value.sets : null
  return [...availableIds('move'), ...outsideIds('move')]
    .filter((id) => inGeneration('move', id, g))
    .map((id) => ({
      id,
      name: dexName('move', id),
      data: genMove(g, id) as Move,
      short:
        genText(g, 'move', id)?.short ??
        (isOutside('move', id) ? outsideText('move', id)?.short : description('move', id)?.short) ??
        '',
      tag: sets ? genMoveTag(g, sets, id) : undefined,
      debut: debutsIn('move', id, g),
      gimmick: isOutside('move', id) ? gimmickOf(id, dexMove(id)!) : undefined,
    }))
})
const filters = computed<TermFilters>({
  get: () => {
    const { f, category, flag } = route.value
    const old = [category && `category:${String(category)}`, flag && `flag:${String(flag)}`].filter(Boolean).join(',')
    return parseTermFilters(f ?? old, route.value.fm, kinds.value)
  },
  set: (f) =>
    void router.replace({ query: { ...route.value, category: undefined, flag: undefined, ...formatTermFilters(f) } }),
})
</script>

<template>
  <!-- The heading and the filters, and the table, in panels of their own on phones, one panel on wider screens. -->
  <div class="panels">
    <MoveTable
      :ids="ids"
      :extra
      descriptions
      panels
      :kinds
      :query="q"
      remember="moves"
      :gen="gen ? generationParam(gen) : undefined"
      v-model:filters="filters"
    >
      <GenTabs :gen :query="route" />
      <!-- Their usage rankings, as they link here: the regulation's, so in the Champions tab alone. -->
      <div class="title-row">
        <h1>{{ t('title.moves') }}</h1>
        <RouterLink v-if="!gen" :to="{ name: 'moveRankings' }" class="other-page">{{ t('lists.toMeta') }} ›</RouterLink>
      </div>
      <p v-if="gen" class="muted">
        {{ t('moves.introGen', { games: t(`gen.games.${gen}`), n: extra.length }) }}
      </p>
      <p v-else class="muted">{{ t('moves.intro', { reg: REGULATION, n: ids.length }) }}</p>
    </MoveTable>
  </div>
</template>
