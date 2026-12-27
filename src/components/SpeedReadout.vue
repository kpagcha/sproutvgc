<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { SpeedLanesState } from '@/composables/useSpeedLanes'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'

// Under several Pokémon's lanes, the Speed read on one: whose, the place it would move in (at every set, whether it's its most
// common), and the points giving it at each nature effect, each always in the same place; with none read, what the page
// puts there, else how to read one. Always as tall (one line, on phones two), so nothing moves as the pointer goes over
// the lanes. What the page keeps at its end (`end`) stays whatever's read.
const props = defineProps<{ state: SpeedLanesState }>()
const out = computed(() => props.state.readOut.value)
</script>

<template>
  <div class="readout" :class="{ reading: out }">
    <div class="said" role="status">
      <div v-if="out" class="out">
        <PokemonIcon :id="out.id" :scale="0.75" class="icon" />
        <b class="speed">{{ out.speed }}</b>
        <span class="place"
          ><b v-if="out.place">{{
            t(out.place.tie ? 'compare.lanes.placeTie' : 'compare.place', { n: out.place.rank })
          }}</b
          ><span v-else-if="out.common" class="muted">{{ t('compare.lanes.mostCommon') }}</span></span
        >
        <span v-for="x in out.builds" :key="x.effect" class="nature" :class="{ none: !x.points }"
          ><EffectTag :effect="x.effect" />{{ x.points ?? '–'
          }}<span v-if="x.share" class="muted">{{ x.share }}</span></span
        >
      </div>
      <slot v-else
        ><span class="muted">{{ t('compare.lanes.hint') }}</span></slot
      >
    </div>
    <slot name="end" />
  </div>
</template>

<style scoped>
.readout {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  height: 40px;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
}
.said {
  flex: 1;
  min-width: 0;
}
.out {
  display: grid;
  grid-template-columns: 28px 2.6em 8.5em repeat(3, minmax(0, 13em));
  align-items: center;
  column-gap: 8px;
  white-space: nowrap;
}
.icon {
  margin: -4px -2px;
}
.nature {
  display: flex;
  align-items: center;
  gap: 5px;
}
.none {
  opacity: 0.5;
}
/* Its natures under the rest, a third each. */
@media (max-width: 720px) {
  .readout {
    height: 64px;
  }
  .out {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 4px 6px;
  }
  .out > .icon {
    grid-area: 1 / 1;
  }
  .speed {
    grid-area: 1 / 1;
    padding-left: 32px;
  }
  .place {
    grid-area: 1 / 2 / auto / span 2;
  }
  .nature {
    font-size: 0.93em;
  }
}
</style>
