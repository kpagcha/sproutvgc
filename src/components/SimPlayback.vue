<script setup lang="ts">
import { computed } from 'vue'
import { SkipForward } from '@lucide/vue'
import type { MoveId, PokemonId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { t } from '@/i18n'
import type { Part } from '@/lib/sim/part'
import { moveName, eventText, plainName } from '@/lib/sim/words'
import type { BattleView, MonRef } from '@/lib/sim/types'
import { keysOn, useSimKeys } from '@/composables/useSimKeys'
import PokemonIcon from '@/components/PokemonIcon'
import PokemonImage from '@/components/PokemonImage.vue'
import SimKey from '@/components/SimKey.vue'
import SimText from '@/components/SimText.vue'
import TypeIcon from '@/components/TypeIcon'

// The turn playing out, in the choices' place, a part at a time (`partOf`): who acts and with what, on a band of its
// side's color, and under it what has come of it so far, a row a Pokémon: the HP it lost, how the hit landed, a knockout.
// They add up until the next part. A tap goes on to what's next; Skip, to the end.
const props = defineProps<{
  title: string
  /** What's happening now, in words: read out. */
  text: string
  part: Part
  view: BattleView
}>()
const emit = defineEmits<{ next: []; skip: [] }>()

useSimKeys((key) => {
  if (key === 'Enter') return { does: t('sim.nextLine'), run: () => emit('next') }
  return key === 'Escape' ? { does: t('sim.skip'), run: () => emit('skip') } : null
})

const speciesOf = (ref: MonRef | undefined) => {
  const id = props.view.mons.find((m) => m.ref === ref)?.species
  return id && id in POKEMON ? (id as PokemonId) : null
}
const head = computed(() => props.part.head)
const actor = computed(() => speciesOf(head.value?.who))
const move = computed(() => (head.value?.type === 'move' ? head.value.id! : null))
/** The lines there's room for. */
const lines = computed(() => props.part.lines.slice(-2))
</script>

<template>
  <section class="panel banded playback" :class="head?.who ? head.who.slice(0, 2) : 'grey'">
    <h2 class="band">
      {{ title }}
      <button
        type="button"
        class="btn on-band"
        :aria-keyshortcuts="keysOn ? 'Escape' : undefined"
        @click="emit('skip')"
      >
        <SimKey k="Esc" />{{ t('sim.skip') }}<SkipForward :size="14" aria-hidden="true" />
      </button>
    </h2>
    <p class="sr-only" aria-live="polite"><SimText :text :view /></p>
    <button type="button" class="now no-lift" :aria-label="t('sim.nextLine')" @click="emit('next')">
      <span v-if="head" :key="part.key" class="head">
        <PokemonImage v-if="actor" :id="actor" class="sprite" :mon="POKEMON[actor]" alt="">
          <PokemonIcon :id="actor" />
        </PokemonImage>
        <span v-if="move" class="what">
          <span class="who">{{ plainName(view, head.who!) }}</span>
          <b class="move">
            <TypeIcon v-if="MOVES[move as MoveId]" :type="MOVES[move as MoveId].type" />{{ moveName(move) }}
          </b>
        </span>
        <b v-else class="what said"><SimText :text="eventText(head, view)" :view /></b>
      </span>
      <span
        v-for="r in part.rows"
        :key="`${part.key}${r.mon}`"
        class="row"
        :class="[r.mon.slice(0, 2), { ko: r.fainted }]"
      >
        <PokemonIcon v-if="speciesOf(r.mon)" :id="speciesOf(r.mon)!" class="icon" />
        <span class="top">
          <b class="name">{{ plainName(view, r.mon) }}</b>
          <b v-if="r.fainted" class="ko-tag">{{ t('calc.log.ko') }}</b>
          <span v-for="x in r.tags" :key="x" class="tag">{{ x }}</span>
        </span>
        <span v-if="r.hp" class="hp">
          <span class="bar">
            <span class="left" :style="{ width: `${Math.min(r.hp.from, r.hp.to)}%` }"></span>
            <span
              class="change"
              :class="{ gained: r.hp.to > r.hp.from }"
              :style="{
                left: `${Math.min(r.hp.from, r.hp.to)}%`,
                width: `${Math.abs(r.hp.from - r.hp.to)}%`,
              }"
            ></span>
          </span>
          <span class="num"
            >{{ r.hp.from }}% → <b>{{ r.hp.to }}%</b></span
          >
        </span>
      </span>
      <span v-for="(x, k) in lines" :key="`${part.key}line${k}${x}`" class="line"><SimText :text="x" :view /></span>
    </button>
  </section>
