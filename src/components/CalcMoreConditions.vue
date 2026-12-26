<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { Check, Minus, Plus, X } from '@lucide/vue'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import { battlerOf, MAX_SPIKES, type Battlefield, type FieldEffect, type Fighter, type SideEffect } from '@/lib/damage'
import {
  commonKeys,
  conditionName,
  fieldEffects,
  sideEffects,
  SPIKES,
  spikesOn,
  terrains,
  weathers,
  type Condition,
} from '@/components/calcConditions'
import ModalDialog from '@/components/ModalDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// The damage tab's More on phones (`CalcFieldRow`): a dialog of the battle's conditions but the weather and the terrain,
// which have boxes of their own by its button and come up here only when typed. The field's, each a chip; then the
// sides', a row each with a box per side under its Pokémon, checked when on, the less common under a heading of their own, Spikes' its layers, one
// off and one on at a tap. The common in the meta shown first, what's on in the selection's color. The box over them
// finds one by name; it's left alone until tapped, so the keyboard doesn't come up over the list.
const props = defineProps<{
  field: Battlefield
  /** The opponent's left out on the Meta tab, where it's the whole meta. */
  sides: Partial<Record<'a' | 'b', Fighter>>
  data: MetaData | null | undefined
}>()
const emit = defineEmits<{ field: [f: Battlefield]; side: [key: 'a' | 'b', f: Fighter] }>()
const open = defineModel<boolean>('open', { required: true })

const query = shallowRef('')
watch(open, (on) => on && (query.value = ''))
const q = computed(() => query.value.trim().toLowerCase())
/** From the start of one of its words ("rai" is Rain, not every Terrain). */
const startsIn = (name: string) => name.startsWith(q.value) || name.includes(` ${q.value}`)
const found = <K extends string>(list: readonly Condition<K>[]) =>
  list.filter((c) => c.key && startsIn(conditionName(c).toLowerCase()))
const common = computed(() => commonKeys(props.data))
const commonFirst = <K extends string>(list: readonly Condition<K>[]) =>
  [...list].sort((x, y) => +common.value.has(y.key) - +common.value.has(x.key))

const climate = computed(() =>
  q.value
    ? [
        { kind: 'weather' as const, now: props.field.weather as string, items: found<string>(weathers) },
        { kind: 'terrain' as const, now: props.field.terrain as string, items: found<string>(terrains) },
      ].filter((k) => k.items.length)
    : [],
)
const effects = computed(() => found(commonFirst(fieldEffects)))
/** The sides', the common in the meta shown and the rest. */
const sideRows = computed(() => found<SideEffect | 'spikes'>(spikesOn ? [...sideEffects, SPIKES] : sideEffects))
const sideGroups = computed(() =>
  [
    { rare: false, items: sideRows.value.filter((c) => common.value.has(c.key)) },
    { rare: true, items: sideRows.value.filter((c) => !common.value.has(c.key)) },
  ].filter((g) => g.items.length),
)
const nothing = computed(() => !climate.value.length && !effects.value.length && !sideRows.value.length)

const SIDES = computed(() => (['a', 'b'] as const).filter((k) => props.sides[k]))
const sideName = (k: 'a' | 'b') => t(k === 'a' ? 'calc.yours' : 'calc.theirs')

const has = (e: FieldEffect) => props.field.effects.includes(e)
const setClimate = (kind: 'weather' | 'terrain', key: string) =>
  emit('field', { ...props.field, [kind]: props.field[kind] === key ? '' : key })
const toggle = (e: FieldEffect) =>
  emit('field', {
    ...props.field,
    effects: has(e) ? props.field.effects.filter((x) => x !== e) : [...props.field.effects, e],
  })
