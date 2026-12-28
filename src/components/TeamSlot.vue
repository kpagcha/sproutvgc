<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { useResizeObserver } from '@vueuse/core'
import {
  Calculator,
  ChartNoAxesColumn,
  ChevronsDown,
  ChevronsUp,
  CircleAlert,
  EllipsisVertical,
  Pin,
  PinOff,
  Plus,
  X,
} from '@lucide/vue'
import { ability, item, move, pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { natureEffectOn, natureName } from '@/data/natures'
import { MAX_POINTS, statValue } from '@/lib/stats'
import { POKEMON, spriteUrl, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { shortText } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { pointsLeft, stoneMega, type Field, type Member } from '@/lib/team'
import { emptyFighter } from '@/lib/damage'
import { encodeFighter } from '@/lib/calcState'
import { buildQuery } from '@/lib/speedBuild'
import { speedBuildOf } from '@/lib/teamSpeed'
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'
import { natureTip } from '@/components/natureTip'

// One slot of a team in the builder, laid out as a tournament team's set (`TeamSets`): its sprite, name and types in a
// band with its item, then its ability and nature, then its four moves two by two. Every part is a button opening its
// picker (`field`), a part not picked yet a placeholder saying what goes there; the one being picked marked
// (`active`). Under them its stat points in a compact row (each stat's shorthand, faint, over its stat, all alike, unoutlined;
// what's left to spend), a button opening their step in the picker, the set's last (`points`). An empty slot is
// one dashed box, opening the Pokémon's picker: the rest comes with a Pokémon (its button is the sprite's, the same
// element once picked, so the focus isn't lost). Holding its Mega Stone, a switch at
// the stat points line's end says whether it's the one that Mega Evolves in the team's insights (`evolved`, `mega`);
// while it is, the card shows the Mega (its name, sprite, types and stats, and its ability after the one its sheet
// registers, what it does on hover). A part that breaks the team's rules (`clashes`: its Pokémon, item, ability or a move, with why) is
// marked, its tooltip saying why. The first step (`hint`: the team has no Pokémon yet), the box
// glowing in the accent and back, in a loop, until its picker opens. A menu at its top right
// (`OptionsMenu`) opens it in the damage calculator or the speed tiers, or clears it; in the team builder (`pinnable`)
// it also pins it beside the team's insights (`pinned`, `pin`), to edit it there as they follow. The team builder's
// alone: the damage calculator's sides have a set of their own (`SolverSet`).
const props = defineProps<{
  member: Member
  active: Field | null
  clashes?: { pokemon?: string; item?: string; ability?: string; moves: Partial<Record<MoveId, string>> }
  /** It's the one that Mega Evolves in the team's insights. */
  evolved?: boolean
  /** The first step: its box glows in a loop. */
  hint?: boolean
  /** It has a pin, there being the team's insights to pin it beside (the team builder's, not the damage calculator's). */
  pinnable?: boolean
  /** It's pinned beside the team's insights (`pin` toggling it). */
  pinned?: boolean
}>()
const emit = defineEmits<{
  field: [field: Field]
  clear: []
  change: [patch: Partial<Member>]
  mega: []
  pin: []
}>()

// The dot between the ability and the nature hidden once the nature wraps to a line of its own, rather than left
// trailing at the line's end (hidden, not taken out, so the line breaks where it did).
const facts = useTemplateRef<HTMLElement>('facts')
const dot = useTemplateRef<HTMLElement>('dot')
const natureBtn = useTemplateRef<HTMLElement>('natureBtn')
const wrapped = shallowRef(false)
const measure = () => {
  if (dot.value && natureBtn.value) wrapped.value = natureBtn.value.offsetTop > dot.value.offsetTop + 4
}
useResizeObserver([facts, natureBtn], measure)

const mega = computed(() => stoneMega(props.member))
/** The Pokémon the card shows: its Mega while it's the one that Mega Evolves, else itself. */
const shown = computed(() => (props.evolved && mega.value) || props.member.pokemon)
/** Its Mega's ability, shown after its sheet's while it Mega Evolves, its room kept while it doesn't (so the switch
 *  doesn't wrap the line and move the card); none when it's the sheet's own, saying nothing new. */
const megaAbility = computed(() => {
  const id = mega.value ? (POKEMON[mega.value]?.abilities[0] ?? null) : null
  return id === props.member.ability ? null : id
})
/** Opens a part's picker. */
const go = (f: Field) => emit('field', f)
const left = computed(() => pointsLeft(props.member))

// Its menu's ways to the damage calculator, as yours at its set (Mega Evolving as it does here), and to the speed tiers,
// as yours at its Speed build (its nature's effect, its points, its Speed item).
const calcLink = computed(() => ({
  name: 'calc',
  query: { a: encodeFighter({ ...emptyFighter(props.member), mega: !!props.evolved && !!mega.value }) },
}))
const tiersLink = computed(() => ({
  name: 'speedTiers',
  query: {
    mine: shown.value ?? undefined,
    ...buildQuery(speedBuildOf({ ...props.member, as: shown.value }, false), 'my'),
  },
}))

/** Each stat's points as the compact row shows them, and the stat they give. */
const cells = computed(() =>
  STATS.map((stat, i) => {
    const effect = props.member.nature ? natureEffectOn(props.member.nature, stat) : 'neutral'
    const points = props.member.points[i]!
    const base = shown.value ? POKEMON[shown.value]!.stats[i]! : 0
    return { stat, effect, points, value: statValue(base, points, effect, i === 0) }
  }),
)
/** How many points are left to spend, or over, said in full; none when all are spent. */
const leftText = computed(() => {
  const n = left.value
  if (!n) return ''
  if (n > 0) return n === 1 ? t('builder.pointToSpend') : t('builder.pointsToSpend', { n })
  return n === -1 ? t('builder.pointOver') : t('builder.pointsOver', { n: -n })
})
const chipText = computed(() =>
  [cells.value.map((c) => `${t(`stat.${c.stat}`)} ${c.value} (${c.points})`).join(', '), leftText.value]
    .filter(Boolean)
    .join('. '),
)
</script>

<template>
  <li class="set" :class="{ empty: !shown, beckon: hint && !active }">
    <div class="set-head">
      <button
        type="button"
        class="slot-btn sprite-btn"
        :class="{ active: active === 'pokemon' }"
        :aria-label="shown ? refName(pokemon(shown)) : t('builder.pickPokemon')"
        @click="emit('field', 'pokemon')"
      >
        <img
          v-if="shown && !POKEMON[shown]?.noSprite"
          v-wait
          class="pixel set-sprite"
          :src="spriteUrl(shown)"
          alt=""
          width="96"
          height="96"
          draggable="false"
        />
        <span v-else-if="shown" class="set-sprite icon-sprite"><PokemonIcon :id="shown" /></span>
        <template v-else><Plus :size="16" aria-hidden="true" />{{ t('builder.pokemon') }}</template>
      </button>
      <span v-if="shown" class="set-who">
        <button
          v-tip="clashes?.pokemon"
          type="button"
          class="slot-btn set-name"
          :class="{ active: active === 'pokemon', clash: clashes?.pokemon }"
          @click="emit('field', 'pokemon')"
        >
          {{ refName(pokemon(shown)) }}
        </button>
        <span class="set-types">
          <TypeIcon v-for="ty in POKEMON[shown]?.types ?? []" :key="ty" :type="ty" />
          <button
            v-tip="clashes?.item"
            type="button"
            class="slot-btn set-item"
            :class="{ active: active === 'item', placeholder: !member.item, clash: clashes?.item }"
            @click="go('item')"
          >
            <template v-if="member.item"
              ><ItemIcon :id="member.item" /><span class="item-name">{{ refName(item(member.item)) }}</span></template
            >
            <template v-else>{{ t('builder.item') }}</template>
          </button>
        </span>
      </span>
      <!-- What can be done with it, a menu at its top right: pin it, open it in the damage calculator or the speed
           tiers, clear it. -->
      <OptionsMenu
        v-if="shown"
        v-slot="{ close }"
        class="slot-menu"
        :title="t('builder.slotMenu')"
        :icon="EllipsisVertical"
        no-tip
      >
        <!-- Holding its Mega Stone, whether it's the one that Mega Evolves in the team's insights: a switch, the menu
             kept open to show it turned. -->
        <button
          v-if="mega"
          type="button"
          role="switch"
          class="menu-item mega-item"
          :class="{ on: evolved }"
          :aria-checked="!!evolved"
          @click="emit('mega')"
        >
          <span class="track" aria-hidden="true"><span class="knob"></span></span>{{ t('builder.mega') }}
        </button>
        <hr v-if="mega" class="menu-divider" />
        <button v-if="pinnable" type="button" class="menu-item" @click="(close(), emit('pin'))">
          <component :is="pinned ? PinOff : Pin" :size="14" aria-hidden="true" />{{
            t(pinned ? 'builder.unpin' : 'builder.pinShort')
          }}
        </button>
        <RouterLink :to="calcLink" class="menu-item" @click="close()"
          ><Calculator :size="14" aria-hidden="true" />{{ t('builder.openCalc') }}</RouterLink
        >
        <RouterLink :to="tiersLink" class="menu-item" @click="close()"
          ><ChartNoAxesColumn :size="14" aria-hidden="true" />{{ t('builder.openSpeedTiers') }}</RouterLink
        >
        <button type="button" class="menu-item danger" @click="(close(), emit('clear'))">
          <X :size="14" aria-hidden="true" />{{ t('builder.clearSlot') }}
        </button>
      </OptionsMenu>
    </div>
    <div v-if="shown" ref="facts" class="set-facts">
      <button
        v-tip="clashes?.ability"
        type="button"
        class="slot-btn"
        :class="{ active: active === 'ability', placeholder: !member.ability, clash: clashes?.ability }"
        @click="go('ability')"
      >
        {{ member.ability ? refName(ability(member.ability)) : t('builder.ability') }}
      </button>
      <span
        v-if="megaAbility"
        v-tip="evolved ? (shortText(ability(megaAbility)) ?? t('builder.megaAbility')) : undefined"
        class="mega-ability muted"
        :class="{ unseen: !evolved }"
        :aria-hidden="!evolved"
        >→ {{ refName(ability(megaAbility)) }}</span
      >
      <span ref="dot" class="muted" :class="{ wrapped }" aria-hidden="true">·</span>
      <button
        ref="natureBtn"
        v-tip="member.nature ? natureTip(member.nature) : undefined"
        type="button"
        class="slot-btn nature"
        :class="{ active: active === 'nature', placeholder: !member.nature }"
        @click="go('nature')"
      >
        {{ member.nature ? natureName(member.nature) : t('builder.nature') }}
      </button>
    </div>
    <ul v-if="shown" class="set-moves">
      <li v-for="(mv, i) in member.moves" :key="i">
        <button
          v-tip="mv ? clashes?.moves[mv] : undefined"
          type="button"
          class="slot-btn set-move"
          :class="{ active: active === i, placeholder: !mv, clash: mv && clashes?.moves[mv] }"
          @click="go(i as Field)"
        >
          <template v-if="mv"
            ><TypeIcon v-if="MOVES[mv]" :type="MOVES[mv].type" /><span class="move-name">{{
              refName(move(mv))
            }}</span></template
          >
          <template v-else>{{ t('builder.move') }}</template>
        </button>
      </li>
    </ul>
    <!-- Its stat points, a button opening their step in the picker: the damage solver's box, compact (two groups of
         three rows, each stat's name, a thin bar of its points, its points and the stat they give, the nature's chevron
         by it);
         while any are left to spend (or over), an alert's icon and how many; and holding its Mega Stone, whether it Mega
         Evolves, a switch at the row's end. -->
    <div v-if="shown" class="stats-box">
      <div class="stats-line">
        <button
          type="button"
          class="stats-chip"
          :class="{ active: active === 'points' }"
          :aria-label="`${t('builder.editPoints')}: ${chipText}`"
          @click="go('points')"
        >
          <span class="prows" aria-hidden="true">
            <span
              v-for="(c, i) in cells"
              :key="c.stat"
              class="prow"
              :style="{ '--r': (i % 3) + 1, '--c': i < 3 ? 0 : 4 }"
            >
              <span class="plabel">{{ t(`stat.${c.stat}`) }}</span>
              <span class="pbar"><span class="pfill" :style="{ width: `${(c.points / MAX_POINTS) * 100}%` }" /></span>
              <span class="ppts" :class="{ none: !c.points }">{{ c.points }}</span>
              <span class="ptotal"
                ><component
                  :is="c.effect === 'up' ? ChevronsUp : ChevronsDown"
                  v-if="c.effect !== 'neutral'"
                  :size="11"
                  :stroke-width="2.5"
                />{{ c.value }}</span
              >
            </span>
          </span>
          <span v-if="leftText" v-tip="leftText" class="chip-left" :class="{ over: left < 0 }" aria-hidden="true"
            ><CircleAlert :size="14" />{{ Math.abs(left) }}</span
          >
        </button>
      </div>
    </div>
  </li>
</template>

<style scoped>
/* As a tournament team's set (`TeamSets`), every part a button: a thin ink outline, as what's set has, its parts apart
   by hairlines. Its parts have no pencils nor boxes of their own: six slots of nine would be all pencils. */
.set {
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--panel);
  border: 1px solid var(--ink);
}
/* Its type badges flat, no shadow, not lifting as what they're in is hovered. */
:root:root .set :deep(:is(.type-badge, .category-badge)),
:root:root .set :deep(:is(a, button):hover :is(.type-badge, .category-badge)) {
  box-shadow: none;
  transform: none;
}
.set.empty {
  border-color: var(--muted);
  border-style: dashed;
}
.set-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 6px 2px 6px;
  background: var(--panel-alt);
  border-bottom: 1px solid var(--line);
}
/* Empty: one dashed box, the whole of it the button. As tall as the slots beside it, and in a row of empty ones as a slot
   just picked, so the rows under don't move; one to a row, short. */
