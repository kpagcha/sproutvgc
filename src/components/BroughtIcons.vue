<script setup lang="ts">
import { computed } from 'vue'
import { Check } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { BROUGHT } from '@/lib/team'
import PokemonIcon from '@/components/PokemonIcon'

// A team's Pokémon as joined icons, a box to tick on each: the four brought to a battle picked there, one tapped again
// off, none for the whole team. In the team builder's strip (`TeamStrip`) and on its panels (`BroughtMenu`).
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
  <span class="mons" role="group" :aria-label="t('builder.bring.label', { n: BROUGHT })">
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
      <span class="tick" aria-hidden="true"><Check v-if="isOn(s.slot)" :size="8" :stroke-width="5" /></span>
      <PokemonIcon :id="s.id" />
    </button>
  </span>
</template>

<style scoped>
.mons {
  display: flex;
  background: var(--cell);
  border: 1px solid var(--ink);
}
.mon {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 3px 2px 1px;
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
/* Its box to tick, in its corner, over its icon. */
.tick {
  position: absolute;
  top: 3px;
  left: 3px;
  z-index: 1;
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: 10px;
  height: 10px;
  color: var(--sel);
  background: var(--panel);
  border: 1px solid var(--muted);
}
.on .tick {
  background: var(--tag);
  border-color: var(--tag);
}
.mon:disabled .tick {
  opacity: 0.4;
}
</style>
