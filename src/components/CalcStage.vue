<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { Pencil, Plus } from '@lucide/vue'
import { move, pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON, splitForme, spriteUrl } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { battlerOf, bestHit, hit, hpShown, statsOf, type Battlefield, type Fighter, type Hit } from '@/lib/damage'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The damage tab's stage, the two Pokémon facing each other across the page, each in its types' colors: who it is, its
// set (the `set` slot, on wide screens), its hit in large (the move picked on its list, `moves`, else its hardest), and
// under its sprite its HP, what the other's hit takes of it struck out of it. A half with no Pokémon yet picks one.
// On phones the same in short, its set in its panel under it, a tap on a half opening that.
type SideKey = 'a' | 'b'
const props = defineProps<{
  a: Fighter
  b: Fighter
  field: Battlefield
  labels: Record<SideKey, string>
  /** The move each side shows, picked on its list; null, its hardest hit. */
  moves: Record<SideKey, MoveId | null>
  wide: boolean
}>()
const emit = defineEmits<{ pick: [k: SideKey]; open: [k: SideKey] }>()
defineSlots<{ set(p: { side: SideKey }): unknown; actions(p: { side: SideKey }): unknown }>()

const fmt = (x: number) => (x >= 100 ? String(Math.floor(x)) : x.toFixed(1))
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const hits = computed(() => {
  const of = (k: SideKey): Hit | null => {
    const me = props[k]
    const other = props[k === 'a' ? 'b' : 'a']
    if (!battlerOf(me) || !battlerOf(other)) return null
    const run = (mv: MoveId) => hit(me, other, mv, props.field, me.hitOpts?.[mv])
    const picked = props.moves[k]
    if (picked && me.member.moves.includes(picked)) return run(picked)
    return bestHit(me.member.moves.flatMap((mv) => (mv && MOVES[mv]?.category !== 'status' ? [run(mv)] : [])))
  }
  return { a: of('a'), b: of('b') }
})

const halves = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const id = battlerOf(props[k])
    if (!id) return { k, id: null, mon: undefined }
    const mon = POKEMON[id]
    const h = hits.value[k]
    const took = hits.value[k === 'a' ? 'b' : 'a']
    const max = statsOf(props[k])?.hp ?? 1
    const left = Math.max(1, Math.round((max * hpShown(props[k].hp)) / 100))
    const taken = took && !took.none ? took : null
    const pct = (n: number) => `${(Math.max(0, n) / max) * 100}%`
    // What's left of its HP for sure, and what may be left past that.
    const sure = taken ? left - Math.min(taken.max, left) : left
    const maybe = taken ? Math.min(taken.max, left) - Math.min(taken.min, left) : 0
    return {
      k,
      id,
      mon,
      ...splitForme(id, refName(pokemon(id))),
      hp: {
        max,
        left,
        sure: pct(sure),
        maybe: pct(maybe),
        lost: pct(left - sure - maybe),
        after: [sure, sure + maybe],
      },
      taken,
      hit: h
        ? {
            move: refName(move(h.move)),
            range: h.none ? t('calc.noEffect') : `${fmt(h.minPct)}–${fmt(h.maxPct)}%`,
            none: h.none,
            ko: h.none ? '' : h.ko ? capital(h.ko) : t('calc.noKo'),
            prio: h.priority ? t('calc.priority', { n: h.priority > 0 ? `+${h.priority}` : `−${-h.priority}` }) : '',
          }
        : null,
    }
  }),
)

const el = useTemplateRef<HTMLElement>('el')
/** Each side's set, which its picker's drawer leaves clear. */
const cards = shallowRef<Partial<Record<SideKey, HTMLElement | null>>>({})
const setCard = (k: SideKey, node: unknown) => {
  if (cards.value[k] !== node) cards.value = { ...cards.value, [k]: node as HTMLElement | null }
}
defineExpose({ el, cards })
</script>

