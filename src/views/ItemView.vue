<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { available, item, pokemon, type ItemId, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { ITEMS } from '@/data/items'
import { t, tSlots, typeName } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import EntryTitle from '@/components/EntryTitle.vue'
import DexText from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonChips from '@/components/PokemonChips.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RefInteractions from '@/components/RefInteractions.vue'
import {
  dexItem,
  dexMove,
  dexName,
  genText,
  inGeneration,
  isOutside,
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

// One item: its description, the Mega Evolutions it brings out or the Pokémon it's for, and what it does to types
// beyond the chart.
const route = useRoute()
const id = computed(() => String(route.params.id) as ItemId)
const ref_ = computed(() => item(id.value))
// As a generation's games had it (`/dex/gen4/items/leftovers`), a page of its own below, as a Not legal one's.
const gen = computed(() => parseGeneration(route.params.gen))
const known = computed(() => available(ref_.value) || isOutside('item', id.value))
const exists = computed(() => !gen.value && available(ref_.value))
const inGen = computed(() => !!gen.value && known.value && inGeneration('item', id.value, gen.value))
const data = computed(() => ITEMS[id.value])
const text = computed(() => description('item', id.value))
const megas = computed(() => Object.entries(data.value.megas ?? {}) as [PokemonId, PokemonId][])

// A Not legal item's page (`src/data/outside.ts`, loaded by the router before the page opens): Showdown's text, and the
// Megas it brings out or the Pokémon it's for, legal or Not legal. No meta page, interactions, favorite star or visit
// among the recently viewed. A page of a generation's: any item its games have, its text there where it differs, and
// what it refers to leading to their pages in that generation.
const oid = computed(() => id.value as string as OutsideId<'item'>)
const odata = computed(() => {
  if (gen.value) return inGen.value ? dexItem(oid.value)! : null
  return !exists.value && isOutside('item', id.value) ? dexItem(oid.value)! : null
})
/** Its text: Showdown's, a generation's where it differs, else a Not legal one's; else ours (`ours`). */
const otext = computed(
  () =>
    (gen.value && genText(gen.value, 'item', id.value)) ||
    (isOutside('item', id.value) ? outsideText('item', oid.value) : undefined),
)
const ours = computed(() => (otext.value ? undefined : description('item', id.value)))
const inPageGen = (p: string) => !gen.value || inGeneration('pokemon', p, gen.value)
const oMegas = computed(() =>
  (Object.entries(odata.value?.megas ?? {}) as [DexId<'pokemon'>, DexId<'pokemon'>][]).filter(
    ([from, to]) => inPageGen(from) && inPageGen(to),
  ),
)
const oUsers = computed(() => (odata.value?.users ?? []).filter(inPageGen))
/** A Z-Crystal's Z-Move, and the move a signature one turns into it. */
const oZ = computed(() => {
  const zmove = odata.value?.zMove
  if (!zmove) return null
  const m = dexMove(zmove)
  return m ? { zmove, from: m.zFrom, type: m.type } : null
})
</script>

<template>
  <GenMenu :gen kind="item" :id />
  <OutsideNote v-if="!gen && odata" />
  <div class="panel">
    <template v-if="exists">
      <div class="head">
        <ItemIcon :id="id" :scale="2" />
        <div>
          <!-- Its meta page. -->
          <div class="title-row">
            <EntryTitle :to="ref_" />
            <RouterLink :to="{ name: 'metaItem', params: { id } }" class="other-page"
              >{{ t('pokemon.meta') }} ›</RouterLink
            >
          </div>
          <span class="muted">{{ t(`items.kind1.${data.kind}`) }}</span>
        </div>
      </div>
      <p v-if="text"><DexText :text="text.long ?? text.short" /></p>

      <section v-if="megas.length">
        <h2>{{ t('item.megas') }}</h2>
        <ul class="megas">
          <li v-for="[from, to] in megas" :key="to">
            <RouterLink :to="{ name: 'pokemon', params: { id: from } }" class="mon">
              <PokemonIcon :id="from" />{{ refName(pokemon(from)) }}
            </RouterLink>
            <span class="muted" aria-hidden="true">→</span>
            <RouterLink :to="{ name: 'pokemon', params: { id: to } }" class="mon">
              <PokemonIcon :id="to" />{{ refName(pokemon(to)) }}
            </RouterLink>
          </li>
        </ul>
      </section>
      <section v-if="data.users?.length">
        <h2>{{ t('item.users') }}</h2>
        <PokemonChips :ids="data.users" />
      </section>

      <RefInteractions :to="ref_" />
    </template>
    <template v-else-if="odata">
      <div class="head">
        <OutsideIcon kind="item" :id="oid" :scale="2" />
        <div>
          <OutsideTitle :name="dexName('item', oid)" />
          <span class="muted">{{ t(`items.kind1.${odata.kind}`) }}</span>
        </div>
      </div>
      <p v-if="otext">{{ otext.long }}</p>
      <p v-else-if="ours"><DexText :text="ours.long ?? ours.short" /></p>
      <p v-if="oZ" class="had">
        <template v-for="(part, i) in tSlots(oZ.from ? 'item.zFrom' : 'item.zType')" :key="i">
          <template v-if="typeof part === 'string'">{{ part }}</template>
          <RouterLink v-else-if="part.slot === 'type'" :to="{ name: 'types', params: { type: oZ.type } }">{{
            typeName(oZ.type)
          }}</RouterLink>
          <OutsideRef v-else-if="part.slot === 'move' && oZ.from" kind="move" :id="oZ.from" :gen />
          <OutsideRef v-else-if="part.slot === 'zmove'" kind="move" :id="oZ.zmove" :gen />
        </template>
      </p>
      <section v-if="oMegas.length">
        <h2>{{ t('item.megas') }}</h2>
        <ul class="megas">
          <li v-for="[from, to] in oMegas" :key="to">
            <span class="mon"
              ><OutsideIcon kind="pokemon" :id="from" /><OutsideRef kind="pokemon" :id="from" :gen
            /></span>
            <span class="muted" aria-hidden="true">→</span>
            <span class="mon"><OutsideIcon kind="pokemon" :id="to" /><OutsideRef kind="pokemon" :id="to" :gen /></span>
          </li>
        </ul>
      </section>
      <section v-if="oUsers.length">
        <h2>{{ t('item.users') }}</h2>
        <OutsideChips :ids="oUsers" :gen />
      </section>
    </template>
    <template v-else-if="gen && known">
      <OutsideTitle :name="dexName('item', oid)" />
      <p>{{ t('gen.notIn', { games: t(`gen.games.${gen}`) }) }}</p>
    </template>
    <p v-else>{{ t('item.notFound', { id, reg: REGULATION }) }}</p>
  </div>
</template>

<style scoped>
.head {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.head .entry-title {
  margin: 0;
}
section {
  margin-top: 16px;
}
.megas {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.megas li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.mon {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
</style>
