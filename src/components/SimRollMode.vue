<script setup lang="ts">
import { t } from '@/i18n'
import { useSimSettings } from '@/composables/useSimSettings'

// How the turn's rolls that aren't set come out: at random, as in the game, or each as it most likely would. The Rolls
// panel's first part, the button over it saying which (`SimRollsName`); the reader's alone to change, and the next turn goes on with it.
const random = defineModel<boolean>({ required: true })
const settings = useSimSettings()
/** Picked here, it's for the battles after this one too. */
const pick = (on: boolean) => (random.value = settings.value.random = on)
</script>

<template>
  <div class="mode" role="group" :aria-label="t('sim.rolls.every')">
    <button type="button" :class="{ on: random }" :aria-pressed="random" @click="pick(true)">
      {{ t('sim.rolls.random') }}
    </button>
    <button type="button" :class="{ on: !random }" :aria-pressed="!random" @click="pick(false)">
      {{ t('sim.rolls.likeliest') }}
    </button>
  </div>
</template>

<style scoped>
.mode {
  display: flex;
  flex: none;
  gap: 1px;
}
button {
  min-height: 30px;
  padding: 2px 10px;
  font: inherit;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
button:hover {
  background: var(--hover);
}
/* One of the two always is: the quiet yellow. */
.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.on:hover {
  background: color-mix(in srgb, var(--sel-quiet) 86%, var(--text));
}
@media (max-width: 720px) {
  button {
    min-height: 34px;
  }
}
</style>
