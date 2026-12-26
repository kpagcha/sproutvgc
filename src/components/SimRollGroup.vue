<script setup lang="ts">
import { ChevronDown } from '@lucide/vue'
import type { BattleView, Dealt, Roll } from '@/lib/sim/types'
import SimRoll from '@/components/SimRoll.vue'
import SimText from '@/components/SimText.vue'

// The rolls of an attack on one Pokémon, or one on its own, on a line: how they stand, those the reader set in yellow. It
// opens onto their outcomes, a roll a row, to choose others.
defineProps<{
  /** Who or what they're about, its Pokémon marked. */
  text: string
  rolls: readonly Roll[]
  says: readonly { text: string; set: boolean }[]
  open: boolean
  /** What each outcome of a damage roll takes, by the roll's key. */
  dealt: Record<string, Record<string, Dealt>>
  view: BattleView
  busy: boolean
}>()
const emit = defineEmits<{ toggle: []; choose: [key: string, value: string | null] }>()
</script>

<template>
  <div class="group">
    <button type="button" class="line" :aria-expanded="open" @click="emit('toggle')">
      <SimText class="who" :text :view />
      <span class="says">
        <span v-for="x in says" :key="x.text" :class="{ set: x.set }">{{ x.text }}</span>
      </span>
      <ChevronDown class="arrow" :size="16" aria-hidden="true" />
    </button>
    <div v-if="open" class="rolls">
      <SimRoll
        v-for="r in rolls"
        :key="r.key"
        :roll="r"
        :view
        :busy
        :dealt="dealt[r.key]"
        @choose="(value) => emit('choose', r.key, value)"
      />
    </div>
  </div>
</template>

<style scoped>
.group {
  background: var(--cell);
}
.line {
  display: flex;
  align-items: center;
  gap: 4px 12px;
  width: 100%;
  min-height: 34px;
  padding: 5px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.line:hover {
  background: var(--hover);
}
.who {
  flex: none;
  max-width: 60%;
}
/* How they stand, ending beside the arrow, so a line's reads down with the next's. */
.says {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 2px 6px;
}
.says > span {
  padding-inline: 4px;
  line-height: 20px;
}
.says .set {
  color: var(--sel-text);
  background: var(--sel);
}
.arrow {
  flex: none;
  color: var(--muted);
  opacity: 0.75;
  transition: transform 0.15s;
}
.line[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
.rolls {
  --option: var(--panel);
  display: grid;
  gap: 8px;
  margin: 0 9px;
  padding: 9px 0;
  border-top: 1px solid var(--line);
}
@media (prefers-reduced-motion: reduce) {
  .arrow {
    transition: none;
  }
}
</style>
