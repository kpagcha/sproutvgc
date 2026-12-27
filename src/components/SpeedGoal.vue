<script setup lang="ts">
import { computed, useId } from 'vue'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { ALL_UNKNOWN, NONE_UNKNOWN, speedGoalOf, type SpeedGoal, type Unknowns } from '@/lib/speedReverse'
import PokemonIcon from '@/components/PokemonIcon'

// The speed solver's goal, as the damage solver's (`SolverGoal`): the opponent's build, or yours; and under it the one place
// what's unknown is set, its nature, its Speed points or both. For yours, the opponent's
// parts too: none unknown, it's at the build set on its panel; both, at every build it's run at.
const props = defineProps<{
  ids: { a: PokemonId | null; b: PokemonId | null }
  work: { a: Unknowns; b: Unknowns }
}>()
const emit = defineEmits<{ work: [w: { a: Unknowns; b: Unknowns }] }>()

const labelId = useId()
const GOALS = ['build', 'need'] as const
const goal = computed(() => speedGoalOf(props.work.a))
/** The one worked out. */
const side = computed(() => (goal.value === 'need' ? 'a' : 'b'))
function pick(g: SpeedGoal) {
  if (g === goal.value) return
  emit(
    'work',
    g === 'need' ? { a: ALL_UNKNOWN, b: NONE_UNKNOWN } : { a: NONE_UNKNOWN, b: { nature: false, points: true } },
  )
}
/** A line in words, for whom its icon isn't read out. */
const labelOf = (s: 'a' | 'b') =>
  s === side.value && goal.value === 'need'
    ? t('calc.goal.find')
    : `${t('compare.opponent')}: ${t('calc.goal.unknown')}`
const PARTS = ['nature', 'points'] as const
/** A line of ticks a side with something to set: the one to find, then, for yours, what's unknown of the opponent. */
const lines = computed(() => (goal.value === 'need' ? (['a', 'b'] as const) : (['b'] as const)))
/** The last one ticked of the one to find stays: something must be worked out. The opponent can be known whole. */
const locked = (s: 'a' | 'b', p: keyof Unknowns) =>
  s === side.value && props.work[s][p] && PARTS.filter((q) => props.work[s][q]).length === 1
const tick = (s: 'a' | 'b', p: keyof Unknowns, v: boolean) =>
  emit('work', { ...props.work, [s]: { ...props.work[s], [p]: v } })
</script>

<template>
  <div class="goal">
    <div class="cards" role="radiogroup" :aria-label="t('reverse.goal.label')">
      <label v-for="g in GOALS" :key="g" class="card" :class="{ on: goal === g }">
        <input :checked="goal === g" type="radio" :name="labelId" :value="g" class="radio" @change="pick(g)" />
        <PokemonIcon v-if="ids[g === 'need' ? 'a' : 'b']" :id="ids[g === 'need' ? 'a' : 'b']!" />{{
          t(`reverse.goal.${g}`)
        }}
      </label>
    </div>
    <div class="rows">
      <div v-for="s in lines" :key="s" class="row" role="group" :aria-label="labelOf(s)">
        <span class="row-label" aria-hidden="true"
          ><template v-if="s !== side"
            ><span class="wide">{{ t('calc.goal.against') }}</span
            ><span class="narrow">{{ t('calc.goal.unknown') }}</span></template
          ><template v-else>{{ t(goal === 'need' ? 'calc.goal.find' : 'calc.goal.unknown') }}</template
          ><PokemonIcon v-if="ids[s]" :id="ids[s]!" :scale="0.75" /><span v-if="s !== side" class="wide">{{
            t('reverse.goal.unknown')
          }}</span></span
        >
        <label v-for="p in PARTS" :key="p" class="tick" :class="{ on: work[s][p], locked: locked(s, p) }">
          <input
            type="checkbox"
            :checked="work[s][p]"
            :disabled="locked(s, p)"
            @change="tick(s, p, ($event.target as HTMLInputElement).checked)"
          />{{ t(p === 'nature' ? 'speed.natureLabel' : 'speed.pointsLabel') }}
        </label>
      </div>
    </div>
  </div>
</template>

<style scoped>
.goal {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* The two, one joined bar, the one picked in the quieter yellow: one always is. */
.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--ink);
}
.card {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 0;
  min-height: 38px;
  padding: 2px 8px;
  font-weight: bold;
  background: var(--cell);
  cursor: pointer;
}
.card :deep(.sheet-icon) {
  margin-block: -6px;
}
.card:hover {
  background: var(--hover);
}
.card.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.card:has(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.radio {
  position: absolute;
  opacity: 0;
  pointer-events: none;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* What to find and against what, read as one line where there's room. */
.rows {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 14px;
}
.narrow {
  display: none;
}
.row-label :deep(.sheet-icon) {
  margin: -6px -2px;
}
/* Its word, then whose it is. */
.row-label {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  font-size: 0.875em;
  color: var(--muted);
}
.tick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 30px;
  padding: 2px 9px 2px 7px;
  font-size: 0.875em;
  background: var(--cell);
  border: 1px solid var(--line);
  cursor: pointer;
}
.tick:hover:not(.locked) {
  background: var(--hover);
}
.tick.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.tick.on:not(.locked):hover {
  background: var(--sel-hover);
}
.tick.locked {
  cursor: default;
}
.tick:has(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.tick input {
  margin: 0;
  accent-color: var(--text);
}
.tick.on input {
  accent-color: var(--sel-text);
}
@media (max-width: 720px) {
  .card {
    min-height: 42px;
    padding-inline: 4px;
    font-size: 0.93em;
  }
  .tick {
    min-height: 34px;
    gap: 4px;
    padding-inline: 5px 7px;
  }
  .row {
    gap: 5px;
  }
  /* No room for both words: what's unknown, and of whom. */
  .wide {
    display: none;
  }
  .narrow {
    display: inline;
  }
  .row-label {
    min-width: 7em;
  }
}
</style>
