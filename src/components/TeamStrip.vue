<script setup lang="ts">
import { computed } from 'vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { BROUGHT } from '@/lib/team'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's team as a strip at the end of its row of section links, stuck to the top: its Pokémon as icons, the
// four brought to a battle picked there, every panel under it following. None picked, it's the whole team; one tapped
// again is off. Before them how many are, not on phones, where there's no room.
const props = defineProps<{ slots: readonly { slot: number; id: PokemonId }[] }>()
/** The slots brought; none for the whole team. */
const brought = defineModel<readonly number[]>({ required: true })

const full = computed(() => brought.value.length >= BROUGHT)
const isOn = (slot: number) => brought.value.includes(slot)
const toggle = (slot: number) =>
  (brought.value = isOn(slot) ? brought.value.filter((i) => i !== slot) : [...brought.value, slot])
const name = (id: PokemonId) => refName(pokemon(id))
</script>

<template>
  <div class="strip" role="group" :aria-label="t('builder.bring.label', { n: BROUGHT })">
    <span class="strip-label muted"
      >{{ t('builder.bring') }}
      <span class="count" aria-live="polite">{{
        t('builder.bring.count', { n: brought.length, of: BROUGHT })
      }}</span></span
    >
    <span class="mons">
      <button
        v-for="s in props.slots"
        :key="s.slot"
        v-tip.brief="name(s.id)"
        type="button"
        class="mon"
        :class="{ on: isOn(s.slot), out: brought.length && !isOn(s.slot) }"
        :aria-pressed="isOn(s.slot)"
        :aria-label="name(s.id)"
        :disabled="full && !isOn(s.slot)"
        @click="toggle(s.slot)"
      >
        <PokemonIcon :id="s.id" />
      </button>
    </span>
  </div>
</template>

<style scoped>
.strip {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9em;
}
.mons {
  display: flex;
  background: var(--cell);
  border: 1px solid var(--ink);
  box-shadow: var(--hard-xs);
}
.mon {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1px;
  line-height: 0;
  background: none;
  border: 0;
  cursor: pointer;
}
.mon + .mon {
  border-left: 1px solid var(--line);
}
.mon:hover:not(:disabled) {
  background: var(--hover);
}
.mon.on {
  background: var(--sel);
  box-shadow: var(--sunk);
}
.mon.on:hover {
  background: var(--sel-hover);
}
.mon.out :deep(.sheet-icon) {
  opacity: 0.4;
  filter: grayscale(1);
}
.mon:disabled {
  cursor: default;
}
.mon:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.strip-label {
  white-space: nowrap;
}
.count {
  font-variant-numeric: tabular-nums;
}
/* On phones, across its row. */
@media (max-width: 720px) {
  .strip,
  .mons {
    flex: 1;
    min-width: 0;
  }
  .strip-label {
    display: none;
  }
  .mon {
    flex: 1;
    min-width: 0;
    padding: 3px 0;
    overflow: hidden;
  }
}
</style>