</template>

<style scoped>
/* As tall whatever happens, for a move on two Pokémon at least, so what's under it stays put. */
.playback {
  --side: var(--accent);
  display: flex;
  flex-direction: column;
  min-height: 290px;
  margin: 0;
}
.p2 {
  --side: var(--opponent);
}
.playback > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 42px;
  margin-bottom: 0 !important;
  font-size: 1.1em;
  transition: background-color 0.2s;
}
.playback.p2 > .band {
  background: var(--opponent) !important;
}
.on-band {
  gap: 6px;
}
/* Clear of the button's own outline. */
.on-band:has(> .keycap) {
  padding-block: 3px !important;
}
.on-band > .keycap {
  padding: 1px 4px;
}
.now {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 10px;
  margin: 0 calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad));
  padding: 8px var(--panel-pad) var(--panel-pad);
  font: inherit;
  text-align: left;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.head {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 96px;
  animation: enter 0.2s ease-out;
}
.sprite {
  display: grid;
  flex: none;
  place-items: center;
  width: 96px;
  height: 96px;
  object-fit: contain;
}
.sprite.pixel {
  image-rendering: pixelated;
}
.what {
  display: grid;
  gap: 2px;
  min-width: 0;
}
.who {
  color: var(--muted);
}
.move,
.said {
  font-size: 1.4em;
}
.move {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 8px;
}
/* A Pokémon it did something to: its icon beside two lines, what happened over its HP. */
.row {
  display: grid;
  grid-template-columns: 40px minmax(0, 1fr);
  align-items: center;
  gap: 2px 8px;
  min-height: 42px;
  animation: enter 0.2s ease-out;
}
.row.p1 {
  --side: var(--accent);
}
.row.p2 {
  --side: var(--opponent);
}
.icon {
  grid-row: 1 / span 2;
}
.row:not(:has(.hp)) .icon {
  grid-row: 1;
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
}
.tag,
.ko-tag {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
}
.tag {
  background: var(--cell);
}
.tag::first-letter {
  text-transform: uppercase;
}
/* A knockout: the opponent's is good for the reader, one of theirs bad. */
.ko-tag {
  color: #ffffff;
  background: var(--opponent);
  animation: land 0.25s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.row.p2 .ko-tag {
  background: #23803a;
}
.ko .icon {
  filter: grayscale(1);
  opacity: 0.6;
  animation: drop 0.5s ease-in;
}
.hp {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 7.5em;
  align-items: center;
  gap: 10px;
}
.bar {
  position: relative;
  height: 12px;
  overflow: hidden;
  background: var(--groove);
}
.bar > span {
  position: absolute;
  top: 0;
  bottom: 0;
}
.left {
  left: 0;
  background: var(--side);
  box-shadow:
    inset 0 2px 0 rgb(255 255 255 / 0.18),
    inset 0 -2px 0 rgb(0 0 0 / 0.14);
}
/* What it lost, or got back. */
.change {
  background: color-mix(in srgb, var(--text) 60%, var(--groove));
  transform-origin: right;
  animation: change 0.4s ease-out;
}
.change.gained {
  background: var(--good);
  transform-origin: left;
}
.num {
  font-variant-numeric: tabular-nums;
  text-align: right;
  white-space: nowrap;
}
@keyframes enter {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
@keyframes land {
  from {
    transform: scale(1.8);
    opacity: 0;
  }
}
@keyframes drop {
  0% {
    filter: none;
    opacity: 1;
    transform: none;
  }
  70% {
    transform: translateY(16px);
    opacity: 0;
  }
  71% {
    transform: none;
  }
}
@keyframes change {
  from {
    transform: scaleX(0);
  }
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (prefers-reduced-motion: reduce) {
  .head,
  .row,
  .ko-tag,
  .ko .icon,
  .change {
    animation: none;
  }
  .playback > .band {
    transition: none;
  }
}
</style>
