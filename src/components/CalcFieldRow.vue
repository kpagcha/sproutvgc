<script setup lang="ts">
import { computed, nextTick, useTemplateRef, type Component } from 'vue'
import { useMediaQuery } from '@vueuse/core'
import { ChevronDown, Ellipsis, Eraser } from '@lucide/vue'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import type { Battlefield, FieldEffect, Fighter } from '@/lib/damage'
import {
  commonKeys,
  conditionName,
  fieldEffects,
  terrainOf,
  terrains,
  weatherOf,
  weathers,
  type Condition,
} from '@/components/calcConditions'
import CalcConditionSearch from '@/components/CalcConditionSearch.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import { hoverTip } from '@/components/DexText'

// The damage tab's battle conditions, always in view over the two sides, a row of boxes: the weather and the terrain,
// each its name and what it is, dropping a list to pick another; the common of the field's others in the meta shown
// (`commonKeys`), and any other that's on, each switched by a tap; More, the rest of them, and any condition found by
// name, a side's too (`CalcConditionSearch`); and what clears them all. What's on in the selection's color.
const props = defineProps<{
  field: Battlefield
  sides: Record<'a' | 'b', Fighter>
  data: MetaData | null | undefined
}>()
const emit = defineEmits<{ field: [f: Battlefield]; side: [key: 'a' | 'b', f: Fighter] }>()

const wide = useMediaQuery('(min-width: 900px)')
const set = (patch: Partial<Battlefield>) => emit('field', { ...props.field, ...patch })
const has = (e: FieldEffect) => props.field.effects.includes(e)
const toggle = (e: FieldEffect) =>
  set({ effects: has(e) ? props.field.effects.filter((x) => x !== e) : [...props.field.effects, e] })
const kinds = computed(() => [
  { kind: 'weather' as const, now: weatherOf(props.field.weather) ?? weathers[0]!, all: weathers },
  { kind: 'terrain' as const, now: terrainOf(props.field.terrain) ?? terrains[0]!, all: terrains },
])
const common = computed(() => commonKeys(props.data))
const shown = computed(() => fieldEffects.filter((c) => common.value.has(c.key) || has(c.key)))
/** What More lists before anything's typed: the less common ones. */
const rest = computed(() => fieldEffects.filter((c) => !common.value.has(c.key)).map((c) => `field:${c.key}`))
const anyOn = computed(() => !!(props.field.weather || props.field.terrain || props.field.effects.length))

// A list opened has its keys: the one on focused, up and down through them, and back to its box once it's picked.
const root = useTemplateRef<HTMLElement>('root')
const list = (kind: string) => root.value?.querySelector<HTMLElement>(`[data-list="${kind}"]`)
const box = (kind: string) => root.value?.querySelector<HTMLElement>(`[data-box="${kind}"]`)
const opened = (kind: string, on: boolean) => {
  if (on) void nextTick(() => list(kind)?.querySelector<HTMLElement>('.on')?.focus({ preventScroll: true }))
  else if (list(kind)?.contains(document.activeElement)) box(kind)?.focus({ preventScroll: true })
}
function step(e: KeyboardEvent, by: number) {
  const all = [...(e.currentTarget as HTMLElement).querySelectorAll('button')]
  const at = all.indexOf(document.activeElement as HTMLButtonElement)
  all[(at + by + all.length) % all.length]?.focus()
}
function pick(kind: 'weather' | 'terrain', c: Condition<string>, close: () => void) {
  set({ [kind]: c.key })
  close()
}
const iconOf = (c: Condition<string>): Component | undefined => c.icon
</script>

