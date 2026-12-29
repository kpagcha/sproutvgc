<script setup lang="ts">
import { computed } from 'vue'
import { t, tSplit } from '@/i18n'

// The Rolls button's name, saying how the turn's rolls come out with its panel closed: "Rolls: Random". On phones, half as
// wide, on two lines.
defineProps<{ random: boolean }>()
const parts = computed(() => tSplit('sim.rolls.now', 'mode'))
</script>

<template>
  <span class="rolls-name"
    ><span>{{ parts[0] }}</span
    ><span>{{ t(random ? 'sim.rolls.random' : 'sim.rolls.likeliest') }}{{ parts[1] }}</span></span
  >
</template>

<style scoped>
.rolls-name > span {
  white-space: pre;
}
@media (max-width: 720px) {
  .rolls-name {
    display: grid;
    line-height: 1.25;
    text-align: left;
  }
}
</style>
