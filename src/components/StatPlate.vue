<script setup lang="ts">
import { computed } from 'vue'
import { Pencil } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { POKEMON, spriteUrl, STATS } from '@/data/pokemon'
import type { TypeId } from '@/data/types'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// A solver side's readout, on its panel's band: a box with a corner cut off (the one toward the middle, so the two sides
// mirror each other), its Pokémon and whose it is, a gauge of one stat (`stat`, its index in `STATS`: Speed unless
// said; the damage solver's HP), its base and its value, or the range it could be at while something of it is worked
// out (the gauge solid to its lowest, striped on to its highest). The two gauges share one scale, `scale`, so they read
// against each other. Its large variant (`sprite`): the Pokémon's sprite at its left, beside the three lines, in place
// of its icon, and its types after its name (`types`), no hard shadows (the panel under it then without its own
// sprite, name and types: the damage solver's sides).
const props = defineProps<{
  id: PokemonId
  label: string
  /** Its stat's value (named for the speed pages', which came first). */
  speed: number
  /** Which stat, by its index in `STATS`: Speed unless said. */
  stat?: number
  range: readonly [number, number] | null
  scale: number
  opponent?: boolean
  /** A tap on it changes the Pokémon: a pencil after its name where there's no hover to show it. */
  editable?: boolean
  /** The meta's most common Speed of it (at its modifiers), if any: a faint chip after its base. */
  common?: number | null
  /** Its sprite at its left, large, in place of its icon. */
  sprite?: boolean
  /** Whose it is only read out, its color saying it (the damage calculator's). */
  quiet?: boolean
  /** Its types, after its name. */
  types?: readonly TypeId[]
}>()

const statKey = computed(() => STATS[props.stat ?? 5]!)
const lo = computed(() => (props.range ? props.range[0] : props.speed))
const hi = computed(() => (props.range ? props.range[1] : props.speed))
const pct = (n: number) => `${Math.min(100, (n / props.scale) * 100)}%`
/** A value's place within the gauge itself, which ends at its highest. */
const inGauge = (n: number) => `${hi.value > 0 ? (n / hi.value) * 100 : 100}%`
const value = computed(() => (lo.value === hi.value ? String(lo.value) : `${lo.value}–${hi.value}`))
</script>

<template>
  <span class="plate" :class="{ opponent, big: sprite }">
    <span class="inner">
      <template v-if="sprite"
        ><img
          v-if="!POKEMON[id]?.noSprite"
          v-wait.fade
          class="pixel big-sprite"
          :src="spriteUrl(id)"
          alt=""
          width="96"
          height="96"
          draggable="false" /><span v-else class="big-sprite icon-sprite"><PokemonIcon :id /></span
      ></template>
      <span class="top">
        <PokemonIcon v-if="!sprite" :id class="icon" />
        <span class="name">{{ refName(pokemon(id)) }}</span>
        <span v-if="types?.length" class="types soft-badges"
          ><TypeIcon v-for="ty in types" :key="ty" :type="ty"
        /></span>
        <Pencil v-if="editable" class="edit" :size="14" aria-hidden="true" />
        <span :class="quiet ? 'sr-only' : 'label'">{{ label }}</span>
      </span>
      <span class="gauge-row">
        <span class="tag">{{ t(`stat.${statKey}`) }}</span>
        <!-- As long as its highest value on the scale and filled to the end, no empty track past it: a Pokémon whose
             value is less than the other's has a shorter gauge, not a part of it missing. -->
        <span class="lane">
          <span
            class="gauge"
            :style="{ width: pct(hi) }"
            role="meter"
            :aria-label="t(`stat.${statKey}`)"
            :aria-valuemin="0"
            :aria-valuemax="scale"
            :aria-valuenow="lo"
            :aria-valuetext="value"
          >
            <span class="fill" :style="{ width: inGauge(lo) }" />
            <span v-if="hi > lo" class="maybe" :style="{ left: inGauge(lo), right: 0 }" />
          </span>
        </span>
      </span>
      <span class="bottom">
        <span class="base"
          >{{ t('compare.base', { n: POKEMON[id].stats[stat ?? 5]! })
          }}<span v-if="common" class="common-chip">{{ t('compare.plateCommon', { n: common }) }}</span></span
        >
        <span v-tip="range && range[0] !== range[1] ? t('reverse.span') : undefined" class="value">{{ value }}</span>
      </span>
    </span>
  </span>
