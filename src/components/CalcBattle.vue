<script setup lang="ts">
import { computed, useId } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronDown, Eraser } from '@lucide/vue'
import { ability, condition } from '@/data/dex'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import {
  abilityOf,
  BOOSTED,
  CONDITIONAL_ABILITIES,
  MAX_ATTACKED,
  STAGE_MAX,
  STAGE_MIN,
  statsOf,
  STATUSES,
  type Battlefield,
  type Fighter,
  type Status,
  usesAttacked,
  usesFainted,
} from '@/lib/damage'
import { conditionName, sideOf, SPIKES } from '@/components/calcConditions'
import CalcConditions from '@/components/CalcConditions.vue'
import CalcConditionSearch from '@/components/CalcConditionSearch.vue'
import CalcSideTiles from '@/components/CalcSideTiles.vue'
import CalcCounter from '@/components/CalcCounter.vue'
import HpBar from '@/components/HpBar.vue'
import StageStepper from '@/components/StageStepper.vue'

// What the battle adds to a Pokémon of the damage calculator: its HP left (not on the solver, where each hit seen has
// its own), its status, its stat stages, whether its ability's condition is met (for one that waits on it), its allies
// fainted (Supreme Overlord, Last Respects), the times it's been hit (Rage Fist), and last what's on its side, a box
// folding (`sideOpen`): folded, what's on; open, its conditions to set (`CalcConditions`). The sides' In battle
// (`CalcSide`), and the solver's partners'.
const props = defineProps<{
  fighter: Fighter
  field: Battlefield
  data: MetaData | null | undefined
  /** On the opponent's side. */
  theirs?: boolean
  /** The solver's: no HP left. */
  inverse?: boolean
  sideOpen: boolean
  /** The damage tab's: its status beside its HP's name, and what's on its side always in view, as tiles, rather than
   * in a box folding. */
  arcade?: boolean
}>()
const emit = defineEmits<{ 'update:fighter': [f: Fighter]; sideOpen: [open: boolean] }>()

const [DefineStatus, ReuseStatus] = createReusableTemplate<{ quiet?: boolean }>()
const uid = useId()
const set = (patch: Partial<Fighter>) => emit('update:fighter', { ...props.fighter, ...patch })
const stats = computed(() => statsOf(props.fighter))
const conditional = computed(() => {
  const a = abilityOf(props.fighter)
  return a && CONDITIONAL_ABILITIES.includes(a) ? a : null
})
const overlord = computed(
  () => abilityOf(props.fighter) === 'supremeoverlord' || props.fighter.member.moves.some(usesFainted),
)
const rageFist = computed(() => props.fighter.member.moves.some(usesAttacked))
/** What's on its side, named on a line while its box is folded. */
const onSide = computed(() => [
  ...props.fighter.side.flatMap((s) => {
    const c = sideOf(s)
    return c ? [{ key: s, name: conditionName(c) }] : []
  }),
  ...(props.fighter.spikes && SPIKES.ref
    ? [{ key: 'spikes', name: `${refName(SPIKES.ref)} ×${props.fighter.spikes}` }]
    : []),
])
const statusName = (s: Status) => (s ? refName(condition(s)) : t('calc.healthy'))
const setStage = (i: number, v: number) => {
  const boosts = [...props.fighter.boosts] as Fighter['boosts']
  boosts[i] = v
  set({ boosts })
}
const hpOf = computed(() => (stats.value ? Math.max(1, Math.round((stats.value.hp * props.fighter.hp) / 100)) : 0))
// Typed in, each kept within its bounds, and the box shown the value kept even when it's the one it had.
function setHpPoints(e: Event) {
  const el = e.target as HTMLInputElement
  const v = Number(el.value)
  if (!stats.value) return
  const points = Number.isFinite(v) ? Math.min(stats.value.hp, Math.max(1, Math.round(v))) : hpOf.value
  el.value = String(points)
  // Kept exactly (not as a whole percent, which would round 150 of 207 HP to 72%, 149 HP).
  set({ hp: points >= stats.value.hp ? 100 : (points / stats.value.hp) * 100 })
}
</script>

