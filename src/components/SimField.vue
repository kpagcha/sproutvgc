<script setup lang="ts">
import { computed } from 'vue'
import { Pencil } from '@lucide/vue'
import { POKEMON } from '@/data/pokemon'
import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { effectName, monName, plainName, signed, statName } from '@/lib/sim/words'
import type { BattleView, Lasting, MonRef, SideId } from '@/lib/sim/types'
import PokemonIcon from '@/components/PokemonIcon'

// The battle as it stands: each side's two Pokémon on the field (HP, status, stat changes, item), those on the bench
// under them, and what lasts on the field and on each side.
const props = defineProps<{
  view: BattleView
  /** The one acting, as the turn plays out. */
  acting?: MonRef | null
}>()
/** A Pokémon's pencil: its set, to change. */
const emit = defineEmits<{ edit: [mon: MonRef] }>()

const known = (id: string): id is PokemonId => id in POKEMON
const sides = computed(() =>
  (['p1', 'p2'] as const).map((id: SideId) => {
    const mons = props.view.mons.filter((m) => m.ref.startsWith(id))
    return {
      id,
      active: [0, 1].map((slot) => mons.find((m) => m.slot === slot)),
      bench: mons.filter((m) => m.slot === null),
      lasting: props.view.sides[id],
    }
  }),
)
const field = computed(() =>
  [props.view.weather, props.view.terrain, ...props.view.field].filter((x): x is Lasting => !!x),
)
function lastingText(x: Lasting) {
  const name = x.layers && x.layers > 1 ? t('sim.layers', { name: effectName(x.id), n: x.layers }) : effectName(x.id)
  if (!x.turns) return name
  return x.turns === 1 ? t('sim.turnLeft', { name }) : t('sim.turnsLeft', { name, n: x.turns })
}
</script>

<template>
  <div class="field">
    <p v-if="field.length" class="tags" :aria-label="t('sim.field')">
      <span v-for="x in field" :key="x.id" class="tag">{{ lastingText(x) }}</span>
    </p>
    <div class="sides">
      <section v-for="s in sides" :key="s.id" :class="s.id">
        <h3>{{ t(s.id === 'p1' ? 'sim.yourSide' : 'sim.theirSide') }}</h3>
        <ul class="active">
          <li v-for="(m, i) in s.active" :key="i" :class="{ down: !m || m.fainted, acting: !!m && m.ref === acting }">
            <template v-if="m">
              <PokemonIcon v-if="known(m.species)" :id="m.species" />
              <div class="info">
                <b>{{ monName(view, m.ref) }}</b>
                <span class="hp">
                  <span class="bar"><span :style="{ width: `${(m.hp / m.maxhp) * 100}%` }"></span></span>
                  <span class="num">{{ m.fainted ? t('sim.fainted') : t('sim.hp', { hp: m.hp, max: m.maxhp }) }}</span>
                </span>
                <span class="tags">
                  <span v-if="m.status" class="tag">{{ effectName(m.status) }}</span>
                  <span v-for="(n, stat) in m.boosts" :key="stat" class="tag"
                    >{{ signed(n) }} {{ statName(stat) }}</span
                  >
                  <span v-if="m.item" class="muted">{{ effectName(m.item) }}</span>
                </span>
              </div>
              <button
                type="button"
                class="edit"
                :aria-label="t('sim.editSet', { name: monName(view, m.ref) })"
                @click="emit('edit', m.ref)"
              >
                <Pencil :size="16" aria-hidden="true" />
              </button>
            </template>
            <span v-else class="muted">{{ t('sim.empty') }}</span>
          </li>
        </ul>
        <ul v-if="s.bench.length" class="bench">
          <li v-for="m in s.bench" :key="m.ref" :class="{ down: m.fainted }">
            <button
              type="button"
              class="benched"
              :aria-label="t('sim.editSet', { name: monName(view, m.ref) })"
              @click="emit('edit', m.ref)"
            >
              <PokemonIcon v-if="known(m.species)" :id="m.species" />
              <span>{{ plainName(view, m.ref) }}</span>
              <span class="num">{{ m.fainted ? t('sim.fainted') : `${Math.ceil((m.hp / m.maxhp) * 100)}%` }}</span>
            </button>
          </li>
        </ul>
        <p v-if="s.lasting.length" class="tags">
          <span v-for="x in s.lasting" :key="x.id" class="tag">{{ lastingText(x) }}</span>
        </p>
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
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}
section {
  --side: var(--accent);
}
section.p2 {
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
.active {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.active li {
  display: flex;
  gap: 8px;
  min-width: 0;
  padding: 8px 9px;
  background: var(--cell);
}
.info {
  display: grid;
  flex: 1;
  align-content: start;
  gap: 4px;
  min-width: 0;
}
.down {
  opacity: 0.6;
  filter: grayscale(1);
}
.hp {
  display: grid;
  gap: 2px;
}
.bar {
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
.edit {
  align-self: start;
  flex: none;
  padding: 4px;
  line-height: 0;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.edit:hover {
  color: var(--text);
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  font-size: 0.85em;
}
.tag {
  padding: 0 7px;
  line-height: 20px;
  background: var(--panel);
}
p > .tag {
  background: var(--cell);
}
.active li.acting {
  outline: 3px solid var(--side);
  outline-offset: -3px;
}
.bench {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.benched {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 0 8px 0 0;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.benched:hover {
  background: var(--hover);
}
/* By the room it has rather than the window's: beside the log, or alone. */
@container (max-width: 760px) {
  .active {
    grid-template-columns: minmax(0, 1fr);
  }
}
@container (max-width: 520px) {
  .sides {
    grid-template-columns: minmax(0, 1fr);
  }
  .active {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (prefers-reduced-motion: reduce) {
  .bar span {
    transition: none;
  }
}
</style>
