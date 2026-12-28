<script setup lang="ts">
import { t } from '@/i18n'

// Something the simulator couldn't work out, said where it'd be, with a way to try again.
defineProps<{ text: string }>()
const emit = defineEmits<{ again: [] }>()
</script>

<template>
  <p class="sim-failed" role="alert">
    <span>{{ text }}</span>
    <button type="button" class="btn small" @click="emit('again')">{{ t('sim.tryAgain') }}</button>
  </p>
</template>

<style scoped>
.sim-failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  margin: 0;
}
.sim-failed > span {
  color: var(--bad);
}
</style>