<template>
  <div ref="root" class="field-row" role="group" :aria-label="t('calc.conditions')">
    <OptionsMenu
      v-for="k in kinds"
      :key="k.kind"
      :title="t(`calc.${k.kind}`)"
      align="left"
      class="pick"
      @update:open="opened(k.kind, $event)"
    >
      <template #button="{ open, toggle: flip }">
        <button
          type="button"
          class="slot no-lift"
          :class="{ on: k.now.key, open }"
          :data-box="k.kind"
          :aria-expanded="open"
          @click="flip"
        >
          <span class="slot-label">{{ t(`calc.${k.kind}`) }}</span>
          <span class="slot-value"
            ><component :is="iconOf(k.now)" :size="16" aria-hidden="true" /><span class="slot-name">{{
              conditionName(k.now)
            }}</span></span
          >
          <ChevronDown :size="16" class="drop" aria-hidden="true" />
        </button>
      </template>
      <template #default="{ close }">
        <div
          class="list"
          role="radiogroup"
          :aria-label="t(`calc.${k.kind}`)"
          :data-list="k.kind"
          @keydown.down.prevent="step($event, 1)"
          @keydown.up.prevent="step($event, -1)"
        >
          <button
            v-for="c in k.all"
            :key="c.key"
            v-tip.right="c.ref && hoverTip(c.ref)"
            type="button"
            role="radio"
            class="option no-lift"
            :class="{ on: c.key === k.now.key }"
            :aria-checked="c.key === k.now.key"
            @click="pick(k.kind, c, close)"
          >
            <component :is="iconOf(c)" :size="16" aria-hidden="true" />{{ conditionName(c) }}
          </button>
        </div>
      </template>
    </OptionsMenu>
    <div class="switches">
      <button
        v-for="c in shown"
        :key="c.key"
        v-tip="c.ref && hoverTip(c.ref)"
        type="button"
        class="slot switch no-lift"
        :class="{ on: has(c.key) }"
        :aria-pressed="has(c.key)"
        @click="toggle(c.key)"
      >
        <component :is="c.icon" v-if="c.icon" :size="16" aria-hidden="true" />{{ conditionName(c) }}
      </button>
      <CalcConditionSearch
        :field
        :sides
        :first="rest"
        @field="emit('field', $event)"
        @side="(k, f) => emit('side', k, f)"
      >
        <template #button="{ open, toggle: flip }">
          <button type="button" class="slot switch no-lift" :class="{ open }" :aria-expanded="open" @click="flip">
            <Ellipsis :size="16" aria-hidden="true" />{{ t('calc.more') }}
          </button>
        </template>
      </CalcConditionSearch>
      <button
        v-tip="wide && t('calc.clearConditions')"
        type="button"
        class="slot switch clear no-lift"
        :disabled="!anyOn"
        :aria-label="t('calc.clearConditions')"
        @click="set({ weather: '', terrain: '', effects: [] })"
      >
        <Eraser :size="16" aria-hidden="true" /><span class="clear-name">{{ t('calc.clearConditions') }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.field-row {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 8px;
  min-width: 0;
}
.pick {
  flex: 1 1 200px;
  min-width: 0;
}
.switches {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
/* A box, raised as what's pressed is; on, sunk in the selection's color. */
.slot {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 38px;
  padding: 0 11px;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
  cursor: pointer;
}
.pick .slot {
  width: 100%;
}
.slot-label {
  color: var(--muted);
  font-size: 0.7em;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.slot-value {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.slot-name {
  overflow: hidden;
  text-overflow: ellipsis;
}
.drop {
  flex: none;
  margin-left: auto;
}
.slot:hover:not(:disabled),
.option:hover {
  background: var(--hover);
}
.slot:active:not(:disabled) {
  box-shadow: var(--sunk);
}
.slot.on {
  color: var(--sel-text);
  background: var(--sel);
}
.slot.switch.on {
  box-shadow: var(--sunk);
}
.slot.on .slot-label {
  color: inherit;
}
.slot:disabled {
  color: var(--muted);
  background: none;
  border-color: var(--border);
  box-shadow: none;
  cursor: default;
}
.slot:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* A list, joined to its box, as wide. */
.pick :deep(.pop) {
  min-width: 100%;
  padding: 0;
}
.list {
  display: flex;
  flex-direction: column;
}
.option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 4px 11px;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.option + .option {
  border-top: 1px solid var(--border);
}
.option.on {
  color: var(--sel-text);
  background: var(--sel);
}
.option:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* Its icon alone, named on phones, where it has a cell of its own. */
.clear-name {
  display: none;
}
/* Phones: two to a row, the weather's and the terrain's names over what they are. */
@media (max-width: 899px) {
  .field-row,
  .switches {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .switches {
    grid-column: 1 / -1;
  }
  .pick .slot {
    position: relative;
    height: 50px;
    padding: 17px 9px 0;
  }
  .slot-label {
    position: absolute;
    top: 5px;
    left: 9px;
  }
  /* In its corner, the name having the box's width. */
  .drop {
    position: absolute;
    top: 5px;
    right: 9px;
  }
  .switch {
    justify-content: center;
    width: 100%;
    height: 40px;
    padding: 0 8px;
  }
  .clear-name {
    display: inline;
  }
}
</style>
