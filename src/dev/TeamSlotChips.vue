<script setup lang="ts">
import { computed } from 'vue'
import { Calculator, ChartNoAxesColumn, CircleAlert, EllipsisVertical, Pencil, Pin, PinOff, Plus, X } from '@lucide/vue'
import { ability, item, move, pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { natureEffects, natureName } from '@/data/natures'
import { POKEMON, splitForme, spriteUrl, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { shortText } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { typeBands } from '@/lib/typeBands'
import { pointsLeft, stoneMega, type Field, type Member } from '@/lib/team'
import { emptyFighter } from '@/lib/damage'
import { encodeFighter } from '@/lib/calcState'
import { buildQuery } from '@/lib/speedBuild'
import { speedBuildOf } from '@/lib/teamSpeed'
import EffectTag from '@/components/EffectTag'
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'
import { natureTip } from '@/components/natureTip'

// Dev only, kept for the future (the owner, 2026-12-29): the first portrait, whatever's edited a gray chip. Picked in Settings (`src/dev/teamSlots.ts`).
//
// One slot of a team in the builder, laid out as a tournament team's set (`TeamSets`): its sprite, on its types' colors, name and types in a
// band with its item, then its ability and nature, its spread beside them, then its four moves two by two. Every part is a button opening its
// picker (`field`), a part not picked yet a placeholder saying what goes there; the one being picked marked
// (`active`). Whatever's edited is a chip, for it to look it. Its spread is the stats with points in
// them (what's left to spend after), a button opening their step in the picker, the set's last (`points`), where
// the stats they give are. An empty slot is
// one dashed box, opening the Pokémon's picker: the rest comes with a Pokémon (its button is the sprite's, the same
// element once picked, so the focus isn't lost). Holding its Mega Stone, a switch at
// the stat points line's end says whether it's the one that Mega Evolves in the team's insights (`evolved`, `mega`);
// while it is, the card shows the Mega (its name, sprite and types, and its ability after the one its sheet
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

const mega = computed(() => stoneMega(props.member))
/** The Pokémon the card shows: its Mega while it's the one that Mega Evolves, else itself. */
const shown = computed(() => (props.evolved && mega.value) || props.member.pokemon)
/** Its name, its forme apart: in brackets after it, or, wide, by its types, where there's always room for it. */
const named = computed(() => (shown.value ? splitForme(shown.value, refName(pokemon(shown.value))) : null))
/** Its Mega's ability, shown after its sheet's while it Mega Evolves, its room kept while it doesn't (so the switch
 *  doesn't wrap the line and move the card); none when it's the sheet's own, saying nothing new. */
const megaAbility = computed(() => {
  const id = mega.value ? (POKEMON[mega.value]?.abilities[0] ?? null) : null
  return id === props.member.ability ? null : id
})
/** Its types' colors, behind it: the second from the middle on, for as much of it as of the first to show. */
const ground = computed(() => (shown.value ? typeBands(POKEMON[shown.value]?.types ?? [], 34, 50) : ''))
/** What its nature raises and lowers; none for a neutral one. */
const natureDoes = computed(() => (props.member.nature ? natureEffects(props.member.nature) : null))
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

/** Its spread: the stats with points in them, the rest said by leaving them out. */
const spread = computed(() =>
  STATS.flatMap((stat, i) => (props.member.points[i] ? [{ stat, points: props.member.points[i]! }] : [])),
)
/** How many points are left to spend, or over, said in full; none when all are spent. */
const leftText = computed(() => {
  const n = left.value
  if (!n) return ''
  if (n > 0) return n === 1 ? t('builder.pointToSpend') : t('builder.pointsToSpend', { n })
  return n === -1 ? t('builder.pointOver') : t('builder.pointsOver', { n: -n })
})
const chipText = computed(() =>
  [spread.value.map((c) => `${c.points} ${t(`stat.${c.stat}`)}`).join(', '), leftText.value].filter(Boolean).join('. '),
)
</script>

<template>
  <li class="set" :class="{ empty: !shown, beckon: hint && !active }">
    <div class="set-top">
      <div class="set-head">
        <span v-if="shown" class="portrait" :style="{ background: ground }" aria-hidden="true"></span>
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
            :aria-label="refName(pokemon(shown))"
            @click="emit('field', 'pokemon')"
          >
            <span
              >{{ named?.species }}<span v-if="named?.forme" class="forme-after"> ({{ named.forme }})</span></span
            >
            <Pencil class="name-pencil" :size="12" aria-hidden="true" />
          </button>
          <span class="set-types">
            <span class="set-badges"
              ><TypeIcon v-for="ty in POKEMON[shown]?.types ?? []" :key="ty" :type="ty" /><span
                v-if="named?.forme"
                class="forme-by muted"
                aria-hidden="true"
                >{{ named.forme }}</span
              ></span
            >
            <button
              v-tip="clashes?.item"
              type="button"
              class="slot-btn chip set-item"
              :class="{ active: active === 'item', placeholder: !member.item, clash: clashes?.item }"
              @click="go('item')"
            >
              <template v-if="member.item"
                ><span class="item-name">{{ refName(item(member.item)) }}</span
                ><ItemIcon :id="member.item"
              /></template>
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
      <div v-if="shown" class="set-line">
        <div class="set-facts">
          <span class="set-ability">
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
          </span>
          <button
            v-tip="member.nature ? natureTip(member.nature) : undefined"
            type="button"
            class="slot-btn chip nature"
            :class="{ active: active === 'nature', placeholder: !member.nature }"
            @click="go('nature')"
          >
            {{ member.nature ? natureName(member.nature) : t('builder.nature') }}
            <span v-if="natureDoes" class="does"
              ><EffectTag effect="up" :stat="natureDoes.plus" /><EffectTag effect="down" :stat="natureDoes.minus"
            /></span>
          </button>
        </div>
        <!-- Its spread beside its nature, a button opening its stat points' step in the picker, where the stats they give
         are; while any are left to spend (or over), an alert's icon and how many. -->
        <button
          type="button"
          class="slot-btn chip spread"
          :class="{ active: active === 'points', placeholder: !spread.length, unspent: !spread.length }"
          :aria-label="`${t('builder.editPoints')}: ${chipText}`"
          @click="go('points')"
        >
          <template v-if="!spread.length"
            ><CircleAlert :size="14" aria-hidden="true" />{{ t('builder.pointsLeft', { n: left }) }}</template
          >
          <span v-for="(c, i) in spread" :key="c.stat" class="spent" aria-hidden="true"
            >{{ c.points }} {{ t(`stat.${c.stat}`) }}<span v-if="i < spread.length - 1" class="muted"> /</span></span
          >
          <span
            v-if="spread.length && leftText"
            v-tip="leftText"
            class="chip-left"
            :class="{ over: left < 0 }"
            aria-hidden="true"
            ><CircleAlert :size="14" />{{ Math.abs(left) }}</span
          >
        </button>
      </div>
    </div>
    <ul v-if="shown" class="set-moves">
      <li v-for="(mv, i) in member.moves" :key="i">
        <button
          v-tip="mv ? clashes?.moves[mv] : undefined"
          type="button"
          class="slot-btn chip set-move"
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
  </li>
</template>

<style scoped>
/* As a tournament team's set (`TeamSets`), every part a button: a thin ink outline, as what's set has, its parts apart
   by hairlines. Its parts have no pencils nor boxes of their own: six slots of nine would be all pencils. */
.set {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--panel);
  position: relative;
  border: 1px solid var(--ink);
}
/* Its outline again, over its parts: between whole pixels, their fills would run over it. */
.set:not(.empty)::after {
  content: '';
  position: absolute;
  inset: -1px;
  z-index: 2;
  border: 1px solid var(--ink);
  pointer-events: none;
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
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 6px 2px 6px;
  /* Its line's room; the line is drawn over the portrait (`::after`). */
  border-bottom: 1px solid transparent;
}
/* Empty: one dashed box, the whole of it the button. As tall as the slots beside it, and in a row of empty ones as a slot
   just picked, so the rows under don't move; one to a row, short. */
.set.empty {
  align-self: stretch;
  background: none;
  min-height: 173px;
}
.empty .set-top {
  display: flex;
  flex: 1;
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
/* The Pokémon on its types' colors, a corner of the head cut on the slant; the one spot of a slot that's loud. */
.portrait {
  position: absolute;
  /* Under the head's line, which is drawn over it, and cut past its other edges: only the slant is to be softened. */
  inset: 0 auto -1px 0;
  width: 84px;
  clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 29px) calc(100% + 1px), -1px calc(100% + 1px));
  pointer-events: none;
}
.set:not(.empty) .set-head::after {
  content: '';
  position: absolute;
  inset: auto 0 -1px;
  border-bottom: 1px solid var(--line);
}
.set:not(.empty) .sprite-btn {
  position: relative;
  margin-right: 20px;
}
.set:not(.empty) .sprite-btn:hover {
  background: none;
}
/* Its name has the ring while it's being picked, whole; one of its own over the slant would be cut by it. */
.set:not(.empty) .sprite-btn.active:not(:focus-visible) {
  outline: none;
}
.set-sprite {
  flex: none;
  width: 56px;
  height: 56px;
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
.set-badges {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
/* All but its name in one size and weight, for the names to stand out. */
.set-line {
  font-size: 0.92em;
}
.set-line .slot-btn {
  font-weight: normal;
}
/* Set apart from what's over and under it, whole lines though they are. */
.set-top .slot-btn.placeholder {
  padding-block: 0;
  line-height: 18px;
}
/* Its name opens its picker too, and isn't a chip: a quiet pencil says so. */
.name-pencil {
  flex: none;
  margin-left: 2px;
  color: var(--muted);
  opacity: 0.75;
}
.set-name:hover .name-pencil {
  color: var(--text);
  opacity: 1;
}
/* Its forme quieter, for the two to fit on a line. */
.forme-after {
  font-size: 0.8em;
  font-weight: normal;
  color: var(--muted);
}
.forme-by {
  display: none;
  margin-left: 2px;
  font-size: 0.85em;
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
/* Its ability and nature, its spread under them. */
.set-line {
  display: grid;
  gap: 5px;
  justify-items: start;
  padding: 7px 8px 5px;
}
.set-facts {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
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
/* Whatever's edited is a chip, for it to look it with no pointer over it: the one fill in a slot, a dashed box as
   big until it's picked. */
.slot-btn.chip,
.set-ability {
  min-height: 26px;
  margin: 0;
  padding: 0 8px;
  background: var(--cell);
  border: 1px solid transparent;
}
.slot-btn.chip.placeholder {
  border: 1px dashed var(--muted);
}
.slot-btn.chip.unspent {
  border-color: var(--warn);
}
.slot-btn.chip:hover,
.set-ability:has(.slot-btn:hover) {
  background: var(--hover);
}
.slot-btn.chip.placeholder:not(:hover),
.set-ability:has(.placeholder) {
  background: none;
}
.set-ability {
  position: relative;
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-width: 0;
  white-space: nowrap;
}
.set-ability > .slot-btn::after {
  content: '';
  position: absolute;
  inset: 0;
}
.set-ability > .mega-ability {
  position: relative;
  z-index: 1;
}
/* All of the chip the button's, its Mega's ability in it included. */
:root .set:not(.empty) .set-ability > .slot-btn {
  position: static;
  align-self: stretch;
  margin: 0;
  padding: 0;
  background: none;
  border: 0;
  outline: none;
}
.set-ability:has(.placeholder) {
  border: 1px dashed var(--muted);
}
.set-ability:has(.slot-btn:is(.active, :focus-visible)) {
  outline: 3px solid var(--focus);
}
/* Its moves, a chip each, headed by its type on a block of its color cut on the slant. */
.set-moves {
  --icon-scale: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 5px 6px;
  margin: 0;
  padding: 0 8px 8px;
  list-style: none;
}
.set-moves > li {
  display: flex;
  min-width: 0;
}
.slot-btn.set-move {
  min-height: 28px;
  width: 100%;
  gap: 6px;
  padding: 0 5px 0 0;
  font-size: 0.92em;
  font-weight: normal;
  border: 0;
}
:root:root:root .set-move :deep(.type-badge) {
  align-self: stretch;
  width: 30px;
  height: auto;
  padding-right: 5px;
  border: 0;
  border-radius: 0 !important;
  clip-path: polygon(0 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
}
.slot-btn.set-move.placeholder {
  padding: 0 8px;
  border: 1px dashed var(--muted);
}
.move-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Its spread, as players write it, in the nature's own type. */
.spread {
  flex-wrap: wrap;
  gap: 0 5px;
  font-weight: normal;
  font-variant-numeric: tabular-nums;
}
/* None spent yet: the box itself is the warning. */
.spread.unspent {
  color: var(--warn);
  border-color: var(--warn);
}
.does {
  display: inline-flex;
  gap: 6px;
  margin-left: 4px;
  font-size: 0.9em;
}
.nature .does :deep(*) {
  color: var(--muted);
}
.spent {
  white-space: nowrap;
}
/* Points left to spend, or over: an alert's icon and how many, in the warm warning (red, over). */
.chip-left {
  display: inline-flex;
  margin-left: 5px;
  align-items: center;
  gap: 3px;
  font-size: 0.92em;
  font-weight: bold;
  color: var(--warn);
  font-variant-numeric: tabular-nums;
}
.chip-left.over {
  color: var(--bad);
}
/* Wide: in the moves' two columns, its head its name over its types, then its item over its ability; under it a row of
   its nature and its spread. Each has a line of its own, so no slot is taller than the next for a long one. */
@container (min-width: 401px) {
  .set:not(.empty) .set-top {
    position: relative;
    display: grid;
    grid-template-rows: 25px 25px auto;
    row-gap: 5px;
    grid-template-columns: 96px calc(50% - 93px) minmax(0, 1fr);
    column-gap: 0;
    align-items: center;
    justify-items: start;
    padding: 5px 8px;
  }
  .set:not(.empty) :is(.set-head, .set-who, .set-types, .set-line, .set-facts) {
    display: contents;
  }
  .set:not(.empty) .set-top :is(.slot-btn, .set-badges, .set-ability) {
    position: relative;
  }
  .set:not(.empty) .sprite-btn {
    grid-area: 1 / 1 / 3 / 2;
    margin: 0 0 1px -2px;
  }
  .portrait {
    position: relative;
    inset: auto;
    grid-area: 1 / 1 / 3 / 2;
    align-self: stretch;
    width: 96px;
    margin: -5px 0 -5px -8px;
    clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 32px) calc(100% + 1px), -1px calc(100% + 1px));
  }
  .set:not(.empty) .set-head::after {
    grid-area: 1 / 1 / 3 / -1;
    inset: auto -8px -5px;
  }
  .set-sprite {
    width: 60px;
    height: 60px;
  }
  /* With no room for its pencil after it, the pencil wraps out of sight. */
  .set-name {
    flex-wrap: wrap;
    grid-area: 1 / 2;
    align-self: center;
    max-width: calc(100% - 1px);
    height: 25px;
    overflow: hidden;
    line-height: 23px;
    white-space: nowrap;
  }
  .set-badges {
    grid-area: 2 / 2;
    max-width: calc(100% - 4px);
  }
  .forme-by {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .set-item,
  .set-ability {
    align-self: center;
    justify-self: stretch;
    min-height: 25px;
  }
  /* Clear of the menu. */
  .set-types .slot-btn.set-item,
  .set-ability {
    margin-right: 24px;
  }
  .set-item {
    grid-area: 1 / 3;
  }
  .set-ability {
    grid-area: 2 / 3;
  }
  .set-line .slot-btn:is(.nature, .spread) {
    align-self: start;
    justify-self: stretch;
    margin-top: 6px;
  }
  .set-line .slot-btn.nature {
    grid-area: 3 / 1 / 4 / 3;
    margin-right: 6px;
  }
  .spread {
    grid-area: 3 / 3;
  }
  .forme-after {
    display: none;
  }
  .forme-by {
    display: inline;
  }
  .set:not(.empty) .slot-menu {
    position: absolute;
    top: 5px;
    right: 6px;
    margin: 0;
  }
}
/* Narrower than its two columns, its chips fill their lines, as wide together as the moves. */
@container (max-width: 400px) {
  .set-line {
    justify-items: stretch;
  }
  .set-facts > * {
    flex: 1 0 auto;
  }
  .set-types .slot-btn.set-item {
    flex: 1 1 auto;
  }
}
/* On a phone, a long move's name on two lines rather than cut, and no pencil after a forme, for the two to fit. */
@container (max-width: 340px) {
  /* A long item's name on a line of its own rather than cut. */
  .set-types {
    flex-wrap: wrap;
  }
  .set-types .slot-btn.set-item {
    gap: 2px;
    padding-inline: 6px 2px;
  }
  .set-name:has(.forme-after) .name-pencil {
    display: none;
  }
  .set-move {
    font-size: 0.88em;
  }
  .move-name {
    line-height: 1.15;
    white-space: normal;
    overflow-wrap: anywhere;
  }
}
/* Narrow (two to a row on a small window, or pinned): a move a line, and a long item's name on a line of its own. */
@container (max-width: 285px) {
  .portrait {
    width: 70px;
    clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 26px) calc(100% + 1px), -1px calc(100% + 1px));
  }
  .set:not(.empty) .sprite-btn {
    margin: 0 15px 0 -3px;
  }
  .set-sprite {
    width: 48px;
    height: 48px;
  }
  .set-types {
    flex-wrap: wrap;
  }
  .set-item {
    max-width: 100%;
  }
  /* Its other chips a line each. */
  .set-facts {
    display: grid;
    gap: 5px;
  }
  .set-moves {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 875px) {
  .set.empty {
    min-height: 203px;
  }
}
@media (max-width: 645px) {
  .set.empty {
    min-height: 295px;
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
  .slot-btn.set-move {
    min-height: 34px;
  }
  .slot-btn.chip,
  .set-ability {
    min-height: 31px;
  }
  /* Its menu's room reaches past it. */
  .slot-menu :deep(.toggle) {
    position: relative;
  }
  .slot-menu :deep(.toggle)::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
}
</style>
