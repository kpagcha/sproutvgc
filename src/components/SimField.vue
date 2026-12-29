<script setup lang="ts">
import { computed, type Component } from 'vue'
import { ChevronDown, ChevronsRight, Pencil } from '@lucide/vue'
import { POKEMON } from '@/data/pokemon'
import type { PokemonId } from '@/data/dex'
import type { TypeId } from '@/data/types'
import { t } from '@/i18n'
import {
  boostList,
  statChanges,
  effectName,
  isMega,
  lastingShort,
  lastingText,
  monName,
  plainName,
  statusText,
} from '@/lib/sim/words'
import type { BattleView, Lasting, MonRef, MonView, SideId } from '@/lib/sim/types'
import { FIELD_IDS, SIDE_IDS, TERRAIN_IDS, WEATHER_IDS } from '@/lib/sim/setup'
import { useSimSettings, useSimShown } from '@/composables/useSimSettings'
import { fieldEffects, sideEffects, terrains, weathers } from '@/components/calcConditions'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonImage from '@/components/PokemonImage.vue'
import SimItem from '@/components/SimItem.vue'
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
      /** Only two brought: never anyone on the bench. */
      benchless: mons.length <= 2,
      // What runs out, then what stays (hazards).
      lasting: [...props.view.sides[id]].sort((a, b) => Number(!a.turns) - Number(!b.turns)),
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
const magicRoom = computed(() => props.view.field.some((x) => x.id === 'magicroom'))
const settings = useSimSettings()
const shown = useSimShown()
/** What folds away on each one out: what's on it with its ability once it's another, and its stat changes. */
const onIt = computed(
  () =>
    new Map(
      props.view.mons
        .filter((m) => m.slot !== null)
        .map((m) => {
          const effects = m.effects ?? []
          const ability = m.newAbility && !m.fainted ? effectName(m.ability) : ''
          const boosts = [
            ...boostList(m.boosts).map((text) => ({ text, up: text.startsWith('+') })),
            ...(m.fainted ? [] : statChanges(m)),
          ]
          return [m.ref, { effects, ability, boosts, n: effects.length + boosts.length + (ability ? 1 : 0) }] as const
        }),
    ),
)
</script>