.set.empty {
  align-self: stretch;
  min-height: 233px;
}
.empty .set-head {
  flex: 1;
  align-items: stretch;
  padding: 0;
  background: none;
  border: 0;
}
.empty .sprite-btn {
  flex: 1;
  gap: 6px;
  justify-content: center;
  font-weight: normal;
  color: var(--muted);
  border: 0;
}
.empty .sprite-btn:hover {
  color: var(--text);
}
/* Filled under the pointer a little past its text, the room taken back by its margin. */
.slot-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: 0 -5px;
  padding: 1px 4px;
  font: inherit;
  font-weight: bold;
  color: var(--text);
  text-align: left;
  background: none;
  border: 1px solid transparent;
  cursor: pointer;
}
.slot-btn:hover {
  background: var(--hover);
}
.slot-btn:active {
  box-shadow: var(--sunk);
}
/* What's not picked yet: a dashed box saying what goes there. */
.slot-btn.placeholder {
  margin: 0;
  padding: 1px 6px;
  font-weight: normal;
  color: var(--muted);
  border: 1px dashed var(--muted);
}
/* A part breaking the team's rules: in red, a wavy underline under it, its tooltip saying why. */
.slot-btn.clash {
  color: var(--bad);
  text-decoration: underline wavy var(--bad);
  text-underline-offset: 3px;
}
/* The part being picked. */
.slot-btn.active,
.slot-btn:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 0;
}
.sprite-btn {
  flex: none;
  margin: 0;
  padding: 0;
}
/* The first step: the empty box glowing in the accent and back, slowly; held lit with reduced motion. */
.set.beckon,
.beckon .sprite-btn {
  animation: hint 2.4s ease-in-out infinite;
}
@keyframes hint {
  0%,
  100% {
    color: var(--muted);
    border-color: var(--border);
  }
  50% {
    color: var(--accent);
    border-color: var(--accent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .set.beckon,
  .beckon .sprite-btn {
    animation: none;
    color: var(--accent);
    border-color: var(--accent);
  }
}
.set-sprite {
  flex: none;
  width: 48px;
  height: 48px;
  object-fit: contain;
  image-rendering: pixelated;
}
.icon-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
}
.set-who {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.set-name {
  font-size: 1.05em;
  align-self: flex-start;
}
.set-types {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  /* Under the menu at the head's top right, its item's name taking that room too. */
  margin-right: -30px;
}
/* Its item, its name cut short with "…" where the row is narrow. */
.set-item {
  flex: 0 1 auto;
  min-width: 0;
  margin-left: 2px;
  font-size: 0.92em;
  font-weight: normal;
  white-space: nowrap;
}
.set-item > :deep(*) {
  flex: none;
}
.set-item > .item-name {
  flex: 0 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
/* Its menu, at the head's top right. */
.slot-menu {
  align-self: flex-start;
  margin-top: 4px;
  margin-left: auto;
}
.set-facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 10px;
  padding: 7px 10px 5px;
}
.nature {
  font-weight: normal;
}
/* Holding its Mega Stone, whether it's the one that Mega Evolves: a switch in its menu (a track and its knob, the knob
   right and the track filled when on). */
/* The knob laid out in the track (flex, centered), 2px clear of its border all round, on even sizes: a 1px gap drew
   lopsided wherever the track landed on half a pixel. */
.track {
  display: flex;
  flex: none;
  align-items: center;
  width: 28px;
  height: 14px;
  padding: 2px;
  background: var(--panel);
  border: 1px solid var(--muted);
  transition: background-color 0.15s ease;
}
.knob {
  flex: none;
  width: 8px;
  height: 8px;
  background: var(--muted);
  transition: transform 0.15s ease;
}
.mega-item.on .track {
  background: var(--sel);
  border-color: var(--ink);
}
.mega-item.on .knob {
  background: var(--sel-text);
  transform: translateX(14px);
}
@media (prefers-reduced-motion: reduce) {
  .track,
  .knob {
    transition: none;
  }
}
.mega-ability {
  font-size: 0.9em;
}
/* Not Mega Evolving, its room kept unseen, at the line's end rather than a gap between the ability and the nature. */
.mega-ability.unseen {
  order: 1;
  visibility: hidden;
}
.wrapped {
  visibility: hidden;
}
.set-moves {
  --icon-scale: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  padding: 4px 8px 10px;
  list-style: none;
}
.set-move {
  /* As tall as one with its type's badge, placeholder or not. */
  min-height: 28px;
  width: 100%;
  gap: 5px;
  margin: 0;
  padding: 3px 5px 3px 3px;
  font-size: 0.92em;
  font-weight: normal;
  background: var(--cell);
}
.set-move:hover {
  background: var(--hover);
}
.set-move.placeholder {
  padding-left: 8px;
}
.set-move.placeholder:not(:hover) {
  background: none;
}
.move-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* The stat points' row at the card's foot. */
.stats-box {
  margin-top: auto;
  border-top: 1px solid var(--line);
}
.stats-line {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 4px;
}
/* The compact row: a button, quiet (no outline, no tints) until hovered; what's left to spend after its stats. */
.stats-chip {
  display: inline-flex;
  flex: 1;
  min-width: 0;
  align-items: center;
  gap: 5px;
  padding: 4px 6px;
  font: inherit;
  color: inherit;
  text-align: left;
  background: none;
  border: 0;
}
button.stats-chip {
  cursor: pointer;
}
button.stats-chip:hover {
  background: var(--hover);
}
button.stats-chip:active {
  box-shadow: var(--sunk);
}
.stats-chip.active,
.stats-chip:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 0;
}
/* Its stats as the damage solver's box, compact: two groups of three rows side by side, a stat's name, a thin bar of
   its points (none to all, flat, in a softened blue), its points and the stat they give, lined up down the rows. */
.prows {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(2, auto minmax(0, 1fr) 2ch auto);
  align-items: center;
  gap: 1px 6px;
  min-width: 0;
  font-size: 0.82em;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.prow {
  display: contents;
}
.prow > * {
  grid-row: var(--r);
}
.plabel {
  grid-column: calc(var(--c) + 1);
  color: var(--muted);
}
.prow > .pbar {
  grid-column: calc(var(--c) + 2);
}
.prow > .ppts {
  grid-column: calc(var(--c) + 3);
}
.prow > .ptotal {
  grid-column: calc(var(--c) + 4);
}
/* The second group set apart from the first. */
.prow:nth-child(n + 4) > .plabel {
  margin-left: 10px;
}
.pbar {
  position: relative;
  height: 6px;
  background: var(--groove);
}
.pfill {
  position: absolute;
  inset: 0 auto 0 0;
  background: color-mix(in srgb, var(--accent) 65%, var(--muted));
}
.ppts {
  text-align: right;
}
.ppts.none {
  color: var(--muted);
}
.ptotal {
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 1px;
  min-width: 3.2em;
  font-weight: bold;
}
/* Points left to spend, or over: an alert's icon and how many, in the warm warning (red, over). */
.chip-left {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.85em;
  font-weight: bold;
  color: var(--warn);
  font-variant-numeric: tabular-nums;
}
.chip-left.over {
  color: var(--bad);
}
/* Two cards to a row (narrow, `TeamBuilderView`'s), their moves one under another; one to a row, two by two again. */
@media (max-width: 900px) and (min-width: 521px) {
  .set.empty {
    min-height: 339px;
  }
  /* A long item's name on a line of its own rather than cut, and what's left to spend under the stats. */
  .set-types {
    flex-wrap: wrap;
  }
  .set-item {
    max-width: 100%;
  }
  .stats-chip {
    flex-wrap: wrap;
  }
  .prows {
    flex-basis: 100%;
  }
  .chip-left {
    margin-left: auto;
  }
  .set-moves {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* Three to a row on a narrower window: the longest moves whole. */
@media (max-width: 960px) and (min-width: 901px) {
  .set-moves {
    gap: 4px;
    padding-inline: 6px;
  }
  .set-move {
    gap: 4px;
    padding-right: 2px;
    font-size: 0.88em;
  }
}
/* One to a row. */
@media (max-width: 520px) {
  .set.empty {
    min-height: 54px;
  }
}
/* On phones, room for a finger. */
@media (max-width: 720px) {
  .set-move {
    min-height: 34px;
  }
  .set-facts .slot-btn {
    min-height: 32px;
  }
  .set-facts {
    padding-block: 5px 3px;
  }
}
</style>
