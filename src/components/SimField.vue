<script setup lang="ts">
import { computed } from 'vue'
import { Pencil } from '@lucide/vue'
import { POKEMON } from '@/data/pokemon'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { boostTexts, effectName, isMega, monName, plainName } from '@/lib/sim/words'
import type { BattleView, Lasting, MonRef, MonView, SideId } from '@/lib/sim/types'
import PokemonIcon from '@/components/PokemonIcon'

// The battle as it stands: each side's two Pokémon on the field (HP, status, stat changes, item), those on the bench
// under them, and what lasts on the field and on each side.
const props = defineProps<{
  view: BattleView
  /** The one acting, as the turn plays out. */
  acting?: MonRef | null
}>()
/** A Pokémon pressed: its set, to change. */
const emit = defineEmits<{ edit: [mon: MonRef] }>()

const known = (id: string): id is PokemonId => id in POKEMON
const sides = computed(() =>
  (['p1', 'p2'] as const).map((id: SideId) => {
    const mons = props.view.mons.filter((m) => m.ref.startsWith(id))
    return {
      id,
      active: [0, 1].map((slot) => mons.find((m) => m.slot === slot)),
      // As the leads come in, those yet to aren't on the bench: they'd have it a row taller for a moment.
      bench: mons.filter((m) => m.slot === null && (props.view.turn > 0 || Number(m.ref.slice(3)) > 1)),
      lasting: props.view.sides[id],
    }
  }),
)
const field = computed(() =>
  [props.view.weather, props.view.terrain, ...props.view.field].filter((x): x is Lasting => !!x),
)
const boostsOf = (m: MonView) => Object.entries(m.boosts).map(([stat, n]) => ({ stat, n }))
/** Where there's little room, its turns as a number alone. */
const shortText = (x: Lasting) =>
  x.turns ? t('sim.lasting.short', { name: effectName(x.id), n: x.turns }) : lastingText(x)
function lastingText(x: Lasting) {
  const name = x.layers && x.layers > 1 ? t('sim.layers', { name: effectName(x.id), n: x.layers }) : effectName(x.id)
  if (!x.turns) return name
  return x.turns === 1 ? t('sim.turnLeft', { name }) : t('sim.turnsLeft', { name, n: x.turns })
}
</script>

<template>
  <div class="field">
    <!-- Its room kept with nothing on, so the page doesn't move as something comes or goes. -->
    <p class="tags lasting" :aria-label="t('sim.field')">
      <span v-for="x in field" :key="x.id" class="tag" :aria-label="lastingText(x)"
        ><span class="wide">{{ lastingText(x) }}</span
        ><span class="narrow">{{ shortText(x) }}</span></span
      >
    </p>
    <div class="sides">
      <section v-for="s in sides" :key="s.id" :class="s.id">
        <div class="side-head">
          <h3>{{ t(s.id === 'p1' ? 'sim.yourSide' : 'sim.theirSide') }}</h3>
          <span v-for="x in s.lasting" :key="x.id" class="tag" :aria-label="lastingText(x)"
            ><span class="wide">{{ lastingText(x) }}</span
            ><span class="narrow">{{ shortText(x) }}</span></span
          >
        </div>
        <ul class="active">
          <li v-for="(m, i) in s.active" :key="i">
            <button
              v-if="m"
              type="button"
              class="mon"
              :class="{ down: m.fainted, acting: m.ref === acting }"
              :aria-label="t('sim.editSet', { name: monName(view, m.ref) })"
              @click="emit('edit', m.ref)"
            >
              <PokemonIcon v-if="known(m.species)" :id="m.species" class="icon" />
              <b class="name">{{ plainName(view, m.ref) }}</b>
              <Pencil class="pencil" :size="12" aria-hidden="true" />
              <span class="hp">
                <span class="bar"><span :style="{ width: `${(m.hp / m.maxhp) * 100}%` }"></span></span>
                <span class="num">{{ m.fainted ? t('sim.fainted') : `${m.hp}/${m.maxhp}` }}</span>
              </span>
              <span class="item">{{ m.item ? effectName(m.item) : t('sim.noItem') }}</span>
              <span class="tags">
                <span v-if="isMega(m.species)" class="tag">{{ t('sim.megaTag') }}</span>
                <span v-if="m.on.includes('commanding')" class="tag">{{ effectName('commander') }}</span>
                <span v-if="m.status" class="tag">{{ effectName(m.status) }}</span>
                <span v-for="x in boostTexts(boostsOf(m))" :key="x" class="tag">{{ x }}</span>
              </span>
            </button>
            <span v-else class="mon none">{{ t('sim.empty') }}</span>
          </li>
        </ul>
        <ul class="bench">
          <li v-for="m in s.bench" :key="m.ref">
            <button
              type="button"
              class="benched"
              :class="{ down: m.fainted }"
              :aria-label="t('sim.editSet', { name: monName(view, m.ref) })"
              @click="emit('edit', m.ref)"
            >
              <PokemonIcon v-if="known(m.species)" :id="m.species" />
              <span class="who">
                <span>{{ plainName(view, m.ref) }}</span>
                <span class="num">{{ m.fainted ? t('sim.fainted') : `${Math.ceil((m.hp / m.maxhp) * 100)}%` }}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  </div>