</template>

<style scoped>
/* A box on the band, ink-outlined, its inner corner cut off: the ink a layer under the panel's, each clipped alike, so
   the outline follows the cut too. */
.plate,
.inner {
  display: flex;
  flex-direction: column;
  --clip: polygon(0 0, 100% 0, 100% calc(100% - var(--cut)), calc(100% - var(--cut)) 100%, 0 100%);
}
.opponent,
.opponent .inner {
  --clip: polygon(0 0, 100% 0, 100% 100%, var(--cut) 100%, 0 calc(100% - var(--cut)));
}
.plate {
  --cut: 14px;
  --side: var(--accent);
  width: 100%;
  padding: 2px;
  color: var(--text);
  font-weight: normal;
  background: var(--ink);
  clip-path: var(--clip);
}
.plate.opponent {
  --side: var(--opponent);
}
.inner {
  --cut: 13px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 6px 12px 6px 8px;
  background: var(--panel);
  clip-path: var(--clip);
}
.opponent .inner {
  padding: 6px 8px 6px 12px;
}
/* Large: its sprite at its left beside the three lines, which take the rest. */
.big .inner {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  column-gap: 10px;
  align-items: center;
}
.big .inner > :not(.big-sprite) {
  grid-column: 2;
}
.big-sprite {
  grid-row: 1 / span 3;
  grid-column: 1;
  width: 80px;
  height: 80px;
  margin: -8px -4px;
  object-fit: contain;
}
.icon-sprite {
  display: grid;
  place-items: center;
}
.types {
  display: inline-flex;
  flex: none;
  gap: 3px;
  margin-left: 4px;
}
.top {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.icon {
  flex: none;
  margin: -4px -2px;
}
.name {
  min-width: 0;
  overflow: hidden;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
/* The pencil only where there's no hover: a tap is the way to change it, and nothing else says so. */
.edit {
  display: none;
  flex: none;
  color: var(--muted);
}
@media (hover: none) {
  .edit {
    display: block;
  }
}
.label {
  flex: none;
  margin-left: auto;
  padding-left: 8px;
  color: var(--muted);
  font-size: 0.8125em;
  font-weight: bold;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
.gauge-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.tag {
  flex: none;
  padding: 0 5px;
  color: var(--panel);
  font-size: 0.75em;
  font-weight: bold;
  line-height: 1.5;
  text-transform: uppercase;
  background: var(--text);
}
/* Fitted: only as long as its value, of the room after its tag (its border inside that length). */
/* The room after its tag, the gauge within it only as long as its value (its border inside that length). */
.lane {
  display: flex;
  flex: 1;
  min-width: 0;
}
.gauge {
  position: relative;
  display: block;
  flex: none;
  box-sizing: border-box;
  height: 10px;
  overflow: hidden;
  background: color-mix(in srgb, var(--ink) 18%, var(--panel));
  border: 2px solid var(--ink);
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.fill,
.maybe {
  position: absolute;
  top: 0;
  bottom: 0;
}
.fill {
  left: 0;
  background: var(--side);
}
/* Gliding to a new Speed or range. */
.fill,
.maybe {
  transition:
    left 0.35s cubic-bezier(0.22, 1, 0.36, 1),
    width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
@media (prefers-reduced-motion: reduce) {
  .gauge,
  .fill,
  .maybe {
    transition: none;
  }
}
/* What it could be on to its fastest: striped in its color. */
.maybe {
  background: repeating-linear-gradient(
    -45deg,
    var(--side) 0 4px,
    color-mix(in srgb, var(--side) 25%, transparent) 4px 8px
  );
}
.bottom {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}
.base {
  color: var(--muted);
  font-size: 0.8125em;
}
/* The meta's most common Speed: a faint chip after its base, plain on a soft background. */
.common-chip {
  margin-left: 6px;
  padding: 0 5px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: color-mix(in srgb, var(--text) 7%, transparent);
}
.value {
  font-size: 1.25em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  line-height: 1.1;
}
</style>
