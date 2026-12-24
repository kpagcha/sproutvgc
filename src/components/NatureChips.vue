<script setup lang="ts">
import { percent } from '@/data/meta'
import { natureEffects, natureName } from '@/data/natures'
import { t } from '@/i18n'
import EffectTag from '@/components/EffectTag'

// A Pokémon's most common natures, a chip each, the most run first: its share of the sets, washing the chip that far
// across, its name, and the stat it raises and the one it lowers (none for a neutral one, said so).
defineProps<{ natures: readonly { key: string; share?: number }[]; label: string }>()
</script>

<template>
  <ul class="nature-chips" :aria-label="label">
    <li v-for="n in natures" :key="n.key" class="nature" :style="{ '--share': n.share ?? 0 }">
      <strong>{{ natureName(n.key) }}</strong>
      <span v-if="natureEffects(n.key)" class="effects"
        ><EffectTag class="up" effect="up" :stat="natureEffects(n.key)!.plus" /><EffectTag
          class="down"
          effect="down"
          :stat="natureEffects(n.key)!.minus"
      /></span>
      <span v-else class="muted effects">{{ t('speed.effect.neutral') }}</span>
      <span class="share">{{ percent(n.share ?? 0) }}</span>
    </li>
  </ul>
</template>

<style scoped>
.nature-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.nature {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 4px 10px;
  white-space: nowrap;
  border: 1px solid var(--border);
  background:
    linear-gradient(color-mix(in srgb, var(--accent) 20%, transparent) 0 0) 0 0 / calc(100% * var(--share)) 100%
      no-repeat,
    var(--panel-alt);
}
.nature:first-child {
  border-color: var(--accent);
}
.effects {
  display: inline-flex;
  gap: 6px;
  font-size: 0.85em;
}
.up {
  color: var(--good);
}
.down {
  color: var(--bad);
}
.share {
  font-variant-numeric: tabular-nums;
}
/* On phones, side by side as they fit, each a little tighter. */
@media (max-width: 720px) {
  .nature-chips {
    gap: 6px;
  }
  .nature {
    gap: 7px;
    padding: 3px 7px;
    font-size: 0.9em;
  }
}
</style>