const sideHas = (k: 'a' | 'b', c: string) => props.sides[k]!.side.includes(c as SideEffect)
function toggleSide(k: 'a' | 'b', c: string) {
  const s = props.sides[k]!
  emit('side', k, { ...s, side: sideHas(k, c) ? s.side.filter((x) => x !== c) : [...s.side, c as SideEffect] })
}
function setSpikes(k: 'a' | 'b', by: number) {
  const s = props.sides[k]!
  emit('side', k, { ...s, spikes: Math.min(MAX_SPIKES, Math.max(0, s.spikes + by)) })
}
const cellLabel = (k: 'a' | 'b', c: Condition<SideEffect | 'spikes'>) =>
  `${conditionName(c)}${c.key === 'spikes' ? ` ${props.sides[k]!.spikes}/${MAX_SPIKES}` : ''}, ${sideName(k)}`
</script>

<template>
  <ModalDialog v-model:open="open" fill :label="t('calc.conditionsMore')">
    <!-- The dialog's at the end of the page, out of the tab: its look's colors taken with it. -->
    <div class="calc arcade panel banded more-card">
      <div class="band">
        <span>{{ t('calc.conditionsMore') }}</span>
        <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
          <X :size="16" aria-hidden="true" />
        </button>
      </div>
      <input
        v-model="query"
        type="search"
        class="find"
        :placeholder="t('calc.searchConditions.placeholder')"
        :aria-label="t('calc.searchConditions')"
        autocomplete="off"
        spellcheck="false"
      />
      <div class="found">
        <section v-for="k in climate" :key="k.kind">
          <h3>{{ t(`calc.${k.kind}`) }}</h3>
          <div class="toggles">
            <button
              v-for="c in k.items"
              :key="c.key"
              type="button"
              class="toggle no-lift"
              :class="{ on: k.now === c.key }"
              :aria-pressed="k.now === c.key"
              @click="setClimate(k.kind, c.key)"
            >
              <component :is="c.icon" v-if="c.icon" :size="16" aria-hidden="true" />{{ conditionName(c) }}
            </button>
          </div>
        </section>
        <section v-if="effects.length">
          <h3>{{ t('calc.fieldLabel') }}</h3>
          <div class="toggles">
            <button
              v-for="c in effects"
              :key="c.key"
              type="button"
              class="toggle no-lift"
              :class="{ on: has(c.key) }"
              :aria-pressed="has(c.key)"
              @click="toggle(c.key)"
            >
              <component :is="c.icon" v-if="c.icon" :size="16" aria-hidden="true" />{{ conditionName(c) }}
            </button>
          </div>
        </section>
        <section v-if="sideRows.length">
          <div class="side-row heads" :class="{ one: SIDES.length < 2 }">
            <h3>{{ t('calc.sidesLabel') }}</h3>
            <span v-for="k in SIDES" :key="k" class="head" :class="`head-${k}`"
              ><PokemonIcon
                v-if="battlerOf(sides[k]!)"
                :id="battlerOf(sides[k]!)!"
                :scale="0.75"
                class="head-mon"
              /><span>{{ sideName(k) }}</span></span
            >
          </div>
          <template v-for="g in sideGroups" :key="`${g.rare}`">
            <h4 v-if="g.rare">{{ t('calc.lessCommon') }}</h4>
            <div v-for="c in g.items" :key="c.key" class="side-row" :class="{ one: SIDES.length < 2 }">
              <span class="cond-name"
                ><component :is="c.icon" v-if="c.icon" :size="16" aria-hidden="true" />{{ conditionName(c) }}</span
              >
              <template v-for="k in SIDES" :key="k">
                <!-- Its layers, one off and one on by the halves of its cell. -->
                <span
                  v-if="c.key === 'spikes'"
                  class="toggle layers"
                  :class="{ on: sides[k]!.spikes }"
                  role="group"
                  :aria-label="cellLabel(k, c)"
                >
                  <button
                    type="button"
                    class="no-lift"
                    :disabled="!sides[k]!.spikes"
                    :aria-label="t('calc.layerLess')"
                    @click="setSpikes(k, -1)"
                  >
                    <Minus :size="14" aria-hidden="true" />
                  </button>
                  <span class="n" aria-hidden="true">{{ sides[k]!.spikes }}</span>
                  <button
                    type="button"
                    class="no-lift"
                    :disabled="sides[k]!.spikes >= MAX_SPIKES"
                    :aria-label="t('calc.layerMore')"
                    @click="setSpikes(k, 1)"
                  >
                    <Plus :size="14" aria-hidden="true" />
                  </button>
                </span>
                <button
                  v-else
                  type="button"
                  class="cell no-lift"
                  :class="{ on: sideHas(k, c.key) }"
                  :aria-pressed="sideHas(k, c.key)"
                  :aria-label="cellLabel(k, c)"
                  @click="toggleSide(k, c.key)"
                >
                  <span class="tick"><Check v-if="sideHas(k, c.key)" :size="16" aria-hidden="true" /></span>
                </button>
              </template>
            </div>
          </template>
        </section>
        <p v-if="nothing" class="muted none">{{ t('calc.searchConditions.none') }}</p>
      </div>
    </div>
  </ModalDialog>
