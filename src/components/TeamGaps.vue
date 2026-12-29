<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { TYPES, type TypeId } from '@/data/types'
import { t, typeName } from '@/i18n'
import { refName } from '@/i18n/refName'
import { useOpenState } from '@/composables/useOpenState'
import { broughtOf, type Battler } from '@/lib/team'
import { defenseOf, offenseOf } from '@/lib/teamCoverage'
import PokemonIcon from '@/components/PokemonIcon'
import TeamCoverage from '@/components/TeamCoverage.vue'
import TypeIcon from '@/components/TypeIcon'

// The team's type gaps, a panel under the team builder's team: the types more of its Pokémon are weak to than resist,
// or two or more are and no more resist, the worst first, each with who's weak to it and, quietly after them, who resists it, and the types none of them hits super
// effectively. Of the Pokémon brought to a battle, once picked in the strip at the page's top (`TeamStrip`). At its foot, folded, every type, defending and attacking, a chart each (`TeamCoverage`).
const props = defineProps<{ members: readonly Battler[] }>()

const counted = computed(() => broughtOf(props.members))

interface Weakness {
  type: TypeId
  weak: { pokemon: PokemonId; worst: boolean }[]
  resist: { pokemon: PokemonId; immune: boolean }[]
}
/** Two or more are weak to it, or one doubly: the rest any team has a few of. */
const serious = (w: Weakness) => w.weak.length > 1 || w.weak.some((x) => x.worst)
const weaknesses = computed<Weakness[]>(() => {
  const by = defenseOf(counted.value)
  const score = (w: Weakness) => w.weak.length - w.resist.length
  const worst = (w: Weakness) => w.weak.filter((x) => x.worst).length
  return TYPES.map((type) => ({
    type,
    weak: by[type].filter((x) => x.mult > 1).map((x) => ({ pokemon: x.pokemon, worst: x.mult >= 4 })),
    resist: by[type].filter((x) => x.mult < 1).map((x) => ({ pokemon: x.pokemon, immune: x.mult === 0 })),
  }))
    .filter((w) => score(w) > 0 || (w.weak.length >= 2 && score(w) === 0))
    .sort(
      (a, b) =>
        Number(serious(b)) - Number(serious(a)) ||
        score(b) - score(a) ||
        worst(b) - worst(a) ||
        b.weak.length - a.weak.length,
    )
})

// What their moves don't hit super effectively: its heading and the types it's of. With more than half of the types, the
// few they do instead, the shorter answer; a sentence alone with every type or none. Null with no attacking moves yet.
const offense = computed<{ head: string; types: TypeId[] } | null>(() => {
  const by = offenseOf(counted.value)
  if (!by.normal.length) return null
  const hit = TYPES.filter((type) => by[type].some((x) => x.mult > 1))
  if (hit.length === TYPES.length) return { head: t('builder.gaps.covered'), types: [] }
  if (!hit.length) return { head: t('builder.gaps.noneCovered'), types: [] }
  return hit.length < TYPES.length / 2
    ? { head: t('builder.gaps.only'), types: hit }
    : { head: t('builder.gaps.uncovered'), types: TYPES.filter((type) => !hit.includes(type)) }
})

// Every type, folded until unfolded, then as last left.
const { open: allOpen, toggle: toggleAll } = useOpenState('sproutvgc.builder.allTypesOpen', false)

const name = (id: PokemonId) => refName(pokemon(id))
/** Who resists it, then who's immune, each group with its word after it. */
const resisting = (w: Weakness) =>
  [false, true].flatMap((immune) => {
    const mons = w.resist.filter((x) => x.immune === immune).map((x) => x.pokemon)
    if (!mons.length) return []
    const word = immune ? 'builder.gaps.immune' : mons.length === 1 ? 'builder.gaps.oneResists' : 'builder.gaps.resist'
    return [{ mons, word: t(word) }]
  })
</script>

