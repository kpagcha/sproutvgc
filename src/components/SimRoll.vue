<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { wholePct } from '@/components/calcKo'
import { outcomeName, outcomeText, rollName } from '@/lib/sim/words'
import type { BattleView, Dealt, Roll } from '@/lib/sim/types'

// A roll's outcomes, to choose one: side by side while they're few, else in a list; a damage roll's lowest, average and
// highest side by side, every one of them in a list after. The one it has pressed in, yellow once it's the reader's, who
// can let it go back to the likeliest. A damage roll's say what they'd take, where that's known (`dealt`).
const props = defineProps<{
  roll: Roll
  view: BattleView
  busy?: boolean
  dealt?: Record<string, Dealt>
  /** Before the turn's played: the one it has can be set too, so the odds count on it, and pressed again is let go. */
  letsGo?: boolean
  /** It comes out at random unless set: none is marked until then. */
  random?: boolean
  /** Its outcomes without their chances. */
  plain?: boolean
}>()
const emit = defineEmits<{ choose: [value: string | null] }>()

const nameOf = (o: Roll['options'][number]) => (props.plain ? outcomeText : outcomeName)(props.roll, o, props.view)
/** The outcome it has; none while that's to come. */
const now = computed(() => (props.random && !props.roll.set ? '' : props.roll.value))
/** Up to this many outcomes are side by side. */
const SIDE_BY_SIDE = 4
/** The damage rolls that answer most questions: the least, the one taken unless chosen, the most. */
const DAMAGE = [
  { value: '15', key: 'sim.roll.lowest' },
  { value: '7', key: 'sim.roll.average' },
  { value: '0', key: 'sim.roll.highest' },
] as const
const buttons = computed(() =>
  props.roll.kind === 'damage'
    ? DAMAGE.map((d) => ({ value: d.value, text: t(d.key) }))
    : props.roll.options.length <= SIDE_BY_SIDE
      ? props.roll.options.map((o) => ({ value: o.value, text: nameOf(o) }))
      : [],
)
const lost = (value: string) => {
  const d = props.dealt?.[value]
  return d ? `−${wholePct(d.pct)}%` : ''
}
const kos = (value: string) => !!props.dealt?.[value]?.ko
function choose(value: string) {
  if (props.busy) return
  const has = value === props.roll.value
  if (!has || (props.letsGo && !props.roll.set)) emit('choose', value)
  else if (props.letsGo) emit('choose', null)
}
/** One set that no button has pressed in to let go with: any other of a damage roll's, or one in a list. */
const canReset = computed(
  () => props.roll.set && !(props.letsGo && buttons.value.some((o) => o.value === props.roll.value)),
)
function chooseFrom(e: Event) {
  const el = e.target as HTMLSelectElement
  choose(el.value)
  // Shown as it is until it's played.
  el.value = now.value
}
</script>

<template>
  <div class="roll" role="group" :aria-label="rollName(roll, view)">
    <div v-if="buttons.length" class="options" :class="roll.kind">
      <button
        v-for="o in buttons"
        :key="o.value"
        type="button"
        :class="{ picked: o.value === now, on: o.value === now && roll.set }"
        :aria-pressed="o.value === roll.value && (!letsGo || roll.set)"
        @click="choose(o.value)"
      >
        {{ o.text }}
        <b v-if="lost(o.value)" class="lost">{{ lost(o.value) }}</b>
        <b v-if="kos(o.value)" class="ko" :class="roll.target?.slice(0, 2)">{{ t('calc.log.ko') }}</b>
      </button>
    </div>
    <select
      v-if="roll.kind === 'damage' || !buttons.length"
      :value="now"
      :class="{ on: roll.set }"
      :aria-label="rollName(roll, view)"
      @change="chooseFrom"
    >
      <option v-if="!now" value="">{{ t('sim.rolls.random') }}</option>
      <option v-for="o in roll.options" :key="o.value" :value="o.value">
        {{
          roll.kind !== 'damage'
            ? nameOf(o)
            : t('sim.roll.damage', { pct: 100 - Number(o.value) }) +
              (lost(o.value) && `: ${lost(o.value)}`) +
              (kos(o.value) ? `, ${t('calc.log.ko')}` : '')
        }}
      </option>
    </select>
    <button v-if="canReset" type="button" class="reset" @click="!busy && emit('choose', null)">
      {{ t('sim.reset') }}
    </button>
  </div>
</template>

<style scoped>
.roll {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 8px;
  font-weight: normal;
}
button {
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.options {
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
}
.options button {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 2px 9px;
  background: var(--option, var(--cell));
}
.lost {
  font-variant-numeric: tabular-nums;
}
/* As the calculator's: a knockout of an opponent is good for the reader, one of theirs bad. */
.ko {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  color: #ffffff;
  background: var(--opponent);
}
.ko.p2 {
  background: #23803a;
}
.options button:hover {
  background: var(--hover);
}
.options .picked {
  background: var(--groove);
  box-shadow: var(--sunk);
}
.options .on,
select.on {
  color: var(--sel-text);
  background: var(--sel);
}
/* Picked, each keeps its color under the pointer. */
.options .picked:hover {
  background: var(--groove);
}
.options .on:hover {
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
.reset {
  padding: 2px 4px;
  color: var(--muted);
  text-decoration: underline;
}
@media (max-width: 720px) {
  /* The three on a line, what each takes under its name. */
  .options.damage {
    flex: 1 0 100%;
    flex-wrap: nowrap;
  }
  .options.damage button {
    flex: 1;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0 6px;
  }
  .options button,
  .reset,
  select {
    min-height: 34px;
  }
  select {
    font-size: 16px;
  }
}
</style>
