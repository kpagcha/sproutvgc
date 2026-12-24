<script setup lang="ts">
import { computed, nextTick, useTemplateRef, type Component } from 'vue'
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
// (`commonKeys`, but for `UNDER_MORE`), and any other that's on, each switched by a tap; More, the rest of them, and any condition found by
// name, a side's too (`CalcConditionSearch`); and what clears them all. What's on in the selection's color.
const props = defineProps<{
  field: Battlefield
  sides: Record<'a' | 'b', Fighter>
  data: MetaData | null | undefined
}>()
const emit = defineEmits<{ field: [f: Battlefield]; side: [key: 'a' | 'b', f: Fighter] }>()

const set = (patch: Partial<Battlefield>) => emit('field', { ...props.field, ...patch })
const has = (e: FieldEffect) => props.field.effects.includes(e)
const toggle = (e: FieldEffect) =>
  set({ effects: has(e) ? props.field.effects.filter((x) => x !== e) : [...props.field.effects, e] })
const kinds = computed(() => [
  { kind: 'weather' as const, now: weatherOf(props.field.weather) ?? weathers[0]!, all: weathers },
  { kind: 'terrain' as const, now: terrainOf(props.field.terrain) ?? terrains[0]!, all: terrains },
])
/** Under More however common in the meta. */
const UNDER_MORE: readonly FieldEffect[] = ['fairyAura']
const common = computed(() => {
  const keys = new Set(commonKeys(props.data))
  for (const k of UNDER_MORE) keys.delete(k)
  return keys
})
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
          :aria-label="`${t(`calc.${k.kind}`)}: ${conditionName(k.now)}`"
          @click="flip"
        >
          <component :is="iconOf(k.now)" v-if="k.now.key" :size="16" aria-hidden="true" />
          <span class="slot-name">{{ k.now.key ? conditionName(k.now) : t(`calc.${k.kind}`) }}</span>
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
            <component :is="iconOf(c)" :size="16" aria-hidden="true" /><span class="slot-name">{{
              conditionName(c)
            }}</span>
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
        <component :is="c.icon" v-if="c.icon" :size="16" aria-hidden="true" /><span class="slot-name">{{
          conditionName(c)
        }}</span>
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
            <Ellipsis :size="16" aria-hidden="true" /><span class="slot-name">{{ t('calc.more') }}</span>
          </button>
        </template>
      </CalcConditionSearch>
      <button
        v-tip="t('calc.clearConditions')"
        type="button"
        class="slot switch clear no-lift"
        :disabled="!anyOn"
        :aria-label="t('calc.clearConditions')"
        @click="set({ weather: '', terrain: '', effects: [] })"
      >
        <Eraser :size="16" aria-hidden="true" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.field-row {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 6px;
  min-width: 0;
}
/* As wide whatever's picked, so the rest stay put. */
.pick {
  flex: none;
  width: 176px;
}
.switches {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
/* A small box, thin and barely raised, as the site's small controls; on, sunk in the selection's color. */
.slot {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 30px;
  padding: 0 10px;
  font: inherit;
  font-size: 0.875em;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--ink);
  box-shadow: var(--hard-xs);
  cursor: pointer;
}
.pick .slot {
  width: 100%;
}
/* Trimmed to its capitals, so they're level with its icon's middle whatever the font. */
.slot-name {
  min-width: 0;
  overflow-x: clip;
  text-overflow: ellipsis;
  text-box: trim-both cap alphabetic;
}
.drop {
  flex: none;
  margin-left: auto;
  margin-right: -2px;
}
.slot:not(.on):hover:not(:disabled),
.option:hover {
  background: var(--hover);
}
.slot:active:not(:disabled) {
  box-shadow: var(--sunk);
}
.slot.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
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
.pick :deep(.pop) .list {
  display: flex;
  flex-direction: column;
  gap: 0;
}
.option {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 36px;
  padding: 4px 11px;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.option + .option {
  border-top: 1px solid var(--line);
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
/* Phones: the weather and the terrain share a row, the rest filling the next. */
@media (max-width: 899px) {
  .pick {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
  }
  .switches {
    flex: 1 0 100%;
  }
  .slot {
    height: 34px;
  }
  .switch {
    flex: 1 1 auto;
    padding: 0 7px;
  }
}
</style>
