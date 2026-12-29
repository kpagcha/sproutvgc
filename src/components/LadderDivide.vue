<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import PokemonIcon from '@/components/PokemonIcon'

// Yours on a tiers' ladder (the speed tiers' `SpeedOdds`, the bulk and power tiers' `TierLadder`): a row of it filled in
// its color, in the rows' own columns (`--cols`), those ahead of it over it and those behind it under it. Its value, its
// name and build (the slot), its mark on the axis over what it could reach, and at its end the page's answer: the share
// of those shown it comes out ahead of. Beside its card, stuck to the end of the screen it's past, so it's always in
// view; a tap brings its place to the middle, or, narrower, opens its card.
export interface Standing {
  /** The share it comes out ahead of, of whom (read out: the settings over the ladder say it), and the ties when there
   * are any to speak of. */
  share: string
  note: string
  ties: string | null
}
const props = defineProps<{
  rowKey: string
  id: PokemonId
  species: string
  forme?: string
  /** Its value, and as the column writes it. */
  value: number
  label: string
  /** Its base stat, beside its name: what it is, read out, and its number. */
  base?: { name: string; value: number }
  /** What it could reach, and its ends as they're written. */
  reach: { min: number; max: number }
  ends: readonly [string, string]
  standing: Standing | null
  /** What its share is of, read out ("Moves first against"). */
  stands: string
  /** The axis: its start and its span. */
  lo: number
  span: number
}>()
const emit = defineEmits<{ chip: [event: MouseEvent] }>()
defineSlots<{ default?: () => unknown }>()

const at = (v: number) => `${Math.min(100, Math.max(0, ((v - props.lo) / props.span) * 100))}%`
const reachStyle = computed(() => {
  const { min, max } = props.reach
  return { left: at(min), width: `calc(${at(max)} - ${at(min)})` }
})
/** Its ends too near each other for their numbers to fit between them: each hangs outside its own. */
const tight = computed(() => (props.reach.max - props.reach.min) / props.span < 0.2)
</script>

<template>
  <li class="tier has-mine divide" :data-key="rowKey">
    <button type="button" class="band" @click="emit('chip', $event)">
      <strong class="speed">{{ label }}</strong>
      <span class="who"
        ><PokemonIcon :id /><span class="names"
          ><span class="top"
            ><strong class="name">{{ species }}</strong
            ><span v-if="base" class="small"
              ><span class="visually-hidden">{{ base.name }} </span>{{ base.value }}</span
            ></span
          ><span class="small sub"
            ><span v-if="forme">{{ forme }}</span
            ><slot /></span></span
      ></span>
      <span class="track" :class="{ tight }" aria-hidden="true">
        <span class="reach" :style="reachStyle"></span>
        <span class="small end" :style="{ left: at(reach.min) }">{{ ends[0] }}</span>
        <span class="small end hi" :style="{ left: at(reach.max) }">{{ ends[1] }}</span>
        <span class="mark" :style="{ left: at(value) }"></span>
        <span class="line" :style="{ left: at(value) }"></span>
      </span>
      <span v-if="standing" class="odds"
        ><span class="visually-hidden">{{ stands }} </span><strong class="share">{{ standing.share }}</strong
        ><span class="visually-hidden"> {{ standing.note }} </span
        ><span v-if="standing.ties" class="small">{{ standing.ties }}</span></span
      >
    </button>
  </li>
</template>

<style scoped>
/* Across its panel, edge to edge, its cells in the rows' columns (`--cols`, the ladder's). */
.divide {
  position: relative;
  z-index: 1;
  margin-inline: calc(-1 * var(--panel-pad));
}
.band {
  --fill: var(--accent);
  display: grid;
  grid-template-columns: var(--cols);
  grid-template-areas: 'speed who track odds';
  align-items: center;
  gap: 4px 10px;
  width: 100%;
  padding: 3px var(--panel-pad);
  font: inherit;
  font-variant-numeric: tabular-nums;
  text-align: left;
  color: #ffffff;
  background: var(--fill);
  border: 0;
  border-block: 2px solid var(--ink);
  cursor: pointer;
}
/* In dark a shade deeper than the accent, so its small white numbers read. */
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .band {
    --fill: color-mix(in srgb, var(--accent) 86%, #000000);
  }
}
:root[data-theme='dark'] .band {
  --fill: color-mix(in srgb, var(--accent) 86%, #000000);
}
.band:hover {
  background: color-mix(in srgb, var(--fill) 90%, #000000);
}
.band:focus-visible {
  outline: 3px solid #ffffff;
  outline-offset: -5px;
}
.small {
  font-size: 0.81em;
  font-weight: normal;
}
.speed {
  grid-area: speed;
  align-self: start;
  padding-top: 6px;
  text-align: right;
}
.who {
  grid-area: who;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.names {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.15;
}
.top {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sub {
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
}
/* Its mark on the axis, as the rows' are drawn, in white: what it could reach a stretch of the groove, its Speed standing
   on it, the line down the ladder through it. */
.track {
  grid-area: track;
  position: relative;
  align-self: stretch;
  min-height: 40px;
  --bar-y: calc(100% - 15px);
}
.track::before,
.reach {
  position: absolute;
  top: var(--bar-y);
  height: 4px;
  translate: 0 -50%;
}
.track::before {
  content: '';
  inset-inline: 0;
  background: rgb(255 255 255 / 0.18);
}
.reach {
  background: rgb(255 255 255 / 0.45);
}
.end {
  position: absolute;
  z-index: 1;
  top: calc(var(--bar-y) + 2px);
  line-height: 1.2;
}
.end.hi,
.tight > .end {
  translate: -100% 0;
}
.tight > .end.hi {
  translate: 0 0;
}
.mark {
  position: absolute;
  top: var(--bar-y);
  width: 7px;
  height: 24px;
  translate: -50% -100%;
  background: #ffffff;
}
/* The line down the ladder, stopping over the numbers under the axis. */
.line {
  position: absolute;
  top: -3px;
  bottom: 13px;
  width: 2px;
  translate: -50% 0;
  background: #ffffff;
}
/* The page's answer. */
.odds {
  grid-area: odds;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  line-height: 1.15;
  text-align: right;
}
.share {
  font-size: 1.35em;
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
@media (min-width: 1100px) {
  .divide {
    position: sticky;
    top: calc(var(--bar-h, 0px) + var(--pin-h, 0px));
    bottom: 0;
  }
}
/* On phones, as the rows are: its axis under the rest. */
@media (max-width: 720px) {
  .band {
    grid-template-areas:
      'speed who odds'
      'speed track track';
    gap: 2px var(--col-gap, 8px);
  }
  .track {
    min-height: 46px;
  }
  .odds {
    align-self: start;
    padding-top: 2px;
  }
}
</style>
