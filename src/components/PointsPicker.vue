<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronsDown, ChevronsUp, CircleAlert, Trash2 } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent, type Spread } from '@/data/meta'
import { natureEffects, natureName } from '@/data/natures'
import { t } from '@/i18n'
import type { PooledView } from '@/lib/damage'
import { pointsLeft, type Member, type Points } from '@/lib/team'
import AverageOption from '@/components/AverageOption.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PointsEditor from '@/components/PointsEditor.vue'
import { presetsOf } from '@/components/SpreadPresets.vue'
import { natureTip } from '@/components/natureTip'

// A slot's stat points in the picker's drawer, its set's last step (`TeamPicker`, `points`): its common spreads listed
// under a line saying to use one, between rules as the ways after it,
// (the meta's, the first `PRESETS` until unfolded), each setting its points and nature and closing it; then, after a rule, its own, cleared
// from a bin, its nature named
// (tapped, the natures' picker, coming back here: `nature`) over its sliders (`PointsEditor`), what's left to spend
// over them, the bin clearing them at the row's end; and, after a rule, where it can be (the damage calculator's, `canPool`), its points averaged
// over its sets by usage (those with its nature, its nature set), its sliders then showing the averaged
// points and stats, dimmed and locked, said so over them (`pooled.lockPoints`), its own kept for when it's off again.
// Its nature averaged (from the natures' step), it says so, its points giving their stats through the sets' mean
// multipliers (`pooled.mult`). At its foot, closing it (`done`), its points as they are.
const props = defineProps<{
  member: Member
  /** The Pokémon its stats are of: its Mega while it Mega Evolves. */
  pokemon: PokemonId
  spreads: readonly Spread[]
  canPool?: boolean
  /** No Done at its foot, nor closed by a common spread picked: what it's in has its own (the battle simulator's). */
  noDone?: boolean
  /** At its average build, its points and stats, and what of it is averaged. */
  pooled?: PooledView
}>()
const emit = defineEmits<{ change: [patch: Partial<Member>]; sets: [on: boolean]; nature: []; done: [] }>()

const all = shallowRef(false)
const spreads = computed(() => (all.value ? props.spreads : props.spreads.slice(0, presetsOf(props.spreads))))
/** Its stat points averaged, and its nature. */
const avgPoints = computed(() => !!props.pooled?.lockPoints)
const avgNature = computed(() => !!props.pooled?.mult)
const isAt = (s: Spread) =>
  !props.pooled && s.nature === props.member.nature && s.points.every((p, i) => p === props.member.points[i])
const effects = computed(() => (props.member.nature && !avgNature.value ? natureEffects(props.member.nature) : null))
const left = computed(() => pointsLeft(props.member))
const locked = computed(() => (avgPoints.value ? props.pooled : undefined))
/** A common spread picked: its points and nature set, and the step closed, nothing left to set. */
function pickSpread(sp: Spread) {
  emit('change', { points: [...sp.points], nature: sp.nature })
  if (!props.noDone) emit('done')
}
const points = computed({
  get: () => props.member.points,
  set: (p: Points) => emit('change', { points: p }),
})
</script>

