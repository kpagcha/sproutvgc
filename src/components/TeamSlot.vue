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
import { cardArt } from '@/lib/cardArt'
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

// One slot of a team in the builder, as a trading card: in a frame, the Pokémon on its types' colors (`cardArt`), its
// types at its corner and its name on a slanted plate over its foot; its ability and item, each after its tag; its moves,
// a line each as attacks are (two by two where the card is wide); and at the foot, on the frame, its nature and stat
// points. Every part is a button opening its picker (`field`), a part not picked yet a placeholder saying what goes
// there; the one being picked marked (`active`). Its stat points are the stats with points in them (what's left to spend
// over them), opening their step in the picker, the set's last (`points`), where the stats they give are. An empty slot
// is one dashed box, opening the Pokémon's picker: the rest comes with a Pokémon (its button is the art's, the same
// element once picked, so the focus isn't lost). Holding its Mega Stone, a switch in its menu says whether it's the one
// that Mega Evolves in the team's insights (`evolved`, `mega`); while it is, the card shows the Mega (its name, sprite
// and types, and its ability after the one its sheet registers, what it does on hover), its frame in the yellow of what's
// on, rays behind it. A part that breaks the team's rules (`clashes`: its Pokémon, item, ability or a move, with why) is
// marked, its tooltip saying why. The first step (`hint`: the team has no Pokémon yet), the box glowing in the accent and
// back, in a loop, until its picker opens. A menu at its top right (`OptionsMenu`) opens it in the damage calculator or
// the speed tiers, or clears it; in the team builder (`pinnable`) it also pins it beside the team's insights (`pinned`,
// `pin`), to edit it there as they follow. The team builder's alone: the damage calculator's sides have a set of their
// own (`SolverSet`).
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
const isMega = computed(() => !!props.evolved && !!mega.value)
/** Its name, its forme apart, quieter. */
const named = computed(() => (shown.value ? splitForme(shown.value, refName(pokemon(shown.value))) : null))
/** Its Mega's ability, shown after its sheet's while it Mega Evolves; none when it's the sheet's own, saying nothing
 *  new. */
const megaAbility = computed(() => {
  const id = mega.value ? (POKEMON[mega.value]?.abilities[0] ?? null) : null
  return id === props.member.ability ? null : id
})
const art = computed(() => (shown.value ? cardArt(POKEMON[shown.value]?.types ?? [], isMega.value) : ''))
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
  <li class="set" :class="{ empty: !shown, beckon: hint && !active, mega: isMega }">
    <div class="art" :style="{ '--art': art }">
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
      <template v-if="shown">
        <span class="set-badges"><TypeIcon v-for="ty in POKEMON[shown]?.types ?? []" :key="ty" :type="ty" /></span>
        <!-- What can be done with it, a menu at its top right: pin it, open it in the damage calculator or the speed
           tiers, clear it. -->
        <OptionsMenu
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
      </template>
    </div>
    <template v-if="shown">
      <div class="body">
        <button
          v-tip="clashes?.pokemon"
          type="button"
          class="slot-btn set-name"
          :class="{ active: active === 'pokemon', clash: clashes?.pokemon }"
          :aria-label="refName(pokemon(shown))"
          @click="emit('field', 'pokemon')"
        >
          {{ named?.species }}<span v-if="named?.forme" class="forme">{{ named.forme }}</span>
        </button>
        <div class="facts">
          <span v-if="member.ability" class="tag" aria-hidden="true">{{ t('builder.ability') }}</span>
          <span class="fact" :class="{ unset: !member.ability }">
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
              v-if="megaAbility && evolved"
              v-tip="shortText(ability(megaAbility)) ?? t('builder.megaAbility')"
              class="mega-ability muted"
              >→ {{ refName(ability(megaAbility)) }}</span
            >
          </span>
          <span v-if="member.item" class="tag" aria-hidden="true">{{ t('builder.item') }}</span>
          <span class="fact" :class="{ unset: !member.item }">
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
        </div>
        <ul class="set-moves">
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
      </div>
      <!-- Its nature and stat points, at the foot as a card's weakness and retreat are: what each is, then what's set. What's
           left to spend, or over, is an alert's icon and how many. -->
      <div class="foot">
        <button
          v-tip="member.nature ? natureTip(member.nature) : undefined"
          type="button"
          class="slot-btn stat nature"
          :class="{ active: active === 'nature', unpicked: !member.nature }"
          @click="go('nature')"
        >
          <span class="stat-name">{{ t('builder.nature') }}</span>
          <span class="stat-value"
            ><template v-if="member.nature">{{ natureName(member.nature) }}</template
            ><Plus v-else :size="12" aria-hidden="true"
          /></span>
        </button>
        <button
          type="button"
          class="slot-btn stat spread"
          :class="{ active: active === 'points', unpicked: !spread.length }"
          :aria-label="`${t('builder.editPoints')}: ${chipText}`"
          @click="go('points')"
        >
          <span class="stat-name" aria-hidden="true"
            >{{ t('builder.points')
            }}<span v-if="spread.length && leftText" v-tip="leftText" class="chip-left" :class="{ over: left < 0 }"
              ><CircleAlert :size="12" />{{ Math.abs(left) }}</span
            ></span
          >
          <span class="stat-value" aria-hidden="true"
            ><Plus v-if="!spread.length" :size="12" /><span v-for="(c, i) in spread" :key="c.stat" class="spent"
              >{{ c.points }} {{ t(`stat.${c.stat}`) }}<span v-if="i < spread.length - 1" class="muted"> /</span></span
            ></span
          >
        </button>
      </div>
    </template>
  </li>
