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
import {
  dexName,
  dexPokemon,
  genPokemon,
  genText,
  inGeneration,
  isOutside,
  outsideHolders,
  outsideIds,
  outsideText,
  parseGeneration,
  type OutsideId,
} from '@/data/outside'
import { availableIds } from '@/data/dex'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import OutsideNote from '@/components/outside/OutsideNote.vue'
import GenMenu from '@/components/outside/GenMenu.vue'
import { genAbilityTag, outsideTag } from '@/components/outside/genTags'

// One ability: whether it's a signature one or only one Pokémon has it (`RareTag`), its description, what it does to types beyond the chart, and the legal Pokémon that can have it.
const route = useRoute()
const id = computed(() => String(route.params.id))
const ref = computed(() => ability(id.value as AbilityId))
// As a generation's games had it (`/dex/gen4/abilities/levitate`), a page of its own below, as a Not legal one's.
const gen = computed(() => parseGeneration(route.params.gen))
const known = computed(() => available(ref.value) || isOutside('ability', id.value))
const exists = computed(() => !gen.value && available(ref.value))
const inGen = computed(() => !!gen.value && known.value && inGeneration('ability', id.value, gen.value))

const text = computed(() => description('ability', id.value))
const tag = computed(() => abilityTag(id.value as AbilityId))
const holders = computed(() => (HOLDERS as Record<string, PokemonId[]>)[id.value] ?? [])

// A Not legal ability's page (`src/data/outside.ts`, loaded by the router before the page opens): Showdown's text and
// the Pokémon that can have it, legal or Not legal. No meta page, interactions, favorite star or visit among the
// recently viewed. A page of a generation's: any ability its games have, its text there where it differs, and the
// Pokémon that could have it there, leading to their pages in that generation.
const oid = computed(() => id.value as OutsideId<'ability'>)
const outside = computed(() => (gen.value ? inGen.value : !exists.value && isOutside('ability', id.value)))
/** Its text: Showdown's, a generation's where it differs, else a Not legal one's; else ours (`ours`). */
const otext = computed(
  () =>
    (gen.value && genText(gen.value, 'ability', id.value)) ||
    (isOutside('ability', id.value) ? outsideText('ability', oid.value) : undefined),
)
const ours = computed(() => (otext.value ? undefined : description('ability', id.value)))
/** Its tag (Signature, Exclusive): in that generation; on its Champions page, a Not legal one's signature alone. */
const oTag = computed(() => (gen.value ? genAbilityTag(gen.value, oid.value) : outsideTag('ability', id.value)))
const oHolders = computed((): string[] => {
  const g = gen.value
  if (!g) return outsideHolders(oid.value)
  return [...availableIds('pokemon'), ...outsideIds('pokemon')]
    .filter((p) => inGeneration('pokemon', p, g) && !dexPokemon(p)!.cosmetic)
    .filter((p) => (genPokemon(g, p)!.abilities as string[]).includes(id.value))
    .sort()
})
</script>

<template>
  <GenMenu :gen kind="ability" :id />
  <OutsideNote v-if="!gen && outside" />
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
      <OutsideTitle :name="dexName('ability', oid)" />
      <div v-if="oTag" class="badges">
        <RareTag v-if="oTag" v-tip="oTag.tip" class="tag" :tag="oTag.tag" :icon="oTag.icon" :tip="oTag.tip" />
      </div>
      <p v-if="otext">{{ otext.long }}</p>
      <p v-else-if="ours"><DexText :text="ours.long ?? ours.short" /></p>
      <section v-if="oHolders.length">
        <h2>{{ t('ability.pokemon') }}</h2>
        <OutsideChips :ids="oHolders" :gen />
      </section>
    </template>
    <template v-else-if="gen && known">
      <OutsideTitle :name="dexName('ability', oid)" />
      <p>{{ t('gen.notIn', { games: t(`gen.games.${gen}`) }) }}</p>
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
/* Its tag, a size up, as a move's on its page. */
.tag {
  font-size: 1.15em;
}
section {
  margin-top: 16px;
}
</style>
