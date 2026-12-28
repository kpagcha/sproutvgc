<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { X } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { TYPES, type TypeId } from '@/data/types'
import { t, typeName } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Battler } from '@/lib/team'
import { defenseOf, offenseOf } from '@/lib/teamCoverage'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The team's type gaps, at the foot of the team builder's team: the types more of its Pokémon are weak to than resist,
// the worst first, each with who's weak to it and who resists it, and the types none of them hits super
// effectively. Of the whole team until the Pokémon brought to a battle are picked, four at most, the rest then dimmed
// and left out.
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
const weaknesses = computed<Weakness[]>(() => {
  const by = defenseOf(counted.value)
  const score = (w: Weakness) => w.weak.length - w.resist.length
  const worst = (w: Weakness) => w.weak.filter((x) => x.worst).length
  return TYPES.map((type) => ({
    type,
    weak: by[type].filter((x) => x.mult > 1).map((x) => ({ pokemon: x.pokemon, worst: x.mult >= 4 })),
    resist: by[type].filter((x) => x.mult < 1).map((x) => ({ pokemon: x.pokemon, immune: x.mult === 0 })),
  }))
    .filter((w) => score(w) > 0)
    .sort((a, b) => score(b) - score(a) || worst(b) - worst(a) || b.weak.length - a.weak.length)
})

// Null with no attacking moves among them yet.
const uncovered = computed<TypeId[] | null>(() => {
  const by = offenseOf(counted.value)
  if (!by.normal.length) return null
  return TYPES.filter((type) => !by[type].some((x) => x.mult > 1))
})

const name = (id: PokemonId) => refName(pokemon(id))
</script>

<template>
  <section class="gaps">
    <header class="part-strip">
      <h2>{{ t('builder.gaps') }}</h2>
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
          brought.length ? t('builder.gaps.count', { n: brought.length, of: BROUGHT }) : t('builder.gaps.whole')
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
    <div class="answers">
      <div class="answer">
        <h3>{{ t('builder.gaps.weak') }}</h3>
        <table v-if="weaknesses.length" class="weak">
          <thead>
            <tr>
              <th scope="col">{{ t('builder.gaps.type') }}</th>
              <th scope="col">{{ t('builder.coverage.weak') }}</th>
              <th scope="col">{{ t('builder.coverage.resists') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="w in weaknesses" :key="w.type">
              <th scope="row">
                <span class="type"
                  ><TypeIcon :type="w.type" /><b class="type-name">{{ typeName(w.type) }}</b></span
                >
              </th>
              <td>
                <span class="who">
                  <span v-for="(x, i) in w.weak" :key="i" v-tip="name(x.pokemon)" class="who-mon"
                    ><span class="sr-only">{{ name(x.pokemon) }}</span
                    ><PokemonIcon :id="x.pokemon" :scale="0.75" /><span v-if="x.worst" class="worst">4×</span></span
                  >
                </span>
              </td>
              <td>
                <span v-if="w.resist.length" class="who">
                  <span v-for="(x, i) in w.resist" :key="i" v-tip="name(x.pokemon)" class="who-mon"
                    ><span class="sr-only">{{ name(x.pokemon) }}</span
                    ><PokemonIcon :id="x.pokemon" :scale="0.75" /><span v-if="x.immune" class="immune">0×</span></span
                  >
                </span>
                <span v-else class="none">{{ t('builder.gaps.none') }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p v-else class="muted">{{ t('builder.gaps.noWeak') }}</p>
      </div>
      <div class="answer">
        <h3>
          {{ t('builder.gaps.uncovered') }} <span class="sub">{{ t('builder.gaps.uncoveredSub') }}</span>
        </h3>
        <p v-if="!uncovered" class="muted">{{ t('builder.coverage.noMoves') }}</p>
        <ul v-else-if="uncovered.length" class="open">
          <li v-for="type in uncovered" :key="type">
            <TypeIcon :type="type" /><b class="type-name">{{ typeName(type) }}</b>
          </li>
        </ul>
        <p v-else class="muted">{{ t('builder.gaps.covered') }}</p>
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
.part-strip h2 {
  margin: 0;
  font-size: inherit;
}
.bring {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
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
/* Its two answers side by side, a hairline between; one under the other on phones. */
.answers {
  display: grid;
  grid-template-columns: minmax(0, 3fr) minmax(0, 2fr);
  gap: 16px;
}
.answer + .answer {
  padding-left: 16px;
  border-left: 1px solid var(--line);
}
h3 {
  margin: 0 0 8px;
  font-size: 1.1em;
}
.sub {
  margin-left: 4px;
  font-size: 0.78em;
  font-weight: normal;
  color: var(--muted);
}
.answer p {
  margin: 0;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.weak {
  width: 100%;
  border-collapse: collapse;
}
.weak :is(th, td) {
  height: 32px;
  padding: 0 12px 0 0;
  font-weight: normal;
  text-align: left;
}
.weak thead th {
  height: auto;
  padding-bottom: 4px;
  font-size: 0.85em;
  color: var(--muted);
}
.weak tbody tr {
  border-top: 1px solid var(--line);
}
.weak th:first-child {
  width: 1%;
  white-space: nowrap;
}
.weak :is(th, td):last-child {
  width: 42%;
  padding-right: 0;
}
.type {
  display: flex;
  align-items: center;
  gap: 8px;
}
.who {
  display: flex;
  flex-wrap: wrap;
}
td:last-child .who {
  flex-wrap: nowrap;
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
.worst,
.immune {
  margin-right: 4px;
  font-size: 0.85em;
  font-weight: bold;
}
.worst,
.none {
  color: var(--bad);
}
.immune {
  color: var(--good);
}
.none {
  font-size: 0.85em;
  font-weight: bold;
}
.open {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.open li {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 9px 0 4px;
  background: var(--cell);
}
.open .type-name {
  font-size: 0.92em;
}
@media (max-width: 720px) {
  .weak :is(th, td):last-child {
    width: 90px;
  }
  /* The heading and the count on a line, the Pokémon across the one under it. */
  :root:root:root:root .part-strip {
    padding-block: 6px 8px;
  }
  .bring {
    display: contents;
  }
  .bring-label {
    margin-left: auto;
  }
  .bring-count {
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
  .answers {
    grid-template-columns: minmax(0, 1fr);
  }
  .answer + .answer {
    padding: 14px 0 0;
    border-top: 1px solid var(--line);
    border-left: 0;
  }
}
</style>
