<script setup lang="ts">
import { computed } from 'vue'
import { Calculator, ChartNoAxesColumn, CircleAlert, EllipsisVertical, Pin, PinOff, Plus, X } from '@lucide/vue'
import { ability, item, move, pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { natureName } from '@/data/natures'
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
import ItemIcon from '@/components/ItemIcon.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'
import { natureTip } from '@/components/natureTip'

// Dev only: the live site's layout (`TeamSlotProd`) with a corner in the types' colors behind the Pokémon (`src/dev/teamSlots.ts`).
//
// One slot of a team in the builder, laid out as a tournament team's set (`TeamSets`): its sprite, name and types in a band with its
// item, then its ability, its four moves two by two, and its nature and spread at the foot. Each kind of part has a form
// of its own, for them to be told apart at a glance: names in blue, an item's with its icon, a move a box. Every part is a
// button opening its picker (`field`), a part not picked yet a placeholder saying what goes there; the one being picked
// marked (`active`). Its spread is the stats with points in them (what's left to spend after), a button opening their
// step in the picker, the set's last (`points`), where the stats they give are. An empty slot is one dashed box, opening
// the Pokémon's picker: the rest comes with a Pokémon (its button is the sprite's, the same element once picked, so the
// focus isn't lost). Holding its Mega Stone, a switch in its menu says whether it's the one that Mega Evolves in the
// team's insights (`evolved`, `mega`); while it is, the card shows the Mega (its name, sprite and types, and its ability
// after the one its sheet registers, what it does on hover). A part that breaks the team's rules (`clashes`: its Pokémon,
// item, ability or a move, with why) is marked, its tooltip saying why. The first step (`hint`: the team has no Pokémon
// yet), the box glowing in the accent and back, in a loop, until its picker opens. A menu at its top right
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
/** Its name, its forme apart, quieter in brackets after it, for the two to fit on a line. */
const named = computed(() => (shown.value ? splitForme(shown.value, refName(pokemon(shown.value))) : null))
/** Its Mega's ability, shown after its sheet's while it Mega Evolves, its room kept while it doesn't (so the switch
 *  doesn't wrap the line and move the card); none when it's the sheet's own, saying nothing new. */
const megaAbility = computed(() => {
  const id = mega.value ? (POKEMON[mega.value]?.abilities[0] ?? null) : null
  return id === props.member.ability ? null : id
})
/** Its types' colors, behind it. */
const ground = computed(() => (shown.value ? typeBands(POKEMON[shown.value]?.types ?? [], 34, 50) : ''))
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
            >{{ named?.species }}<span v-if="named?.forme" class="forme"> ({{ named.forme }})</span></span
          >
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
    <div v-if="shown" class="set-facts">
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
    <!-- Its nature and, beside it, its spread, a button opening its stat points' step in the picker, where the stats they give are; while any are left
         to spend (or over), an alert's icon and how many. -->
    <div v-if="shown" class="set-foot">
      <button
        v-tip="member.nature ? natureTip(member.nature) : undefined"
        type="button"
        class="slot-btn nature"
        :class="{ active: active === 'nature', placeholder: !member.nature }"
        @click="go('nature')"
      >
        {{ member.nature ? natureName(member.nature) : t('builder.nature') }}
      </button>
      <button
        type="button"
        class="slot-btn spread"
        :class="{ active: active === 'points', unspent: !spread.length }"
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
  </li>
</template>

<style scoped>
/* As a tournament team's set (`TeamSets`), every part a button, lying on the page's own color: a thin ink outline,
   hairlines between its parts. */
.set {
  container-type: inline-size;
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
.set-head {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 2px 6px;
  background: var(--panel-alt);
  border-bottom: 1px solid var(--line);
}
/* Empty: one dashed box, the whole of it the button, as tall as the slots beside it; one to a row, short. */
.set.empty {
  align-self: stretch;
  min-height: 200px;
  background: none;
  border: 1px dashed var(--muted);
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
}
.empty .sprite-btn:hover {
  color: var(--text);
}
/* A name to change is blue, as nothing else in a slot is: what tells it from what's only read. Filled under the
   pointer a little past its text, the room taken back by its margin. */
.slot-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: 0 -5px;
  padding: 1px 4px;
  font: inherit;
  font-weight: bold;
  color: var(--link);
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
.set:not(.empty) .sprite-btn:hover {
  background: none;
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
  gap: 2px;
  min-width: 0;
}
.set-name {
  align-self: flex-start;
  font-size: 1.05em;
  white-space: nowrap;
}
.forme {
  font-size: 0.82em;
  font-weight: normal;
}
.set-types {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  min-height: 26px;
  /* Under the menu at the head's top right, its item's name taking that room too. */
  margin-right: -28px;
}
/* Its item, its name cut short with "…" where the row is narrow. */
.set-item {
  flex: 0 1 auto;
  margin: 0;
  font-size: 0.92em;
  white-space: nowrap;
}
.set-item.placeholder {
  margin-left: 4px;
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
  padding: 6px 10px 2px;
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
/* Not Mega Evolving, its room kept unseen, at the line's end. */
.mega-ability.unseen {
  order: 1;
  visibility: hidden;
}
/* Its moves, a box each. */
.set-moves {
  --icon-scale: 1;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 4px;
  margin: 0;
  padding: 4px 6px 8px;
  list-style: none;
}
.set-moves > li {
  display: flex;
  min-width: 0;
}
.slot-btn.set-move {
  width: 100%;
  min-height: 28px;
  margin: 0;
  gap: 3px;
  padding: 2px 0 2px 2px;
  font-size: 0.86em;
  font-weight: normal;
  color: var(--text);
  background: var(--panel-alt);
  border: 1px solid var(--line);
}
.slot-btn.set-move:hover {
  background: var(--hover);
}
.slot-btn.set-move.placeholder {
  padding-left: 8px;
  color: var(--muted);
  background: none;
  border: 1px dashed var(--muted);
}
.slot-btn.set-move.clash {
  color: var(--bad);
}
.move-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* Its nature and its spread at the foot, on a line: the spread as players write it, in a box as the moves are. */
.set-foot {
  display: flex;
  gap: 9px;
  align-items: center;
  margin-top: auto;
  padding: 6px;
  border-top: 1px solid var(--line);
}
.set-foot > .nature {
  flex: none;
  margin: 0;
  padding: 1px 0 1px 4px;
}
.set-foot > .nature.placeholder {
  padding: 1px 6px;
}
.slot-btn.spread {
  flex: 1;
  flex-wrap: wrap;
  gap: 0 4px;
  min-height: 28px;
  margin: 0;
  padding: 2px 6px;
  font-size: 0.86em;
  font-weight: normal;
  color: var(--text);
  background: var(--panel-alt);
  border: 1px solid var(--line);
  font-variant-numeric: tabular-nums;
}
.slot-btn.spread:hover {
  background: var(--hover);
}
.slot-btn.spread.unspent {
  background: none;
  border: 1px dashed var(--warn);
  color: var(--warn);
}
.spent {
  white-space: nowrap;
}
/* Points left to spend, or over: an alert's icon and how many, in the warm warning (red, over). */
.chip-left {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: 5px;
  font-weight: bold;
  color: var(--warn);
}
.chip-left.over {
  color: var(--bad);
}
/* One to a row, short. */
@media (max-width: 520px) {
  .set.empty {
    min-height: 54px;
  }
}
/* Narrow, a long item's name on a line of its own, a long move's on two, rather than cut. */
@container (max-width: 325px) {
  .set-types:has(.item-name) {
    flex-wrap: wrap;
  }
}
@container (max-width: 310px) {
  .move-name {
    line-height: 1.1;
    white-space: normal;
  }
}
/* On phones, room for a finger. */
@media (max-width: 720px) {
  .slot-btn.set-move {
    min-height: 34px;
  }
  .set:not(.empty) .slot-btn:not(.set-move, .sprite-btn) {
    min-height: 30px;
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
/* The corner behind it, cut on the slant. */
.portrait {
  position: absolute;
  inset: 0 auto 0 0;
  width: 66px;
  clip-path: polygon(-1px -1px, 100% -1px, calc(100% - 22px) calc(100% + 1px), -1px calc(100% + 1px));
  pointer-events: none;
}
.set:not(.empty) .sprite-btn {
  position: relative;
  margin: 0 8px 0 -6px;
}
</style>
