<script setup lang="ts">
import { useId } from 'vue'
import { Play } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import { GOAL_OPTIONS, GOALS, type Goal } from '@/lib/solverGoal'
import GoalParts from '@/components/GoalParts.vue'

// The damage solver's goal, one choice over What fits: what it works out of each side (`GOALS`), under its question, a
// heading, as the speed solver's: one joined bar, each cell its name and what it works out as the bands' dashed chips
// (Custom, what's worked out now), the one picked washed and outlined in the text's color, a play mark before its name.
// The one picked stays picked as parts are set or worked out from the bands and panels; moving on to what fits, the
// page asks to tidy them up where they're not the goal's.
const props = defineProps<{
  ids: { a: PokemonId | null; b: PokemonId | null }
  /** Whether a side's item can't be another (a Mega's stone, Ogerpon's mask), never worked out. */
  fixed: { a: boolean; b: boolean }
}>()
const goal = defineModel<Goal>('goal', { required: true })
const work = defineModel<OpponentUnknowns>('work', { required: true })
const workYours = defineModel<OpponentUnknowns>('workYours', { required: true })
const emit = defineEmits<{ changed: []; custom: [] }>()

const labelId = useId()
function pick(g: Goal) {
  goal.value = g
  if (g === 'custom') return void emit('custom')
  workYours.value = { ...GOALS[g].a }
  work.value = { ...GOALS[g].b }
  emit('changed')
}
const workOf = (g: Goal) => (g === 'custom' ? { a: workYours.value, b: work.value } : GOALS[g])
</script>

<template>
  <div class="goal" role="radiogroup" :aria-labelledby="labelId">
    <h3 :id="labelId" class="label">{{ t('calc.goal.label') }}</h3>
    <div class="cards">
      <label v-for="g in GOAL_OPTIONS" :key="g" class="card" :class="{ on: goal === g }">
        <input :checked="goal === g" type="radio" :name="labelId" :value="g" class="radio" @change="pick(g)" />
        <span class="head"
          ><Play class="play" :size="10" aria-hidden="true" /><span class="title">{{ t(`calc.goal.${g}`) }}</span></span
        >
        <GoalParts :work="workOf(g)" :ids="props.ids" :fixed="props.fixed" each />
      </label>
    </div>
  </div>
</template>

<style scoped>
.goal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.label {
  margin: 0;
  font-size: 1.125em;
}
/* One joined bar, as the speed solver's goals. Two by two on phones. */
.cards {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--border);
}
@media (max-width: 699px) {
  .cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .card:nth-child(3) {
    border-left: 0;
  }
  .card:nth-child(n + 3) {
    border-top: 1px solid var(--border);
  }
}
.card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
  padding: 6px 10px;
  font-size: 0.9375em;
  background: var(--panel-alt);
  cursor: pointer;
}
.card + .card {
  border-left: 1px solid var(--border);
}
.card:hover {
  background: color-mix(in srgb, var(--text) 6%, var(--panel-alt));
}
/* The one picked: a wash of the text's color, outlined in it; no side colors. */
.card.on {
  background: color-mix(in srgb, var(--text) 10%, var(--panel));
  box-shadow: inset 0 0 0 2px var(--text);
}
.card:focus-within {
  z-index: 1;
  outline: 2px solid var(--accent);
  outline-offset: 2px;
}
.radio {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.head {
  display: flex;
  align-items: center;
  gap: 6px;
}
.play {
  display: none;
  flex: none;
  color: var(--text);
  fill: currentColor;
}
.card.on .play {
  display: block;
}
.title {
  font-weight: bold;
}
</style>
