<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { available, item, pokemon, type ItemId, type PokemonId } from '@/data/dex'
import { REGULATION } from '@/data/format'
import { ITEMS } from '@/data/items'
import { t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import EntryTitle from '@/components/EntryTitle.vue'
import DexText from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonChips from '@/components/PokemonChips.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RefInteractions from '@/components/RefInteractions.vue'
import { dexItem, isOutside, outsideName, outsideText, type DexId, type OutsideId } from '@/data/outside'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideIcon from '@/components/outside/OutsideIcon'
import OutsideRef from '@/components/outside/OutsideRef'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import GenLinks from '@/components/outside/GenLinks.vue'
import ShowdownText from '@/components/outside/ShowdownText.vue'

// One item: its description, the Mega Evolutions it brings out or the Pokémon it's for, and what it does to types
// beyond the chart.
const route = useRoute()
const id = computed(() => String(route.params.id) as ItemId)
const ref_ = computed(() => item(id.value))
const exists = computed(() => available(ref_.value))
const data = computed(() => ITEMS[id.value])
const text = computed(() => description('item', id.value))
const megas = computed(() => Object.entries(data.value.megas ?? {}) as [PokemonId, PokemonId][])

// A Not legal item's page (`src/data/outside.ts`, loaded by the router before the page opens): Showdown's text, and the
// Megas it brings out or the Pokémon it's for, legal or Not legal. No meta page, interactions, favorite star or visit
// among the recently viewed.
const oid = computed(() => id.value as string as OutsideId<'item'>)
const odata = computed(() => (!exists.value && isOutside('item', id.value) ? dexItem(oid.value)! : null))
const otext = computed(() => outsideText('item', oid.value))
const oMegas = computed(() => Object.entries(odata.value?.megas ?? {}) as [DexId<'pokemon'>, DexId<'pokemon'>][])
</script>

<template>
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
          <GenLinks kind="item" :id class="gens" />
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
          <OutsideTitle :name="outsideName('item', oid)" />
          <span class="muted">{{ t(`items.kind1.${odata.kind}`) }}</span>
          <GenLinks kind="item" :id class="gens" />
        </div>
      </div>
      <ShowdownText v-if="otext" :text="otext.long" />
      <section v-if="oMegas.length">
        <h2>{{ t('item.megas') }}</h2>
        <ul class="megas">
          <li v-for="[from, to] in oMegas" :key="to">
            <span class="mon"><OutsideIcon kind="pokemon" :id="from" /><OutsideRef kind="pokemon" :id="from" /></span>
            <span class="muted" aria-hidden="true">→</span>
            <span class="mon"><OutsideIcon kind="pokemon" :id="to" /><OutsideRef kind="pokemon" :id="to" /></span>
          </li>
        </ul>
      </section>
      <section v-if="odata.users?.length">
        <h2>{{ t('item.users') }}</h2>
        <OutsideChips :ids="odata.users" />
      </section>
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
.gens {
  margin-top: 4px;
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