</template>

<style scoped>
/* A trading card: a frame in ink round it, the art and what's written in it, its foot on the frame. */
.set {
  --frame: var(--cell);
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 5px;
  background: var(--frame);
  border: 1px solid var(--ink);
  box-shadow: var(--hard-sm);
}
/* The one that Mega Evolves: its frame in the yellow of what's on. */
.set.mega {
  --frame: var(--sel);
}
/* Its type badges flat, no shadow, not lifting as what they're in is hovered. */
:root:root .set :deep(:is(.type-badge, .category-badge)),
:root:root .set :deep(:is(a, button):hover :is(.type-badge, .category-badge)) {
  box-shadow: none;
  transform: none;
}
/* Empty: one dashed box, the whole of it the button. As tall as the slots beside it, and in a row of empty ones as a slot
   just picked, so the rows under don't move; one to a row, short. */
.set.empty {
  min-height: 354px;
  padding: 0;
  background: none;
  border-color: var(--muted);
  border-style: dashed;
  box-shadow: none;
}
.empty .art {
  display: flex;
  flex: 1;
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
/* The art: the types' pixels, a faint print of dots over them, the Pokémon at its sprite's own size on a shadow. */
.set:not(.empty) .art {
  position: relative;
  height: 102px;
  background: var(--art) center / cover;
  border: 1px solid var(--ink);
  image-rendering: pixelated;
}
.set:not(.empty) .art::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(circle, #ffffff 1px, transparent 1.2px) 0 0 / 8px 8px;
  opacity: 0.06;
  pointer-events: none;
}
.set:not(.empty) .sprite-btn {
  position: absolute;
  inset: 0;
  align-items: flex-end;
  justify-content: center;
  overflow: hidden;
  background: none;
  border: 0;
}
/* The light over a foil, once, as it's pointed at. */
.set:not(.empty) .sprite-btn::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(105deg, transparent 40%, rgb(255 255 255 / 0.38) 48% 52%, transparent 60%);
  transform: translateX(-70%);
  opacity: 0;
}
.set:not(.empty) .sprite-btn:hover::after {
  animation: foil 0.7s ease-out;
}
@keyframes foil {
  from {
    transform: translateX(-70%);
    opacity: 1;
  }
  to {
    transform: translateX(70%);
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .set:not(.empty) .sprite-btn:hover::after {
    animation: none;
  }
}
.set-sprite {
  position: relative;
  flex: none;
  width: 96px;
  height: 96px;
  margin-bottom: 4px;
  object-fit: contain;
  image-rendering: pixelated;
}
.icon-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
}
.set-badges {
  --icon-scale: 1;
  position: absolute;
  top: 6px;
  left: 6px;
  display: flex;
  gap: 4px;
  pointer-events: none;
}
/* Its menu, on ink, to read over any type's color. */
.slot-menu {
  position: absolute;
  top: 6px;
  right: 6px;
  z-index: 3;
}
:root:root .slot-menu :deep(.toggle) {
  color: #ffffff;
  background: var(--tag);
}
:root:root .slot-menu :deep(.toggle:is(:hover, .open)) {
  background: #3a3a3a;
}
.body {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  background: var(--panel);
  border: 1px solid var(--ink);
  border-top: 0;
}
/* Its name, on a slanted plate over the art's foot. */
.set-name {
  position: relative;
  z-index: 1;
  align-self: flex-start;
  align-items: baseline;
  gap: 6px;
  max-width: 94%;
  height: 30px;
  margin: -17px 0 0 -1px;
  padding: 0 24px 0 10px;
  font-size: 1.2em;
  line-height: 29px;
  color: #ffffff;
  white-space: nowrap;
  background: none;
  border: 0;
}
.set-name::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  background: var(--tag);
  clip-path: polygon(0 0, 100% 0, calc(100% - 15px) 100%, 0 100%);
}
.set-name:hover {
  background: none;
}
.set-name:hover::before {
  background: #3a3a3a;
}
.slot-btn.set-name.clash {
  color: #f0958a;
  text-decoration-color: #f0958a;
}
.forme {
  font-size: 0.72em;
  font-weight: normal;
}
/* Its ability and item, each after a tag slanted as the plate is. */
.facts {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 3px 10px;
  padding: 5px 8px;
  font-size: 0.92em;
}
.facts .slot-btn {
  min-height: 24px;
  font-weight: normal;
}
.facts .slot-btn.placeholder {
  min-height: 20px;
  margin-block: 2px;
  line-height: 18px;
  padding-block: 0;
}
.tag {
  padding: 0 12px 0 7px;
  font-size: 0.86em;
  font-weight: bold;
  line-height: 17px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  background: var(--cell);
  clip-path: polygon(0 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
}
.fact {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  min-width: 0;
  white-space: nowrap;
}
.fact.unset {
  grid-column: 1 / -1;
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
.mega-ability {
  overflow: hidden;
  font-size: 0.92em;
  text-overflow: ellipsis;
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
/* Its moves, a hairline between, to the card's edges. */
.set-moves {
  --icon-scale: 1;
  display: grid;
  flex: 1;
  gap: 1px;
  margin: 0;
  padding: 1px 0 0;
  list-style: none;
  background: var(--line);
}
.set-moves > li {
  display: flex;
  background: var(--panel);
}
.set-move {
  min-height: 29px;
  width: 100%;
  gap: 8px;
  margin: 0;
  padding: 3px 8px;
  font-size: 0.96em;
  font-weight: normal;
}
.set-move.placeholder {
  min-height: 23px;
  margin: 4px 8px;
}
.move-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
/* The foot, on the frame. */
.foot {
  display: flex;
  margin: 3px 0 -2px;
}
.mega .foot {
  --text: var(--sel-text);
  --muted: #5a4708;
  --hover: var(--sel-hover);
  --warn: #7a3a00;
  --bad: #9c1f18;
}
.stat {
  flex-direction: column;
  gap: 1px;
  align-items: flex-start;
  margin: 0;
  padding: 3px 8px;
  font-weight: normal;
}
.stat + .stat {
  flex: 1;
}
.stat.nature {
  border-right: 1px solid color-mix(in srgb, var(--text) 25%, transparent);
}
.stat-name {
  display: flex;
  gap: 8px;
  align-items: center;
  align-self: stretch;
  font-size: 0.81em;
  line-height: 1.3;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
}
.stat-value {
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.unpicked .stat-value {
  padding: 1px 8px;
  color: var(--muted);
  border: 1px dashed var(--muted);
}
.spent {
  white-space: nowrap;
}
/* Points left to spend, or over: an alert's icon and how many, in the warm warning (red, over). */
.chip-left {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  margin-left: auto;
  font-weight: bold;
  color: var(--warn);
  font-variant-numeric: tabular-nums;
}
.chip-left.over {
  color: var(--bad);
}
/* Wider, its moves two by two; a long one's name on two lines rather than cut. */
@container (min-width: 285px) {
  .set-moves {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .set-move {
    gap: 5px;
    padding-inline: 6px 4px;
    font-size: 0.92em;
  }
  .move-name {
    line-height: 1.15;
    white-space: normal;
  }
}
/* Two to a row, their moves two by two; then narrower, a line each again. */
@media (max-width: 900px) {
  .set.empty {
    min-height: 300px;
  }
}
@media (max-width: 645px) {
  .set.empty {
    min-height: 380px;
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
  .set:not(.empty) .art {
    height: 104px;
  }
  .set-move {
    min-height: 36px;
  }
  .facts .slot-btn {
    min-height: 30px;
  }
  .facts .slot-btn.placeholder {
    min-height: 26px;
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