<template>
  <div v-if="stats" class="battle-body">
    <DefineStatus v-slot="{ quiet }">
      <select
        :id="`${uid}-status`"
        class="status"
        :class="{ quiet, on: fighter.status }"
        :aria-label="quiet ? t('calc.statusLabel') : undefined"
        :value="fighter.status"
        @change="set({ status: ($event.target as HTMLSelectElement).value as Status })"
      >
        <option v-for="s in STATUSES" :key="s" :value="s">
          {{ !s && quiet && !fighter.status ? t('calc.statusLabel') : statusName(s) }}
        </option>
      </select>
    </DefineStatus>
    <!-- Its HP left: the bar, and its HP exactly, typed. -->
    <div v-if="!inverse" class="hp-row">
      <span class="hp-head">
        <span class="part-label hp-label">{{ t('stat.hp') }}</span>
        <ReuseStatus v-if="arcade" :quiet="true" />
      </span>
      <HpBar
        :model-value="fighter.hp"
        :max="stats.hp"
        :label="t('calc.hpPercent')"
        class="hp-bar"
        @update:model-value="set({ hp: $event })"
      />
      <span class="hp-nums">
        <input
          class="num-in"
          type="number"
          inputmode="numeric"
          min="1"
          :max="stats.hp"
          :value="hpOf"
          :aria-label="t('calc.hpPoints')"
          @change="setHpPoints"
        />
        <span class="muted">/ {{ stats.hp }}</span>
      </span>
    </div>
    <!-- The solver's, with no HP for it to go beside. -->
    <div v-else-if="arcade" class="hp-head"><ReuseStatus :quiet="true" /></div>
    <!-- Its stat stages, a stepper each, as the speed pages' Speed stage, the five on one row. -->
    <div class="part stages-row">
      <span class="part-label">{{ t('calc.stagesShort') }}</span>
      <span class="stages" role="group" :aria-label="t('calc.stages')">
        <StageStepper
          v-for="(s, i) in BOOSTED"
          :key="s"
          :model-value="fighter.boosts[i]!"
          :min="STAGE_MIN"
          :max="STAGE_MAX"
          :label="t(`stat.${s}`)"
          :stat="t(`stat.${s}`)"
          compact
          :pips="arcade"
          class="stage"
          @update:model-value="setStage(i, $event)"
        />
      </span>
    </div>
    <!-- Its status: a drop-down, plain on a soft background (no shadow), under its heading. -->
    <div v-if="!arcade" class="part">
      <label class="part-label" :for="`${uid}-status`">{{ t('calc.statusLabel') }}</label>
      <ReuseStatus />
    </div>
    <div v-if="conditional || overlord || rageFist" class="mods">
      <button
        v-if="conditional"
        type="button"
        class="gchip"
        :class="{ on: fighter.abilityOn }"
        :aria-pressed="fighter.abilityOn"
        @click="set({ abilityOn: !fighter.abilityOn })"
      >
        {{ t('calc.abilityOn', { ability: refName(ability(conditional)) }) }}
      </button>
      <CalcCounter
        v-if="overlord"
        :model-value="fighter.fainted"
        :label="t('calc.fainted')"
        :max="5"
        :down="t('calc.faintedDown')"
        :up="t('calc.faintedUp')"
        @update:model-value="set({ fainted: $event })"
      />
      <CalcCounter
        v-if="rageFist"
        :model-value="fighter.attacked"
        :label="t('calc.attacked')"
        :max="MAX_ATTACKED"
        :down="t('calc.attackedDown')"
        :up="t('calc.attackedUp')"
        @update:model-value="set({ attacked: $event })"
      />
    </div>
    <!-- What's on its side, last: its toggle, as the field's Battle conditions, folding its box; those on counted on
         the heading too. -->
    <CalcSideTiles v-if="arcade" :fighter :field :data :theirs @update:fighter="emit('update:fighter', $event)" />
    <div v-else class="side-box" :class="{ empty: !onSide.length }">
      <!-- Its toggle, as the field's Battle conditions; folded, those on named after it on its row. -->
      <div class="side-box-row">
        <button
          type="button"
          class="part-label side-box-head"
          :aria-expanded="sideOpen"
          @click="emit('sideOpen', !sideOpen)"
        >
          {{ t('calc.sideLabel') }}<span v-if="onSide.length" class="side-count">{{ onSide.length }}</span
          ><ChevronDown :size="14" class="fold-chev" :class="{ open: sideOpen }" aria-hidden="true" />
        </button>
        <template v-if="!sideOpen">
          <span v-for="c in onSide" :key="c.key" class="side-item">{{ c.name }}</span>
        </template>
        <!-- Unfolded, its search (its own conditions alone) and Clear on its row, as the field's: beside it (on phones
             at the row's end). -->
        <span v-else class="side-tools">
          <CalcConditionSearch
            :sides="{ [theirs ? 'b' : 'a']: fighter }"
            @side="(_k, f) => emit('update:fighter', f)"
          />
          <button
            type="button"
            class="btn quiet small"
            :disabled="!onSide.length"
            @click="emit('update:fighter', { ...fighter, side: [], spikes: 0 })"
          >
            <Eraser :size="14" aria-hidden="true" />{{ t('calc.clearConditions') }}
          </button>
        </span>
      </div>
      <CalcConditions
        v-if="sideOpen"
        :field
        :side="{ key: theirs ? 'b' : 'a', fighter }"
        :data
        no-clear
        @side="(_k, f) => emit('update:fighter', f)"
      />
    </div>
  </div>
