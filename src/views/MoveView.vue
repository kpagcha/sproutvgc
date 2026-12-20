<script setup lang="ts">
import { computed, ref, shallowRef, useId, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { available, move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { isSpread, MOVES, moveTag } from '@/data/moves'
import { POKEMON, loadLearnsets } from '@/data/pokemon'
import { t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { noFilters } from '@/lib/filterGroups'
import { passes } from '@/lib/pokemonFilters'
import { fold, split } from '@/lib/search'
import type { TermFilters } from '@/lib/searchTerms'
import CategoryIcon from '@/components/CategoryIcon'
import EntryTitle from '@/components/EntryTitle.vue'
import RareTag, { rareTagTip } from '@/components/RareTag'
import DexText from '@/components/DexText'
import PokemonChips from '@/components/PokemonChips.vue'
import RefInteractions from '@/components/RefInteractions.vue'
import FilterSearch from '@/components/FilterSearch.vue'
import TypeIcon from '@/components/TypeIcon'
import {
  dexMove,
  dexPokemon,
  isOutside,
  loadOutsideLearnsets,
  outsideName,
  outsideText,
  type DexId,
  type OutsideId,
} from '@/data/outside'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import GenLinks from '@/components/outside/GenLinks.vue'
import ShowdownText from '@/components/outside/ShowdownText.vue'

// One move: its numbers, whom it hits, its description and flags, what it does to types beyond the chart, and the
// legal Pokémon that learn it.
const route = useRoute()
const id = computed(() => String(route.params.id) as MoveId)
const ref_ = computed(() => move(id.value))
const exists = computed(() => available(ref_.value))
const data = computed(() => MOVES[id.value])
const text = computed(() => description('move', id.value))
const tag = computed(() => moveTag(data.value))

const priority = computed(() => (data.value.priority > 0 ? `+${data.value.priority}` : String(data.value.priority)))

// The Pokémon that learn it, by species: formes a battle brings out (Megas) learn what their base forme does, and
// formes that only look different what their species does, so they'd only repeat it.
const learners = ref<PokemonId[]>([])
// Searched and filtered by type or ability, as the Pokémon list is (`FilterSearch`); cleared on another move's page.
const query = ref('')
const KINDS = ['type', 'ability'] as const
const filters = shallowRef<TermFilters>(noFilters())
const preview = shallowRef<TermFilters | null>(null)
const count = (f: TermFilters) => learners.value.filter((p) => passes(p, f, null)).length
const named = computed(() => {
  const q = fold(query.value.trim())
  return q ? learners.value.filter((p) => split(refName(pokemon(p)), q) && passes(p, filters.value, null)).length : 0
})
const shownLearners = computed(() => learners.value.filter((p) => passes(p, preview.value ?? filters.value, null)))
watchEffect(async () => {
  const current = id.value
  const sets = await loadLearnsets()
  if (id.value !== current) return
  query.value = ''
  filters.value = noFilters()
  learners.value = (Object.keys(sets) as PokemonId[]).filter(
    (p) => !POKEMON[p].battleOnly && !POKEMON[p].cosmetic && sets[p].includes(current),
  )
})

// The spot in the list for its search's options, as its first rows (`FilterSearch`'s `rowsAt`).
const termRows = useId()

// A Not legal move's page (`src/data/outside.ts`, loaded by the router before the page opens): the same from its own
// records, Showdown's text, and the Pokémon that learn it, all Not legal ones (Champions' learnsets of the legal ones
// have none of the Not legal moves). No meta page, interactions, favorite star or visit among the recently viewed.
const oid = computed(() => id.value as string as OutsideId<'move'>)
const odata = computed(() => (!exists.value && isOutside('move', id.value) ? dexMove(oid.value)! : null))
const otext = computed(() => outsideText('move', oid.value))
const oPriority = computed(() => (odata.value && odata.value.priority > 0 ? '+' : '') + (odata.value?.priority ?? 0))
const oLearners = ref<DexId<'pokemon'>[]>([])
watchEffect(async () => {
  if (!odata.value) return
  const current = id.value
  const sets = await loadOutsideLearnsets()
  if (id.value !== current) return
  oLearners.value = (Object.keys(sets) as DexId<'pokemon'>[]).filter((p) => {
    const mon = dexPokemon(p)
    return mon && !mon.battleOnly && !mon.cosmetic && sets[p]!.includes(current)
  })
})
</script>

<template>
  <div class="panel">
    <template v-if="exists">
      <!-- Its meta page. -->
      <div class="title-row">
        <EntryTitle :to="ref_" />
        <RouterLink :to="{ name: 'metaMove', params: { id } }" class="other-page">{{ t('pokemon.meta') }} ›</RouterLink>
      </div>
      <div class="badges">
        <RouterLink :to="{ name: 'types', params: { type: data.type } }"
          ><TypeIcon :type="data.type" :scale="2"
        /></RouterLink>
        <RouterLink :to="{ name: 'moves', query: { f: `category:${data.category}` } }"
          ><CategoryIcon :category="data.category" :scale="2"
        /></RouterLink>
        <RouterLink v-if="tag?.of" v-tip="rareTagTip(tag)" :to="{ name: 'pokemon', params: { id: tag.of } }" class="tag"
          ><RareTag :tag
        /></RouterLink>
        <RareTag v-else-if="tag" v-tip="rareTagTip(tag)" class="tag" :tag />
      </div>
      <GenLinks kind="move" :id class="gens" />
      <dl class="numbers">
        <div>
          <dt class="muted">{{ t('move.power') }}</dt>
          <dd class="num">{{ data.power || '—' }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.accuracy') }}</dt>
          <dd class="num">{{ data.accuracy === true ? '—' : `${data.accuracy}%` }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.pp') }}</dt>
          <dd class="num">{{ data.pp }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.priority') }}</dt>
          <dd class="num">{{ priority }}</dd>
        </div>
        <div class="target">
          <dt class="muted">{{ t('move.target') }}</dt>
          <dd>{{ t(`move.target.${data.target}`) }}</dd>
        </div>
      </dl>
      <p v-if="text"><DexText :text="text.long ?? text.short" /></p>
      <p v-if="isSpread(data)" class="muted">{{ t('move.spread') }}</p>
      <ul v-if="data.flags.length" class="flags">
        <li v-for="f in data.flags" :key="f" v-tip="t(`move.flagTip.${f}`)">
          <RouterLink :to="{ name: 'moves', query: { f: `flag:${f}` } }">{{ t(`move.flag.${f}`) }}</RouterLink>
        </li>
      </ul>

      <RefInteractions :to="ref_" />

      <section v-if="learners.length">
        <h2>{{ t('move.pokemon', { n: learners.length }) }}</h2>
        <FilterSearch
          :rows-at="termRows"
          v-model:text="query"
          v-model:filters="filters"
          v-model:preview="preview"
          class="list-search"
          :subject="t('filter.subject.pokemon')"
          :name-count="named"
          :kinds="KINDS"
          :count
        />
        <div :id="termRows" class="term-rows"></div>
        <PokemonChips :ids="shownLearners" :query="preview ? '' : query" :class="{ previewing: preview }" />
      </section>
    </template>
    <template v-else-if="odata">
      <OutsideTitle :name="outsideName('move', oid)" />
      <div class="badges">
        <RouterLink :to="{ name: 'types', params: { type: odata.type } }"
          ><TypeIcon :type="odata.type" :scale="2"
        /></RouterLink>
        <CategoryIcon :category="odata.category" :scale="2" />
      </div>
      <GenLinks kind="move" :id class="gens" />
      <dl class="numbers">
        <div>
          <dt class="muted">{{ t('move.power') }}</dt>
          <dd class="num">{{ odata.power || '—' }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.accuracy') }}</dt>
          <dd class="num">{{ odata.accuracy === true ? '—' : `${odata.accuracy}%` }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.pp') }}</dt>
          <dd class="num">{{ odata.pp }}</dd>
        </div>
        <div>
          <dt class="muted">{{ t('move.priority') }}</dt>
          <dd class="num">{{ oPriority }}</dd>
        </div>
        <div class="target">
          <dt class="muted">{{ t('move.target') }}</dt>
          <dd>{{ t(`move.target.${odata.target}`) }}</dd>
        </div>
      </dl>
      <ShowdownText v-if="otext" :text="otext.long" />
      <p v-if="isSpread(odata)" class="muted">{{ t('move.spread') }}</p>
      <ul v-if="odata.flags.length" class="flags">
        <li v-for="f in odata.flags" :key="f" v-tip="t(`move.flagTip.${f}`)">
          <span>{{ t(`move.flag.${f}`) }}</span>
        </li>
      </ul>
      <section v-if="oLearners.length">
        <h2>{{ t('move.outsidePokemon', { n: oLearners.length }) }}</h2>
        <OutsideChips :ids="oLearners" />
      </section>
    </template>
    <p v-else>{{ t('move.notFound', { id, reg: REGULATION }) }}</p>
  </div>
</template>

<style scoped>
.list-search {
  margin-bottom: 12px;
}
.previewing {
  opacity: 0.75;
}
.badges {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}
.gens {
  margin: -4px 0 12px;
}
/* How few learn it: its tag, a size up with the badges. */
.tag {
  font-size: 1.15em;
}
.numbers {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 24px;
  margin: 0 0 12px;
}
.numbers dd {
  margin: 0;
  font-weight: bold;
}
.flags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.flags a {
  display: block;
  padding: 1px 6px;
  color: inherit;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.flags span {
  display: block;
  padding: 1px 6px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
}
.flags a:hover {
  border-color: var(--accent);
  text-decoration: none;
}
section {
  margin-top: 16px;
}
</style>
