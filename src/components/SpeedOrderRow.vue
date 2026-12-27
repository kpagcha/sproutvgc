<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import { t } from '@/i18n'
import type { Place } from '@/lib/speedLineup'
import type { SpeedLane, SpeedLanesState } from '@/composables/useSpeedLanes'
import BuildMods from '@/components/BuildMods.vue'
import EffectTag from '@/components/EffectTag'
import SpeedTrack from '@/components/SpeedTrack.vue'

// A row of the speed order: its place and name, its lane of the one track every row shares (`SpeedTrack`), its Speed and
// build in columns, and its arrow. A tap on either end opens what changes it (`tap`, `fold`), one on the lane reads a Speed, and
// its Pokémon dragged along it sets its points.
// On phones its lane is under the rest, and its modifiers, when it has any, on a line of their own.
defineProps<{ lane: SpeedLane; state: SpeedLanesState; place: Place; open: boolean; editor: string }>()
const emit = defineEmits<{ tap: []; fold: []; points: [points: number] }>()
const canHover = window.matchMedia('(hover: hover)').matches
const placeLabel = (p: Place) => t(p.tie ? 'compare.placeTie' : 'compare.place', { n: p.rank })
</script>

<template>
  <div class="order-row">
    <button type="button" class="who" :aria-controls="editor" @click="emit('tap')">
      <span v-tip="canHover && placeLabel(place)" class="place" :aria-label="placeLabel(place)"
        >{{ place.tie ? '=' : '' }}{{ place.rank }}</span
      ><span class="name">{{ lane.m.name }}</span>
    </button>
    <SpeedTrack :lane="lane" :state="state" movable class="track" @points="emit('points', $event)">
      <b v-if="state.dragging.value === lane.m.key" class="drag-points">{{
        t('speed.points', { n: lane.m.build.points })
      }}</b>
    </SpeedTrack>
    <button type="button" class="build" :aria-expanded="open" :aria-controls="editor" @click="emit('fold')">
      <b class="speed">{{ lane.m.speed }}</b>
      <span class="spread"
        ><EffectTag :effect="lane.m.build.effect" /> {{ t('speed.points', { n: lane.m.build.points }) }}</span
      >
      <span v-if="lane.m.build.toggles.length || lane.m.build.stage" class="mods"
        ><BuildMods :build="lane.m.build"
      /></span>
      <ChevronDown :size="16" class="chevron" :class="{ open }" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.order-row {
  display: grid;
  flex: 1;
  grid-template-columns: 184px minmax(0, 1fr) 290px;
  min-width: 0;
}
.who,
.build {
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: 42px;
  padding: 0;
  font: inherit;
  text-align: left;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
  touch-action: manipulation;
}
:is(.who, .build):focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.place {
  flex: none;
  width: 54px;
  font-size: 1.3em;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.name {
  line-height: 1.2;
}
.track {
  align-self: end;
}
/* The points it's dragged to. */
.drag-points {
  padding: 0 5px;
  color: var(--panel);
  background: var(--text);
}
.build {
  gap: 10px;
  padding: 2px 12px 2px 8px;
}
.speed {
  flex: none;
  width: 2.2em;
  font-size: 1.2em;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.spread {
  flex: none;
  width: 98px;
  font-weight: normal;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  color: var(--muted);
}
.mods {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 0;
}
.chevron {
  flex: none;
  margin-left: auto;
  opacity: 0.75;
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
@media (hover: hover) {
  .order-row:hover .chevron {
    opacity: 1;
  }
}
/* Its lane under its name and its build, across the row. */
@media (max-width: 720px) {
  .order-row {
    grid-template-columns: minmax(0, 1fr) auto;
  }
  .who,
  .build {
    min-height: 34px;
  }
  .place {
    width: 40px;
    font-size: 1.2em;
  }
  .build {
    display: grid;
    grid-template-columns: 2.4em 98px 16px;
    gap: 0 6px;
    padding: 2px 10px 0 0;
  }
  .speed {
    width: auto;
    font-size: 1.1em;
  }
  .spread {
    width: auto;
    font-size: 0.87em;
  }
  .chevron {
    grid-area: 1 / 3;
  }
  .mods {
    grid-area: 2 / 1 / auto / span 3;
    justify-content: flex-end;
  }
  .track {
    grid-column: 1 / -1;
    grid-row: 2;
    height: 34px;
    margin-inline: 8px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .chevron {
    transition: none;
  }
}
</style>