<template>
  <div class="points-picker">
    <section v-if="spreads.length" class="part">
      <p class="or muted">{{ t('builder.spreads') }}</p>
      <div class="spreads">
        <button
          v-for="(sp, i) in spreads"
          :key="i"
          type="button"
          class="spread"
          :class="{ on: isAt(sp), same: sp.nature === member.nature }"
          @click="pickSpread(sp)"
        >
          <span v-tip="natureTip(sp.nature)" class="spread-nature">{{ natureName(sp.nature) }}</span>
          <span class="spread-points">{{ sp.points.join('/') }}</span>
          <span class="spread-share muted">{{ sp.share ? (sp.from ? '~' : '') + percent(sp.share) : '' }}</span>
        </button>
      </div>
      <MoreToggle v-model:all="all" :n="props.spreads.length" :top="presetsOf(props.spreads)" />
    </section>
    <p v-if="spreads.length" class="or muted">{{ t('builder.orOwn') }}</p>

    <section class="part">
      <div class="part-head">
        <span v-if="avgPoints" class="averaged">{{
          pooled?.ofNature
            ? t('calc.sets.averagedOf', { nature: natureName(pooled.ofNature) })
            : t('calc.sets.averaged')
        }}</span>
        <span v-else-if="left !== 0" class="left" :class="{ over: left < 0 }" aria-live="polite"
          ><CircleAlert :size="14" aria-hidden="true" />{{
            left > 0
              ? left === 1
                ? t('builder.pointToSpend')
                : t('builder.pointsToSpend', { n: left })
              : left === -1
                ? t('builder.pointOver')
                : t('builder.pointsOver', { n: -left })
          }}</span
        >
        <button
          v-tip="t('builder.clearPoints')"
          type="button"
          class="trash"
          :disabled="avgPoints || member.points.every((p) => !p)"
          :aria-label="t('builder.clearPoints')"
          @click="emit('change', { points: [0, 0, 0, 0, 0, 0] })"
        >
          <Trash2 :size="14" aria-hidden="true" />
        </button>
      </div>
      <p class="nature-line">
        <span class="muted">{{ t('builder.pick.nature') }}</span>
        <button
          type="button"
          class="btn quiet small nature"
          :class="{ placeholder: !member.nature && !avgNature }"
          @click="emit('nature')"
        >
          <span class="nature-name">{{
            avgNature ? t('calc.sets.average') : member.nature ? natureName(member.nature) : t('builder.nature')
          }}</span>
          <span v-if="effects" class="effects"
            ><span class="up"><ChevronsUp :size="12" :stroke-width="3" />{{ t(`stat.${effects.plus}`) }}</span
            ><span class="down"
              ><ChevronsDown :size="12" :stroke-width="3" />{{ t(`stat.${effects.minus}`) }}</span
            ></span
          >
        </button>
      </p>
      <PointsEditor
        v-model:points="points"
        :pokemon
        :nature="member.nature"
        :spreads
        no-actions
        :locked
        :mult="pooled?.mult"
      />
    </section>

    <AverageOption v-if="canPool" :on="avgPoints" @pick="emit('sets', !avgPoints)" />

    <button v-if="!noDone" type="button" class="done" @click="emit('done')">{{ t('picker.done') }}</button>
  </div>
</template>

<style scoped>
.points-picker {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
/* Between the three ways to set them, a rule each side of "or", as the Pokémon's step offers its common set. */
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
/* Clearing its points: an icon alone, no outline nor fill, at the end of the row over them. */
.trash {
  display: inline-flex;
  margin-left: auto;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.trash:hover:not(:disabled) {
  color: var(--bad);
}
.trash:disabled {
  opacity: 0.4;
  cursor: default;
}
/* Closing the drawer, its points kept as they are: at its foot's end, as wide as its label, drawn as the Pokémon
   panel's fields (`SolverSet`'s `.field`): a 2px ink border on the alternate panel, bold, no hard shadow. */
.done {
  align-self: flex-end;
  display: inline-flex;
  align-items: center;
  min-height: 30px;
  margin-top: 4px;
  padding: 2px 14px;
  color: var(--text);
  font: inherit;
  font-size: 0.9375em;
  font-weight: bold;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  cursor: pointer;
}
.done:hover {
  background: var(--hover);
}
.done:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.part {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.part-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 10px;
  margin: 0;
  font-size: 0.8em;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
/* Points left to spend, or over: in the warm warning (red, over), as the slot's line has them. */
.left {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-weight: bold;
  letter-spacing: 0;
  text-transform: none;
  color: var(--warn);
}
.left.over {
  color: var(--bad);
}
/* The spreads one grid, so their nature, points and share line up from one to the next; of the nature it has the
   faintest tint of the accent with an edge of it, the one it's at outlined (as the dialog had them). */
.spreads {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 4px;
}
.spread {
  display: grid;
  grid-template-columns: subgrid;
  grid-column: 1 / -1;
  align-items: baseline;
  column-gap: 10px;
  padding: 6px 8px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: var(--panel-alt);
  border: 1px solid var(--border);
  cursor: pointer;
}
.spread:hover {
  background: var(--hover);
}
.spread.same {
  background: color-mix(in srgb, var(--accent) 8%, var(--panel-alt));
}
.spread.same:hover {
  background: color-mix(in srgb, var(--accent) 14%, var(--panel-alt));
}
.spread.on {
  border-color: var(--accent);
}
.spread-nature {
  font-weight: bold;
}
.spread-points,
.spread-share {
  font-variant-numeric: tabular-nums;
}
.spread-share {
  text-align: right;
}
.nature-line {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.9em;
}
.nature {
  gap: 10px;
}
.nature-name {
  font-weight: bold;
}
.nature.placeholder .nature-name {
  font-weight: normal;
  color: var(--muted);
}
/* Its stat points averaged, said over them where what's left to spend would be. */
.averaged {
  letter-spacing: 0;
  text-transform: none;
  font-weight: bold;
  color: var(--accent);
}
.effects {
  display: inline-flex;
  gap: 8px;
  font-size: 0.9em;
}
.up,
.down {
  display: inline-flex;
  align-items: center;
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
</style>
