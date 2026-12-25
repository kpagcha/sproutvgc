<script setup lang="ts">
import { computed, useId } from 'vue'
import { Play } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import {
  anyWorked,
  EVERYTHING,
  GOAL_OPTIONS,
  GOAL_PARTS,
  GOALS,
  goalOf,
  NOTHING,
  type BuildSource,
  type ItemSource,
  type Goal,
  type GoalPart,
} from '@/lib/solverGoal'
import GoalParts from '@/components/GoalParts.vue'
import PokemonIcon from '@/components/PokemonIcon'

// The damage solver's question, over the hits: the opponent's build or your spread, one joined bar as the speed
// solver's, side by side (a card per line on phones, so their chips don't wrap), each its name and what it works out
// as the bands' dashed chips (Your spread's opponent muted: worked out, but not what's asked), the one picked washed and outlined in
// the text's color, a play mark before its name. Under it, the one place what's unknown of each side is set: for the
// opponent's build, which of its parts; for your spread, which of yours to find, and the opponent at its likely builds
// (which of its parts unknown, all at first) or at its known build (as set on its panel). The goal follows from them
// (`goalOf`): anything of yours to find, your spread. A side with no usage data has no item box (no items to try, so
// it's as set) and says so under its row; the opponent's likely builds, any build then, every spread counting the same;
// a Mega going by its base forme's data, said so too. Before both are picked, all of it muted, the goal picked too.
const props = defineProps<{
  ids: { a: PokemonId | null; b: PokemonId | null }
  /** Whether a side's item can't be another (a Mega's stone, Ogerpon's mask), never worked out. */
  fixed: { a: boolean; b: boolean }
  /** Where each side's builds come from: its usage data, its base forme's, or none. */
  sources: { a: BuildSource; b: BuildSource }
  /** Where the items tried for each side come from. */
  itemSources: { a: ItemSource; b: ItemSource }
  /** The regulation whose tournaments' items are tried, where they are. */
  itemsFrom?: string
  /** Each side's Pokémon as picked (a Mega's base forme, whose data it goes by). */
  bases: { a: PokemonId | null; b: PokemonId | null }
  /** Before both are picked: a preview, the goal picked shown as the others are. */
  idle?: boolean
}>()
const work = defineModel<OpponentUnknowns>('work', { required: true })
const workYours = defineModel<OpponentUnknowns>('workYours', { required: true })
const emit = defineEmits<{ changed: [] }>()

const labelId = useId()
const againstId = useId()
const goal = computed(() => goalOf({ a: workYours.value, b: work.value }))
/** A goal picked: yours' as its defaults, the opponent's kept where something of it is worked out. */
function pick(g: Goal) {
  if (g === goal.value) return
  workYours.value = { ...GOALS[g].a }
  if (!anyWorked(work.value)) work.value = { ...GOALS[g].b }
  emit('changed')
}
/** Each goal's chips: the one picked as it is now, the other as it would start. */
const workOf = (g: Goal) =>
  g === goal.value
    ? { a: workYours.value, b: work.value }
    : { a: GOALS[g].a, b: anyWorked(work.value) ? work.value : GOALS[g].b }

/** A side's parts that can be worked out: its item not where it can't be another, nor with none to try. */
const partsOf = (s: 'a' | 'b') =>
  GOAL_PARTS.filter((p) => !(p === 'item' && (props.fixed[s] || props.itemSources[s] === 'none')))
const nameOf = (id: PokemonId | null) => (id ? refName(pokemon(id)) : '')
/** What a side's row says of its data: none, or its base forme's; and its items the tournaments', worked out. */
const noteOf = (s: 'a' | 'b') => {
  const src = props.sources[s]
  const mon = nameOf(props.ids[s])
  const notes: string[] = []
  if (src === 'none' && (props.itemSources[s] === 'none' || props.fixed[s]))
    notes.push(t(s === 'a' ? 'calc.goal.noDataYours' : 'calc.goal.noDataTheirs', { mon }))
  else if (src === 'none' && s === 'b') notes.push(t('calc.goal.noSpreadsTheirs', { mon }))
  if (src === 'base' && s === 'b') notes.push(t('calc.goal.fromBase', { base: nameOf(props.bases.b) }))
  if (props.itemSources[s] === 'tournaments' && props.itemsFrom && !props.fixed[s] && on(s, 'item'))
    notes.push(t('calc.itemsFrom', { reg: props.itemsFrom }))
  return notes.join(' ')
}
const PART_LABELS: Record<GoalPart, 'builder.item' | 'builder.nature' | 'builder.points'> = {
  item: 'builder.item',
  nature: 'builder.nature',
  points: 'builder.points',
}
/** Whether a part is worked out, its box ticked. */
const on = (s: 'a' | 'b', p: GoalPart) => (s === 'a' ? workYours.value : work.value)[p]
/** The last part ticked can't be unticked where something must be worked out: the opponent's for its build, yours for
 * your spread (unticked, it'd be the other goal). The opponent's, for your spread, goes to Known build instead. */
const locked = (s: 'a' | 'b', p: GoalPart) =>
  on(s, p) && partsOf(s).filter((q) => on(s, q)).length === 1 && (s === 'a' || goal.value === 'build')
function tick(s: 'a' | 'b', p: GoalPart, v: boolean) {
  if (s === 'a') workYours.value = { ...workYours.value, [p]: v }
  else work.value = { ...work.value, [p]: v }
  emit('changed')
}

