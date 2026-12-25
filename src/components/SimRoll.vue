<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { outcomeName, rollName } from '@/lib/sim/words'
import type { BattleView, Roll } from '@/lib/sim/types'

// A roll's outcomes, to choose one: side by side while they're few, else in a list; a damage roll's lowest, average and
// highest side by side, every one of them in a list after. The one it has pressed in, yellow once it's the reader's, who
// can let it go back to the likeliest.
const props = defineProps<{ roll: Roll; view: BattleView; busy?: boolean }>()
const emit = defineEmits<{ choose: [value: string | null] }>()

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
      ? props.roll.options.map((o) => ({ value: o.value, text: outcomeName(props.roll, o, props.view) }))
      : [],
)
function choose(value: string) {
  if (!props.busy && value !== props.roll.value) emit('choose', value)
}
function chooseFrom(e: Event) {
  const el = e.target as HTMLSelectElement
  choose(el.value)
  // Shown as it is until it's played.
  el.value = props.roll.value
}
</script>

<template>
  <div class="roll" role="group" :aria-label="rollName(roll, view)">
    <div v-if="buttons.length" class="options">
      <button
        v-for="o in buttons"
        :key="o.value"
        type="button"
        :class="{ picked: o.value === roll.value, on: o.value === roll.value && roll.set }"
        :aria-pressed="o.value === roll.value"
        @click="choose(o.value)"
      >
        {{ o.text }}
      </button>
    </div>
    <select
      v-if="roll.kind === 'damage' || !buttons.length"
      :value="roll.value"
      :class="{ on: roll.set }"
      :aria-label="rollName(roll, view)"
      @change="chooseFrom"
    >
      <option v-for="o in roll.options" :key="o.value" :value="o.value">
        {{ roll.kind === 'damage' ? `${100 - Number(o.value)}%` : outcomeName(roll, o, view) }}
      </option>
    </select>
    <button v-if="roll.set" type="button" class="reset" @click="!busy && emit('choose', null)">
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
  min-height: 28px;
  padding: 2px 9px;
  background: var(--cell);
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
