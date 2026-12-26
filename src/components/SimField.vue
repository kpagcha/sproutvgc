<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ChevronsRight, Pencil } from '@lucide/vue'
import { POKEMON } from '@/data/pokemon'
import type { ItemId, PokemonId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import type { TypeId } from '@/data/types'
import { t } from '@/i18n'
import { boostTexts, effectName, isMega, monName, plainName } from '@/lib/sim/words'
import type { BattleView, Lasting, MonRef, MonView, SideId } from '@/lib/sim/types'
import { FIELD_IDS, SIDE_IDS, TERRAIN_IDS, WEATHER_IDS } from '@/lib/sim/setup'
import { fieldEffects, sideEffects, terrains, weathers } from '@/components/calcConditions'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonImage from '@/components/PokemonImage.vue'
import SimSideName from '@/components/SimSideName.vue'
import TypeIcon from '@/components/TypeIcon'

// The battle as it stands: what's on the whole field across the foot, while there's any; over it, each side under a band of its color, with what
// lasts on it: its two Pokémon out (sprite, types, HP, item, status, stat changes) and those on the bench.
const props = defineProps<{
  view: BattleView
  /** The one acting, as the turn plays out. */
  acting?: MonRef | null
  /** The one a hit is landing on, and the event it is. */
  hit?: { mon: MonRef; at: number } | null
  /** Its battle still being played again (`outlineOf`): `start`, its leads the ones out, only their numbers not known; else
   * nothing of who's out. What isn't is drawn as gray bars, of the same size. */
  loading?: 'start' | 'all'
  /** Those chosen to Mega Evolve, with the Speed they'll have: it counts from the same turn. */
  evolving?: ReadonlyMap<MonRef, number>
}>()
/** A Pokémon pressed: its set, to change. */
const emit = defineEmits<{ edit: [mon: MonRef] }>()

const known = (id: string): id is PokemonId => id in POKEMON
const knownItem = (id: string): id is ItemId => id in ITEMS
/** As it is now: its own, or those a move or an ability gave it. */
const typesOf = (m: MonView) =>
  (m.types?.map((x) => x.toLowerCase()) ?? POKEMON[m.species as PokemonId]?.types ?? []) as TypeId[]
/** The calculator's icons, by the simulator's IDs. */
const ICONS = new Map<string | undefined, Component | undefined>([
  ...weathers.filter((c) => c.key).map((c) => [WEATHER_IDS[c.key], c.icon] as const),
  ...terrains.filter((c) => c.key).map((c) => [TERRAIN_IDS[c.key], c.icon] as const),
  ...fieldEffects.map((c) => [FIELD_IDS[c.key], c.icon] as const),
  ...sideEffects.map((c) => [SIDE_IDS[c.key], c.icon] as const),
])
const iconOf = (id: string) => ICONS.get(id)
/** The type each status is known by, for its color. */
const STATUS_TYPES: Partial<Record<string, TypeId>> = {
  brn: 'fire',
  par: 'electric',
  psn: 'poison',
  tox: 'poison',
  slp: 'psychic',
  frz: 'ice',
}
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
/** What's left of its HP, never 0% while it's standing. */
const pctOf = (m: MonView) => (m.fainted ? 0 : Math.ceil((m.hp / m.maxhp) * 100))
const trickRoom = computed(() => props.view.field.some((x) => x.id === 'trickroom'))
/** Each one out: its Speed, up or down from its own, and its place by who'd move first with no priority, so the slowest
 * under Trick Room. */
const speeds = computed(() => {
  const out = props.view.mons.flatMap((m) => {
    if (!m.speed || m.slot === null) return []
    const mega = props.evolving?.get(m.ref)
    return [{ ref: m.ref, now: mega ?? m.speed.now, own: m.speed.own, mega: mega !== undefined }]
  })
  const before = (a: number, b: number) => (trickRoom.value ? a < b : a > b)
  return new Map(
    out.map((x) => {
      const place = 1 + out.filter((y) => before(y.now, x.now)).length
      const tied = out.some((y) => y !== x && y.now === x.now)
      const name = t(`sim.place.${place as 1 | 2 | 3 | 4}`)
      return [
        x.ref,
        {
          place,
          placeText: tied ? t('sim.place.tied', { place: name }) : name,
          text: x.mega ? `→ ${x.now}` : String(x.now),
          change: x.now > x.own ? 'raised' : x.now < x.own ? 'dropped' : '',
        },
      ] as const
    }),
  )
})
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
  <div class="field" :class="loading && ['loading', loading]" :inert="!!loading">
    <div class="sides">
      <section v-for="s in sides" :key="s.id" :class="s.id">
        <div class="side-head">
          <SimSideName :side="s.id" />
          <span v-for="x in s.lasting" :key="x.id" class="on-side" :aria-label="lastingText(x)">
            <component :is="iconOf(x.id)" v-if="iconOf(x.id)" :size="12" aria-hidden="true" />
            <span class="wide">{{ lastingText(x) }}</span>
            <span class="narrow">{{ shortText(x) }}</span>
          </span>
        </div>
        <ul class="active">
          <li v-for="(m, i) in s.active" :key="i">
            <button
              v-if="m"
              type="button"
              class="mon no-lift"
              :class="{ down: m.fainted, acting: m.ref === acting }"
              :aria-label="t('sim.editSet', { name: monName(view, m.ref) })"
              @click="emit('edit', m.ref)"
            >
              <span v-if="known(m.species)" class="art" :class="hit?.mon === m.ref && `hit${hit.at % 2}`">
                <PokemonImage :id="m.species" class="sprite" :mon="POKEMON[m.species]" alt="">
                  <PokemonIcon :id="m.species" />
                </PokemonImage>
                <PokemonIcon :id="m.species" class="small" />
              </span>
              <b class="name">{{ plainName(view, m.ref) }}</b>
              <Pencil class="pencil" :size="12" aria-hidden="true" />
              <span class="types"><TypeIcon v-for="ty in typesOf(m)" :key="ty" :type="ty" /></span>
              <span class="hp" :class="{ low: !m.fainted && m.hp <= m.maxhp / 4 }">
                <span class="bar"
                  ><span :style="{ width: `${(m.hp / m.maxhp) * 100}%` }"></span
                  ><b class="pct">{{ pctOf(m) }}%</b></span
                >
                <span class="num">{{ m.fainted ? t('sim.fainted') : `${m.hp}/${m.maxhp}` }}</span>
              </span>
              <!-- Its Speed as things stand, and its place among those out. -->
              <span v-if="speeds.get(m.ref)" class="speed">
                <component :is="trickRoom ? iconOf('trickroom') : ChevronsRight" :size="12" aria-hidden="true" />
                <span :class="speeds.get(m.ref)!.change">{{ speeds.get(m.ref)!.text }}</span>
                <span class="place" :class="{ first: speeds.get(m.ref)!.place === 1 }">{{
                  speeds.get(m.ref)!.placeText
                }}</span>
              </span>
              <span class="item">
                <ItemIcon v-if="knownItem(m.item)" :id="m.item" :scale="0.8" />{{
                  m.item ? effectName(m.item) : t('sim.noItem')
                }}
              </span>
              <span class="tags">
                <span v-if="isMega(m.species)" class="tag">{{ t('sim.megaTag') }}</span>
                <span v-if="m.on.includes('commanding')" class="tag">{{ effectName('commander') }}</span>
                <span v-if="m.status" class="tag status" :data-type="STATUS_TYPES[m.status]">{{
                  effectName(m.status)
                }}</span>
                <span
                  v-for="x in boostTexts(boostsOf(m))"
                  :key="x"
                  class="tag"
                  :class="x.startsWith('+') ? 'raised' : 'dropped'"
                  >{{ x }}</span
                >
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
                <span class="num" :class="{ low: !m.fainted && m.hp <= m.maxhp / 4 }">{{
                  m.fainted ? t('sim.fainted') : `${pctOf(m)}%`
                }}</span>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
    <!-- What's on the whole field, only while there's any: the page keeps its room under the panel meanwhile. -->
    <p v-if="field.length" class="lasting">
      <span class="muted">{{ t('sim.conditions') }}</span>
      <span v-for="x in field" :key="x.id" class="on-field" :aria-label="lastingText(x)">
        <component :is="iconOf(x.id)" v-if="iconOf(x.id)" :size="14" aria-hidden="true" />
        <span class="wide">{{ lastingText(x) }}</span>
        <span class="narrow">{{ shortText(x) }}</span>
      </span>
    </p>
  </div>
</template>

<style scoped>
.field {
  container-type: inline-size;
}
p {
  margin: 0;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* The strip across the foot. */
.lasting {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 16px;
  box-sizing: border-box;
  min-height: 30px;
  padding: 2px 9px;
  font-size: 0.92em;
  background: var(--panel-alt);
  border-top: 2px solid var(--ink);
}
.on-field,
.on-side {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
.on-field {
  --icon-scale: 1;
  font-weight: bold;
}
/* The two sides share their rows: band, Pokémon out, bench, each level with the other's. */
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
}
.sides > section {
  --side: var(--accent);
  display: grid;
  grid-row: span 3;
  grid-template-rows: subgrid;
}
.sides > section.p2 {
  --side: var(--opponent);
  border-left: 2px solid var(--ink);
}
.side-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 8px;
  min-height: 28px;
  padding: 3px 9px;
  color: var(--accent-text);
  background: var(--side);
  border-bottom: 2px solid var(--ink);
}
.on-side {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  background: rgb(0 0 0 / 0.3);
}
.active {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  padding: 8px 8px 0;
}
.active > li {
  display: grid;
  min-width: 0;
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
  grid-template-areas: 'art name pencil' 'art types types' 'art bar bar' 'num num num' 'item item item' 'tags tags tags';
  align-content: start;
  align-items: center;
  gap: 3px 8px;
  min-width: 0;
  padding: 6px 9px 8px;
  background: var(--cell);
}
.mon.none {
  grid-template: none;
  place-content: center;
  color: var(--muted);
  background: none;
  outline: 1px dashed var(--line);
  outline-offset: -1px;
}
.art {
  grid-area: art;
  display: grid;
  place-items: center;
}
/* Hit: a short shake, under two names so one hit twice running shakes twice. */
.hit0 {
  animation: hit0 0.3s linear;
}
.hit1 {
  animation: hit1 0.3s linear;
}
@keyframes hit0 {
  20%,
  60% {
    transform: translateX(-4px);
  }
  40%,
  80% {
    transform: translateX(4px);
  }
}
@keyframes hit1 {
  20%,
  60% {
    transform: translateX(-4px);
  }
  40%,
  80% {
    transform: translateX(4px);
  }
}
/* Into the empty edge sprites have. */
.sprite {
  display: grid;
  place-items: center;
  width: 80px;
  height: 80px;
  margin: -4px -6px;
  object-fit: contain;
}
.sprite.pixel {
  image-rendering: pixelated;
}
.small {
  display: none;
}
.name {
  grid-area: name;
  min-width: 0;
  overflow-wrap: anywhere;
}
.pencil {
  grid-area: pencil;
  align-self: start;
  margin-top: 3px;
  color: var(--muted);
}
.types {
  --icon-scale: 1;
  grid-area: types;
  display: flex;
  gap: 3px;
}
/* On the HP's line, at its end. */
.speed {
  grid-area: num;
  display: flex;
  align-items: center;
  justify-self: end;
  gap: 4px;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.speed > :first-child {
  color: var(--muted);
}
.place {
  padding: 0 4px;
  font-size: 0.92em;
  line-height: 1.3;
  background: var(--panel);
}
.place.first {
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
/* The bar, its percent on it; its HP and Speed on a line of their own, the cell's width, so neither runs into the other. */
.hp {
  display: contents;
}
.bar {
  grid-area: bar;
  position: relative;
  height: 16px;
  background: var(--groove);
}
/* As on the calculator's (`HpBar`): readable on the bar full or empty. */
.pct {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  font-size: 0.86em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: #fff;
  text-shadow:
    0 0 2px #000,
    0 0 2px #000;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--side);
  box-shadow:
    inset 0 2px 0 rgb(255 255 255 / 0.18),
    inset 0 -2px 0 rgb(0 0 0 / 0.14);
  transition: width 0.4s ease-out;
}
.num {
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.hp .num {
  grid-area: num;
  color: var(--muted);
}
.hp.low .num {
  font-weight: bold;
  color: var(--bad);
}
.num.low {
  color: var(--bad);
}
.item {
  grid-area: item;
  display: flex;
  align-items: center;
  gap: 4px;
  min-height: 24px;
  font-size: 0.92em;
}
.tags {
  grid-area: tags;
  display: flex;
  flex-wrap: wrap;
  gap: 4px 6px;
  min-height: 20px;
}
.tag {
  padding: 0 7px;
  font-size: 0.85em;
  line-height: 20px;
  background: var(--panel);
}
/* A status on a wash of the type it's known by. */
:root:root .status {
  font-weight: bold;
  color: var(--text);
  background: color-mix(in srgb, var(--tc, var(--muted)) var(--status-mix), var(--panel));
}
.raised {
  font-weight: bold;
  color: var(--good);
}
.dropped {
  font-weight: bold;
  color: var(--bad);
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
  min-height: 42px;
  padding: 4px 8px;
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
/* Not known yet: a gray bar where each will be. */
.loading .bar > span {
  width: 0 !important;
}
.loading :is(.pct, .pencil),
.all :is(.sprite, .small, .types) {
  visibility: hidden;
}
.loading :is(.num, .speed),
.all :is(.name, .item, .who > span:first-child) {
  color: transparent !important;
  background: color-mix(in srgb, var(--border) 45%, transparent);
}
.loading .speed > *,
.all .item > * {
  visibility: hidden;
}
.loading .num {
  width: fit-content;
}
.all :is(.name, .item) {
  justify-self: start;
}
.all .benched > :first-child {
  visibility: hidden;
}
/* By the room it has rather than the window's. */
@container (max-width: 760px) {
  .sides {
    grid-template-columns: minmax(0, 1fr);
  }
  .sides > section.p2 {
    border-top: 2px solid var(--ink);
    border-left: 0;
  }
}
@container (max-width: 420px) {
  .wide {
    display: none;
  }
  .narrow {
    display: inline;
  }
  /* The small icon, beside the types and HP, for the name to have the cell's width. */
  .mon {
    grid-template-areas: 'name name pencil' 'art types types' 'art bar bar' 'num num num' 'item item item' 'tags tags tags';
  }
  .sprite {
    display: none;
  }
  .small {
    display: block;
  }
  .who {
    font-size: 0.92em;
  }
}
/* The narrowest phones: a long name whole, and the HP clear of the Speed at three figures each. */
@container (max-width: 330px) {
  .mon .name {
    font-size: 0.92em;
  }
  .hp .num,
  .speed {
    font-size: 0.85em;
  }
  .speed {
    gap: 2px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hit0,
  .hit1 {
    animation: none;
  }
  .bar span {
    transition: none;
  }
}
</style>
