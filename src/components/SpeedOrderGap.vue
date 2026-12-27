<script setup lang="ts">
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import type { ModChoice } from '@/lib/speedOrder'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'

// Between two rows of the speed order, with one open: the modifiers that would have it move there, a tap turning one on
// or off, with the Speed it would be at; and, its row staying where it was opened, that it moves there now.
defineProps<{ choices: readonly ModChoice[]; here: { id: PokemonId; name: string } | null }>()
const emit = defineEmits<{ pick: [choice: ModChoice] }>()
</script>

<template>
  <div class="gap">
    <span v-if="here" class="here"
      ><PokemonIcon :id="here.id" :scale="0.75" />{{ t('compare.order.here', { name: here.name }) }}</span
    >
    <button v-for="c in choices" :key="c.key" type="button" class="choice" :data-mod="c.key" @click="emit('pick', c)">
      <ItemIcon v-if="c.item" :id="c.item" :scale="0.67" />{{ c.label }} <b>{{ c.speed }}</b>
    </button>
  </div>
</template>

<style scoped>
.gap {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 6px 12px 6px 54px;
  /* A gap: the page seen between the rows. */
  background: var(--bg);
  box-shadow: inset 0 -1px 0 var(--line);
}
.here {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-right: 4px;
  font-weight: bold;
}
.here :deep(.sheet-icon) {
  margin-block: -4px;
}
/* Not on yet: dashed. */
.choice {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  padding: 0 9px;
  font: inherit;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px dashed var(--muted);
  cursor: pointer;
}
.choice:hover {
  background: var(--hover);
}
.choice:active {
  box-shadow: var(--sunk);
}
.choice:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
@media (max-width: 720px) {
  .gap {
    padding-left: 12px;
  }
  .choice {
    height: 34px;
  }
}
</style>
