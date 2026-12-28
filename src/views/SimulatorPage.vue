<script setup lang="ts">
import { onBeforeUnmount, shallowRef, type Component } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { loadSimulator, simulatorView } from '@/lib/sim/start'
import SkeletonBone from '@/components/SkeletonBone.vue'

// The battle simulator's page, shown at once: its frame, empty, while its code (`SimulatorView`) and the names it shows load,
// a large download on a phone. A link's battle has the frame `SimOutline` then fills in, with its own Pokémon, while the
// battle is played again. No other page waits like this: the rest are held back by the router until they're in.
const view = shallowRef<Component | undefined>(simulatorView())
const failed = shallowRef(false)
const battle = !!useRoute().query.p
let gone = false
onBeforeUnmount(() => (gone = true))
const show = () => {
  if (!gone) view.value = simulatorView()
}
if (!view.value) loadSimulator().then(show, () => (failed.value = true))
const reload = () => location.reload()
</script>

<template>
  <component :is="view" v-if="view" />
  <div v-else>
    <h1 :class="{ battle }">{{ t('title.sim') }}</h1>
    <div v-if="failed" class="panel failed" role="alert">
      <span>{{ t('sim.notLoaded') }}</span>
      <button type="button" class="btn" @click="reload">{{ t('sim.reload') }}</button>
    </div>
    <div v-else class="frame" aria-busy="true">
      <p class="sr-only" role="status">{{ t('sim.starting') }}</p>
      <div v-if="battle" aria-hidden="true">
        <section class="panel stage">
          <SkeletonBone v-for="n in 4" :key="n" height="100%" />
        </section>
        <div class="battle">
          <section class="panel choices">
            <SkeletonBone v-for="n in 4" :key="n" height="34px" />
            <SkeletonBone v-for="n in 4" :key="`move${n}`" height="60px" />
          </section>
          <section class="panel log"><SkeletonBone v-for="n in 5" :key="n" height="18px" /></section>
        </div>
      </div>
      <div v-else aria-hidden="true">
        <p class="hint"><SkeletonBone width="60%" /></p>
        <div class="teams">
          <section v-for="n in 2" :key="n" class="panel team">
            <SkeletonBone v-for="k in 6" :key="k" height="100%" />
          </section>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* As the page has them (`SimulatorView`), and as tall as they usually are there, for nothing to move once it's in. */
h1 {
  min-height: 28px;
  margin: 0 0 12px;
}
.hint {
  height: 19px;
  margin: 0 0 12px;
}
.failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
}
/* Unseen for its first moment, not to flash by when that's quick. */
.frame {
  animation: appear 0.15s linear 0.15s backwards;
}
@keyframes appear {
  from {
    opacity: 0;
  }
}
.stage {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
  min-height: 287px;
  margin-bottom: 46px;
}
.battle {
  display: grid;
  gap: 16px;
}
.battle > .panel {
  margin: 0;
}
.choices {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  align-content: start;
  min-height: 471px;
  /* Its heading's band. */
  padding-top: 54px;
}
.log {
  display: grid;
  min-height: 171px;
  gap: 10px;
  align-content: start;
}
.teams {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
.team {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(max(120px, 30%), 1fr));
  grid-auto-rows: 1fr;
  gap: 8px;
  min-height: 594px;
  /* Its heading's band, and the row of ways to fill it. */
  padding-top: 86px;
  margin: 0;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 800px) {
  .stage {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    min-height: 597px;
  }
}
@media (max-width: 900px) {
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
  .team {
    min-height: 334px;
  }
}
@media (max-width: 720px) {
  .choices {
    min-height: 692px;
  }
  .log {
    min-height: 203px;
  }
}
/* The page's buttons, on a line of their own under its name. */
@media (max-width: 560px) {
  h1.battle {
    margin-bottom: 50px;
  }
}
@media (min-width: 900px) {
  .battle {
    grid-template-columns: minmax(0, 1fr) 340px;
    align-items: start;
  }
}
</style>
