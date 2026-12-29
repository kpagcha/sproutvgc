<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { t } from '@/i18n'
import { hitOf, outcomeName, outcomeText, rollName } from '@/lib/sim/words'
import type { BattleView, Dealt, Roll } from '@/lib/sim/types'
import SimDamageRoll from '@/components/SimDamageRoll.vue'
import SimRoll from '@/components/SimRoll.vue'
import SimText from '@/components/SimText.vue'

// The rolls of an attack on one Pokémon, or one on its own. One of two outcomes (a miss, a crit, an added effect) has both
// joined, the likelier first, a tap to set and to let go; a damage roll a scale (`SimDamageRoll`); the rest have theirs side by side. An
// attack that hits several times has its first hit's in view, the other hits' folded.
const props = defineProps<{
  /** Who or what they're about, its Pokémon marked. */
  text: string
  rolls: readonly Roll[]
  /** What each outcome of a damage roll takes, by the roll's key. */
  dealt: Record<string, Record<string, Dealt>>
  view: BattleView
  busy: boolean
  /** Those not set come out at random: none of their outcomes is marked. */
  random: boolean
  /** With neither what it takes nor its chances. */
  plain?: boolean
}>()
const emit = defineEmits<{
  choose: [key: string, value: string | null]
  /** Its other hits shown. */
  later: []
}>()

const isPair = (r: Roll) => r.options.length === 2 && ['hit', 'crit', 'secondary', 'effect'].includes(r.kind)
/** The likelier outcome first, its chance left unsaid. */
const sidesOf = (r: Roll) => {
  const [x, y] = r.options
  return (x!.p >= y!.p ? [x!, y!] : [y!, x!]).map((o, i) => ({
    value: o.value,
    text: !props.plain && (i || x!.p === y!.p) ? outcomeName(r, o, props.view) : outcomeText(r, o, props.view),
  }))
}
/** By hit, the first with all that isn't of one alone; in each, the damage over the pairs. */
const hits = computed(() => {
  const by = new Map<number, Roll[]>()
  for (const r of props.rolls) by.set(hitOf(r), [...(by.get(hitOf(r)) ?? []), r])
  return [...by]
    .sort(([a], [b]) => a - b)
    .map(([n, rolls]) => ({
      n,
      set: rolls.filter((r) => r.set).length,
      damage: rolls.filter((r) => r.kind === 'damage'),
      pairs: rolls.filter(isPair),
      rest: rolls.filter((r) => r.kind !== 'damage' && !isPair(r)),
    }))
})
const laterSet = computed(() => hits.value.slice(1).reduce((n, h) => n + h.set, 0))
const open = shallowRef(false)
function toggle() {
  open.value = !open.value
  if (open.value) emit('later')
}
</script>

<template>
  <div class="group">
    <template v-for="(h, i) in open ? hits : hits.slice(0, 1)" :key="h.n">
      <SimText v-if="!i" class="who" :text :view />
      <span v-else class="who nth">{{ t('sim.roll.nth', { n: h.n }) }}</span>
      <div class="rolls">
        <SimRoll
          v-for="r in h.rest"
          :key="r.key"
          :roll="r"
          :view
          :busy
          :random
          :plain
          lets-go
          @choose="(value) => emit('choose', r.key, value)"
        />
        <SimDamageRoll
          v-for="r in h.damage"
          :key="r.key"
          :roll="r"
          :view
          :busy
          :random
          :plain
          :dealt="dealt[r.key]"
          @choose="(value) => emit('choose', r.key, value)"
        />
        <span v-for="r in h.pairs" :key="r.key" class="pair" role="group" :aria-label="rollName(r, view)">
          <button
            v-for="o in sidesOf(r)"
            :key="o.value"
            type="button"
            :class="{ has: !random && o.value === r.value, on: r.set && o.value === r.value }"
            :aria-pressed="r.set && o.value === r.value"
            @click="!busy && emit('choose', r.key, r.set && o.value === r.value ? null : o.value)"
          >
            {{ o.text }}
          </button>
        </span>
        <button v-if="!i && hits.length > 1" type="button" class="more" :aria-expanded="open" @click="toggle">
          {{ t('sim.setRolls.later') }}<span v-if="laterSet" class="count">{{ laterSet }}</span
          ><ChevronDown class="arrow" :size="14" aria-hidden="true" />
        </button>
      </div>
    </template>
  </div>
</template>

<style scoped>
/* Whom it's on, its rolls beside it, level with the next one's. */
.group {
  display: grid;
  grid-template-columns: 9.5em minmax(0, 1fr);
  gap: 8px 12px;
  align-items: start;
}
.who {
  min-width: 0;
  padding-top: 4px;
}
.nth {
  color: var(--muted);
}
.rolls {
  --option: var(--cell);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.pair {
  display: flex;
}
.pair button {
  min-height: 28px;
  padding: 2px 9px;
  font: inherit;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  background: var(--option);
  border: 1px solid var(--line);
  cursor: pointer;
}
.pair button + button {
  border-left: 0;
}
.pair button:hover {
  background: var(--hover);
}
/* The one it has, pressed in; yellow once it's the reader's. */
.pair .has,
.pair .has:hover {
  background: var(--groove);
  box-shadow: var(--sunk);
}
.pair .on,
.pair .on:hover {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.pair .on:hover {
  color: var(--sel-text);
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
/* At the end of the first hit's pairs. */
.more {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 2px 0;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.more:hover {
  color: var(--text);
}
.count {
  padding: 0 7px;
  font-size: 0.85em;
  line-height: 20px;
  color: var(--sel-text);
  background: var(--sel);
}
.arrow {
  transition: transform 0.15s;
}
.more[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
@media (max-width: 720px) {
  .group {
    grid-template-columns: minmax(0, 1fr);
  }
  .pair button,
  .more {
    min-height: 34px;
  }
  .rolls {
    gap: 4px;
  }
  .pair button {
    padding-inline: 6px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arrow {
    transition: none;
  }
}
</style>