</template>

<style scoped>
.more-card {
  display: flex;
  flex-direction: column;
  padding-bottom: 0;
}
:root:root .more-card.banded > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 0;
  font-weight: bold;
}
.close {
  min-height: 0;
  padding: 2px 4px;
}
.find {
  flex: none;
  margin: 12px 0 0;
  padding: 6px 8px;
  /* 16px, or iPhones zoom the page in on it. */
  font: inherit;
  font-size: 16px;
}
.found {
  flex: 1;
  min-height: 0;
  margin-inline: calc(-1 * var(--panel-pad));
  padding: 0 var(--panel-pad) 12px;
  overflow-y: auto;
  overscroll-behavior: contain;
}
section {
  margin-top: 14px;
}
h3 {
  margin: 0;
  font-size: 0.8em;
  font-weight: bold;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
.toggles {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
}
.toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  height: 38px;
  padding: 0 11px;
  font: inherit;
  font-size: 0.92em;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--line);
  cursor: pointer;
}
.toggle.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.toggle:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* A side's condition, a line between them: its icon and name, and a box for each side, under its heading, which stays
   over them as they scroll. */
.side-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 82px 82px;
  gap: 0 4px;
  align-items: center;
  min-height: 42px;
}
.side-row.one {
  grid-template-columns: minmax(0, 1fr) 82px;
}
.side-row + .side-row:not(.heads + .side-row) {
  border-top: 1px solid var(--line);
}
.side-row.heads {
  position: sticky;
  top: 0;
  z-index: 1;
  margin-bottom: 2px;
  background: var(--panel);
}
/* Its icon beside whose it is, on two short lines. */
.head {
  display: flex;
  gap: 3px;
  align-items: center;
  justify-content: center;
  height: 36px;
  font-size: 0.7em;
  line-height: 1.15;
  border-bottom: 3px solid var(--yours);
}
.head-b {
  border-color: var(--theirs);
}
.head-mon {
  flex: none;
  margin: -6px -3px -6px -4px;
}
h4 {
  margin: 14px 0 2px;
  font-size: 0.8em;
  font-weight: normal;
  color: var(--muted);
}
h4 + .side-row {
  border-top: 1px solid var(--line);
}
.cond-name {
  display: flex;
  gap: 7px;
  align-items: center;
  font-size: 0.95em;
  white-space: nowrap;
}
.cond-name svg,
.cond-name > :first-child:not(:only-child) {
  flex: none;
}
/* The whole of its cell taps it. */
.cell {
  display: grid;
  place-items: center;
  align-self: stretch;
  padding: 0;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.tick {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid var(--muted);
}
.cell.on .tick {
  color: var(--sel-text);
  background: var(--sel);
  border-color: var(--ink);
}
.cell:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.toggle.layers {
  display: grid;
  height: 32px;
  padding: 0;
  font-variant-numeric: tabular-nums;
  grid-template-columns: 1fr 1fr;
  position: relative;
  gap: 0;
}
.layers > button {
  display: flex;
  align-items: center;
  height: 100%;
  padding: 0 9px;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.layers > button:last-child {
  justify-content: flex-end;
}
.layers > button:disabled {
  opacity: 0.35;
  cursor: default;
}
.layers > button:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.layers .n {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-weight: bold;
  pointer-events: none;
}
.none {
  margin: 14px 0 0;
}
</style>
