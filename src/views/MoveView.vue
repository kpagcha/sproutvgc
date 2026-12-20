<script setup lang="ts">
import { computed, ref, shallowRef, useId, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { available, move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { isSpread, MOVES, moveTag } from '@/data/moves'
import { POKEMON, loadLearnsets } from '@/data/pokemon'
import { t, tSlots, typeName, type MessageKey } from '@/i18n'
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
  dexName,
  dexPokemon,
  genMove,
  genText,
  inGeneration,
  isOutside,
  learnsetOf,
  loadGenLearnsets,
  loadOutsideLearnsets,
  outsideText,
  parseGeneration,
  type DexId,
  type OutsideId,
} from '@/data/outside'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideIcon from '@/components/outside/OutsideIcon'
import OutsideRef from '@/components/outside/OutsideRef'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import OutsideNote from '@/components/outside/OutsideNote.vue'
import GenMenu from '@/components/outside/GenMenu.vue'
import { genMoveTag, outsideTag } from '@/components/outside/genTags'

// One move: its numbers, whom it hits, its description and flags, what it does to types beyond the chart, and the
// legal Pokémon that learn it.
const route = useRoute()
const id = computed(() => String(route.params.id) as MoveId)
const ref_ = computed(() => move(id.value))
// As a generation's games had it (`/dex/gen4/moves/bite`), a page of its own below, as a Not legal one's.
const gen = computed(() => parseGeneration(route.params.gen))
const known = computed(() => available(ref_.value) || isOutside('move', id.value))
const exists = computed(() => !gen.value && available(ref_.value))
/** In a generation whose games don't have it: its name, and the pages it has. */
const notInGen = computed(() => !!gen.value && known.value && !inGeneration('move', id.value, gen.value))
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
// have none of the Not legal moves). No meta page, interactions, favorite star or visit among the recently viewed. A
// page of a generation's: any move its games have, as that generation had it (`genMove`), its text there where it
// differs, and the Pokémon that learn it there, legal or not, leading to their pages in that generation.
const oid = computed(() => id.value as string as OutsideId<'move'>)
const odata = computed(() => {
  if (gen.value) return known.value && !notInGen.value ? genMove(gen.value, oid.value)! : null
  return !exists.value && isOutside('move', id.value) ? dexMove(oid.value)! : null
})
/** Its text: Showdown's, a generation's where it differs, else a Not legal one's; else ours (`ours`). */
const otext = computed(
  () =>
    (gen.value && genText(gen.value, 'move', id.value)) ||
    (isOutside('move', id.value) ? outsideText('move', oid.value) : undefined),
)
const ours = computed(() => (otext.value ? undefined : description('move', id.value)))
/** Whether whom it hits means anything: not before Gen 3, which brought double battles (Showdown's targets for Gens 1
 * and 2 are doubles' all the same). */
const targets = computed(() => !gen.value || gen.value >= 3)
const oPriority = computed(() => (odata.value && odata.value.priority > 0 ? '+' : '') + (odata.value?.priority ?? 0))
/** How a Z-Move or Max Move is had, as nobody learns it: its sentence (`move.zFrom`…), and the Pokémon it's for. */
const had = computed((): { key: MessageKey; users: DexId<'pokemon'>[] } | null => {
  const m = odata.value
  if (!m) return null
  const g = gen.value
  const users = (ids?: DexId<'pokemon'>[]) => (ids ?? []).filter((p) => !g || inGeneration('pokemon', p, g))
  if (m.zCrystal) return { key: m.zFrom ? 'move.zFrom' : 'move.zType', users: users(m.zUsers) }
  if (m.max) return { key: m.category === 'status' ? 'move.maxStatus' : 'move.max', users: [] }
  // Gigantamax forms aren't in any generation's games as Showdown has them: all of them, on any page.
  if (m.gmax) return { key: 'move.gmax', users: m.gmax }
  return null
})
const oLearners = ref<DexId<'pokemon'>[]>([])
/** Its tag (Signature, Exclusive): in that generation; on its Champions page, a Not legal one's signature alone. */
const oTag = shallowRef<ReturnType<typeof outsideTag>>()
watchEffect(async () => {
  if (!odata.value) return
  const current = id.value
  const g = gen.value
  if (!g) oTag.value = outsideTag('move', current)
  const sets = g ? await loadGenLearnsets(g) : await loadOutsideLearnsets()
  if (id.value !== current || gen.value !== g) return
  if (g) oTag.value = genMoveTag(g, sets, current as DexId<'move'>)
  oLearners.value = (Object.keys(sets) as DexId<'pokemon'>[]).filter((p) => {
    const mon = dexPokemon(p)
    return mon && !mon.battleOnly && !mon.cosmetic && (g ? learnsetOf(sets, p) : sets[p]!).includes(current)
  })
})
</script>

<template>
  <GenMenu :gen kind="move" :id />
  <OutsideNote v-if="!gen && odata" />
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
      <OutsideTitle :name="dexName('move', oid)" />
      <div class="badges">
        <RouterLink :to="{ name: 'types', params: { type: odata.type } }"
          ><TypeIcon :type="odata.type" :scale="2"
        /></RouterLink>
        <CategoryIcon :category="odata.category" :scale="2" />
        <RareTag v-if="oTag" v-tip="oTag.tip" class="tag" :tag="oTag.tag" :icon="oTag.icon" :tip="oTag.tip" />
      </div>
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
        <div v-if="targets" class="target">
          <dt class="muted">{{ t('move.target') }}</dt>
          <dd>{{ t(`move.target.${odata.target}`) }}</dd>
        </div>
      </dl>
      <p v-if="otext">{{ otext.long }}</p>
      <p v-else-if="ours"><DexText :text="ours.long ?? ours.short" /></p>
      <p v-if="targets && isSpread(odata)" class="muted">{{ t('move.spread') }}</p>
      <ul v-if="odata.flags.length" class="flags">
        <li v-for="f in odata.flags" :key="f" v-tip="t(`move.flagTip.${f}`)">
          <span>{{ t(`move.flag.${f}`) }}</span>
        </li>
      </ul>
      <template v-if="had">
        <p class="had">
          <template v-for="(part, i) in tSlots(had.key)" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <RouterLink v-else-if="part.slot === 'type'" :to="{ name: 'types', params: { type: odata.type } }">{{
              typeName(odata.type)
            }}</RouterLink>
            <template v-else-if="part.slot === 'name'">{{ dexName('move', oid) }}</template>
            <OutsideRef v-else-if="part.slot === 'move' && odata.zFrom" kind="move" :id="odata.zFrom" :gen />
            <span v-else-if="part.slot === 'item' && odata.zCrystal" class="with-icon"
              ><OutsideIcon kind="item" :id="odata.zCrystal" /><OutsideRef kind="item" :id="odata.zCrystal" :gen
            /></span>
          </template>
        </p>
        <OutsideChips v-if="had.key === 'move.gmax'" :ids="had.users" :gen />
        <section v-else-if="had.users.length">
          <h2>{{ t('move.zUsers') }}</h2>
          <OutsideChips :ids="had.users" :gen />
        </section>
      </template>
      <section v-if="oLearners.length">
        <h2 v-if="gen">{{ t('gen.learners', { games: t(`gen.games.${gen}`), n: oLearners.length }) }}</h2>
        <h2 v-else>{{ t('move.outsidePokemon', { n: oLearners.length }) }}</h2>
        <OutsideChips :ids="oLearners" :gen />
      </section>
    </template>
    <template v-else-if="notInGen && gen">
      <OutsideTitle :name="dexName('move', oid)" />
      <p>{{ t('gen.notIn', { games: t(`gen.games.${gen}`) }) }}</p>
    </template>
    <p v-else>{{ t('move.notFound', { id, reg: REGULATION }) }}</p>
  </div>
</template>

<style scoped>
.with-icon {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  vertical-align: middle;
}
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
/* How a Z-Move or Max Move is had: set apart from the flags over it, as a section is. */
.had {
  margin: 16px 0 8px;
}
</style>