</template>

<style scoped>
/* As the solver's set (`SolverSet`): no rules between its parts, room instead, each headed in small capitals; its
   controls drawn as the calc's weather and terrain bar's cells (a 2px ink border on the alternate panel, bold, no
   shadow), what's on in the selection's color. */
.battle-body {
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.part {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.part-label {
  display: block;
  color: var(--muted);
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* The status's drop-down, as wide as its longest. */
:root:root .status {
  align-self: flex-start;
  min-height: 30px;
  padding: 0 8px;
  font: inherit;
  font-size: 0.875em;
  font-weight: bold;
  color: var(--text);
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  box-shadow: none;
  cursor: pointer;
}
:root:root .status:hover {
  background: var(--hover);
}
/* A chip: a cell of the terrain bar's, apart; on, in the selection's color. Always bold, so turning it on moves
   nothing. */
.gchip,
:root:root .battle-body :deep(.counter),
.side-box :deep(.chip) {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 28px;
  padding: 0 10px;
  font: inherit;
  font-size: 0.875em;
  font-weight: bold;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  box-shadow: none;
  cursor: pointer;
}
.gchip:hover,
.side-box :deep(.chip:hover) {
  background: var(--hover);
}
.gchip.on,
:root:root .battle-body :deep(.counter.on),
.side-box :deep(.chip.on) {
  color: var(--text);
  background: var(--sel);
  border-color: var(--ink);
}
.gchip:focus-visible,
.side-box :deep(.chip:focus-visible) {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
/* A condition's chip filled when on: no checkbox's square needed. */
.side-box :deep(.chip .mark) {
  display: none;
}
:root:root .battle-body :deep(.counter) {
  cursor: default;
}
/* Its HP: what it is on a line, the bar under it across the side, so there's room to drag it. */
.hp-row {
  display: grid;
  grid-template-columns: auto auto;
  grid-template-areas: 'label nums' 'bar bar';
  justify-content: space-between;
  align-items: center;
  gap: 6px 12px;
  font-size: 0.9em;
}
.hp-head {
  grid-area: label;
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.hp-bar {
  grid-area: bar;
}
.hp-nums {
  grid-area: nums;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-variant-numeric: tabular-nums;
}
/* Numbers alone, no spinner over them: typed, or the slider dragged. */
.num-in {
  width: 3.6em;
  padding: 2px 6px;
  font: inherit;
  font-weight: bold;
  text-align: right;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  appearance: textfield;
  -moz-appearance: textfield;
}
.num-in::-webkit-inner-spin-button,
.num-in::-webkit-outer-spin-button {
  margin: 0;
  appearance: none;
  -webkit-appearance: none;
}
.stages {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 6px;
}
/* Its stages as the chips: a 2px ink border on the alternate panel, bold, no shadow; not at 0, in the selection's
   color. */
.stages :deep(.stepper.stepper),
.side-box :deep(.stepper.stepper) {
  font-size: 0.875em;
  font-weight: bold;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  box-shadow: none;
}
.stages :deep(.stepper.stepper.on),
.side-box :deep(.stepper.stepper.on) {
  background: var(--sel);
}
.mods {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* What's on its side: at the foot of In battle. */
.side-box {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}
/* Its heading, a small-caps toggle folding it, and, folded, those on after it, a row wrapping where they don't fit. */
.side-box-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  /* As tall folded as open with its search and Clear beside it, so folding moves nothing. */
  min-height: 30px;
}
.side-box-head {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0;
  font-family: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.side-box-head:hover,
.side-box-head:focus-visible {
  color: var(--text);
}
/* How many are on, a small count after its name. */
.side-count {
  padding: 0 5px;
  color: var(--panel);
  letter-spacing: 0;
  background: var(--text);
}
.side-tools {
  display: flex;
  flex: none;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}
.fold-chev {
  flex: none;
  transition: transform 0.15s;
}
.fold-chev.open {
  transform: rotate(180deg);
}
/* What's on, named, folded. */
.side-item {
  font-size: 0.875em;
  white-space: nowrap;
}
</style>
