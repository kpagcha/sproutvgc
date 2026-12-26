<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { Ellipsis, Eraser } from '@lucide/vue'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { MAX_SPIKES, type Battlefield, type Fighter, type SideEffect } from '@/lib/damage'
import { useConditionsMore } from '@/composables/useConditionsMore'
import { commonKeys, conditionName, sideEffects, SPIKES, spikesOn } from '@/components/calcConditions'
import CalcConditions from '@/components/CalcConditions.vue'
import StageStepper from '@/components/StageStepper.vue'
import { hoverTip } from '@/components/DexText'

// What's on a side on the damage tab, always in view at the foot of its In battle: the common ones in the meta shown
// (`commonKeys`) joined tiles, each its icon over its name, switched by a tap, on in the selection's color; the last
// tile, More, unfolds the rest under them (`CalcConditions`' groups), how many of those are on in its icon's place.
const props = defineProps<{
  fighter: Fighter
  field: Battlefield
  data: MetaData | null | undefined
  theirs?: boolean
}>()
const emit = defineEmits<{ 'update:fighter': [f: Fighter] }>()

const key = props.theirs ? 'b' : 'a'
const has = (s: SideEffect) => props.fighter.side.includes(s)
const toggle = (s: SideEffect) =>
  emit('update:fighter', {
    ...props.fighter,
    side: has(s) ? props.fighter.side.filter((x) => x !== s) : [...props.fighter.side, s],
  })
/** A tooltip only where there's hover: a tap clears them. */
const canHover = window.matchMedia('(hover: hover)').matches
/** All of them off; the button gone with them, the first tile's focused. */
const tilesEl = useTemplateRef<HTMLElement>('tilesEl')
function clear() {
  emit('update:fighter', { ...props.fighter, side: [], spikes: 0 })
  tilesEl.value?.querySelector('button')?.focus({ preventScroll: true })
}
const common = computed(() => commonKeys(props.data))
const tiles = computed(() => sideEffects.filter((c) => common.value.has(c.key)))
const spikesTile = computed(() => spikesOn && common.value.has('spikes'))
/** How many of those under More are on. */
const restOn = computed(
  () =>
    props.fighter.side.filter((s) => !common.value.has(s)).length + (props.fighter.spikes && !spikesTile.value ? 1 : 0),
)
const hasRest = computed(() => sideEffects.length > tiles.value.length || (spikesOn && !spikesTile.value))
const { open, toggle: toggleMore } = useConditionsMore(key)
</script>

<template>
  <div class="part side-tiles">
    <span class="part-label">{{ t('calc.sideLabel') }}</span>
    <button
      v-if="fighter.side.length || fighter.spikes"
      type="button"
      v-tip="canHover && t('calc.clearConditions')"
      class="clear no-lift"
      :aria-label="t('calc.clearConditions')"
      @click="clear"
    >
      <Eraser :size="15" aria-hidden="true" />
    </button>
    <div ref="tilesEl" class="tiles" role="group" :aria-label="t('calc.sideLabel')">
      <button
        v-for="c in tiles"
        :key="c.key"
        v-tip="c.ref && hoverTip(c.ref)"
        type="button"
        class="tile no-lift"
        :class="{ on: has(c.key) }"
        :aria-pressed="has(c.key)"
        @click="toggle(c.key)"
      >
        <component :is="c.icon" v-if="c.icon" :size="18" aria-hidden="true" />{{ conditionName(c) }}
      </button>
      <button
        v-if="hasRest"
        type="button"
        class="tile more no-lift"
        :class="{ open }"
        :style="{ '--of-3': 3 - (tiles.length % 3), '--of-2': 2 - (tiles.length % 2) }"
        :aria-expanded="open"
        @click="toggleMore"
      >
        <span v-if="restOn" class="rest-on">{{ restOn }}</span>
        <Ellipsis v-else :size="18" aria-hidden="true" />{{ t('calc.more') }}
      </button>
    </div>
    <StageStepper
      v-if="spikesTile"
      v-tip="hoverTip(SPIKES.ref!)"
      :model-value="fighter.spikes"
      :min="0"
      :max="MAX_SPIKES"
      :label="refName(SPIKES.ref!)"
      :stat="refName(SPIKES.ref!)"
      unsigned
      class="spikes"
      @update:model-value="emit('update:fighter', { ...fighter, spikes: $event })"
    />
    <div v-if="open && hasRest" class="rest">
      <CalcConditions :field :data :side="{ key, fighter }" rest @side="(_k, f) => emit('update:fighter', f)" />
    </div>
  </div>
</template>

<style scoped>
.side-tiles {
  display: flex;
  flex-direction: column;
}
.part-label {
  color: var(--muted);
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.clear {
  position: absolute;
  top: 0;
  right: 0;
  display: grid;
  place-items: center;
  width: 33px;
  height: 27px;
  padding: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.clear:hover {
  color: var(--text);
  background: var(--hover);
}
/* Joined, three to a row, their lines between them: the gaps the hairline's, each tile over it; the last as wide as what's
   left of its row. Each its icon and its name on one line. */
.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 1px;
  margin-top: 27px;
  background: var(--line);
  border-top: 1px solid var(--line);
}
.tile {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
  min-height: 34px;
  padding: 4px 6px 4px 9px;
  font: inherit;
  font-size: 0.88em;
  line-height: 1.15;
  text-align: left;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
/* What's left of its row, of three tiles, or of two in a narrow column (`calc.css`). */
.tile.more {
  grid-column: span var(--of-3);
}
.tile:hover {
  background: var(--hover);
}
.tile:is(.on, :active) {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.tile.open {
  background: var(--hover);
}
.tile:focus-visible,
.clear:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.rest-on {
  min-width: 18px;
  padding: 0 4px;
  line-height: 18px;
  color: var(--sel-text);
  background: var(--sel);
}
.rest {
  padding: 9px;
  border-top: 1px solid var(--line);
}
.spikes {
  margin: 8px;
}
/* Phones: its icon over its name. */
@media (max-width: 899px) {
  .tile {
    flex-direction: column;
    justify-content: center;
    gap: 4px;
    min-height: 54px;
    padding: 6px 2px;
    font-size: 0.82em;
    text-align: center;
  }
}
</style>