<template>
  <section ref="el" class="calc-stage" :class="{ narrow: !wide }" :aria-label="t('calc.section.pokemon')">
    <div
      v-for="h in halves"
      :key="h.k"
      class="half"
      :class="[`half-${h.k}`, { empty: !h.id }]"
      :data-type="h.mon?.types[0]"
    >
      <span class="ground" aria-hidden="true">
        <span v-if="h.id" class="slab" :class="{ single: !h.mon.types[1] }" :data-type="h.mon.types[1]"></span>
      </span>
      <button
        v-if="!h.id"
        :ref="(n) => setCard(h.k, n)"
        type="button"
        class="pick font-stage"
        @click="emit('pick', h.k)"
      >
        <Plus :size="wide ? 40 : 28" aria-hidden="true" />{{
          t(h.k === 'a' ? 'compare.pickYours' : 'compare.pickOpponent')
        }}
      </button>
      <template v-else>
        <div v-if="wide" class="whose">
          <span>{{ labels[h.k] }}</span
          ><slot name="actions" :side="h.k" />
        </div>
        <button
          type="button"
          class="who"
          :aria-label="`${refName(pokemon(h.id))}. ${t('calc.bands.pokemon')}`"
          @click="wide ? emit('pick', h.k) : emit('open', h.k)"
        >
          <span class="name font-stage" :class="{ long: h.species.length > 9 }"
            >{{ h.species }}<Pencil v-if="wide" class="edit" :size="18" aria-hidden="true"
          /></span>
          <span class="sub"
            ><TypeIcon v-for="ty in h.mon.types" :key="ty" :type="ty" /><span v-if="h.forme" class="forme">{{
              h.forme
            }}</span></span
          >
        </button>
        <div v-if="wide" :id="`stage-set-${h.k}`" :ref="(n) => setCard(h.k, n)" class="set-slot">
          <slot name="set" :side="h.k" />
        </div>
        <div v-if="h.hit" class="hit">
          <p class="range font-stage" :class="{ none: h.hit.none }">{{ h.hit.range }}</p>
          <p class="by">
            <b>{{ h.hit.move }}</b
            ><span v-if="h.hit.ko">{{ h.hit.ko }}</span
            ><span v-if="h.hit.prio">{{ h.hit.prio }}</span>
          </p>
        </div>
        <!-- Its sprite, and under it its HP after the other's hit. -->
        <div class="stand" :data-type="h.mon.types[1] ?? h.mon.types[0]" @click="wide || emit('open', h.k)">
          <img
            v-if="!h.mon.noSprite"
            :key="h.id"
            class="pixel sprite"
            :src="spriteUrl(h.id)"
            alt=""
            width="96"
            height="96"
            draggable="false"
          />
          <span v-else class="sprite icon"><PokemonIcon :id="h.id" :scale="wide ? 3 : 2" /></span>
          <div class="hp">
            <span class="track" aria-hidden="true"
              ><span class="sure" :style="{ width: h.hp.sure }" /><span
                class="maybe"
                :style="{ width: h.hp.maybe }" /><span class="lost" :style="{ width: h.hp.lost }"
            /></span>
            <span class="hp-line"
              ><span>{{ t('stat.hp') }}</span
              ><b v-if="h.taken"
                >{{ h.hp.left }} →
                {{ h.hp.after[0] === h.hp.after[1] ? h.hp.after[0] : `${h.hp.after[0]}–${h.hp.after[1]}` }}</b
              ><b v-else>{{ h.hp.left }}</b></span
            >
          </div>
        </div>
      </template>
    </div>
  </section>
</template>

