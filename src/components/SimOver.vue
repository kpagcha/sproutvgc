<script setup lang="ts">
import { computed } from 'vue'
import { RotateCcw, Undo2, Users } from '@lucide/vue'
import { t } from '@/i18n'
import type { PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { plainName } from '@/lib/sim/words'
import { useSimShown } from '@/composables/useSimSettings'
import type { BattleView, MonView } from '@/lib/sim/types'
import { winText } from '@/composables/useSideNames'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonImage from '@/components/PokemonImage.vue'

// The battle over, in the choices' place: who won, on a band in its side's color, and the Pokémon it has left, by
// sprite and HP, or that it's
// out of turns, and what's next: the same battle from its start, the teams, or the last turn taken back.
const props = defineProps<{ view: BattleView; busy: boolean; undo?: string }>()
const emit = defineEmits<{ again: []; teams: []; undo: [] }>()

const title = computed(() => {
  const { winner } = props.view
  if (winner === 'p1' || winner === 'p2') return winText(winner)
  return t(winner === 'limit' ? 'sim.limit' : 'sim.draw')
})
const left = computed(() => props.view.mons.filter((m) => m.ref.startsWith(props.view.winner ?? '-') && !m.fainted))
const known = (id: string): id is PokemonId => id in POKEMON
const shown = useSimShown()
const pctOf = (m: MonView) => Math.ceil((m.hp / m.maxhp) * 100)
</script>

<template>
  <section class="panel banded over" :class="view.winner?.startsWith('p') ? view.winner : 'grey'">
    <h2 class="band">{{ title }}</h2>
    <p v-if="view.winner === 'limit'">{{ t('sim.limit.turns', { n: view.turn - 1 }) }}</p>
    <template v-if="left.length">
      <h3>{{ t('sim.standing') }}</h3>
      <ul>
        <li v-for="m in left" :key="m.ref">
          <PokemonImage v-if="known(m.species)" :id="m.species" class="sprite" :mon="POKEMON[m.species]" alt="">
            <PokemonIcon :id="m.species" />
          </PokemonImage>
          <b class="name">{{ plainName(view, m.ref) }}</b>
          <span class="bar" :class="{ low: m.hp <= m.maxhp / 4 }"
            ><span :style="{ width: `${(m.hp / m.maxhp) * 100}%` }"></span
            ><span class="hp">{{ shown.hp ? `${m.hp}/${m.maxhp} · ` : '' }}{{ pctOf(m) }}%</span></span
          >
        </li>
      </ul>
    </template>
    <div class="next">
      <button type="button" class="btn primary" :disabled="busy" @click="emit('again')">
        <RotateCcw :size="16" aria-hidden="true" />{{ t('sim.again') }}
      </button>
      <button type="button" class="btn" :disabled="busy" @click="emit('teams')">
        <Users :size="16" aria-hidden="true" />{{ t('sim.new') }}
      </button>
      <button v-if="undo" type="button" class="btn" :disabled="busy" @click="emit('undo')">
        <Undo2 :size="16" aria-hidden="true" />{{ undo }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.over {
  --side: var(--accent);
  margin: 0;
}
.over.p2 {
  --side: var(--opponent);
}
.band {
  font-size: 1.4em;
}
:root:root .over.p2 > .band {
  color: var(--opponent-text);
  background: var(--opponent);
}
p {
  margin: 0;
}
h3 {
  margin: 0 0 8px;
  font-size: 0.85em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
ul {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(200px, 100%), 1fr));
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Each on its side's color, its sprite beside its name over its HP. */
li {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: center;
  gap: 4px 10px;
  min-height: 88px;
  padding: 4px 12px 4px 6px;
  background: color-mix(in srgb, var(--side) 18%, var(--cell));
}
.sprite {
  display: grid;
  grid-row: 1 / span 2;
  place-items: center;
  width: 80px;
  height: 80px;
  object-fit: contain;
}
.sprite.pixel {
  image-rendering: pixelated;
}
.name {
  grid-column: 2;
  align-self: end;
  overflow-wrap: anywhere;
}
/* As on the field (`SimField`). */
.bar {
  position: relative;
  grid-column: 2;
  height: 16px;
  background: var(--groove);
}
.bar > :first-child {
  display: block;
  height: 100%;
  background: var(--side);
  box-shadow:
    inset 0 2px 0 rgb(255 255 255 / 0.18),
    inset 0 -2px 0 rgb(0 0 0 / 0.14);
}
.hp {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 0.86em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #ffffff;
  text-shadow:
    0 0 2px #000,
    0 0 2px #000;
}
.low .hp {
  font-weight: bold;
  color: var(--low);
  text-shadow:
    0 0 2px var(--groove),
    0 0 2px var(--groove);
}
.next {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
/* Across, however many fit on a row. */
@media (max-width: 720px) {
  .next .btn {
    flex: 1 0 auto;
  }
}
</style>
