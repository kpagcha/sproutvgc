<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { t } from '@/i18n'
import { NATURE_IDS, natureEffects, natureName } from '@/data/natures'
import NatureChart from '@/components/NatureChart.vue'

// One nature: the stat it raises and the one it lowers (or that it changes nothing), and the chart, it marked in it.
const route = useRoute()
const id = computed(() => String(route.params.id))
const exists = computed(() => NATURE_IDS.includes(id.value))
const effect = computed(() => natureEffects(id.value))
</script>

<template>
  <div class="panels">
    <div class="panel">
      <template v-if="exists">
        <h1>{{ natureName(id) }}</h1>
        <p v-if="effect" class="effect">
          <span class="plus">+10% {{ t(`stat.${effect.plus}`) }}</span>
          <span class="minus">−10% {{ t(`stat.${effect.minus}`) }}</span>
        </p>
        <p v-else class="muted effect">{{ t('nature.neutral') }}</p>
        <NatureChart :current="id" />
      </template>
      <p v-else>{{ t('nature.notFound', { id }) }}</p>
    </div>
  </div>
</template>

<style scoped>
.effect {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin: -4px 0 14px;
  font-weight: bold;
}
.effect.muted {
  font-weight: normal;
}
.plus {
  color: var(--good);
}
.minus {
  color: var(--bad);
}
</style>