<style scoped>
.calc-stage {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  isolation: isolate;
  overflow: hidden;
}
p {
  margin: 0;
}
.half {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr) var(--stand);
  grid-template-rows: auto auto auto 1fr;
  gap: 10px 22px;
  min-width: 0;
  min-height: 408px;
  --stand: 250px;
  --lean: 28px;
  padding: 16px 20px 20px 32px;
  color: var(--tc-fg);
  --half-fg: var(--tc-fg);
}
.half-b {
  grid-template-columns: var(--stand) minmax(0, 1fr);
  padding: 16px 32px 20px 20px;
}
.half > * {
  grid-column: 1;
}
.half-b > * {
  grid-column: 2;
}
/* The colors under it, the two halves' meeting on a slant, each one's second type's on its own, toward the middle. */
.half > .ground {
  position: absolute;
  inset: 0;
  grid-area: auto;
  z-index: -1;
  background: var(--tc);
}
.half-a > .ground {
  right: calc(-1 * var(--lean));
}
.half-b > .ground {
  left: calc(-1 * var(--lean));
  clip-path: polygon(calc(2 * var(--lean)) 0, 100% 0, 100% 100%, 0 100%);
}
.half.empty > .ground {
  background: var(--rail);
}
.half-b.empty > .ground {
  background: var(--panel-alt);
}
.slab {
  position: absolute;
  inset: 0;
  background: var(--tc);
}
.slab.single {
  background: rgb(255 255 255 / 0.18);
}
.half-a .slab {
  clip-path: polygon(calc(100% - 268px) 0, 100% 0, 100% 100%, calc(100% - 316px) 100%);
}
.half-b .slab {
  clip-path: polygon(0 0, 316px 0, 268px 100%, 0 100%);
}
.whose {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  font-weight: 600;
}
.who {
  display: grid;
  justify-items: start;
  gap: 8px;
  min-width: 0;
  padding: 0;
  font: inherit;
  text-align: left;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.name {
  font-size: 60px;
  font-weight: 800;
  line-height: 0.92;
}
.name.long {
  font-size: 46px;
}
.edit {
  margin-left: 8px;
  opacity: 0;
}
.who:is(:hover, :focus-visible) .edit {
  opacity: 1;
}
@media (hover: none) {
  .edit {
    opacity: 1;
  }
}
.sub {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 3px;
}
.sub :deep(.type-badge) {
  outline: 1px solid rgb(255 255 255 / 0.85);
}
.forme {
  margin-left: 6px;
  font-size: 17px;
  font-weight: 600;
}
.set-slot {
  max-width: 460px;
}
.hit {
  align-self: end;
}
.range {
  font-size: 60px;
  font-weight: 800;
  line-height: 0.95;
  white-space: nowrap;
}
.range.none {
  font-size: 40px;
}
.by {
  display: flex;
  flex-wrap: wrap;
  gap: 0 12px;
  font-weight: 500;
}
/* Its sprite at three times its size, feet over its HP; yours turned to face the opponent. */
.stand {
  display: flex;
  grid-row: 1 / -1;
  flex-direction: column;
  align-items: center;
  justify-content: flex-end;
  min-width: 0;
  color: var(--tc-fg);
}
.half-a > .stand {
  grid-column: 2;
}
.half-b > .stand {
  grid-column: 1;
}
.sprite {
  width: 288px;
  height: 288px;
  animation: enter 0.22s cubic-bezier(0.2, 0.7, 0.3, 1);
}
.sprite.icon {
  display: grid;
  place-items: center;
}
.half-a .sprite {
  scale: -1 1;
}
@keyframes enter {
  from {
    opacity: 0;
    transform: translateX(24px);
  }
}
@media (prefers-reduced-motion: reduce) {
  .sprite {
    animation: none;
  }
}
.hp {
  width: 100%;
  max-width: 200px;
}
/* Clear of the slant, which leans in at its foot. */
.calc-stage:not(.narrow) .half-b .hp {
  margin-right: 28px;
}
.track {
  display: flex;
  height: 12px;
  background: color-mix(in srgb, currentColor 28%, transparent);
}
.track > span {
  transition: width 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.sure {
  background: currentColor;
}
.maybe {
  background: repeating-linear-gradient(-45deg, currentColor 0 3px, transparent 3px 6px);
}
.hp-line {
  display: flex;
  justify-content: space-between;
  margin-top: 3px;
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.pick {
  display: flex;
  grid-row: 1 / -1;
  grid-column: 1 / -1 !important;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  font-size: 34px;
  color: var(--text);
  background: none;
  border: 0;
  cursor: pointer;
}
.pick:hover {
  text-decoration: underline;
}

/* Narrower than a wide desktop: the sprites at twice their size. */
@media (max-width: 1399px) {
  .half {
    --stand: 192px;
    gap: 10px 20px;
  }
  .sprite {
    width: 192px;
    height: 192px;
  }
  .half-a .slab {
    clip-path: polygon(calc(100% - 214px) 0, 100% 0, 100% 100%, calc(100% - 254px) 100%);
  }
  .half-b .slab {
    clip-path: polygon(0 0, 254px 0, 214px 100%, 0 100%);
  }
  .name {
    font-size: 48px;
  }
  .name.long {
    font-size: 38px;
  }
  .range {
    font-size: 48px;
  }
  .hp {
    max-width: 150px;
  }
}

/* Phones: each half a column, its sprite between its name and its hit, the second type's a band behind the sprite. */
.narrow .half {
  --lean: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 0;
  padding: 12px 14px 14px 16px;
}
.narrow .half-b {
  padding: 12px 16px 14px 22px;
}
.narrow .half.empty {
  min-height: 200px;
  justify-content: center;
}
.narrow .slab {
  inset: 78px 0 auto;
  height: 116px;
  clip-path: polygon(0 18%, 100% 0, 100% 82%, 0 100%);
}
.narrow .stand {
  display: contents;
}
.narrow .sprite {
  align-self: center;
  width: 120px;
  height: 120px;
  object-fit: contain;
}
.narrow .who {
  gap: 5px;
}
.narrow .name {
  font-size: 30px;
}
.narrow .name.long {
  font-size: 23px;
}
.narrow .sub {
  min-height: 21px;
}
.narrow .forme {
  font-size: 13px;
}
.narrow .hp {
  order: 1;
  max-width: none;
  color: var(--half-fg);
}
.narrow .hit {
  order: 2;
  align-self: start;
  min-height: 76px;
}
.narrow .range {
  font-size: 29px;
}
.narrow .range.none {
  font-size: 24px;
}
.narrow .by {
  flex-direction: column;
  font-size: 13px;
  line-height: 1.35;
}
.narrow .pick {
  font-size: 21px;
}
</style>
