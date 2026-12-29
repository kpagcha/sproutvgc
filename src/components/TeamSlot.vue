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
import { emptyFighter } from '@/lib/fighter'
import { encodeFighter } from '@/lib/calcState'
import { buildQuery } from '@/lib/speedBuild'
import { speedBuildOf } from '@/lib/teamSpeed'
import EffectTag from '@/components/EffectTag'
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'
import { natureTip } from '@/components/natureTip'

// One slot of a team in the builder, laid out as a tournament team's set (`TeamSets`): its sprite, on its types' colors, name and types in a
// band with its item, then its ability and nature, its spread beside them, then its four moves two by two. Every part is a button opening its
// picker (`field`), a part not picked yet a placeholder saying what goes there; the one being picked marked
// (`active`). What's edited is in islands over the slot, hairlines between an island's own. Its spread is the stats with points in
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
  /** No menu: its set alone, as it's before it Mega Evolves (the battle simulator's). */
  noMenu?: boolean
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
          <span class="set-badges"
            ><TypeIcon v-for="ty in POKEMON[shown]?.types ?? []" :key="ty" :type="ty" /><span
              v-if="named?.forme"
              class="forme-by muted"
              aria-hidden="true"
              >{{ named.forme }}</span
            ></span
          >
        </span>
        <!-- What can be done with it, a menu at its top right: pin it, open it in the damage calculator or the speed
           tiers, clear it. -->
        <OptionsMenu
          v-if="shown && !noMenu"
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
        <button
          v-tip="clashes?.item"
          type="button"
          class="slot-btn cell set-item"
          :class="{ active: active === 'item', placeholder: !member.item, clash: clashes?.item }"
          @click="go('item')"
        >
          <template v-if="member.item"
            ><span class="item-name">{{ refName(item(member.item)) }}</span
            ><ItemIcon :id="member.item"
          /></template>
          <template v-else>{{ t('builder.item') }}</template>
        </button>
        <span class="cell set-ability">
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
            v-if="megaAbility && !noMenu"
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
          class="slot-btn cell nature"
          :class="{ active: active === 'nature', placeholder: !member.nature }"
          @click="go('nature')"
        >
          {{ member.nature ? natureName(member.nature) : t('builder.nature') }}
          <span v-if="natureDoes" class="does"
            ><EffectTag effect="up" :stat="natureDoes.plus" /><EffectTag effect="down" :stat="natureDoes.minus"
          /></span>
        </button>
        <!-- Its spread beside its nature, a button opening its stat points' step in the picker, where the stats they give
         are; while any are left to spend (or over), an alert's icon and how many. -->
        <button
          type="button"
          class="slot-btn cell spread"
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
          class="slot-btn cell set-move"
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
   by hairlines. Its parts have no pencils: six slots of nine would be all pencils. */
.set {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background: var(--cell);
  position: relative;
  border: 1px solid var(--ink);
  /* Round its islands. */
  --gap: 6px;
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
  padding: 2px 6px;
}
/* Empty: one dashed box, the whole of it the button. As tall as the slots beside it, and in a row of empty ones as a slot
   just picked, so the rows under don't move; one to a row, short. */
