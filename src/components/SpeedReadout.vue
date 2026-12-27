<script setup lang="ts">
import { computed } from 'vue'
import { t } from '@/i18n'
import type { SpeedLanesState } from '@/composables/useSpeedLanes'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'

// Under several Pokémon's lanes, the Speed read on one: whose, the builds giving it, and the place it would move in; with
// none read, what the page puts there, else how to read one. One line, always there, so nothing moves (on phones it wraps, its room kept for two).
const props = defineProps<{ state: SpeedLanesState }>()
const out = computed(() => props.state.readOut.value)
</script>

<template>
  <p class="readout" role="status">
    <template v-if="out"
      ><PokemonIcon :id="out.id" :scale="0.75" class="icon" /><b>{{ out.speed }}</b
      ><span v-if="out.common" class="muted">{{ t('compare.lanes.mostCommon') }}</span
      ><span v-for="x in out.builds" :key="x.effect" class="chip"
        ><EffectTag :effect="x.effect" />{{ x.points }}<span v-if="x.share" class="muted">{{ x.share }}</span></span
      ><b v-if="out.place" class="place">{{
        t(out.place.tie ? 'compare.lanes.placeTie' : 'compare.place', { n: out.place.rank })
      }}</b></template
    >
    <slot v-else
      ><span class="muted">{{ t('compare.lanes.hint') }}</span></slot
    >
  </p>
</template>

<style scoped>
.readout {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  margin: 0;
  font-size: 0.875em;
  font-variant-numeric: tabular-nums;
}
.icon {
  flex: none;
  margin: -4px -2px;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  white-space: nowrap;
  background: var(--cell);
}
@media (max-width: 720px) {
  .readout {
    flex-wrap: wrap;
    align-content: center;
    min-height: 54px;
  }
}
</style>