<template>
  <div class="field" :class="loading && ['loading', loading]" :inert="!!loading">
    <div class="sides">
      <section v-for="s in sides" :key="s.id" :class="s.id">
        <div class="side-head">
          <SimSideName :side="s.id" :class="s.lasting.length && 'beside'" />
          <span v-if="s.lasting.length" class="on-sides">
            <span v-for="x in s.lasting" :key="x.id" v-tip="lastingText(x)" class="on-side">
              <component :is="iconOf(x.id)" v-if="iconOf(x.id)" :size="12" aria-hidden="true" />
              <span aria-hidden="true">{{ lastingShort(x) }}</span>
              <span class="sr-only">{{ lastingText(x) }}</span>
            </span>
          </span>
        </div>
        <ul class="active">
          <li v-for="(m, i) in s.active" :key="i" :class="m && ['cell', { acting: m.ref === acting }]">
            <button
              v-if="m"
              type="button"
              class="mon no-lift"
              :class="{ down: m.fainted, typeless: !shown.types }"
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
              <span class="sr-only">{{ t('sim.editSet', { name: monName(view, m.ref) }) }}</span>
              <span v-if="shown.types" class="types"><TypeIcon v-for="ty in typesOf(m)" :key="ty" :type="ty" /></span>
              <span class="bar" :class="{ low: !m.fainted && m.hp <= m.maxhp / 4 }"
                ><span :style="{ width: `${(m.hp / m.maxhp) * 100}%` }"></span
                ><span class="left">{{
                  m.fainted ? t('sim.fainted') : `${shown.hp ? `${m.hp}/${m.maxhp} · ` : ''}${pctOf(m)}%`
                }}</span></span
              >
              <SimItem :mon="m" :off="magicRoom" class="item" />
            </button>
            <!-- What's on it: its status always, the rest folded away on all of them at once, only counted. -->
            <div v-if="m" class="on-it" :class="{ down: m.fainted }">
              <span class="tags">
                <span v-if="isMega(m.species)" class="tag">{{ t('sim.megaTag') }}</span>
                <span v-if="m.on.includes('commanding')" class="tag">{{ effectName('commander') }}</span>
                <span
                  v-if="m.status"
                  v-tip="
                    m.status === 'tox' && m.statusCount ? t('sim.status.tox.tip', { n: m.statusCount }) : undefined
                  "
                  class="tag status"
                  :data-type="STATUS_TYPES[m.status]"
                  >{{ statusText(m) }}</span
                >
                <template v-if="settings.effects">
                  <span v-if="onIt.get(m.ref)!.ability" class="tag">{{ onIt.get(m.ref)!.ability }}</span>
                  <span v-for="x in onIt.get(m.ref)!.effects" :key="x.id" v-tip="lastingText(x)" class="tag">
                    <span aria-hidden="true">{{ lastingShort(x) }}</span>
                    <span class="sr-only">{{ lastingText(x) }}</span>
                  </span>
                </template>
              </span>
              <button
                v-if="onIt.get(m.ref)!.n"
                type="button"
                class="fold no-lift"
                :aria-expanded="settings.effects"
                @click="settings.effects = !settings.effects"
              >
                <span class="sr-only">{{ t(settings.effects ? 'sim.effects.hide' : 'sim.effects.show') }}</span>
                {{ onIt.get(m.ref)!.n }}<ChevronDown :size="14" aria-hidden="true" />
              </button>
              <span v-if="settings.effects" class="boosts">
                <span v-for="x in onIt.get(m.ref)!.boosts" :key="x.text" :class="x.up ? 'raised' : 'dropped'">{{
                  x.text
                }}</span>
              </span>
            </div>
            <!-- Its Speed as things stand, and its place among those out: the cell's foot, its room kept once it has fainted. -->
            <p v-if="m && (shown.speed || shown.place)" class="speed" :class="{ idle: !speeds.get(m.ref) }">
              <template v-if="speeds.get(m.ref)">
                <component :is="trickRoom ? iconOf('trickroom') : ChevronsRight" :size="12" aria-hidden="true" />
                <span class="caption" aria-hidden="true">{{ t('sim.speed.short') }}</span>
                <span class="sr-only">{{ t('sim.speed') }}</span>
                <b v-if="shown.speed" :class="speeds.get(m.ref)!.change">{{ speeds.get(m.ref)!.text }}</b>
                <span v-if="shown.place" class="place" :class="{ first: speeds.get(m.ref)!.place === 1 }">{{
                  speeds.get(m.ref)!.placeText
                }}</span>
              </template>
            </p>
            <span v-if="!m" class="mon none">{{ t('sim.empty') }}</span>
          </li>
        </ul>
        <ul class="bench" :class="{ none: s.benchless }">
          <li v-for="m in s.bench" :key="m.ref">
            <button type="button" class="benched" :class="{ down: m.fainted }" @click="emit('edit', m.ref)">
              <PokemonIcon v-if="known(m.species)" :id="m.species" />
              <span class="who">
                <span>{{ plainName(view, m.ref) }}</span>
                <span class="num" :class="{ low: !m.fainted && m.hp <= m.maxhp / 4 }">{{
                  m.fainted ? t('sim.fainted') : `${pctOf(m)}%`
                }}</span>
                <span class="has">
                  <span v-if="m.status" class="tag status" :data-type="STATUS_TYPES[m.status]">{{
                    statusText(m)
                  }}</span>
                  <SimItem :mon="m" :off="magicRoom" />
                </span>
              </span>
              <span class="sr-only">{{ t('sim.editSet', { name: monName(view, m.ref) }) }}</span>
            </button>
          </li>
        </ul>
      </section>
    </div>
    <!-- What's on the whole field, only while there's any: the page keeps its room under the panel meanwhile. -->
    <p v-if="field.length" class="lasting">
      <span class="sr-only">{{ t('sim.conditions') }}</span>
      <span v-for="x in field" :key="x.id" v-tip="lastingText(x)" class="on-field">
        <component :is="iconOf(x.id)" v-if="iconOf(x.id)" :size="14" aria-hidden="true" />
        <span aria-hidden="true">{{ lastingShort(x) }}</span>
        <span class="sr-only">{{ lastingText(x) }}</span>
      </span>
    </p>
  </div>