.set.empty {
  align-self: stretch;
  background: none;
  min-height: 180px;
}
.empty .set-top {
  display: flex;
  flex: 1;
}
.empty .set-head {
  flex: 1;
  align-items: stretch;
  padding: 0;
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
  /* Cut past its other edges: only the slant is to be softened. */
  inset: 0 auto 0 0;
  width: 84px;
  clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 29px) calc(100% + 1px), -1px calc(100% + 1px));
  pointer-events: none;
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
/* Its item, its name cut short with "…" where the row is narrow. */
.set-item {
  white-space: nowrap;
}
.set-badges {
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
}
/* Its name opens its picker too, and isn't a cell: a quiet pencil says so. */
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
  margin-left: 1px;
  font-size: 0.8em;
  /* A long one on two lines, beside the badges. */
  line-height: 1.05;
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
/* Its item, ability, nature and spread, two to a line, one too long for its half taking a line of its own. */
.set-line {
  display: flex;
  flex-wrap: wrap;
  margin: var(--gap) var(--gap) 0;
}
/* Between its two islands, each on lines of its own. */
.set-line::before {
  content: '';
  order: 1;
  flex: 0 0 100%;
  height: var(--gap);
}
.set-line > :is(.nature, .spread) {
  order: 2;
}
.set .set-line > .slot-btn.cell,
.set .set-line > .set-ability {
  border-width: 0;
}
.set-line > .cell {
  flex: 1 0 auto;
  min-width: 50%;
  max-width: 100%;
}
/* Its spread in two rows rather than a line of its own, beside a nature that leaves it half. */
.set-line > .spread {
  flex: 1 1 50%;
}
/* Tight, for a nature and its effect to fit in their half on a phone. */
.set-line > .slot-btn.nature:not(.placeholder) {
  gap: 0;
  padding-right: 2px;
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
/* Not Mega Evolving, its room kept unseen. */
.mega-ability.unseen {
  visibility: hidden;
}
/* Whatever's edited is a cell of an island, on the panel's color over the slot's: its item and ability, its nature and
   spread, its moves; hairlines between an island's own. Six slots of filled chips were a wall of gray. */
.cell {
  position: relative;
  display: inline-flex;
  align-items: center;
  min-width: 0;
  min-height: 31px;
  margin: 0;
  padding: 0 8px;
  font-size: 0.92em;
  font-weight: normal;
  background: var(--panel);
  border: 0 solid var(--line);
  border-width: 1px 0 0 1px;
}
.cell:is(.slot-btn, .set-ability):hover {
  background: var(--hover);
}
/* Not picked yet: a dashed box in its cell. */
.slot-btn.cell.placeholder {
  padding: 0 10px;
  border: 0 solid var(--line);
  border-width: 1px 0 0 1px;
}
.cell:is(.placeholder:not(.unspent), .set-ability:has(.placeholder))::before {
  content: '';
  position: absolute;
  inset: 3px;
  border: 1px dashed var(--muted);
  pointer-events: none;
}
/* Its ring inside it, as it's joined to others, and over its type's block. */
.slot-btn.cell {
  outline: none;
}
.cell:is(.active, :focus-visible, .set-ability:has(.slot-btn:is(.active, :focus-visible)))::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 1;
  border: 3px solid var(--focus);
  pointer-events: none;
}
.set-ability {
  gap: 8px;
  white-space: nowrap;
}
.set-ability:has(.placeholder) {
  padding: 0 10px;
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
/* All of the cell the button's, its Mega's ability in it included. */
.set:not(.empty) .set-ability > .slot-btn {
  position: static;
  align-self: stretch;
  margin: 0;
  padding: 0;
  font-weight: normal;
  background: none;
  border: 0;
  outline: none;
}
/* Its moves, a cell each, headed by its type on a block of its color cut on the slant. */
.set-moves {
  --icon-scale: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  margin: var(--gap);
  padding: 0;
  list-style: none;
}
/* No lines round an island, only between its moves. */
.set .set-moves > li:nth-child(-n + 2) > .slot-btn.cell {
  border-top-width: 0;
}
.set .set-moves > li:nth-child(odd) > .slot-btn.cell {
  border-left-width: 0;
}
.set-moves > li {
  display: flex;
  min-width: 0;
}
.slot-btn.set-move {
  width: 100%;
  gap: 6px;
}
.slot-btn.set-move:not(.placeholder) {
  padding: 0 5px 0 0;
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
.move-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Its spread, as players write it, in the nature's own type. */
.spread {
  flex-wrap: wrap;
  gap: 0 5px;
  font-variant-numeric: tabular-nums;
}
/* None spent yet: the whole of it the warning. */
.slot-btn.spread.unspent {
  flex-wrap: nowrap;
  padding-inline: 8px 2px;
  white-space: nowrap;
  color: var(--warn);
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
    grid-template-rows: 31px 31px auto;
    grid-template-columns: 98px calc(50% - 98px) minmax(0, 1fr);
    align-items: center;
    justify-items: start;
    padding: var(--gap) var(--gap) 0;
  }
  .set-line::before {
    display: none;
  }
  .set:not(.empty) :is(.set-head, .set-who, .set-line) {
    display: contents;
  }
  .set:not(.empty) .set-top :is(.slot-btn:not(.cell), .set-badges) {
    position: relative;
  }
  .set:not(.empty) .sprite-btn {
    grid-area: 1 / 1 / 3 / 2;
    margin: 0;
  }
  .portrait {
    position: relative;
    inset: auto;
    grid-area: 1 / 1 / 3 / 2;
    align-self: stretch;
    width: 104px;
    margin: calc(-1 * var(--gap)) 0 0 calc(-1 * var(--gap));
    clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 32px) calc(100% + 1px), -1px calc(100% + 1px));
  }
  .set-sprite {
    width: 60px;
    height: 60px;
  }
  /* With no room for its pencil after it, the pencil wraps out of sight. */
  .set-name {
    flex-wrap: wrap;
    grid-area: 1 / 2;
    align-self: end;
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
  .set-line > .cell {
    align-self: stretch;
    justify-self: stretch;
    min-width: 0;
  }
  /* Ending short of the menu, which is the whole slot's: on the card, not on its item's island. */
  .set-line > :is(.set-item, .set-ability) {
    margin-right: 24px;
  }
  .set-line > .slot-btn.set-item {
    grid-area: 1 / 3;
  }
  .set .set-line > .set-ability {
    grid-area: 2 / 3;
    border-top-width: 1px;
  }
  .set-line > .slot-btn.nature {
    grid-area: 3 / 1 / 4 / 3;
    margin-top: var(--gap);
  }
  .set .set-line > .slot-btn.cell.spread {
    grid-area: 3 / 3;
    margin-top: var(--gap);
    border-left-width: 1px;
  }
  .forme-after {
    display: none;
  }
  .forme-by {
    display: inline;
  }
  .set:not(.empty) .slot-menu {
    position: absolute;
    top: 8px;
    right: 4px;
    z-index: 3;
    margin: 0;
  }
  /* Open, over the buttons of the slots under it. */
  .set:not(.empty) .slot-menu:has([aria-expanded='true']) {
    z-index: 4;
  }
}
/* On a phone, a long move's name on two lines rather than cut, and no pencil after a forme, for the two to fit. */
@container (max-width: 340px) {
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
/* Narrow (two to a row on a small window, or pinned): a move a line. */
@container (max-width: 285px) {
  /* Its forme by its types, for its name to keep to a line. */
  .forme-after {
    display: none;
  }
  .forme-by {
    display: inline;
  }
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
  .set-moves {
    grid-template-columns: minmax(0, 1fr);
  }
  .set .set-moves > li > .slot-btn.cell {
    border-left-width: 0;
  }
  .set .set-moves > li:nth-child(2) > .slot-btn.cell {
    border-top-width: 1px;
  }
}
@media (max-width: 875px) {
  .set.empty {
    min-height: 216px;
  }
}
@media (max-width: 645px) {
  .set.empty {
    min-height: 368px;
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
  .cell {
    min-height: 35px;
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
