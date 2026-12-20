<script setup lang="ts">
import { computed, ref, shallowRef, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import {
  ability,
  availableIds,
  available,
  item,
  pokemon,
  type AbilityId,
  type MoveId,
  type PokemonId,
} from '@/data/dex'
import { abilityTag } from '@/data/abilities'
import { REGULATION } from '@/data/format'
import {
  POKEMON,
  STATS,
  barWidth,
  gameStats,
  gameTotal,
  loadLearnsets,
  movesOf,
  speciesOf,
  spriteUrl,
  statColor,
} from '@/data/pokemon'
import { t, tSlots, typeName, type MessageKey } from '@/i18n'
import { description } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import DexRef from '@/components/DexRef'
import EntryTitle from '@/components/EntryTitle.vue'
import DexText, { hoverTip } from '@/components/DexText'
import ItemIcon from '@/components/ItemIcon.vue'
import MoveTable from '@/components/MoveTable.vue'
import PokemonChips from '@/components/PokemonChips.vue'
import PokemonIcon from '@/components/PokemonIcon'
import RareTag, { rareTagTip } from '@/components/RareTag'
import SectionNav from '@/components/SectionNav.vue'
import TypeIcon from '@/components/TypeIcon'
import { MOVES, type Move } from '@/data/moves'
import {
  dexMove,
  dexName,
  dexPokemon,
  generationsOf,
  genMove,
  genPokemon,
  genStats,
  genText,
  generationParam,
  inGeneration,
  isOutside,
  learnsetOf,
  loadGenLearnsets,
  loadOutsideLearnsets,
  outsideIds,
  outsideName,
  outsideSpriteUrl,
  outsideText,
  parseGeneration,
  type DexId,
  type DexPokemon,
  type OutsideId,
} from '@/data/outside'
import type { ExtraMove } from '@/components/MoveTable.vue'
import OutsideChips from '@/components/outside/OutsideChips.vue'
import OutsideIcon from '@/components/outside/OutsideIcon'
import OutsideRef from '@/components/outside/OutsideRef'
import OutsideTitle from '@/components/outside/OutsideTitle.vue'
import OutsideNote from '@/components/outside/OutsideNote.vue'
import EvolutionTree from '@/components/outside/EvolutionTree.vue'
import GenMenu from '@/components/outside/GenMenu.vue'
import { evolutionTree } from '@/components/outside/evolutions'
import { genAbilityTag, genMoveTag, outsideTag } from '@/components/outside/genTags'

// One Pokémon: its sprite, types, abilities and base stats, how it changes (Mega Evolution, other formes) and evolves,
// how types hit it, and its moves.
const route = useRoute()
const id = computed(() => String(route.params.id) as PokemonId)
const ref_ = computed(() => pokemon(id.value))
// A Not legal one (`src/data/outside.ts`, loaded by the router before the page opens) has a page of its own below; so
// does any one as a generation's games had it (`/dex/gen4/pokemon/garchomp`), that generation's data loaded by the
// router too.
const gen = computed(() => parseGeneration(route.params.gen))
const known = computed(() => available(ref_.value) || isOutside('pokemon', id.value))
const outside = computed(() =>
  gen.value ? known.value && inGeneration('pokemon', id.value, gen.value) : !available(ref_.value) && known.value,
)
const exists = computed(() => !gen.value && available(ref_.value))
/** In a generation whose games don't have it: its name, and the pages it has. */
const notInGen = computed(() => !!gen.value && known.value && !outside.value)
const mon = computed(() => POKEMON[id.value])

// Its abilities, each with its tag when few have it (`RareTag`).
const abilities = computed(() => mon.value.abilities.map((id) => ({ ref: ability(id), tag: abilityTag(id) })))

// Its base stats, each a bar colored by it (`statColor`), with the stat as the game shows it (`gameStats`) on hover.
const statRows = (m: Pick<DexPokemon, 'stats'>) => {
  const values = gameStats(m)
  return STATS.map((s, i) => {
    const base = m.stats[i]!
    return { s, base, game: values[i]!, width: barWidth(base), color: statColor(base) }
  })
}
const stats = computed(() => statRows(mon.value))
const baseTotal = computed(() => mon.value.stats.reduce((a, b) => a + b, 0))

// The species' formes the regulation has (Megas, regional formes, Rotom's appliances), this one among them, and the
// ones that only look different, apart. Each list is shown only when it has others.
const family = computed(() => {
  const species = speciesOf(id.value)
  return availableIds('pokemon').filter((p) => speciesOf(p) === species)
})
const formes = computed(() => family.value.filter((p) => !POKEMON[p].cosmetic))
const looks = computed(() => family.value.filter((p) => POKEMON[p].cosmetic))
const others = (ids: PokemonId[]) => ids.some((p) => p !== id.value)

/** How it comes about, for formes a battle brings out: a Mega Evolution, or another change (Aegislash's Blade). */
const origin = computed((): { key: MessageKey; from: PokemonId } | null => {
  const from = mon.value.battleOnly
  if (!from) return null
  return { key: mon.value.mega ? 'pokemon.megaFrom' : 'pokemon.changesFrom', from }
})

const learnset = ref<MoveId[] | null>(null)
/** What its moves are filtered by: the dex's usual three, and Signature or Exclusive (`RareTag`). */
const MOVE_KINDS = ['type', 'category', 'flag', 'rarity'] as const
watchEffect(async () => {
  const current = id.value
  const sets = await loadLearnsets()
  if (id.value === current) learnset.value = movesOf(sets, current)
})

// Its whole evolutionary family, legal or Not legal (`evolutionTree`).
const tree = computed(() => (exists.value ? evolutionTree(id.value) : null))

// Its sections, as the row of links at its top lists them (as its meta page's do): those it shows. The one of how it
// evolves and its forms is named after what it has of them.
const related = computed(() => others(formes.value) || others(looks.value) || !!tree.value)
const relatedLabel = computed(() => {
  const evolves = !!tree.value
  const forms = others(formes.value) || others(looks.value)
  return t(evolves && forms ? 'pokemon.secFamily' : evolves ? 'pokemon.secEvolutions' : 'pokemon.formes')
})
const sections = computed(() =>
  [
    { id: 'dex-stats', label: t('usageMon.secStats'), shown: true },
    { id: 'dex-family', label: relatedLabel.value, shown: related.value },
    { id: 'dex-moves', label: t('pokemon.moves'), shown: true },
  ].filter((x) => x.shown),
)

// A Not legal Pokémon's page: the same, from its own records, what it refers to legal or Not legal. No meta page,
// favorite star or visit among the recently viewed: nothing outside the dex knows of it. A page of a generation's: any
// Pokémon that generation's games have, legal or not, the same from its record as that generation had it (`genPokemon`),
// its base stats as they are (not as Champions shows them), Gen 1's Special one stat, and what it refers to leading to
// their pages in that generation.
const canHover = window.matchMedia('(hover: hover)').matches
const omon = computed(() => {
  if (!outside.value) return null
  const oid = id.value as DexId<'pokemon'>
  return gen.value ? genPokemon(gen.value, oid)! : dexPokemon(oid)!
})
const oid = computed(() => id.value as OutsideId<'pokemon'>)
/** On a Not legal one's Champions page, the last generation whose games have it: its moves are those it had there. */
const lastGen = computed(() => generationsOf('pokemon', id.value).at(-1))
/** Its stats' rows, each with the stat as Champions shows it on hover; in a generation's page, as they are. */
const oStats = computed(() => {
  if (!omon.value) return []
  if (!gen.value) return statRows(omon.value).map((r) => ({ ...r, tip: t('stats.inGame', { game: r.game }) }))
  return genStats(gen.value, omon.value.stats).map(({ s, value }) => ({
    s,
    base: value,
    tip: undefined,
    width: barWidth(value),
    color: statColor(value),
  }))
})
const oTotal = computed(() => oStats.value.reduce((a, r) => a + r.base, 0))
const oTotalTip = computed(() =>
  gen.value || !omon.value ? undefined : t('stats.inGame', { game: gameTotal(omon.value) }),
)
/** Its abilities, each with its short text: ours for a legal one, Showdown's for a Not legal one, or that generation's
 * where it differs. */
const oAbilities = computed(() =>
  (omon.value?.abilities ?? []).map((a) => {
    // Its tag (Signature, Exclusive): in that generation; on a Not legal one's Champions page, a Not legal ability's
    // signature alone.
    const tag = gen.value ? genAbilityTag(gen.value, a) : isOutside('ability', a) ? outsideTag('ability', a) : undefined
    const own = gen.value && genText(gen.value, 'ability', a)
    if (own) return { id: a, outside: true, short: own.short, tag }
    return isOutside('ability', a)
      ? { id: a, outside: true, short: outsideText('ability', a)?.short ?? '', tag }
      : { id: a, outside: false, short: description('ability', a as AbilityId)?.short ?? '', tag }
  }),
)
/** Whether the page's generation, if any, has a Pokémon. */
const inPageGen = (p: string) => !gen.value || inGeneration('pokemon', p, gen.value)
/** The species' formes in either set (those of the page's generation), this one among them, and the ones that only
 * look different, apart. */
const oFamily = computed((): DexId<'pokemon'>[] => {
  if (!omon.value) return []
  const species = omon.value.base ?? id.value
  return [...availableIds('pokemon'), ...outsideIds('pokemon')]
    .filter((p) => (dexPokemon(p)?.base ?? p) === species && inPageGen(p))
    .sort()
})
const oFormes = computed(() => oFamily.value.filter((p) => !dexPokemon(p)!.cosmetic))
const oLooks = computed(() => oFamily.value.filter((p) => dexPokemon(p)!.cosmetic))
const oOthers = (ids: readonly string[]) => ids.some((p) => p !== id.value)
/** Its whole evolutionary family, in either set. */
const oTree = computed(() => (omon.value ? evolutionTree(id.value, inPageGen) : null))
const oRelated = computed(() => oOthers(oFormes.value) || oOthers(oLooks.value) || !!oTree.value)
const oRelatedLabel = computed(() => {
  const forms = oOthers(oFormes.value) || oOthers(oLooks.value)
  return t(oTree.value && forms ? 'pokemon.secFamily' : oTree.value ? 'pokemon.secEvolutions' : 'pokemon.formes')
})
const oSections = computed(() =>
  [
    { id: 'dex-stats', label: t('usageMon.secStats'), shown: true },
    { id: 'dex-family', label: oRelatedLabel.value, shown: oRelated.value },
    { id: 'dex-moves', label: t('pokemon.moves'), shown: true },
  ].filter((x) => x.shown),
)
// Its moves: the legal ones as `MoveTable` has them, the Not legal ones given it as rows of their own (`extra`).
// Battle-only formes learn what the forme they change from does. In a generation, every one as a row of its own, as
// that generation had it, with its text there where it differs.
const oMoves = shallowRef<{ legal: MoveId[]; extra: ExtraMove[] } | null>(null)
watchEffect(async () => {
  if (!outside.value) return
  const current = id.value
  const g = gen.value
  if (g) {
    const sets = await loadGenLearnsets(g)
    if (id.value !== current || gen.value !== g) return
    oMoves.value = {
      legal: [],
      extra: learnsetOf(sets, current as DexId<'pokemon'>).map((m) => ({
        id: m,
        name: dexName('move', m),
        data: genMove(g, m) as Move,
        short:
          genText(g, 'move', m)?.short ??
          (isOutside('move', m) ? outsideText('move', m)?.short : description('move', m as MoveId)?.short) ??
          '',
        tag: genMoveTag(g, sets, m),
      })),
    }
    return
  }
  const from = omon.value?.battleOnly
  const sets = await loadOutsideLearnsets()
  if (id.value !== current) return
  const own = sets[current]?.length ? sets[current] : (sets[from ?? current] ?? [])
  oMoves.value = {
    legal: own.filter((m): m is MoveId => m in MOVES),
    extra: own.flatMap((m) =>
      isOutside('move', m)
        ? [
            {
              id: m,
              name: outsideName('move', m),
              data: dexMove(m) as Move,
              short: outsideText('move', m)?.short ?? '',
              tag: outsideTag('move', m),
            },
          ]
        : [],
    ),
  }
})
</script>

<template>
  <template v-if="exists">
    <!-- Its pages as Champions has it and as each generation had it, a drop-down in the row of the way back; then its
         sections, a row of links stuck to the top, the one being read marked. -->
    <GenMenu :gen kind="pokemon" :id />
    <SectionNav :sections="sections" />

    <div id="dex-stats" class="panel head">
      <!-- The sprite, and its weight in the panel's bottom left corner (on phones, last, at the left). -->
      <div class="sprite-col">
        <img
          v-if="!mon.noSprite"
          class="pixel sprite"
          :src="spriteUrl(id)"
          :alt="refName(ref_)"
          width="96"
          height="96"
          draggable="false"
        />
        <span v-else class="sprite icon-sprite"><PokemonIcon :id="id" :scale="2" /></span>
        <p class="weight muted">
          <span v-tip="t('pokedex.numFull')" class="num">#{{ mon.num }}</span> · {{ t('pokemon.weight') }}
          <span class="num">{{ mon.weight }} kg</span>
        </p>
      </div>
      <div class="facts">
        <EntryTitle :to="ref_" />
        <div class="types">
          <RouterLink v-for="ty in mon.types" :key="ty" :to="{ name: 'types', params: { type: ty } }">
            <TypeIcon v-tip="typeName(ty)" :type="ty" />
          </RouterLink>
          <!-- Its meta page. -->
          <RouterLink :to="{ name: 'metaPokemon', params: { id } }" class="other-page"
            >{{ t('pokemon.meta') }} ›</RouterLink
          >
        </div>
        <dl class="abilities">
          <template v-for="a in abilities" :key="a.ref.id">
            <dt>
              <DexRef :to="a.ref" :tip="hoverTip(a.ref)" /><RareTag
                v-if="a.tag"
                v-tip="rareTagTip(a.tag)"
                class="tag"
                :tag="a.tag"
              />
            </dt>
            <dd class="muted"><DexText :text="description('ability', a.ref.id)?.short ?? ''" /></dd>
          </template>
        </dl>
        <p v-if="origin" class="origin">
          <template v-for="(part, i) in tSlots(origin.key)" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <DexRef v-else-if="part.slot === 'pokemon'" :to="pokemon(origin.from)" />
            <span v-else-if="part.slot === 'item' && mon.item" class="with-icon"
              ><ItemIcon :id="mon.item" /><DexRef :to="item(mon.item)"
            /></span>
          </template>
        </p>
        <p v-else-if="mon.item" class="origin">
          <template v-for="(part, i) in tSlots('pokemon.holds')" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <span v-else class="with-icon"><ItemIcon :id="mon.item" /><DexRef :to="item(mon.item)" /></span>
          </template>
        </p>
      </div>
      <div class="stats-col">
        <table class="stats">
          <tbody>
            <tr v-for="st in stats" :key="st.s">
              <th class="muted">{{ t(`stat.${st.s}`) }}</th>
              <td v-tip="t('stats.inGame', { game: st.game })" class="r num">{{ st.base }}</td>
              <td class="bar-cell">
                <span class="track"><span class="bar" :style="{ width: st.width, background: st.color }"></span></span>
              </td>
            </tr>
            <tr class="total">
              <th v-tip="t('stats.baseTotalFull')" class="muted">{{ t('stat.bst') }}</th>
              <td v-tip="t('stats.inGame', { game: gameTotal(mon) })" class="r num">{{ baseTotal }}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="related" id="dex-family" class="panel">
      <dl class="relations">
        <template v-if="tree">
          <dt class="muted">{{ t('pokemon.secEvolutions') }}</dt>
          <dd><EvolutionTree :tree :current="id" /></dd>
        </template>
        <template v-if="others(formes)">
          <dt class="muted">{{ t('pokemon.formes') }}</dt>
          <dd><PokemonChips :ids="formes" :current="id" formes /></dd>
        </template>
      </dl>
      <details v-if="others(looks)">
        <summary class="muted">{{ t('pokemon.looks', { n: looks.length }) }}</summary>
        <PokemonChips :ids="looks" :current="id" formes />
      </details>
    </div>

    <div id="dex-moves" class="panel">
      <h2>{{ t('pokemon.moves') }}</h2>
      <MoveTable v-if="learnset" :ids="learnset" descriptions :kinds="MOVE_KINDS" />
    </div>
  </template>
  <template v-else-if="omon">
    <GenMenu :gen kind="pokemon" :id />
    <SectionNav :sections="oSections" />
    <OutsideNote v-if="!gen" :games="lastGen" />

    <div id="dex-stats" class="panel head">
      <div class="sprite-col">
        <img
          v-if="!omon.noSprite"
          class="pixel sprite"
          :src="outsideSpriteUrl(oid)"
          :alt="outsideName('pokemon', oid)"
          width="96"
          height="96"
          draggable="false"
        />
        <span v-else class="sprite icon-sprite"><OutsideIcon kind="pokemon" :id="oid" :scale="2" /></span>
        <p class="weight muted">
          <span v-tip="t('pokedex.numFull')" class="num">#{{ omon.num }}</span> · {{ t('pokemon.weight') }}
          <span class="num">{{ omon.weight }} kg</span>
        </p>
      </div>
      <div class="facts">
        <OutsideTitle :name="dexName('pokemon', oid)" class="entry-title" />
        <div class="types">
          <RouterLink v-for="ty in omon.types" :key="ty" :to="{ name: 'types', params: { type: ty } }">
            <TypeIcon v-tip="typeName(ty)" :type="ty" />
          </RouterLink>
        </div>
        <dl v-if="oAbilities.length" class="abilities">
          <template v-for="a in oAbilities" :key="a.id">
            <dt>
              <OutsideRef kind="ability" :id="a.id" :gen :tip="canHover && a.outside ? a.short : undefined" /><RareTag
                v-if="a.tag"
                v-tip="a.tag.tip"
                class="tag"
                :tag="a.tag.tag"
                :icon="a.tag.icon"
                :tip="a.tag.tip"
              />
            </dt>
            <dd class="muted">
              <template v-if="a.outside">{{ a.short }}</template>
              <DexText v-else :text="a.short" />
            </dd>
          </template>
        </dl>
        <p v-if="omon.battleOnly" class="origin">
          <template v-for="(part, i) in tSlots(omon.mega ? 'pokemon.megaFrom' : 'pokemon.changesFrom')" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <OutsideRef v-else-if="part.slot === 'pokemon'" kind="pokemon" :id="omon.battleOnly" :gen />
            <span v-else-if="part.slot === 'item' && omon.item" class="with-icon"
              ><OutsideIcon kind="item" :id="omon.item" /><OutsideRef kind="item" :id="omon.item" :gen
            /></span>
          </template>
        </p>
        <p v-else-if="omon.item" class="origin">
          <template v-for="(part, i) in tSlots('pokemon.holds')" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <span v-else class="with-icon"
              ><OutsideIcon kind="item" :id="omon.item" /><OutsideRef kind="item" :id="omon.item" :gen
            /></span>
          </template>
        </p>
      </div>
      <div class="stats-col">
        <table class="stats">
          <tbody>
            <tr v-for="st in oStats" :key="st.s">
              <th class="muted">{{ t(`stat.${st.s}`) }}</th>
              <td v-tip="st.tip" class="r num">{{ st.base }}</td>
              <td class="bar-cell">
                <span class="track"><span class="bar" :style="{ width: st.width, background: st.color }"></span></span>
              </td>
            </tr>
            <tr class="total">
              <th v-tip="t('stats.baseTotalFull')" class="muted">{{ t('stat.bst') }}</th>
              <td v-tip="oTotalTip" class="r num">{{ oTotal }}</td>
              <td></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="oRelated" id="dex-family" class="panel">
      <dl class="relations">
        <template v-if="oTree">
          <dt class="muted">{{ t('pokemon.secEvolutions') }}</dt>
          <dd><EvolutionTree :tree="oTree" :current="id" :gen /></dd>
        </template>
        <template v-if="oOthers(oFormes)">
          <dt class="muted">{{ t('pokemon.formes') }}</dt>
          <dd><OutsideChips :ids="oFormes" :current="id" formes :gen /></dd>
        </template>
      </dl>
      <details v-if="oOthers(oLooks)">
        <summary class="muted">{{ t('pokemon.looks', { n: oLooks.length }) }}</summary>
        <OutsideChips :ids="oLooks" :current="id" formes :gen />
      </details>
    </div>

    <div id="dex-moves" class="panel">
      <h2>
        {{ t('pokemon.moves')
        }}<span v-if="!gen && lastGen" class="muted moves-games"> · {{ t(`gen.games.${lastGen}`) }}</span>
      </h2>
      <MoveTable
        v-if="oMoves"
        :ids="oMoves.legal"
        :extra="oMoves.extra"
        descriptions
        :kinds="MOVE_KINDS"
        :gen="gen ? generationParam(gen) : undefined"
      />
    </div>
  </template>
  <template v-else-if="notInGen && gen">
    <GenMenu :gen kind="pokemon" :id />
    <div class="panel">
      <OutsideTitle :name="dexName('pokemon', id as DexId<'pokemon'>)" />
      <p>{{ t('gen.notIn', { games: t(`gen.games.${gen}`) }) }}</p>
    </div>
  </template>
  <div v-else class="panel">
    <p>{{ t('pokemon.notFound', { id, reg: REGULATION }) }}</p>
  </div>
</template>

<style scoped>
/* The sprite, centered in what's left over its weight, which sits at the bottom left. */
.sprite-col {
  flex: none;
  align-self: stretch;
  display: flex;
  flex-direction: column;
}
.sprite-col .sprite {
  margin: auto 0;
}
.weight {
  margin: 0;
  font-size: 0.85em;
}
/* Room above each section for the row of links stuck to the top, when scrolled to it; the moves' table headers stick
   under that row rather than behind it. */
.panel {
  scroll-margin-top: 48px;
}
:deep(.dex-table .head) {
  top: 37px;
}
.head {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: center;
}
.sprite {
  flex: none;
  width: 192px;
  height: 192px;
}
.icon-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
}
.facts {
  flex: 1 1 300px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.facts .entry-title {
  margin: 0;
}
.types {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.other-page {
  margin-left: 8px;
  font-weight: bold;
}
.origin {
  margin: 0;
}
.with-icon {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  vertical-align: middle;
}
.abilities {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 2px 10px;
  align-items: baseline;
  margin: 0;
}
.abilities dt {
  font-weight: bold;
}
.abilities .tag {
  margin-left: 4px;
}
.abilities dd {
  margin: 0;
}
/* Where there's hover, the descriptions are in the abilities' tooltips. */
@media (hover: hover) {
  .abilities {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 12px;
  }
  .abilities dd {
    display: none;
  }
}
.stats-col {
  flex: 1 1 260px;
  min-width: 0;
  max-width: 420px;
  margin-left: auto;
}
.stats {
  width: 100%;
  border-collapse: collapse;
}
.stats th {
  width: 1%;
  padding: 2px 8px 2px 0;
  text-align: left;
  font-weight: normal;
  white-space: nowrap;
}
.stats td.r {
  width: 1%;
  padding: 2px 8px 2px 0;
  text-align: right;
}
.bar-cell {
  width: 100%;
}
/* Its stats' heading, saying they're as the game shows them. */
/* A stat's bar, on a faint track. */
.track {
  position: relative;
  display: block;
  height: 10px;
  background: color-mix(in srgb, var(--border) 35%, transparent);
  border-radius: 2px;
}
.bar {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: 2px;
}
.stats .total td,
.stats .total th {
  padding-top: 6px;
  font-weight: bold;
}
/* Each label centered on what it's of: a row of chips, or the evolutions' tree, beside its first stage when there's
   one. */
.relations {
  display: grid;
  grid-template-columns: max-content minmax(0, 1fr);
  gap: 8px 10px;
  align-items: center;
  margin: 0;
}
.relations dd {
  margin: 0;
}
details {
  margin-top: 8px;
}
/* The games its moves are from, after the heading: as the heading's size, not its weight. */
.moves-games {
  font-weight: normal;
}
@media (max-width: 560px) {
  /* Phones: each label above what it's of, its chips the whole width. */
  .relations {
    grid-template-columns: minmax(0, 1fr);
    gap: 2px;
  }
  .relations dd + dt {
    margin-top: 8px;
  }
  .sprite-col {
    display: contents;
  }
  .sprite-col .sprite {
    margin: 0;
  }
  .weight {
    grid-column: 1 / -1;
    order: 1;
  }
  /* Phones: the name and types beside the sprite, then the rest of the facts and the stats below, at the left. */
  .head {
    display: grid;
    grid-template-columns: 96px minmax(0, 1fr);
    grid-template-areas:
      'sprite title'
      'sprite types';
    gap: 8px 12px;
  }
  .facts {
    display: contents;
  }
  .facts > * {
    grid-column: 1 / -1;
  }
  .facts .entry-title {
    grid-area: title;
    align-self: end;
  }
  .types {
    grid-area: types;
    align-self: start;
    flex-wrap: wrap;
  }
  .stats-col {
    grid-column: 1 / -1;
    margin: 8px 0 0;
  }
  .sprite {
    grid-area: sprite;
    width: 96px;
    height: 96px;
  }
  .icon-sprite :deep(.sheet-icon) {
    zoom: 0.5;
  }
  .abilities {
    grid-template-columns: minmax(0, 1fr);
  }
  .abilities dd {
    margin-bottom: 4px;
  }
}
</style>