</template>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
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
  gap: 2px 12px;
  min-height: 28px;
  padding: 3px 9px;
  color: var(--accent-text);
  background: var(--side);
  border-bottom: 2px solid var(--ink);
}
.beside {
  flex: 0 0 auto;
}
/* Beside the name, their lines starting level; under it when a long name leaves no room. */
.on-sides {
  display: flex;
  flex: 1 1 180px;
  flex-wrap: wrap;
  gap: 4px 6px;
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
.active > .cell {
  grid-template-rows: auto 1fr auto;
  background: var(--cell);
}
button {
  font: inherit;
  text-align: left;
  color: var(--text);
  border: 0;
  cursor: pointer;
}
/* A Pokémon out: all but what's on it opens its set. Its rows keep their room whatever it holds or has on it. */
.mon {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  grid-template-areas: 'art name pencil' 'art types types' 'art bar bar' 'item item item';
  align-content: start;
  align-items: center;
  gap: 3px 8px;
  min-width: 0;
  padding: 6px 9px 2px;
  background: none;
}
/* With no types; in the narrow cells its item has their place. */
.mon.typeless {
  grid-template-areas: 'art name pencil' 'art bar bar' 'item item item';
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
/* The cell's foot, level with the others' whatever is on each: the number, its place filling the end. */
.speed {
  display: flex;
  align-items: center;
  gap: 5px;
  min-width: 0;
  height: 20px;
  padding-left: 9px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  background: var(--panel-alt);
  border-top: 1px solid var(--line);
}
.speed.idle {
  visibility: hidden;
}
.speed > :first-child {
  flex: none;
  color: var(--muted);
}
.caption {
  color: var(--muted);
}
.place {
  display: grid;
  place-items: center;
  align-self: stretch;
  min-width: 34px;
  margin-left: auto;
  padding: 0 6px;
  border-left: 1px solid var(--line);
}
.place.first {
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
/* The bar, what's left written on it. */
.bar {
  grid-area: bar;
  position: relative;
  height: 16px;
  background: var(--groove);
}
/* As on the calculator's (`HpBar`): readable on the bar full or empty. */
.left {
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
.bar.low .left {
  font-weight: bold;
  color: var(--low);
  text-shadow:
    0 0 2px var(--groove),
    0 0 2px var(--groove);
}
.bar > :first-child {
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
.num.low {
  color: var(--bad);
}
.item {
  grid-area: item;
  min-width: 0;
  font-size: 0.92em;
}
/* Two lines: its status and what's on it, the button that folds it at the end; then its stat changes. */
.on-it {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-content: start;
  gap: 4px 6px;
  padding: 6px 9px;
}
.tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  min-height: 20px;
}
.boosts {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  gap: 0 10px;
  min-height: 20px;
  font-size: 0.85em;
  line-height: 20px;
  font-variant-numeric: tabular-nums;
}
.fold {
  position: relative;
  display: flex;
  grid-column: 2;
  align-items: center;
  align-self: start;
  gap: 2px;
  height: 20px;
  padding: 0 0 0 4px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
  background: none;
}
/* A finger's room. */
.fold::after {
  position: absolute;
  inset: -7px -9px -7px -10px;
  content: '';
}
.fold:hover {
  color: var(--text);
}
.fold svg {
  transition: transform 0.15s;
}
.fold[aria-expanded='true'] svg {
  transform: rotate(180deg);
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
  color: var(--good);
}
.dropped {
  color: var(--bad);
}
.mon:is(button):hover,
.benched:hover {
  background: var(--hover);
}
/* Around the cell, in the gap between them: inside, it would cover the edges of its foot. */
.cell.acting {
  outline: 3px solid var(--side);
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
  min-height: 54px;
  padding: 4px 8px;
}
/* The cells' own margin under them, no more. */
.bench.none {
  min-height: 0;
}
.benched {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 46px;
  padding: 0 6px 0 0;
  background: none;
}
.who {
  display: flex;
  flex: 1;
  flex-wrap: wrap;
  gap: 0 8px;
  min-width: 0;
  align-items: baseline;
  line-height: 1.25;
}
/* Under its name: its status and what it holds. */
.has {
  display: flex;
  flex-wrap: wrap;
  flex-basis: 100%;
  align-items: center;
  gap: 2px 6px;
  font-size: 0.92em;
  color: var(--muted);
}
/* Not known yet: a gray bar where each will be. */
.loading .bar > span {
  width: 0 !important;
}
.loading :is(.left, .pencil),
.all :is(.sprite, .small, .types, .has) {
  visibility: hidden;
}
.loading .num,
.all :is(.name, .item, .who > span:first-child) {
  color: transparent !important;
  background: color-mix(in srgb, var(--border) 45%, transparent);
}
.loading .speed > *,
.all .item > :deep(*) {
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
/* The narrowest cells: the bar the cell's width, for what's on it to fit. */
@container (max-width: 420px) or ((min-width: 761px) and (max-width: 880px)) {
  .mon:not(.none) {
    grid-template-areas: 'art name pencil' 'art types types' 'bar bar bar' 'item item item';
  }
  .mon.typeless:not(.none) {
    grid-template-areas: 'art name pencil' 'art item item' 'bar bar bar';
  }
}
@container (max-width: 420px) {
  /* The small icon beside the types, for the name and the HP to have the cell's width. */
  .mon:not(.none) {
    grid-template-areas: 'name name pencil' 'art types types' 'bar bar bar' 'item item item';
  }
  .mon.typeless:not(.none) {
    grid-template-areas: 'name name pencil' 'art item item' 'bar bar bar';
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
/* The narrowest phones: a long name whole. */
@container (max-width: 330px) {
  .mon .name {
    font-size: 0.92em;
  }
  .caption {
    display: none;
  }
  .place {
    min-width: 30px;
    padding: 0 4px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hit0,
  .hit1 {
    animation: none;
  }
  .bar > :first-child,
  .fold svg {
    transition: none;
  }
}
</style>
