<script setup lang="ts">
import { t } from '@/i18n'
import NatureChart from '@/components/NatureChart.vue'
</script>

<template>
  <div class="panels">
    <div class="panel">
      <h1>{{ t('title.natures') }}</h1>
      <NatureChart />
      <p class="muted small">{{ t('natures.intro') }}</p>
    </div>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
  margin: 10px 0 0;
}
</style>