/** For your spread, the opponent at its likely builds (something of it unknown) or at its known build. */
const buildOptions = computed(() => [
  { value: 'likely' as const, label: t(props.sources.b === 'none' ? 'calc.builds.any' : 'calc.builds.likely') },
  { value: 'this' as const, label: t('calc.builds.this') },
])
const opponentAt = computed({
  get: () => (anyWorked(work.value) ? 'likely' : 'this'),
  set: (v: 'likely' | 'this') => {
    work.value = v === 'likely' ? { ...EVERYTHING } : { ...NOTHING }
    emit('changed')
  },
})
</script>

<template>
  <div class="goal">
    <div class="question" role="radiogroup" :aria-labelledby="labelId">
      <h3 class="solver-strip first">
        <span class="step-n">2</span><span :id="labelId">{{ t('calc.goal.label') }}</span>
      </h3>
      <div class="cards">
        <label v-for="g in GOAL_OPTIONS" :key="g" class="card" :class="{ on: goal === g && !idle }">
          <input :checked="goal === g" type="radio" :name="labelId" :value="g" class="radio" @change="pick(g)" />
          <span class="head"
            ><Play class="play" :size="10" aria-hidden="true" /><span class="title">{{
              t(`calc.goal.${g}`)
            }}</span></span
          >
          <GoalParts
            v-if="!idle"
            :work="workOf(g)"
            :ids="props.ids"
            :fixed="props.fixed"
            each
            :quiet="g === 'need' ? 'b' : undefined"
          />
        </label>
      </div>
    </div>

    <!-- What's unknown of each side, the one place it's set. -->
    <div class="rows">
      <!-- Your spread: what of yours to find. -->
      <div v-if="goal === 'need'" class="row">
        <span class="who"
          ><PokemonIcon v-if="ids.a" :id="ids.a" /><span class="row-label">{{ t('calc.goal.find') }}</span></span
        >
        <span class="ticks">
          <label v-for="p in partsOf('a')" :key="p" class="tick" :class="{ on: on('a', p), locked: locked('a', p) }">
            <input
              type="checkbox"
              :checked="on('a', p)"
              :disabled="locked('a', p)"
              @change="tick('a', p, ($event.target as HTMLInputElement).checked)"
            />{{ t(PART_LABELS[p]) }}
          </label>
        </span>
        <span v-if="noteOf('a')" class="note muted">{{ noteOf('a') }}</span>
      </div>
      <!-- The opponent: for your spread, at its likely builds or its known build; what of it is unknown. -->
      <div class="row">
        <span class="who"
          ><PokemonIcon v-if="ids.b" :id="ids.b" /><span class="row-label">{{
            t(goal === 'need' ? 'calc.goal.opponent' : 'calc.goal.unknown')
          }}</span></span
        >
        <!-- Against its likely builds or its known build: radios drawn as the ticks are. -->
        <span v-if="goal === 'need'" class="ticks" role="radiogroup" :aria-labelledby="againstId">
          <span :id="againstId" class="muted ticks-label">{{ t('calc.goal.against') }}</span>
          <label v-for="o in buildOptions" :key="o.value" class="tick either" :class="{ on: opponentAt === o.value }">
            <input
              type="radio"
              :name="againstId"
              :value="o.value"
              :checked="opponentAt === o.value"
              @change="opponentAt = o.value"
            />{{ o.label }}
          </label>
        </span>
        <span v-if="goal === 'build' || opponentAt === 'likely'" class="ticks">
          <span v-if="goal === 'need'" class="muted ticks-label">{{ t('calc.goal.unknown') }}</span>
          <label v-for="p in partsOf('b')" :key="p" class="tick" :class="{ on: on('b', p), locked: locked('b', p) }">
            <input
              type="checkbox"
              :checked="on('b', p)"
              :disabled="locked('b', p)"
              @change="tick('b', p, ($event.target as HTMLInputElement).checked)"
            />{{ t(PART_LABELS[p]) }}
          </label>
        </span>
        <span v-if="noteOf('b') && (goal === 'build' || opponentAt === 'likely')" class="note muted">{{
          noteOf('b')
        }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.goal {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.question {
  display: flex;
  flex-direction: column;
}
/* One joined bar, as the speed solver's goals: side by side, a card per line on phones (see below). */
.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  border: 1px solid var(--line);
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
  border-left: 1px solid var(--line);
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
  outline: 3px solid var(--focus);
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
/* What's unknown: a row per side, its icon and what it says, then its choices. */
.rows {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
}
.who {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 8em;
  font-size: 0.875em;
  font-weight: bold;
}
.ticks {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.ticks-label {
  font-size: 0.875em;
}
.tick {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  min-height: 28px;
  padding: 2px 9px 2px 7px;
  font-size: 0.875em;
  background: var(--cell);
  border: 1px solid var(--line);
  cursor: pointer;
}
.tick:hover:not(.locked) {
  background: var(--hover);
}
/* Worked out: switched on. One of two, always one picked: the quieter yellow. */
.tick.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.tick.either.on {
  background: var(--sel-quiet);
}
.tick.on:not(.either, .locked):hover {
  background: var(--sel-hover);
}
.tick:has(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.tick input {
  margin: 0;
  accent-color: var(--text);
}
.tick input:focus-visible {
  outline: none;
}
.tick.on input {
  accent-color: var(--sel-text);
}
/* What a side's data says (none, or its base forme's), on a line of its own under its choices. */
.note {
  flex-basis: 100%;
  font-size: 0.8125em;
}
/* The last one ticked, which something must be: shown, not taken away. */
.tick.locked {
  cursor: default;
}
/* On phones, a card per line, its chips after its name (under it where they don't fit), so a card's chips don't wrap. */
@media (max-width: 720px) {
  .tick {
    min-height: 34px;
  }
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
  .card {
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 12px;
  }
  .card + .card {
    border-left: none;
    border-top: 1px solid var(--line);
  }
}
</style>
