<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsDown, ChevronsUp } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { BUILD_TOGGLES, type SpeedBuild } from '@/lib/speedBuild'
import type { Unknowns } from '@/lib/speedReverse'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import ScrollRow from '@/components/ScrollRow.vue'

export type SpeedPart = 'pokemon' | 'nature' | 'points' | 'mods'

// A speed solver side in short, on a band of its side's color, as the damage solver's (`SolverChips`): its Pokémon,
// its Speed (the range it could be at while something of it is worked out), then its build as chips (its nature's
// effect, its Speed points, its modifiers) on a row sliding sideways where they don't fit, what's set solid and what's
// worked out dashed with a question mark, each a tap bringing its control into view. `compact` (phones'): its icon
// alone, a tap on it bringing its panel into view.
const props = defineProps<{
  id: PokemonId
  build: SpeedBuild
  speed: number
  range: readonly [number, number] | null
  work: Unknowns
  compact?: boolean
  /** At its sets (the comparison's): said in its nature and points' place. */
  sets?: boolean
  /** Its build alone, its Pokémon and Speed said over it (a folded panel). */
  bare?: boolean
}>()
const emit = defineEmits<{ part: [part: SpeedPart] }>()
/** Tooltips only where there's hover: on a touch screen a tap does what it says, no tip popping up over the bands. */
const canHover = window.matchMedia('(hover: hover)').matches

const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
const MOD_ITEMS: Partial<Record<string, 'choicescarf' | 'ironball'>> = { scarf: 'choicescarf', ironball: 'ironball' }
const stageLabel = (s: number) => (s > 0 ? `+${s}` : String(s).replace('-', '−'))

const mods = computed(() => BUILD_TOGGLES.filter((m) => props.build.toggles.includes(m)))
const speedText = computed(() =>
  props.range
    ? props.range[0] === props.range[1]
      ? String(props.range[0])
      : `${props.range[0]}–${props.range[1]}`
    : String(props.speed),
)
const partName = (p: 'nature' | 'points') => t(p === 'nature' ? 'speed.natureLabel' : 'speed.pointsLabel')
const tipOf = (p: 'nature' | 'points') =>
  props.work[p] ? t('reverse.bands.worked') : t('calc.bands.edit', { part: partName(p).toLowerCase() })
const monTip = computed(() => t(props.compact ? 'calc.bands.toPanel' : 'calc.bands.pokemon'))
</script>

<template>
  <span class="speed-chips">
    <button
      v-if="!bare"
      v-tip="canHover && monTip"
      type="button"
      class="mon"
      :aria-label="`${refName(pokemon(id))}. ${monTip}`"
      @click="emit('part', 'pokemon')"
    >
      <PokemonIcon :id /><span v-if="!compact" class="name">{{ refName(pokemon(id)) }}</span>
    </button>
    <span v-if="!bare" v-tip="canHover && (range && !sets ? t('reverse.span') : undefined)" class="speed">{{
      speedText
    }}</span>
    <ScrollRow class="chips">
      <button v-if="sets" type="button" class="chip" @click="emit('part', 'nature')">{{ t('compare.atSets') }}</button>
      <button
        v-else
        v-tip="canHover && tipOf('nature')"
        type="button"
        class="chip"
        :class="{ worked: work.nature }"
        :aria-label="work.nature ? partName('nature') : t(`speed.effect.${build.effect}`)"
        @click="emit('part', 'nature')"
      >
        <template v-if="work.nature"><span class="q" aria-hidden="true">?</span>{{ partName('nature') }}</template>
        <template v-else-if="EFFECT_ICONS[build.effect]"
          ><component :is="EFFECT_ICONS[build.effect]" :size="14" aria-hidden="true" />{{ t('stat.spe') }}</template
        >
        <template v-else>{{ t('speed.effect.neutral') }}</template>
      </button>
      <button
        v-if="!sets"
        v-tip="canHover && tipOf('points')"
        type="button"
        class="chip"
        :class="{ worked: work.points }"
        @click="emit('part', 'points')"
      >
        <template v-if="work.points"><span class="q" aria-hidden="true">?</span>{{ partName('points') }}</template>
        <template v-else>{{ t('speed.points', { n: build.points }) }}</template>
      </button>
      <button
        v-if="mods.length || build.stage"
        v-tip="canHover && t('speed.modifiers')"
        type="button"
        class="chip"
        @click="emit('part', 'mods')"
      >
        <template v-for="k in mods" :key="k"
          ><ItemIcon v-if="MOD_ITEMS[k]" :id="MOD_ITEMS[k]!" :scale="0.67" class="chip-item" /><span
            :class="{ 'visually-hidden': MOD_ITEMS[k] }"
            >{{ t(`speed.modShort.${k}`) }}</span
          ></template
        ><span v-if="build.stage">{{ stageLabel(build.stage) }}</span>
      </button>
    </ScrollRow>
  </span>
</template>

<style scoped>
.speed-chips {
  display: flex;
  flex: 1;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.mon {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 2px;
  padding: 0 4px 0 0;
  font: inherit;
  font-weight: bold;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.mon :deep(.sheet-icon) {
  margin-block: -6px;
}
.mon:hover .name {
  text-decoration: underline;
}
.speed {
  flex: none;
  font-size: 1.2em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.chips {
  --gap: 4px;
  flex: 1;
  min-width: 0;
}
.chips :deep(.track) {
  padding: 0;
}
.chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 3px;
  height: 24px;
  padding: 0 7px;
  font: inherit;
  font-size: 0.8125em;
  font-weight: normal;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--ink);
  cursor: pointer;
}
.chip:hover {
  background: var(--hover);
}
.chip-item {
  margin: -4px -2px;
}
/* Worked out: no value, dashed on the band's own color, a question mark before it. */
.chip.worked {
  color: inherit;
  background: transparent;
  border: 1px dashed currentColor;
}
.chip.worked:hover {
  background: rgb(255 255 255 / 0.15);
}
.q {
  margin-right: 1px;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
</style>