<template>
  <section class="panel drawer gaps">
    <header class="part-strip">
      <h2>{{ t('builder.gaps') }}</h2>
      <!-- Which Pokémon it counts, and picking them. -->
      <slot name="brought" />
    </header>
    <div>
      <div class="answer">
        <h3>{{ t('builder.gaps.weak') }}</h3>
        <ul v-if="weaknesses.length" class="weak">
          <li v-for="w in weaknesses" :key="w.type" :class="{ lone: !serious(w) }">
            <span class="against">
              <TypeIcon :type="w.type" />
              <b class="type-name">{{ typeName(w.type) }}</b>
              <span class="who">
                <span v-for="(x, i) in w.weak" :key="i" v-tip="name(x.pokemon)" class="who-mon"
                  ><span class="sr-only">{{ name(x.pokemon) }}</span
                  ><PokemonIcon :id="x.pokemon" :scale="0.75" /><span v-if="x.worst" class="worst">4×</span></span
                >
              </span>
            </span>
            <span v-if="w.resist.length" class="resist">
              <span v-for="g in resisting(w)" :key="g.word" class="resist-group">
                <span v-for="(id, i) in g.mons" :key="i" v-tip="name(id)" class="who-mon"
                  ><span class="sr-only">{{ name(id) }}</span
                  ><PokemonIcon :id="id" :scale="0.75"
                /></span>
                {{ g.word }}
              </span>
            </span>
          </li>
        </ul>
        <p v-else class="muted">{{ t('builder.gaps.noWeak') }}</p>
      </div>
      <div class="answer">
        <h3>{{ offense ? offense.head : t('builder.gaps.uncovered') }}</h3>
        <p v-if="!offense" class="muted">{{ t('builder.coverage.noMoves') }}</p>
        <ul v-else-if="offense.types.length" class="open">
          <li v-for="type in offense.types" :key="type">
            <TypeIcon :type="type" /><b class="type-name">{{ typeName(type) }}</b>
          </li>
        </ul>
      </div>
    </div>
    <div class="all" :class="{ unfolded: allOpen }">
      <h3 class="part-strip">
        <button type="button" class="fold" :aria-expanded="allOpen" aria-controls="all-types" @click="toggleAll">
          {{ t('builder.gaps.all') }}<ChevronDown class="fold-chevron" :size="16" aria-hidden="true" />
        </button>
      </h3>
      <div v-if="allOpen" id="all-types">
        <h4>{{ t('builder.gaps.defending') }}</h4>
        <TeamCoverage side="def" :members="counted" />
        <h4>{{ t('builder.gaps.attacking') }}</h4>
        <TeamCoverage side="atk" :members="counted" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.gaps {
  --icon-scale: 1;
}
.part-strip {
  flex-wrap: wrap;
  gap: 4px 12px;
  justify-content: space-between;
}
.part-strip h2 {
  margin: 0;
  font-size: inherit;
}
.gaps > .part-strip {
  position: relative;
  min-height: 38px;
}
@media (max-width: 720px) {
  .gaps > .part-strip {
    padding-block: 0;
  }
}
/* Every type, at its foot: its strip all of it the button. */
.gaps {
  padding-bottom: 0;
}
.all {
  margin-top: 16px;
}
.all.unfolded {
  padding-bottom: 16px;
}
.all:not(.unfolded) {
  --strip-gap: 0px;
}
:root:root:root:root .all:not(.unfolded) .part-strip {
  border-bottom: 0;
}
:root:root:root:root .all .part-strip {
  padding: 0;
}
.fold {
  display: flex;
  flex: 1;
  align-items: center;
  justify-content: space-between;
  min-height: 40px;
  padding: 0 var(--panel-pad);
  font: inherit;
  letter-spacing: inherit;
  text-transform: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.fold:hover {
  background: var(--hover);
}
.fold:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.fold-chevron {
  transition: transform 0.15s;
}
.unfolded .fold-chevron {
  transform: rotate(180deg);
}
@media (max-width: 720px) {
  .fold {
    min-height: 46px;
  }
}
h4 {
  margin: 0 0 8px;
  font-size: 1.1em;
}
.coverage + h4 {
  margin-top: 20px;
}
/* Its two answers one over the other, a hairline between, each only as tall as its own list: its heading, then its types
   under it, across. */
.answer + .answer {
  margin-top: 14px;
  padding-top: 14px;
  border-top: 1px solid var(--line);
}
h3 {
  margin: 0;
  font-size: 1.1em;
  line-height: 1.3;
}
.answer p {
  margin: 0;
}
.answer h3 + :is(p, ul) {
  margin-top: 8px;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* A chip a type, as wide as what's in it: who's weak to it, then, past a hairline, who resists it. */
.weak,
.open {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.gaps li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 32px;
  padding: 0 9px 0 4px;
  background: var(--cell);
}
.gaps .type-name {
  font-size: 0.92em;
}
/* One Pokémon's alone, quieter: no fill. */
.gaps .lone {
  padding-left: 0;
  background: none;
}
.lone .type-name {
  font-weight: normal;
}
/* Its type badges flat, as the slots'. */
:root:root .gaps :deep(.type-badge) {
  box-shadow: none;
}
.against {
  display: flex;
  align-items: center;
  gap: 6px;
}
.who {
  display: flex;
}
.who-mon {
  display: inline-flex;
  align-items: center;
}
/* Out of sight, still read out. */
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.worst {
  font-size: 0.85em;
  font-weight: bold;
  color: var(--bad);
}
.resist {
  display: flex;
  gap: 0 10px;
  align-self: stretch;
  align-items: center;
  margin-left: 2px;
  padding-left: 6px;
  font-size: 0.85em;
  color: var(--muted);
  border-left: 1px solid color-mix(in srgb, var(--text) 20%, transparent);
}
.resist-group {
  display: inline-flex;
  gap: 4px;
  align-items: center;
}
@media (max-width: 720px) {
  /* A chip wider than the screen: who resists under who's weak. */
  .gaps li {
    flex-wrap: wrap;
    max-width: 100%;
  }
}
</style>
