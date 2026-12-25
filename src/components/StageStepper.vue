<script setup lang="ts">
import { shallowRef } from 'vue'
import { ChevronDown, ChevronUp, Minus, Plus } from '@lucide/vue'
import { t } from '@/i18n'

// A stat stage, as a chip among the modifiers' ("Stage − +1 +"): its label, the stage, and a step down and up on
// either side of it, each greyed out at its end of the range. Marked as the modifiers on are while it's not 0. Speed's
// unless given another stat (`label`, its name, and `stat`, its name in full for the steps' labels).
// A count rather than a stage (`unsigned`: Spikes' layers) has no sign.
// Its stages as that many small chevrons piled up in its corner too, up or down (`pips`).
// Compact (`compact`), its label over its stage and steps, narrow enough for a row of five. A step's stage pops in,
// a little larger and back (`steps`, so a stage only ever set elsewhere, or the page's first look, stays still), its
// marking fading in and out with it.
const props = defineProps<{
  min: number
  max: number
  label?: string
  stat?: string
  unsigned?: boolean
  compact?: boolean
  pips?: boolean
}>()
/** How far apart its chevrons are, closer the more there are, so six take the label's line and no more. */
const pipGap = (n: number) => Math.min(3, 13 / Math.max(1, Math.abs(n) - 1))
const model = defineModel<number>({ required: true })
const steps = shallowRef(0)
function step(by: number) {
  model.value += by
  steps.value++
}
const text = (n: number) => (props.unsigned ? String(n) : n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0')
</script>

<template>
  <span
    class="stepper"
    :class="{ on: model !== 0, compact }"
    role="group"
    :aria-label="stat ? t('calc.stageOf', { stat }) : t('speed.stage')"
  >
    <span class="label" aria-hidden="true">{{ label ?? t('speed.stageLabel') }}</span>
    <span v-if="pips && model" class="pips" aria-hidden="true"
      ><component
        :is="model > 0 ? ChevronUp : ChevronDown"
        v-for="n in Math.abs(model)"
        :key="n"
        :size="14"
        :style="{ top: `${(n - 1) * pipGap(model)}px` }"
    /></span>
    <button
      type="button"
      class="step down"
      :disabled="model <= props.min"
      :aria-label="stat ? t('calc.stageDown', { stat }) : t('speed.stageDown')"
      @click="step(-1)"
    >
      <Minus :size="14" aria-hidden="true" />
    </button>
    <output :key="steps" class="value" :class="{ pop: steps }" aria-live="polite">{{ text(model) }}</output>
    <button
      type="button"
      class="step up"
      :disabled="model >= props.max"
      :aria-label="stat ? t('calc.stageUp', { stat }) : t('speed.stageUp')"
      @click="step(1)"
    >
      <Plus :size="14" aria-hidden="true" />
    </button>
  </span>
</template>

<style scoped>
/* Outlined as the modifiers' chips are, as tall as they are on their row, the label then the stage between its steps. */
.stepper {
  transition:
    background-color 0.15s ease,
    border-color 0.15s ease;
  display: inline-flex;
  align-self: stretch;
  align-items: stretch;
  min-height: 28px;
  font-weight: bold;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
}
.stepper.on {
  background: var(--sel);
}
.label {
  display: flex;
  align-items: center;
  padding: 0 4px 0 10px;
}
.step {
  display: flex;
  align-items: center;
  padding: 0 6px;
  color: var(--text);
  background: none;
  border: none;
  cursor: pointer;
}
.step:hover:not(:disabled) {
  background: var(--hover);
}
.step:disabled {
  opacity: 0.35;
  cursor: default;
}
/* A step's stage popping in. */
.value.pop {
  animation: pop 0.16s ease-out;
}
@keyframes pop {
  from {
    transform: scale(1.12);
  }
  to {
    transform: none;
  }
}
@media (prefers-reduced-motion: reduce) {
  .stepper,
  .compact .label {
    transition: none;
  }
  .value.pop {
    animation: none;
  }
}
.value {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 2em;
  font-variant-numeric: tabular-nums;
}
/* Compact: the label across the top, the stage between its steps under it; quieter than the chips' (a thin rule, no
   shadow, the label muted), as one of several set alongside other things. */
.stepper.compact {
  display: inline-grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  grid-template-areas: 'label label label' 'down value up';
  min-height: 0;
  min-width: 0;
  font-weight: normal;
  border: 1px solid var(--border);
  box-shadow: none;
}
.stepper.compact.on {
  font-weight: bold;
  border-color: var(--ink);
}
.compact .label {
  transition: color 0.15s ease;
  grid-area: label;
  justify-content: center;
  padding: 2px 0 0;
  font-size: 0.85em;
  color: var(--muted);
}
.compact.on .label {
  color: var(--text);
}
.compact .down {
  grid-area: down;
}
.compact .up {
  grid-area: up;
}
.compact .value {
  grid-area: value;
  /* As wide bold or not, whatever the stage, so stepping it moves nothing. */
  width: 3.2ch;
}
/* Its chevrons, in its top right corner, clear of its label. */
.compact:has(> .pips) {
  position: relative;
}
.pips {
  position: absolute;
  top: 1px;
  right: 3px;
  width: 14px;
  height: 14px;
  pointer-events: none;
}
.pips > * {
  position: absolute;
  left: 0;
}
/* Its steps each half of what the stage leaves, the sign centered in it, so a stage of two characters ("+2") has room
   and a step's hover never runs over it. */
.compact .step {
  justify-content: center;
  min-width: 0;
  padding: 2px 0;
}
</style>
