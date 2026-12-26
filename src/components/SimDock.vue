<script setup lang="ts">
import { computed } from 'vue'
import type { PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { boostTexts, effectName, plainName } from '@/lib/sim/words'
import type { BattleView, MonView, SideId } from '@/lib/sim/types'
import PokemonIcon from '@/components/PokemonIcon'

// The field in short, stuck to the top once it's scrolled past: each Pokémon out by its icon and HP, on its side's
// color, and where there's room its name, status and stat changes. A tap goes back up to the field. Hidden from screen readers, the
// field saying it all.
const props = defineProps<{ view: BattleView; shown: boolean }>()
const emit = defineEmits<{ up: [] }>()

const sides = computed(() =>
  (['p1', 'p2'] as const).map((id: SideId) => ({
    id,
    mons: props.view.mons
      .filter((m) => m.ref.startsWith(id) && m.slot !== null)
      .sort((a, b) => a.slot! - b.slot!)
      .map((m) => ({ ...m, pct: m.fainted ? 0 : Math.ceil((m.hp / m.maxhp) * 100) })),
  })),
)
/** Its status and stat changes, in words. */
const onIt = (m: MonView) =>
  [m.status && effectName(m.status), ...boostTexts(Object.entries(m.boosts).map(([stat, n]) => ({ stat, n })))]
    .filter(Boolean)
    .join(' · ')
const known = (id: string): id is PokemonId => id in POKEMON
</script>

<template>
  <div class="dock" :class="{ shown }" aria-hidden="true">
    <button type="button" class="strip" tabindex="-1" :disabled="!shown" @click="emit('up')">
      <span v-for="s in sides" :key="s.id" class="side" :class="s.id">
        <span v-for="m in s.mons" :key="m.ref" class="mon" :class="{ down: m.fainted }">
          <PokemonIcon v-if="known(m.species)" :id="m.species" :scale="0.8" />
          <span class="hp">
            <span class="line">
              <b class="name">{{ plainName(view, m.ref) }}</b>
              <span class="on-it">{{ onIt(m) }}</span>
              <b class="pct">{{ m.pct }}%</b>
            </span>
            <span class="bar"><span :style="{ width: `${m.pct}%` }"></span></span>
          </span>
        </span>
      </span>
    </button>
  </div>
</template>

<style scoped>
/* No room of its own: it comes in over what's scrolled under it. */
.dock {
  position: sticky;
  top: 0;
  z-index: 6;
  height: 0;
}
.strip {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  width: 100%;
  padding: 0;
  font: inherit;
  border: 2px solid var(--ink);
  border-top: 0;
  box-shadow: var(--hard);
  cursor: pointer;
  opacity: 0;
  visibility: hidden;
  transform: translateY(-100%);
  transition:
    transform 0.18s ease-out,
    opacity 0.18s ease-out,
    visibility 0.18s;
}
.shown .strip {
  opacity: 1;
  visibility: visible;
  transform: none;
}
.side {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px 12px;
  padding: 4px 8px;
  color: #ffffff;
  background: var(--accent);
}
.p2 {
  background: var(--opponent);
  border-left: 2px solid var(--ink);
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}
.hp {
  display: grid;
  flex: 1;
  gap: 3px;
  min-width: 0;
  text-align: left;
}
.line {
  display: flex;
  align-items: baseline;
  gap: 6px;
  min-width: 0;
  font-size: 0.85em;
  line-height: 1.2;
}
.name,
.on-it {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.name {
  flex: 0 1 auto;
}
.on-it {
  flex: 1 1 0;
}
.pct {
  flex: none;
  font-variant-numeric: tabular-nums;
}
@media (max-width: 720px) {
  .name,
  .on-it {
    display: none;
  }
}
.bar {
  height: 5px;
  background: rgb(0 0 0 / 0.45);
}
.bar span {
  display: block;
  height: 100%;
  background: #ffffff;
  transition: width 0.4s ease-out;
}
.down {
  opacity: 0.6;
  filter: grayscale(1);
}
@media (prefers-reduced-motion: reduce) {
  .strip,
  .bar span {
    transition: none;
  }
}
</style>
