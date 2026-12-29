<script setup lang="ts">
import { useId } from 'vue'
import { TYPES, type TypeId } from '@/data/types'
import { typeName } from '@/i18n'
import TypeIcon from '@/components/TypeIcon'
import { motion } from 'motion-v'
import { PRESS } from '@/lib/motion'

const props = withDefaults(
  defineProps<{
    modelValue: TypeId[]
    /** Maximum selected types; picking past it drops the oldest pick. */
    max?: number
    disabled?: boolean
    /** Per-type marks shown after answering (quiz feedback). */
    marks?: Partial<Record<TypeId, 'ok' | 'missed' | 'wrong'>>
    /** Small glyph-only badges (as in the type chart), in two rows of nine, with the names in tooltips. */
    compact?: boolean
    /** A short note by each type, under it when compact, the `best` ones standing out (the matchups' gains). */
    notes?: Partial<Record<TypeId, { text: string; best?: boolean }>>
  }>(),
  { max: 18, disabled: false, marks: undefined, compact: false, notes: undefined },
)

// Each picker's tooltips glide among its own badges only, not over to another picker on the page.
const tipGroup = `picker-${useId()}`

const emit = defineEmits<{ 'update:modelValue': [TypeId[]]; point: [TypeId | null] }>()

function toggle(t: TypeId) {
  if (props.disabled) return
  const cur = props.modelValue
  if (cur.includes(t)) {
    emit(
      'update:modelValue',
      cur.filter((x) => x !== t),
    )
  } else {
    const next = [...cur, t]
    emit('update:modelValue', next.length > props.max ? next.slice(next.length - props.max) : next)
  }
}
</script>

<template>
  <div class="picker" :class="{ compact, noted: notes }" role="group" @mouseleave="emit('point', null)">
    <motion.button
      v-for="t in TYPES"
      :key="t"
      type="button"
      class="opt"
      :class="[{ on: modelValue.includes(t) }, marks?.[t]]"
      :aria-pressed="modelValue.includes(t)"
      :disabled="disabled"
      :while-press="disabled ? undefined : PRESS"
      v-tip:[tipGroup].slow="compact && typeName(t)"
      @mouseenter="emit('point', t)"
      @focus="emit('point', t)"
      @blur="emit('point', null)"
      @click="toggle(t)"
    >
      <TypeIcon :type="t" :scale="compact ? 1 : 2" />
      <span v-if="notes" class="note" :class="{ best: notes[t]?.best }">{{ notes[t]?.text }}</span>
    </motion.button>
  </div>
</template>

<style scoped>
.picker {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(76px, 1fr));
  gap: 4px;
}

.picker.compact {
  grid-template-columns: repeat(9, auto);
  justify-content: start;
}

.opt {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 4px;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  border-radius: 3px;
  cursor: pointer;
  opacity: 0.6;
}
.opt:hover:not(:disabled) {
  background: var(--hover);
  opacity: 1;
}
.opt.on {
  background: var(--sel);
  border-color: var(--accent);
  opacity: 1;
}
.opt:disabled {
  cursor: default;
}
.opt.ok {
  border-color: var(--good);
  box-shadow: inset 0 0 0 1px var(--good);
  opacity: 1;
}
.opt.missed {
  border-color: var(--bad);
  border-style: dashed;
  box-shadow: inset 0 0 0 1px var(--bad);
  opacity: 1;
}
.opt.wrong {
  border-color: var(--bad);
  box-shadow: inset 0 0 0 1px var(--bad);
  opacity: 1;
  background: var(--m05-bg);
}
.note {
  color: var(--muted);
  font-size: 0.85em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.note.best {
  color: var(--text);
  font-weight: bold;
}
.on > .note {
  color: var(--sel-text);
}
/* Under the badge, its room kept with none; beside it where the badges have their names. */
.compact .opt {
  flex-direction: column;
  gap: 5px;
}
.compact .note {
  min-height: 1em;
}
:root:root .picker.noted:not(.compact) .opt {
  justify-content: flex-start;
  gap: 4px;
}
.noted:not(.compact) .note {
  flex: none;
  width: 2.3em;
  text-align: right;
}
@media (min-width: 721px) {
  :root:root .picker.noted:not(.compact) {
    grid-template-columns: repeat(auto-fill, calc(var(--badge-w) + 44px));
  }
}
@media (max-width: 720px) {
  :root:root .picker.noted {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px 6px;
  }
  :root:root .picker.noted .opt {
    min-width: 0;
    padding: 3px 2px;
  }
  :root:root .picker.noted .type-badge.s2 {
    flex: 1;
    width: auto;
    min-width: 0;
    --badge-font: 11px;
  }
}
/* No room for the longest names and their glyphs. */
@media (max-width: 400px) {
  :root:root .picker.noted {
    column-gap: 4px;
  }
  :root:root .picker.noted .opt {
    padding-inline: 1px;
  }
  :root:root .picker.noted .type-badge.s2 {
    --badge-font: 9.5px;
  }
  :root:root .picker.noted .type-badge.s2 :deep(.glyph) {
    display: none;
  }
}
</style>
