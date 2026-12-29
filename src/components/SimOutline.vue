<script setup lang="ts">
import { t } from '@/i18n'
import type { BattleView } from '@/lib/sim/types'
import SimField from '@/components/SimField.vue'

// A battle opened from its link, drawn at once as it'll be while the simulator starts and plays its turns again: the field
// itself, what isn't known of it yet in gray, and the choices' and the log's panels with bars for theirs, so nothing moves
// once it's in. Unseen for its first moment, not to flash by when that's quick.
defineProps<{ view: BattleView; loading: 'start' | 'all' }>()
</script>

<template>
  <div class="outline" aria-busy="true">
    <p class="sr-only" role="status">{{ t('sim.starting') }}</p>
    <div aria-hidden="true">
      <section class="panel stage"><SimField :view :loading /></section>
      <div class="battle">
        <section class="panel banded grey">
          <div class="band"></div>
          <div class="grid">
            <span v-for="n in 4" :key="n" class="bar chip"></span>
            <span v-for="n in 4" :key="`move${n}`" class="bar move"></span>
          </div>
        </section>
        <section class="panel log"><span v-for="n in 5" :key="n" class="bar line"></span></section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.outline {
  animation: appear 0.15s linear 0.15s backwards;
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
/* As the page has them (`SimulatorView`). */
.stage {
  margin-bottom: 46px;
  padding: 0;
}
.battle {
  display: grid;
  gap: 16px;
}
.battle > .panel {
  margin: 0;
}
/* As tall as the frame before it (`SimulatorPage`). */
.battle > .banded {
  min-height: 511px;
}
.band {
  min-height: 42px;
}
.bar {
  display: block;
  background: color-mix(in srgb, var(--border) 45%, transparent);
}
.grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.chip {
  height: 54px;
}
.move {
  height: 60px;
}
.log {
  display: grid;
  align-content: start;
  gap: 10px;
}
.line {
  height: 18px;
}
.line:nth-child(even) {
  width: 70%;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 720px) {
  .battle > .banded {
    min-height: 720px;
  }
  .chip {
    height: 48px;
  }
}
@media (min-width: 900px) {
  .battle {
    grid-template-columns: minmax(0, 1fr) 340px;
    align-items: start;
  }
}
@media (prefers-reduced-motion: reduce) {
  .outline {
    animation-duration: 0.01s;
  }
}
</style>
