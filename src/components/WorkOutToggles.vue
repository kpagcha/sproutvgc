<script setup lang="ts" generic="K extends string">
import { useTemplateRef } from 'vue'
import { Info } from '@lucide/vue'
import { t } from '@/i18n'

// The inverse tools' "Work out": what of a side is worked out rather than given, a toggle each (its nature, its points,
// the opponent's item...), what's on left out of its set and answered. Its label's tooltip says what on and off mean,
// with an example of the tool's own (`example`). After the toggles, the tool's own (a preset, `slot`). Who moves
// first's sides and the inverse damage calc's opponent. `chips` (the damage solver's): each part a chip as the bands'
// have it, what's worked out dashed with a question mark, what's set solid, a tap opening its picker step (`open`),
// where it's set or worked out, rather than toggling it.
const props = defineProps<{
  options: readonly { key: K; label: string; on: boolean; disabled?: boolean; tip?: string }[]
  example: string
  chips?: boolean
}>()
const emit = defineEmits<{ toggle: [key: K]; open: [key: K] }>()
const chipTip = (o: (typeof props.options)[number]) =>
  o.tip ?? (o.on ? t('calc.bands.worked') : t('calc.bands.edit', { part: o.label.toLowerCase() }))
const tip = useTemplateRef<HTMLElement>('tip')
</script>

<template>
  <div class="work-out">
    <span v-tip="tip" class="muted small work-label" tabindex="0"
      >{{ t('reverse.workOut') }}<Info :size="14" aria-hidden="true"
    /></span>
    <div hidden>
      <div ref="tip" class="work-tip">
        <p>
          <strong>{{ t(props.chips ? 'reverse.workTip.dashedLabel' : 'reverse.workTip.onLabel') }}</strong>
          {{ t('reverse.workTip.on') }}
        </p>
        <p>
          <strong>{{ t(props.chips ? 'reverse.workTip.solidLabel' : 'reverse.workTip.offLabel') }}</strong>
          {{ t('reverse.workTip.off') }}
        </p>
        <p class="work-tip-eg">{{ props.example }}</p>
      </div>
    </div>
    <div v-if="props.chips" class="toggles">
      <button
        v-for="o in props.options"
        :key="o.key"
        v-tip="chipTip(o)"
        type="button"
        class="chip"
        :class="{ worked: o.on }"
        :disabled="o.disabled"
        @click="emit('open', o.key)"
      >
        <span v-if="o.on" class="q" aria-hidden="true">?</span>{{ o.label }}
      </button>
      <slot />
    </div>
    <div v-else class="toggles">
      <button
        v-for="o in props.options"
        :key="o.key"
        v-tip="o.tip"
        type="button"
        class="btn toggle"
        :class="{ on: o.on }"
        :aria-pressed="o.on"
        :disabled="o.disabled"
        @click="emit('toggle', o.key)"
      >
        {{ o.label }}
      </button>
      <slot />
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.work-out {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
}
/* Its label, its tooltip saying what it means. */
.work-label {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: help;
}
.work-tip {
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 260px;
}
.work-tip p {
  margin: 0;
}
.work-tip-eg {
  padding-top: 4px;
  border-top: 1px solid var(--border);
  font-style: italic;
}
.toggles {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* As the Speed editor's modifiers. */
.toggles :deep(.btn) {
  min-height: 0;
  gap: 4px;
  padding: 3px 8px;
  font-size: 0.875em;
  line-height: inherit;
}
.toggle.on {
  background: var(--sel);
}
/* As the bands' chips (`SolverChips`): set solid, worked out dashed with a question mark, on the panel's own colors. */
.chip {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 7px;
  font: inherit;
  font-size: 0.8125em;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.chip:hover:not(:disabled) {
  background: var(--sel);
}
.chip.worked {
  background: transparent;
  border: 1px dashed currentColor;
}
.chip.worked:hover:not(:disabled) {
  background: color-mix(in srgb, var(--text) 8%, transparent);
}
.chip:disabled {
  color: var(--muted);
  border-color: var(--border);
  cursor: not-allowed;
}
.q {
  margin-right: 1px;
}
</style>
