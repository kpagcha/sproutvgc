<script setup lang="ts">
import { computed } from 'vue'
import { RotateCcw, Undo2, Users } from '@lucide/vue'
import { t } from '@/i18n'
import type { BattleView } from '@/lib/sim/types'
import { winText } from '@/composables/useSideNames'
import SimName from '@/components/SimName.vue'

// The battle over, in the choices' place: who won, on a band in its side's color, and the Pokémon it has left, or that it's
// out of turns, and what's next: the same battle from its start, the teams, or the last turn taken back.
const props = defineProps<{ view: BattleView; busy: boolean; undo?: string }>()
const emit = defineEmits<{ again: []; teams: []; undo: [] }>()

const title = computed(() => {
  const { winner } = props.view
  if (winner === 'p1' || winner === 'p2') return winText(winner)
  return t(winner === 'limit' ? 'sim.limit' : 'sim.draw')
})
const left = computed(() => props.view.mons.filter((m) => m.ref.startsWith(props.view.winner ?? '-') && !m.fainted))
</script>

<template>
  <section class="panel banded over" :class="view.winner?.startsWith('p') ? view.winner : 'grey'">
    <h2 class="band">{{ title }}</h2>
    <p v-if="view.winner === 'limit'">{{ t('sim.limit.turns', { n: view.turn - 1 }) }}</p>
    <template v-if="left.length">
      <h3>{{ t('sim.standing') }}</h3>
      <ul>
        <li v-for="m in left" :key="m.ref">
          <SimName :view :mon="m.ref" />
          <span class="num">{{ t('sim.hp', { hp: m.hp, max: m.maxhp }) }}</span>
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
  margin: 0;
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
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 10px;
}
.num {
  font-variant-numeric: tabular-nums;
}
.next {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 16px;
}
</style>