</template>

<style scoped>
.field {
  container-type: inline-size;
}
.field,
section {
  display: grid;
  align-content: start;
  gap: 8px;
}
/* The two sides share their rows: heading, Pokémon out, bench, each level with the other's. */
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px 16px;
}
.sides > section {
  --side: var(--accent);
  grid-row: span 3;
  grid-template-rows: subgrid;
}
.sides > section.p2 {
  --side: var(--opponent);
}
h3,
p {
  margin: 0;
}
h3 {
  font-size: 0.85em;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--muted);
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  min-height: 20px;
}
.tag {
  padding: 0 7px;
  font-size: 0.85em;
  line-height: 20px;
  background: var(--cell);
}
.side-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
  min-height: 20px;
}
.active {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.active > li {
  display: grid;
}
button {
  font: inherit;
  text-align: left;
  color: var(--text);
  border: 0;
  cursor: pointer;
}
/* A Pokémon out: the whole cell opens its set. Its rows keep their room whatever it holds or has on it. */
.mon {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'icon name pencil' 'icon hp hp' 'icon item item' 'tags tags tags';
  align-content: start;
  align-items: center;
  gap: 2px 8px;
  min-width: 0;
  padding: 8px 9px;
  background: var(--cell);
}
.mon.none {
  place-content: center;
  color: var(--muted);
}
.icon {
  grid-area: icon;
  align-self: start;
}
.name {
  grid-area: name;
  min-width: 0;
  overflow-wrap: anywhere;
}
.pencil {
  grid-area: pencil;
  color: var(--muted);
}
.hp {
  grid-area: hp;
  display: flex;
  align-items: center;
  gap: 8px;
}
.bar {
  flex: 1;
  height: 10px;
  background: var(--groove);
}
.bar span {
  display: block;
  height: 100%;
  background: var(--side);
  transition: width 0.4s ease-out;
}
.num {
  font-size: 0.86em;
  font-variant-numeric: tabular-nums;
}
.hp .num {
  min-width: 4.6em;
  text-align: right;
}
.item {
  grid-area: item;
  font-size: 0.85em;
  color: var(--muted);
}
.mon .tags {
  grid-area: tags;
  margin-top: 4px;
}
.mon .tag {
  background: var(--panel);
}
.mon:is(button):hover,
.benched:hover {
  background: var(--hover);
}
.mon.acting {
  outline: 3px solid var(--side);
  outline-offset: -3px;
}
.down {
  opacity: 0.6;
  filter: grayscale(1);
}
.bench {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 8px;
  align-content: start;
  min-height: 34px;
}
.narrow {
  display: none;
}
.benched {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 34px;
  padding: 0 6px 0 0;
  background: none;
}
.who {
  display: flex;
  flex-wrap: wrap;
  gap: 0 6px;
  align-items: baseline;
  line-height: 1.25;
}
/* By the room it has rather than the window's. */
@container (max-width: 760px) {
  .sides {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width: 420px) {
  .wide {
    display: none;
  }
  .narrow {
    display: inline;
  }
  /* The icon beside the HP alone, for the name to have the cell's width. */
  .mon {
    grid-template-areas: 'name name pencil' 'icon hp hp' 'icon item item' 'tags tags tags';
  }
  .hp {
    flex-direction: column;
    align-items: stretch;
    gap: 2px;
  }
  .hp .bar {
    flex: none;
  }
  .hp .num {
    text-align: left;
  }
  .who {
    font-size: 0.92em;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bar span {
    transition: none;
  }
}
</style>
