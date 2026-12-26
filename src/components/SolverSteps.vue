<script setup lang="ts">
import { nextTick, ref, useTemplateRef, watch } from 'vue'
import { useResizeObserver } from '@vueuse/core'

// A solver's steps as a bar across its panel's band, its header (after the speed solver's, `SpeedReverse`): a numbered
// square dot each, joined by a line, solid to a step reached and dashed to one not; each saying what it settled (its
// slot, `tab-<key>`), with its own slot at the last one's end (`end`, the ⓘ saying how it works). Every step's part is
// shown under the bar, none folding: a tap on a step brings its part into view (`go`). Its dot filled in ink once set,
// one not reached faint. On one line while they fit, else stacked, dot under dot (measured).
// On no page since the damage solver's steps are stuck to the top (`StepBar`, 2026-12-25); kept, by the owner's wish, for
// another use. A step's slot holds its name (`.tab-text`), then what it settled as quiet chips (`.tab-chip`: "2 hits").
export interface SolverStep {
  key: string
  /** Its number's label, read out with it. */
  label: string
  /** It can be gone to yet. */
  reached: boolean
  /** What it settles is set: its dot filled. */
  set: boolean
}
const props = defineProps<{ steps: readonly SolverStep[]; label: string }>()
const emit = defineEmits<{ go: [key: string] }>()

// The bar on one line while its steps fit, else stacked: measured as it's drawn and as its panel changes width.
const barEl = useTemplateRef<HTMLElement>('barEl')
const stacked = ref(false)
/** The line between two steps, and its margins, as the styles draw it. */
const LINK = 48
function measure() {
  const bar = barEl.value
  if (!bar) return
  const was = bar.classList.contains('stacked')
  bar.classList.remove('stacked')
  const tabs = [...bar.querySelectorAll<HTMLElement>('.step-tab')]
  const need = tabs.reduce((n, el) => n + el.scrollWidth, 0) + LINK * (tabs.length - 1)
  const css = getComputedStyle(bar)
  const room = bar.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight)
  if (was) bar.classList.add('stacked')
  stacked.value = need > room
}
useResizeObserver(barEl, measure)
watch(
  () => props.steps.map((s) => `${s.key}${s.reached}${s.set}`).join(),
  () => nextTick(measure),
)
</script>

<template>
  <ol ref="barEl" class="band steps" :class="{ stacked }" :aria-label="label">
    <li
      v-for="(s, i) in steps"
      :key="s.key"
      class="step"
      :class="[`step-${s.key}`, { done: s.reached && s.set, ahead: !s.reached }]"
    >
      <span class="step-tab">
        <button
          type="button"
          class="step-go"
          :disabled="!s.reached"
          :aria-label="`${i + 1}. ${s.label}`"
          @click="emit('go', s.key)"
        >
          <span class="dot" aria-hidden="true">{{ i + 1 }}</span>
          <span class="tab-body"><slot :name="`tab-${s.key}`" /></span>
        </button>
        <slot v-if="i === steps.length - 1" name="end" />
      </span>
    </li>
  </ol>
</template>

<style scoped>
/* The steps as a bar across the panel's band (its grey one). */
:root:root .steps.band {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 0;
  padding-block: 8px;
  list-style: none;
}
.step {
  --dot: 26px;
  display: flex;
  align-items: center;
  min-width: 0;
}
.step + .step::before {
  content: '';
  flex: none;
  width: 28px;
  margin: 0 10px;
  border-top: 2px solid var(--ink);
}
.step.ahead::before {
  border-top-style: dashed;
  border-top-color: color-mix(in srgb, var(--text) 30%, transparent);
}
.step-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.step-go {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  padding: 0;
  color: var(--text);
  font: inherit;
  font-weight: bold;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.step-go:disabled {
  cursor: default;
}
.step-go:not(:disabled):hover :deep(.tab-text) {
  text-decoration: underline;
}
.step-go:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
/* What a step says, after its dot. */
.tab-body {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.tab-body :deep(.tab-text) {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.tab-body :deep(.tab-chip) {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  padding: 0 6px;
  font-size: 0.8125em;
  font-weight: normal;
  line-height: 20px;
  white-space: nowrap;
  background: var(--panel);
}
.tab-body :deep(.tab-chip .sheet-icon) {
  margin-block: -6px;
}
.tab-body :deep(.tab-play) {
  flex: none;
  fill: currentColor;
}
.dot {
  display: grid;
  flex: none;
  place-items: center;
  width: var(--dot);
  height: var(--dot);
  font-size: 0.875em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  background: var(--panel);
  border: 1px solid var(--ink);
}
/* Set: filled in ink. Reached but not set (the answer, read): outlined in ink. Not reached: faint. No colors of their
   own: the numbers say where you are, not whose. */
.step.done .dot {
  color: var(--panel);
  background: var(--text);
}
.step.ahead .dot {
  color: var(--muted);
  border-color: color-mix(in srgb, var(--text) 30%, transparent);
}
.step.ahead .tab-body {
  color: var(--muted);
  font-weight: normal;
}
/* Stacked, when they don't fit on one line (measured): one under another, joined by short lines down from dot to
   dot, each its dot and what it says, wrapping beside it. */
:root:root .steps.band.stacked {
  flex-direction: column;
  align-items: stretch;
  gap: 0;
}
.stacked .step {
  position: relative;
}
.stacked .step + .step {
  margin-top: 10px;
}
.stacked .step + .step::before {
  display: none;
}
.stacked .step:not(:last-child)::after {
  content: '';
  position: absolute;
  top: var(--dot);
  bottom: -10px;
  left: calc(var(--dot) / 2 - 1px);
  border-left: 2px solid var(--ink);
}
.stacked .step:has(+ .step.ahead)::after {
  border-left-style: dashed;
  border-left-color: color-mix(in srgb, var(--text) 30%, transparent);
}
.stacked .step-tab,
.stacked .step-go {
  align-items: start;
}
.stacked .tab-body {
  flex-wrap: wrap;
  row-gap: 4px;
  min-height: var(--dot);
}
.stacked .tab-body :deep(.tab-text) {
  white-space: normal;
}
</style>
