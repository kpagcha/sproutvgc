<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'

// A tool's steps as a numbered bar stuck to the top of the page, all of them shown from the start (the damage solver's):
// each done (its number filled in ink), the one to do now (in the quieter yellow) or still ahead (faint), joined by a
// line, solid up to the one to do; and under them what to do now, in a line. With nothing left to do (no
// `hint`), the line slides away under the steps, its room kept in the page so nothing under it moves; none at all if
// there was nothing to do from the start. A tap on a step brings its part into view (`go`), whose heading has the same number (`.step-n`, `calc.css`).
export interface BarStep {
  key: string
  label: string
  state: 'done' | 'now' | 'ahead'
  /** Its part can't be gone to yet. */
  off?: boolean
}
const props = defineProps<{ steps: readonly BarStep[]; label: string; hint: string }>()
const emit = defineEmits<{ go: [key: string] }>()

const line = useTemplateRef<HTMLElement>('line')
const { height } = useElementSize(line, undefined, { box: 'border-box' })
/** The line as last said, there to slide away. */
const said = shallowRef(props.hint)
watch(
  () => props.hint,
  (h) => h && (said.value = h),
)
const away = computed(() => !props.hint && !!said.value)
</script>

<template>
  <nav class="step-bar" :class="{ away }" :style="{ '--line-h': `${height}px` }" :aria-label="label">
    <ol class="row">
      <li v-for="(s, i) in steps" :key="s.key" class="step" :class="s.state">
        <button
          type="button"
          class="go"
          :disabled="s.off"
          :aria-current="s.state === 'now' ? 'step' : undefined"
          @click="emit('go', s.key)"
        >
          <span class="n">{{ i + 1 }}</span
          ><span class="name">{{ s.label }}</span>
        </button>
      </li>
    </ol>
    <p v-if="said" ref="line" class="hint" role="status">{{ said }}</p>
  </nav>
</template>

<style scoped>
/* On the page's color, a line under it, over what scrolls under it. */
.step-bar {
  position: sticky;
  top: 0;
  background: var(--bg);
  border-bottom: 1px solid var(--line);
  /* Over the panels' shadows too, as they scroll under it. */
  box-shadow: 4px 0 0 var(--bg);
}
/* The line goes under it as it slides away. */
.row {
  position: relative;
  z-index: 1;
  display: flex;
  margin: 0;
  padding: 8px 0 6px;
  list-style: none;
  background: var(--bg);
}
.step {
  display: flex;
  flex: none;
  align-items: center;
}
/* The line from the step before, as long as there's room. */
.step + .step {
  flex: 1;
}
.step + .step::before {
  content: '';
  flex: 1;
  min-width: 8px;
  margin: 0 10px;
  border-top: 2px solid var(--text);
}
.step.ahead::before {
  border-top: 2px dashed color-mix(in srgb, var(--text) 30%, transparent);
}
.go {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
/* Room for a finger round it. */
.go::after {
  content: '';
  position: absolute;
  inset: -5px;
}
.go:disabled {
  cursor: default;
}
.go:not(:disabled):hover .name {
  text-decoration: underline;
}
.go:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.n {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  border: 1px solid var(--ink);
}
.done .n {
  color: var(--panel);
  background: var(--text);
}
.now .n {
  color: var(--sel-text);
  background: var(--sel-quiet);
}
.ahead .go {
  font-weight: normal;
  color: var(--muted);
}
.ahead .n {
  border-color: color-mix(in srgb, var(--text) 35%, transparent);
}
/* On the page's color, the bar's line under it drawn again as its own, so both go with it. */
.hint {
  margin: 0;
  padding-bottom: 7px;
  font-size: 0.9em;
  line-height: 1.4;
  background: var(--bg);
  box-shadow:
    0 1px 0 var(--line),
    4px 0 0 var(--bg);
  transition:
    transform 0.2s ease-in-out,
    visibility 0.2s;
}
/* Slid away: the bar is shorter at once, the line over what comes up under it as it goes, and the page keeps its room. */
.step-bar.step-bar.away {
  margin-bottom: calc(var(--step-gap, 0px) + var(--line-h));
}
.away .hint {
  margin-bottom: calc(-1 * var(--line-h));
  visibility: hidden;
  transform: translateY(-100%);
}
@media (prefers-reduced-motion: reduce) {
  .hint {
    transition: none;
  }
}
/* Phones: the four still on one row, by name. */
@media (max-width: 640px) {
  .step + .step::before {
    min-width: 5px;
    margin: 0 5px;
  }
  .go {
    gap: 4px;
    font-size: 11px;
  }
  .go::after {
    inset: -8px -4px;
  }
  .n {
    width: 19px;
    height: 19px;
    font-size: 11px;
  }
}
</style>
