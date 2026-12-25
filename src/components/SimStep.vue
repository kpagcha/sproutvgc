<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import { eventText, outcomeName, rollName } from '@/lib/sim/words'
import type { Step } from '@/lib/sim/types'

// A step of the battle: what happened, line by line, and its rolls, each as it most likely comes out unless chosen.
const props = defineProps<{ step: Step; busy: boolean }>()
const emit = defineEmits<{ roll: [key: string, value: string | null] }>()

const title = computed(() => {
  if (props.step.kind === 'start') return t('sim.leads')
  return t(props.step.kind === 'switch' ? 'sim.switches' : 'sim.turn', { n: props.step.turn })
})
const lines = computed(() =>
  props.step.events.flatMap((e) => {
    const text = eventText(e, props.step.after)
    return text ? [{ text, minor: e.minor }] : []
  }),
)
const changed = computed(() => props.step.rolls.filter((r) => r.set).length)
/** The likeliest outcome goes back to not being chosen, so what's changed is what's counted. */
function choose(e: Event, key: string) {
  const { value } = e.target as HTMLSelectElement
  emit('roll', key, value || null)
}
</script>

<template>
  <section class="step">
    <h3>{{ title }}</h3>
    <ul class="lines">
      <li v-for="(l, i) in lines" :key="i" :class="{ minor: l.minor }">{{ l.text }}</li>
    </ul>
    <details v-if="step.rolls.length">
      <summary>
        {{ t('sim.outcomes') }}
        <span v-if="changed" class="count">{{ t('sim.changed', { n: changed }) }}</span>
      </summary>
      <ul class="rolls">
        <li v-for="r in step.rolls" :key="r.key">
          <label>
            <span>{{ rollName(r, step.after) }}</span>
            <select :value="r.value" :class="{ on: r.set }" :disabled="busy" @change="choose($event, r.key)">
              <option v-for="o in r.options" :key="o.value" :value="o.value">
                {{ outcomeName(r, o, step.after) }}
              </option>
            </select>
          </label>
          <button v-if="r.set" type="button" class="btn small" :disabled="busy" @click="emit('roll', r.key, null)">
            {{ t('sim.reset') }}
          </button>
        </li>
      </ul>
    </details>
  </section>
</template>

<style scoped>
.step {
  display: grid;
  gap: 8px;
  padding-block: 12px;
}
.step + .step {
  border-top: 1px solid var(--line);
}
h3 {
  margin: 0;
  font-size: 1em;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.lines li:not(.minor) {
  margin-top: 6px;
  font-weight: bold;
}
.lines .minor {
  padding-left: 16px;
}
summary {
  width: fit-content;
  cursor: pointer;
}
.count {
  padding: 0 7px;
  font-size: 0.85em;
  color: var(--sel-text);
  background: var(--sel);
}
.rolls {
  display: grid;
  gap: 8px;
  margin-top: 8px;
}
.rolls li,
.rolls label {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 8px;
}
.rolls select.on {
  color: var(--sel-text);
  background: var(--sel);
}
@media (max-width: 720px) {
  .rolls select {
    min-height: 34px;
    font-size: 16px;
  }
}
</style>
