<script setup lang="ts">
import { computed, shallowRef } from 'vue'
import { Calculator, ChartNoAxesColumn, CircleAlert, EllipsisVertical, Pin, PinOff, Plus, X } from '@lucide/vue'
import { ability, item, move, pokemon, type MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { natureName } from '@/data/natures'
import { POKEMON, splitForme, spriteUrl, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { shortText } from '@/i18n/descriptions'
import { refName } from '@/i18n/refName'
import { cardArt, spriteMiddle } from '@/dev/cardArt'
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

// Dev only, a design that may or may not come: the team builder's slot (`TeamSlot`, the same props and events) as a
// trading card, shown while it's switched on in Settings (`teamCards`).
//
// One slot of a team in the builder, as a trading card: in a frame, the Pokémon on its types' colors (`cardArt`), then its
// name and types on a slanted plate; its ability and item, each after its tag; its moves, two by two, each headed by
// its type's color; and at the foot its nature and stat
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
// While it Mega Evolves, its rays start behind its body: where that is in the art, once its sprite is in.
const rays = shallowRef<Record<string, string>>({})
function onSprite(e: Event) {
  const img = e.target as HTMLImageElement
  const ground = img.closest('.art')
  if (!isMega.value || !ground) return
  const { x, y } = spriteMiddle(img)
  const box = img.getBoundingClientRect()
  const from = ground.getBoundingClientRect()
  rays.value = {
    '--ray-x': `${(box.left - from.left - ground.clientLeft + x * box.width).toFixed(1)}px`,
    '--ray-y': `${(box.top - from.top - ground.clientTop + y * box.height).toFixed(1)}px`,
  }
}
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
    <div class="art" :class="{ active: shown && active === 'pokemon' }" :style="{ '--art': art, ...rays }">
      <button
        type="button"
        class="slot-btn sprite-btn"
        :class="{ active: !shown && active === 'pokemon' }"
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
          @load="onSprite"
        />
        <span v-else-if="shown" class="set-sprite icon-sprite"><PokemonIcon :id="shown" /></span>
        <template v-else><Plus :size="16" aria-hidden="true" />{{ t('builder.pokemon') }}</template>
      </button>
      <template v-if="shown">
        <!-- Its name, the way to the same picker. -->
        <button
          v-tip="clashes?.pokemon"
          type="button"
          class="slot-btn set-name"
          :class="{ clash: clashes?.pokemon }"
          :aria-label="refName(pokemon(shown))"
          @click="emit('field', 'pokemon')"
        >
          {{ named?.species }}
        </button>
        <span v-if="named?.forme" class="forme" aria-hidden="true">{{ named.forme }}</span>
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
        <div class="facts">
          <button
            v-tip="clashes?.ability"
            type="button"
            class="slot-btn fact"
            :class="{ active: active === 'ability' }"
            @click="go('ability')"
          >
            <span class="tag">{{ t('builder.ability') }}</span>
            <span v-if="member.ability" class="value" :class="{ clash: clashes?.ability }">{{
              refName(ability(member.ability))
            }}</span>
            <span v-else class="unset"><Plus :size="12" aria-hidden="true" /></span>
            <span
              v-if="megaAbility && evolved"
              v-tip="shortText(ability(megaAbility)) ?? t('builder.megaAbility')"
              class="mega-ability muted"
              >→ {{ refName(ability(megaAbility)) }}</span
            >
          </button>
          <button
            v-tip="clashes?.item"
            type="button"
            class="slot-btn fact"
            :class="{ active: active === 'item' }"
            @click="go('item')"
          >
            <span class="tag">{{ t('builder.item') }}</span>
            <span v-if="member.item" class="value" :class="{ clash: clashes?.item }">{{
              refName(item(member.item))
            }}</span>
            <span v-else class="unset"><Plus :size="12" aria-hidden="true" /></span>
            <ItemIcon v-if="member.item" :id="member.item" />
          </button>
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
          <span class="tag">{{ t('builder.nature') }}</span>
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
            ><span class="tag">{{ t('builder.points') }}</span
            ><span v-if="spread.length && leftText" v-tip="leftText" class="chip-left" :class="{ over: left < 0 }"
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
  min-height: 241px;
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
/* The art: the types' colors, the Pokémon first, over the card's top. */
.set:not(.empty) .art {
  position: relative;
  height: 60px;
  /* Ink under its name's plate, for its colors not to show at the plate's edges on a screen between whole pixels. */
  background:
    linear-gradient(var(--tag), var(--tag)) 100% 100% / calc(100% - 100px) 20px,
    var(--art);
  /* Not under its border, where it would start over: a line of its last color at its left. */
  background-repeat: no-repeat;
  background-clip: padding-box;
  border: 1px solid var(--ink);
}
.set:not(.empty) .sprite-btn {
  position: absolute;
  inset: 0;
  align-items: flex-end;
  justify-content: flex-start;
  padding: 0 0 1px 5px;
  background: none;
  border: 0;
  z-index: 1;
}
/* The part being picked, round the art, the name on it included. */
.art.active::after {
  content: '';
  position: absolute;
  inset: -1px;
  outline: 3px solid var(--focus);
  pointer-events: none;
}
/* On the gold frame, a ring that isn't gold. */
.mega .art.active::after {
  outline-color: var(--accent);
}
.set-sprite {
  position: relative;
  flex: none;
  width: 70px;
  height: 70px;
  object-fit: contain;
  image-rendering: pixelated;
}
.icon-sprite {
  display: flex;
  align-items: center;
  justify-content: center;
}
.set-badges {
  --icon-scale: 0.92;
  position: absolute;
  right: 5px;
  bottom: 5px;
  z-index: 2;
  display: flex;
  gap: 3px;
  pointer-events: none;
}
/* Its menu, white in ink's shade, to read over any type's color. */
.slot-menu {
  position: absolute;
  top: 3px;
  right: 3px;
  z-index: 3;
}
:root:root .slot-menu :deep(.toggle) {
  color: #ffffff;
  background: none;
}
:root:root .slot-menu :deep(.toggle > svg) {
  filter: drop-shadow(0 0 1px #000000) drop-shadow(0 0 1px #000000);
}
:root:root .slot-menu :deep(.toggle:is(:hover, .open)) {
  background: var(--tag);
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
/* Its name after it, on a plate from there to the art's edge, cut on the slant, its types at its end. */
.set-name {
  position: absolute;
  right: 0;
  bottom: 0;
  left: 70px;
  z-index: 2;
  height: 28px;
  margin: 0;
  padding: 0 0 0 22px;
  font-size: 1.1em;
  line-height: 27px;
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
  /* Past its other edges, for only the slant to be softened: along them, the art's color would show through. */
  clip-path: polygon(15px -2px, calc(100% + 2px) -2px, calc(100% + 2px) calc(100% + 2px), -1px calc(100% + 2px));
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
/* Its forme over its name, on a small plate: with it many names are too long. */
.forme {
  position: absolute;
  bottom: 31px;
  left: 90px;
  z-index: 2;
  padding: 0 12px 0 10px;
  font-size: 0.81em;
  line-height: 18px;
  color: #ffffff;
  white-space: nowrap;
  pointer-events: none;
  background: var(--tag);
  clip-path: polygon(8px 0, 100% 0, calc(100% - 8px) 100%, 0 100%);
}
/* Its ability and item, a line each, all of it the button: a tag slanted as the plate is, then what's picked. */
.facts {
  padding: 4px 0;
  font-size: 0.92em;
}
.fact {
  display: flex;
  flex-wrap: wrap;
  gap: 0 8px;
  width: 100%;
  min-height: 24px;
  margin: 0;
  padding: 0 8px;
  font-weight: normal;
  white-space: nowrap;
  border: 0;
}
.tag {
  flex: none;
  width: 6.4em;
  padding: 0 10px 0 6px;
  font-size: 0.86em;
  line-height: 16px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--muted);
  background: color-mix(in srgb, var(--cell) 65%, var(--panel));
  clip-path: polygon(0 0, 100% 0, calc(100% - 7px) 100%, 0 100%);
}
.fact:hover .tag {
  background: color-mix(in srgb, var(--panel) 35%, var(--hover));
}
.value.clash {
  color: var(--bad);
  text-decoration: underline wavy var(--bad);
  text-underline-offset: 3px;
}
/* A part not picked yet, after its name. */
.unset {
  display: inline-flex;
  padding: 1px 8px;
  color: var(--muted);
  border: 1px dashed var(--muted);
}
/* In lines joined to others, the part being picked is ringed inside, over what's beside it. */
:is(.fact, .set-move, .stat):is(.active, :focus-visible) {
  position: relative;
  z-index: 1;
  outline-offset: -3px;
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
/* Its moves two by two, a hairline between, to the card's edges: each headed by its type on a block of its color, cut on
   the card's slant, its name after it, on two lines where it's long. */
.set-moves {
  display: grid;
  flex: 1;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-auto-rows: 1fr;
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
  min-height: 31px;
  width: 100%;
  gap: 5px;
  margin: 0;
  padding: 0 3px 0 0;
  font-size: 0.89em;
  font-weight: normal;
  border: 0;
}
:root:root:root .set-move :deep(.type-badge) {
  align-self: stretch;
  width: 26px;
  height: auto;
  margin: 3px 0 3px 3px;
  padding-right: 5px;
  border: 0;
  border-radius: 0 !important;
  clip-path: polygon(0 0, 100% 0, calc(100% - 6px) 100%, 0 100%);
}
:root:root:root .set-move :deep(.type-badge .glyph) {
  width: 14px;
  height: 14px;
}
.set-move.placeholder {
  min-height: 23px;
  margin: 4px 6px;
  padding: 0 6px;
  border: 1px dashed var(--muted);
}
.move-name {
  line-height: 1.15;
}
/* The foot, in the frame as the rest is. */
.foot {
  display: flex;
  background: var(--cell);
  border: 1px solid var(--ink);
  border-top: 0;
}
.stat {
  flex-direction: column;
  gap: 3px;
  align-items: flex-start;
  margin: 0;
  padding: 5px 8px 4px;
  font-weight: normal;
}
.stat + .stat {
  flex: 1;
}
.stat.nature {
  flex: none;
  width: 6.4em;
  border-right: 1px solid color-mix(in srgb, var(--text) 25%, transparent);
}
.stat-name {
  display: flex;
  align-items: center;
  align-self: stretch;
}
/* The tags as its ability's and item's, darker, the foot being in their color. */
.stat .tag {
  width: auto;
  font-size: 0.79em;
  background: color-mix(in srgb, var(--panel) 60%, var(--cell));
}
.stat:hover .tag {
  background: color-mix(in srgb, var(--panel) 50%, var(--hover));
}
.stat-value {
  display: flex;
  flex-wrap: wrap;
  gap: 0 4px;
  padding-left: 6px;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.unpicked .stat-value {
  margin-left: 6px;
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
  font-size: 0.81em;
}
.chip-left.over {
  color: var(--bad);
}
/* Narrow, its name and types a little smaller, for the longest to fit. */
@container (max-width: 270px) {
  .set-name {
    padding-left: 18px;
    font-size: 0.92em;
  }
  .set-badges {
    --icon-scale: 0.8;
    bottom: 6px;
    gap: 2px;
  }
}
@media (max-width: 900px) {
  .set.empty {
    min-height: 241px;
  }
}
@media (max-width: 645px) {
  .set.empty {
    min-height: 270px;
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
    min-height: 36px;
  }
  .fact {
    min-height: 32px;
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
<style>
/* Their grid: three upright cards to a row, over each room for the Pokémon's heads. */
.team-panel .sets.cards {
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 14px;
  padding: 18px var(--panel-pad) 14px;
}
@media (max-width: 900px) {
  .team-panel .sets.cards {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 520px) {
  .team-panel .sets.cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
