<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ability, available, type AbilityId, type PokemonId } from '@/data/dex'
import HOLDERS from '@/data/generated/abilities.holders.json'
import { abilityTag } from '@/data/abilities'
import { REGULATION } from '@/data/format'
import { t } from '@/i18n'
import { description } from '@/i18n/descriptions'
import EntryTitle from '@/components/EntryTitle.vue'
import DexText from '@/components/DexText'
import PokemonChips from '@/components/PokemonChips.vue'
import RefInteractions from '@/components/RefInteractions.vue'
import RareTag, { rareTagTip } from '@/components/RareTag'
import { isOutside, outsideHolders, outsideName, outsideText, type OutsideId } from '@/data/outside'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import GenLinks from '@/components/outside/GenLinks.vue'
import ShowdownText from '@/components/outside/ShowdownText.vue'

// One ability: whether it's a signature one or only one Pokémon has it (`RareTag`), its description, what it does to types beyond the chart, and the legal Pokémon that can have it.
const route = useRoute()
const id = computed(() => String(route.params.id))
const ref = computed(() => ability(id.value as AbilityId))
const exists = computed(() => available(ref.value))

const text = computed(() => description('ability', id.value))
const tag = computed(() => abilityTag(id.value as AbilityId))
const holders = computed(() => (HOLDERS as Record<string, PokemonId[]>)[id.value] ?? [])

// A Not legal ability's page (`src/data/outside.ts`, loaded by the router before the page opens): Showdown's text and
// the Pokémon that can have it, legal or Not legal. No meta page, interactions, favorite star or visit among the
// recently viewed.
const oid = computed(() => id.value as OutsideId<'ability'>)
const outside = computed(() => !exists.value && isOutside('ability', id.value))
const otext = computed(() => outsideText('ability', oid.value))
</script>

<template>
  <div class="panel">
    <template v-if="exists">
      <!-- Its meta page. -->
      <div class="title-row">
        <EntryTitle :to="ref" />
        <RouterLink :to="{ name: 'metaAbility', params: { id } }" class="other-page"
          >{{ t('pokemon.meta') }} ›</RouterLink
        >
      </div>
      <!-- How few have it, leading to the Pokémon it's of. -->
      <div v-if="tag" class="badges">
        <RouterLink v-if="tag.of" v-tip="rareTagTip(tag)" :to="{ name: 'pokemon', params: { id: tag.of } }" class="tag"
          ><RareTag :tag
        /></RouterLink>
        <RareTag v-else v-tip="rareTagTip(tag)" class="tag" :tag />
      </div>
      <GenLinks kind="ability" :id class="gens" />
      <!-- The long description; the short one is for the list, and stands in when there's nothing more to say. -->
      <p v-if="text"><DexText :text="text.long ?? text.short" /></p>

      <RefInteractions :to="ref" />

      <section v-if="holders.length">
        <!-- And by usage: the Pokémon rankings narrowed to them, with how often each runs it. -->
        <div class="title-row">
          <h2>{{ t('ability.pokemon') }}</h2>
          <RouterLink :to="{ name: 'rankings', query: { f: `ability:${id}` } }" class="other-page"
            >{{ t('ability.pokemonUsage') }} ›</RouterLink
          >
        </div>
        <PokemonChips :ids="holders" />
      </section>
    </template>
    <template v-else-if="outside">
      <OutsideTitle :name="outsideName('ability', oid)" />
      <GenLinks kind="ability" :id class="gens" />
      <ShowdownText v-if="otext" :text="otext.long" />
      <section v-if="outsideHolders(oid).length">
        <h2>{{ t('ability.pokemon') }}</h2>
        <OutsideChips :ids="outsideHolders(oid)" />
      </section>
    </template>
    <p v-else>{{ t('ability.notFound', { id, reg: REGULATION }) }}</p>
  </div>
</template>

<style scoped>
.badges {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 12px;
}
.gens {
  margin-bottom: 12px;
}
/* Its tag, a size up, as a move's on its page. */
.tag {
  font-size: 1.15em;
}
section {
  margin-top: 16px;
}
</style>
