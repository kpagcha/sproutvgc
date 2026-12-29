<script setup lang="ts">
import type { ItemId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import { t } from '@/i18n'
import { effectName } from '@/lib/sim/words'
import type { MonView } from '@/lib/sim/types'
import ItemIcon from '@/components/ItemIcon.vue'

// What a Pokémon of the battle holds; struck through once it's used or taken, faint while Magic Room keeps it from working.
defineProps<{ mon: MonView; off?: boolean }>()
const known = (id: string): id is ItemId => id in ITEMS
</script>

<template>
  <span class="item" :class="{ gone: mon.gone, off: off && mon.item }">
    <template v-if="mon.gone">
      <ItemIcon v-if="known(mon.gone.id)" :id="mon.gone.id" :scale="0.8" />
      <s aria-hidden="true">{{ effectName(mon.gone.id) }}</s>
      <span class="sr-only">{{
        t(mon.gone.used ? 'sim.item.used' : 'sim.item.removed', { name: effectName(mon.gone.id) })
      }}</span>
    </template>
    <template v-else-if="mon.item">
      <ItemIcon v-if="known(mon.item)" :id="mon.item" :scale="0.8" />{{ effectName(mon.item) }}
    </template>
    <template v-else>{{ t('sim.noItem') }}</template>
  </span>
</template>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.item {
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
}
.gone {
  color: var(--muted);
}
.gone > :first-child {
  filter: grayscale(1);
}
.gone > :first-child,
.off {
  opacity: 0.6;
}
</style>
