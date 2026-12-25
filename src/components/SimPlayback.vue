<script setup lang="ts">
import { t } from '@/i18n'

// The turn playing out, in the choices' place: what's happening now, said large as the game's message box does. A tap goes
// on to the next line; Skip, to the end.
defineProps<{ title: string; text: string }>()
const emit = defineEmits<{ next: []; skip: [] }>()
</script>

<template>
  <section class="panel banded grey playback">
    <h2 class="band">{{ title }}</h2>
    <button type="button" class="message" aria-live="polite" @click="emit('next')">{{ text }}</button>
    <button type="button" class="btn" @click="emit('skip')">{{ t('sim.skip') }}</button>
  </section>
</template>

<style scoped>
.playback {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  min-height: 342px;
  margin: 0;
}
.band {
  align-self: stretch;
  font-size: 1.1em;
}
.message {
  display: grid;
  flex: 1;
  place-content: center;
  width: 100%;
  padding: 12px;
  font: inherit;
  font-size: 1.4em;
  font-weight: bold;
  text-align: center;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
</style>
