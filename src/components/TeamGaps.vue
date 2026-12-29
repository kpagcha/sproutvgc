<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown, X } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { TYPES, type TypeId } from '@/data/types'
import { t, typeName } from '@/i18n'
import { refName } from '@/i18n/refName'
import { useOpenState } from '@/composables/useOpenState'
import type { Battler } from '@/lib/team'
import { defenseOf, offenseOf } from '@/lib/teamCoverage'
import PokemonIcon from '@/components/PokemonIcon'
import TeamCoverage from '@/components/TeamCoverage.vue'
import TypeIcon from '@/components/TypeIcon'

// The team's type gaps, a panel under the team builder's team: the types more of its Pokémon are weak to than resist,
// or two or more are and no more resist, the worst first, each with who's weak to it and, quietly after them, who resists it, and the types none of them hits super
// effectively. Of the whole team until the Pokémon brought to a battle are picked, four at most, the rest then dimmed
// and left out. At its foot, folded, every type, defending and attacking, a chart each (`TeamCoverage`).
const props = defineProps<{ members: readonly Battler[] }>()

/** How many a battle takes. */
const BROUGHT = 4

const picked = shallowRef<number[]>([])
const slots = computed(() => props.members.flatMap((m, slot) => (m.as ? [{ slot, id: m.as }] : [])))
// Those picked that are still there: a slot emptied since is out.
const brought = computed(() => picked.value.filter((i) => slots.value.some((s) => s.slot === i)))
const full = computed(() => brought.value.length >= BROUGHT)
const toggle = (slot: number) =>
  (picked.value = brought.value.includes(slot) ? brought.value.filter((i) => i !== slot) : [...brought.value, slot])

const counted = computed(() =>
  brought.value.length ? props.members.filter((_, i) => brought.value.includes(i)) : props.members,
)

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
  <section class="panel banded gaps">
    <h2 class="band">{{ t('builder.gaps') }}</h2>
    <header class="part-strip first">
      <div class="bring" role="group" :aria-label="t('builder.gaps.bring')">
        <span class="bring-label">{{ t('builder.gaps.bring') }}</span>
        <span class="bring-mons">
          <button
            v-for="s in slots"
            :key="s.slot"
            v-tip.brief="name(s.id)"
            type="button"
            class="bring-mon"
            :class="{ on: brought.includes(s.slot), out: brought.length && !brought.includes(s.slot) }"
            :aria-pressed="brought.includes(s.slot)"
            :aria-label="name(s.id)"
            :disabled="full && !brought.includes(s.slot)"
            @click="toggle(s.slot)"
          >
            <PokemonIcon :id="s.id" />
          </button>
        </span>
        <!-- Its room kept, so the icons don't move as they're picked. -->
        <span class="bring-count" aria-live="polite">{{
          brought.length
            ? t('builder.gaps.count', { n: brought.length, of: BROUGHT })
            : t(slots.length > BROUGHT ? 'builder.gaps.pick' : 'builder.gaps.whole', { n: BROUGHT })
        }}</span>
        <button
          v-tip="t('builder.gaps.whole')"
          type="button"
          class="bring-clear"
          :class="{ unseen: !brought.length }"
          :disabled="!brought.length"
          :aria-label="t('builder.gaps.whole')"
          @click="picked = []"
        >
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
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
}
.gaps > .band {
  font-family: var(--font-display, inherit);
  font-size: inherit;
  font-weight: bold;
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
.bring {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-block: 4px;
  letter-spacing: 0;
  text-transform: none;
}
.bring-mons {
  display: flex;
  background: var(--cell);
  border: 1px solid var(--ink);
}
.bring-mon {
  display: flex;
  padding: 1px 2px;
  line-height: 0;
  background: none;
  border: 0;
  cursor: pointer;
}
.bring-mon + .bring-mon {
  border-left: 1px solid var(--line);
}
.bring-mon:hover:not(:disabled) {
  background: var(--hover);
}
.bring-mon.on {
  background: var(--sel);
  box-shadow: var(--sunk);
}
.bring-mon.on:hover {
  background: var(--sel-hover);
}
.bring-mon.out :deep(.sheet-icon) {
  opacity: 0.4;
  filter: grayscale(1);
}
.bring-mon:disabled {
  cursor: default;
}
.bring-mon:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.bring-count {
  min-width: 6.5em;
  font-variant-numeric: tabular-nums;
}
/* Back to the whole team, over the room the count leaves. */
.bring-clear {
  display: flex;
  margin-left: -34px;
  padding: 5px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.bring-clear.unseen {
  visibility: hidden;
}
.bring-clear:hover {
  color: var(--text);
  background: var(--hover);
}
.bring-clear:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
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
  /* The heading and the count on a line, the Pokémon across the one under it. */
  :root:root:root:root .part-strip {
    padding-block: 6px 8px;
  }
  .bring {
    display: contents;
  }
  /* A chip wider than the screen: who resists under who's weak. */
  .gaps li {
    flex-wrap: wrap;
    max-width: 100%;
  }
  .bring-count {
    margin-left: auto;
    min-width: 0;
  }
  .bring-clear {
    margin-left: -8px;
  }
  .bring-clear.unseen {
    display: none;
  }
  .bring-mons {
    order: 1;
    flex-basis: 100%;
  }
  .bring-mon {
    flex: 1;
    justify-content: center;
    padding: 3px 0;
  }
}
</style>
