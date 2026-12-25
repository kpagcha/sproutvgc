<script setup lang="ts">
import { computed } from 'vue'
import { ChevronDown, ChevronsDown, ChevronsUp, CircleAlert, Pencil } from '@lucide/vue'
import { ability, item, pokemon, type PokemonId } from '@/data/dex'
import { natureName } from '@/data/natures'
import { itemBound, POKEMON, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Fighter, PooledView } from '@/lib/damage'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import { natureEffectOn } from '@/data/natures'
import { MAX_POINTS, statValue } from '@/lib/stats'
import { pointsLeft, stoneMega, type Field } from '@/lib/team'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'
import EffectTag from '@/components/EffectTag'

// A damage calculator's side's set (the damage tab's, the Meta tab's, the solver's and its partners'), in the speed
// pages' panel's style (`SpeedEditor`): a part each, its item, its ability, its nature and its stat points, each headed
// in small capitals, each a field drawn as the weather and terrain bar's cells, a tap opening its step in the picker
// (`field`). On the solver (`work`), a switch at the end of the heading of what can be worked out (its item but where
// it can't be another, its nature, its points), Known or Work out, its field then a dashed placeholder. Its Pokémon on
// its band's readout, over it; with none there (`mon`: a partner, a phone), a field of its own first.
const props = defineProps<{
  /** The damage tab's: each part one cell with a pencil rather than an arrow, whether it Mega Evolves by its Pokémon: on its
   * plate, or here on its field (`mon`). */
  card?: boolean
  fighter: Fighter
  /** The Pokémon it battles as (its Mega while it Mega Evolves). */
  battler: PokemonId
  /** The solver's: what of it is worked out, each switched from its part's heading. Unsaid, nothing, and no switches. */
  work?: OpponentUnknowns
  /** Its item as set, never worked out: no usage data to guess it from. */
  itemKnown?: boolean
  /** Its Pokémon a field of its own, first: where no readout over it shows it. */
  mon?: boolean
  /** Its Pokémon's field alone, its set's parts shown elsewhere (the damage tab's on phones, over its set folding). */
  monOnly?: boolean
  /** The part being picked, outlined. */
  active: Field | null
  /** At its average build, its points and stats, and what of it is averaged. */
  pooled?: PooledView
}>()
const emit = defineEmits<{ field: [f: Field]; work: [w: OpponentUnknowns]; mega: [] }>()

const NOTHING: OpponentUnknowns = { nature: false, item: false, points: false }
/** What of it is worked out: nothing but on the solver. */
const w = computed(() => props.work ?? NOTHING)
const m = computed(() => props.fighter.member)
const mega = computed(() => stoneMega(m.value))
/** Its item can't be another (a Mega's stone, Ogerpon's mask): never worked out. */
const itemFixed = computed(() => !!mega.value || (!!m.value.pokemon && itemBound(m.value.pokemon)))
/** Its stat points averaged, and its nature. */
const avgPoints = computed(() => !!props.pooled?.lockPoints)
const avgNature = computed(() => !!props.pooled?.mult)
/** How many stat points are left to spend, or over, said in full, as the team builder's slot does; none when all are
 * spent, at every set or while they're worked out. */
const left = computed(() => pointsLeft(m.value))
const leftText = computed(() => {
  const n = left.value
  if (!n || avgPoints.value || w.value.points) return ''
  if (n > 0) return n === 1 ? t('builder.pointToSpend') : t('builder.pointsToSpend', { n })
  return n === -1 ? t('builder.pointOver') : t('builder.pointsOver', { n: -n })
})
/** What says a part opens its picker: an arrow, or on the damage tab a pencil, as it opens a drawer, not a list. */
const Way = computed(() => (props.card ? Pencil : ChevronDown))
const waySize = computed(() => (props.card ? 12 : 16))
/** A part known or worked out, from its heading's switch. */
const setWork = (part: keyof OpponentUnknowns, on: boolean) =>
  w.value[part] !== on && emit('work', { ...w.value, [part]: on })

/** What its nature does: the stat it raises and the one it lowers, if any. */
const natureEffects = computed(() => {
  const n = m.value.nature
  if (!n || avgNature.value) return []
  return STATS.flatMap((stat) => {
    const e = natureEffectOn(n, stat)
    return e === 'neutral' ? [] : [{ stat, effect: e }]
  }).sort((x) => (x.effect === 'up' ? -1 : 1))
})
/** Each stat as the compact row shows it: its shorthand over the stat it gives (at its average build, the averaged
 * one). */
const cells = computed(() =>
  STATS.map((stat, i) => {
    const effect = m.value.nature && !avgNature.value ? natureEffectOn(m.value.nature, stat) : 'neutral'
    const base = POKEMON[props.battler]!.stats[i]!
    const p = props.pooled
    const points = p ? Math.round(p.points[i]!) : m.value.points[i]!
    return { stat, effect, points, value: p ? p.stats[i]! : statValue(base, points, effect, i === 0) }
  }),
)
</script>

<template>
  <div class="set" :class="{ 'with-mon': mon, 'mon-only': monOnly }">
    <!-- Its Pokémon, where no readout over it shows it: its icon, name and types, a tap opening its picker. -->
    <div v-if="mon" class="part mon-part" :class="{ 'has-mega': card && mega }">
      <span class="part-head"
        ><span class="part-label">{{ t('builder.pokemon') }}</span></span
      >
      <button
        type="button"
        class="field"
        :class="{ active: active === 'pokemon', 'no-lift': card }"
        @click="emit('field', 'pokemon')"
      >
        <PokemonIcon :id="battler" class="mon-icon" />{{ refName(pokemon(battler)) }}
        <span class="mon-types soft-badges"
          ><TypeIcon v-for="ty in POKEMON[battler]?.types ?? []" :key="ty" :type="ty"
        /></span>
        <component :is="Way" :size="waySize" class="drop" aria-hidden="true" />
      </button>
      <button
        v-if="card && mega"
        type="button"
        role="switch"
        class="mega-chip no-lift"
        :class="{ on: fighter.mega }"
        :aria-checked="!!fighter.mega"
        @click="emit('mega')"
      >
        {{ t('builder.mega') }}
      </button>
    </div>
    <!-- Its item: what it holds, or none; worked out, dashed. -->
    <div v-if="!monOnly" class="part item-part">
      <span class="part-head">
        <span class="part-label">{{ t('builder.item') }}</span>
        <span v-if="work && !itemFixed && !itemKnown" class="know" role="group" :aria-label="t('builder.item')">
          <button type="button" :class="{ on: !w.item }" :aria-pressed="!w.item" @click="setWork('item', false)">
            {{ t('calc.set.known') }}
          </button>
          <button type="button" :class="{ on: w.item }" :aria-pressed="w.item" @click="setWork('item', true)">
            <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
          </button>
        </span>
      </span>
      <Transition name="swap" mode="out-in">
        <button
          :key="String(w.item && !itemFixed)"
          type="button"
          class="field"
          :class="{ worked: w.item && !itemFixed, active: active === 'item' }"
          @click="emit('field', 'item')"
        >
          <template v-if="w.item && !itemFixed"
            ><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedFromHits') }}</template
          >
          <template v-else-if="m.item"><ItemIcon :id="m.item" />{{ refName(item(m.item)) }}</template>
          <span v-else class="muted">{{ t('builder.noItem') }}</span>
          <component :is="Way" v-if="!w.item || itemFixed" :size="waySize" class="drop" aria-hidden="true" />
        </button>
      </Transition>
    </div>
    <!-- Its ability: never worked out. -->
    <div v-if="!monOnly" class="part ability-part">
      <span class="part-head"
        ><span class="part-label">{{ t('builder.ability') }}</span></span
      >
      <button type="button" class="field" :class="{ active: active === 'ability' }" @click="emit('field', 'ability')">
        <template v-if="m.ability">{{ refName(ability(m.ability)) }}</template>
        <span v-else class="muted">{{ t('builder.ability') }}</span>
        <component :is="Way" :size="waySize" class="drop" aria-hidden="true" />
      </button>
    </div>
    <!-- Its nature: worked out, dashed; at every set, crossed out (not what it battles with). -->
    <div v-if="!monOnly" class="part nature-part">
      <span class="part-head">
        <span class="part-label">{{ t('builder.nature') }}</span>
        <span v-if="work" class="know" role="group" :aria-label="t('builder.nature')">
          <button type="button" :class="{ on: !w.nature }" :aria-pressed="!w.nature" @click="setWork('nature', false)">
            {{ t('calc.set.known') }}
          </button>
          <button type="button" :class="{ on: w.nature }" :aria-pressed="w.nature" @click="setWork('nature', true)">
            <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
          </button>
        </span>
      </span>
      <Transition name="swap" mode="out-in">
        <button
          :key="String(w.nature)"
          type="button"
          class="field"
          :class="{ worked: w.nature, active: active === 'nature' }"
          @click="emit('field', 'nature')"
        >
          <template v-if="w.nature"
            ><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedFromHits') }}</template
          >
          <template v-else-if="avgNature">{{ t('calc.sets.natureAverage') }}</template>
          <template v-else-if="m.nature"
            ><span>{{ natureName(m.nature) }}</span
            ><span v-for="e in natureEffects" :key="e.stat" class="nature-eff"
              ><EffectTag :effect="e.effect" :stat="e.stat" /></span
          ></template>
          <span v-else class="muted">{{ t('builder.nature') }}</span>
          <component :is="Way" v-if="!w.nature" :size="waySize" class="drop" aria-hidden="true" />
        </button>
      </Transition>
    </div>
    <!-- Its stat points, down the right: a row per stat, its name, a thin bar of its points (none to all, its nature's
         effect in its color), its points and the stat they give, the editor's bars in short; the whole a tap opening
         their step. Worked out, dashed. Holding its Mega Stone, whether it Mega Evolves under them. -->
    <div v-if="!monOnly" class="part points">
      <span class="part-head">
        <span class="part-label">{{
          avgPoints && !w.points ? t('calc.sets.pointsAveraged') : t('builder.points')
        }}</span>
        <span v-if="leftText" class="left" :class="{ over: left < 0 }"
          ><CircleAlert :size="14" aria-hidden="true" />{{ leftText }}</span
        >
        <span v-if="work" class="know" role="group" :aria-label="t('builder.points')">
          <button type="button" :class="{ on: !w.points }" :aria-pressed="!w.points" @click="setWork('points', false)">
            {{ t('calc.set.known') }}
          </button>
          <button type="button" :class="{ on: w.points }" :aria-pressed="w.points" @click="setWork('points', true)">
            <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
          </button>
        </span>
      </span>
      <Transition name="swap" mode="out-in">
        <button
          :key="String(w.points)"
          type="button"
          class="field points-field"
          :class="{ worked: w.points, active: active === 'points', derived: avgPoints && !w.points }"
          :aria-label="t('builder.editPoints')"
          @click="emit('field', 'points')"
        >
          <template v-if="w.points"
            ><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedFromHits') }}</template
          >
          <span v-else class="prows">
            <span
              v-for="(c, i) in cells"
              :key="c.stat"
              class="prow"
              :class="c.effect"
              :style="{ '--r': (i % 3) + 1, '--c': i < 3 ? 0 : 4, '--r1': i + 1 }"
            >
              <span class="plabel">{{ t(`stat.${c.stat}`) }}</span>
              <span class="pbar"><span class="pfill" :style="{ width: `${(c.points / MAX_POINTS) * 100}%` }" /></span>
              <span class="ppts" :class="{ none: !c.points }">{{ c.points }}</span>
              <span class="ptotal"
                ><component
                  :is="c.effect === 'up' ? ChevronsUp : ChevronsDown"
                  v-if="c.effect !== 'neutral'"
                  :size="12"
                  :stroke-width="2.5"
                  class="peff"
                />{{ c.value }}</span
              >
            </span>
            <Pencil :size="card ? 12 : 14" class="edit" aria-hidden="true" />
          </span>
        </button>
      </Transition>
      <button
        v-if="mega && !card"
        type="button"
        role="switch"
        class="field mega"
        :class="{ on: fighter.mega }"
        :aria-checked="!!fighter.mega"
        @click="emit('mega')"
      >
        {{ t('builder.mega') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
/* Its parts on a grid: its item and ability side by side, its nature, then its points across; one column narrow. No
   rules between them, room instead, each headed in small capitals. */
.set {
  container: set / inline-size;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  grid-template-areas: 'item ability' 'nature nature' 'points points';
  align-items: start;
  gap: 16px 20px;
}
.set.with-mon {
  grid-template-areas: 'mon mon' 'item ability' 'nature nature' 'points points';
}
.mon-part {
  grid-area: mon;
}
.mon-icon {
  margin-block: -6px;
}
/* Its Pokémon's field set apart a little from the set's under it, as what the rest hangs on: a notch taller and larger,
   on the panel's own color with a small hard shadow, a touch more room under it. */
.mon-part {
  margin-bottom: 4px;
}
.mon-part > .field {
  min-height: 40px;
  padding-inline: 10px 12px;
  font-size: 1.0625em;
  background: var(--panel);
  box-shadow: var(--hard-sm);
}
.mon-part > .field:hover {
  background: var(--hover);
}
.mon-types {
  display: inline-flex;
  gap: 4px;
  margin-left: 4px;
}
.item-part {
  grid-area: item;
}
.ability-part {
  grid-area: ability;
}
.nature-part {
  grid-area: nature;
}
.part {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.part.points {
  grid-area: points;
}
/* Narrow (phones), each part on a row of its own. */
@media (max-width: 899px) {
  .set {
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'item' 'ability' 'nature' 'points';
  }
  .set.with-mon {
    grid-template-areas: 'mon' 'item' 'ability' 'nature' 'points';
  }
}
/* Narrow (phones), its two groups of three still side by side, tightened: less room between columns, a smaller total. */
@container set (max-width: 360px) {
  .prows {
    column-gap: 4px;
    font-size: 0.8125em;
  }
  .ptotal {
    min-width: 2.6em;
  }
  .prow:nth-child(n + 4) > .plabel {
    margin-left: 10px;
  }
}
@container set (max-width: 240px) {
  /* Too narrow even so: its stats one under another. */
  .prows {
    grid-template-columns: auto minmax(0, 1fr) 2ch auto;
  }
  .prow > * {
    --r: var(--r1);
    --c: 0;
  }
  .prow:nth-child(n) > .plabel {
    margin-left: 0;
  }
}
/* What its nature raises and lowers, after its name, quiet. */
.nature-eff {
  margin-left: 6px;
  color: var(--muted);
  font-size: 0.875em;
  font-weight: normal;
}
.part-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 8px;
  min-height: 22px;
}
/* Stat points left to spend (or over), after the heading's name, in full: the switch kept at the end. */
.left {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-right: auto;
  color: var(--warn);
  font-size: 0.8125em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.left.over {
  color: var(--bad);
}
.part-label {
  color: var(--muted);
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* Known or worked out, a switch at its heading's end, as the calc's weather and terrain bar (`CalcConditions`' `.choice`), a notch smaller so it sits under its heading
   rather than matching the fields: joined cells, a 2px ink border each, the borders overlapping; the one picked in the
   selection's color, the other plain, its words muted. */
.know {
  display: inline-flex;
  padding-left: 2px;
}
.know > button {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  margin-left: -2px;
  padding: 0 7px;
  color: var(--muted);
  font: inherit;
  /* Its own line, no taller than the room inside its borders, so its words sit in the middle. */
  line-height: 1;
  font-size: 0.8125em;
  background: none;
  border: 2px solid var(--ink);
  cursor: pointer;
}
.know > button:hover:not(.on) {
  color: var(--text);
  background: var(--hover);
}
.know > button.on {
  color: var(--text);
  background: var(--sel);
  cursor: default;
}
.know > button:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.q {
  font-weight: bold;
}
/* A field: it opens a picker, so it's drawn as a form's field, flat: a quiet outline, no fill, in the text's color
   on hover, item, ability and nature with a drop-down's chevron at their end; worked out, dashed; being picked, in the
   accent. No hard shadow: eight of them on a panel were too loud. */
.field {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  min-height: 30px;
  padding: 2px 10px;
  color: var(--text);
  font: inherit;
  font-size: 0.9375em;
  font-weight: bold;
  text-align: left;
  /* As the calc's weather and terrain bar's cells: a 2px ink border on the alternate panel. */
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  cursor: pointer;
}
.field:hover {
  background: var(--hover);
}
/* A drop-down's chevron at its end, always: it opens a list. */
.drop {
  flex: none;
  margin-left: auto;
  color: var(--muted);
}
/* Worked out: a quiet placeholder, dashed, its words muted; in the middle, the points' too. */
.field.worked {
  color: var(--muted);
  font-weight: normal;
  background: transparent;
  border: 1px dashed color-mix(in srgb, var(--text) 40%, transparent);
}
/* Its border a pixel thinner than a field's, made up in its padding, so switching moves nothing. */
.field.worked,
.points-field.worked {
  align-items: center;
  padding: 3px 11px;
}
/* Known and worked out, one giving way to the other: a quick fade out, then in, rising a little, rather than a snap
   from a bold value in a solid border to muted words in a dashed one. */
.swap-leave-active {
  transition: opacity 0.08s ease-in;
}
.swap-enter-active {
  transition:
    opacity 0.16s ease-out,
    transform 0.16s ease-out;
}
.swap-enter-from,
.swap-leave-to {
  opacity: 0;
}
.swap-enter-from {
  transform: translateY(2px);
}
@media (prefers-reduced-motion: reduce) {
  .swap-enter-active,
  .swap-leave-active {
    transition: none;
  }
}
.field.active {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.field:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
/* Its points: a row per stat, its name, a thin bar, its points and its total, lined up down the rows. */
.points-field {
  align-items: stretch;
  padding: 6px 10px;
}
.prows {
  position: relative;
  display: grid;
  /* Its stats in two groups of three, side by side: a label, a bar, points and a total each. */
  grid-template-columns: repeat(2, auto minmax(0, 1fr) 2ch auto);
  align-items: center;
  gap: 3px 8px;
  width: 100%;
  font-size: 0.875em;
  /* Plain, the totals alone bold, as before. */
  font-weight: normal;
  font-variant-numeric: tabular-nums;
}
.prow {
  display: contents;
}
/* Each in its group's row and columns. */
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
  margin-left: 14px;
}
/* The bar: a faint track, none to all of the points, filled in the text's color, softened; no colors (what has points
   reads by its dimness and the totals' weight, the nature by its chevron). */
.pbar {
  position: relative;
  height: 6px;
  background: color-mix(in srgb, var(--border) 40%, transparent);
}
.pfill {
  position: absolute;
  inset: 0 auto 0 0;
  background: color-mix(in srgb, var(--text) 55%, transparent);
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
  gap: 2px;
  min-width: 3.4em;
  font-weight: bold;
}
.peff {
  flex: none;
}
/* The way to change it said only where there's no hover to show it: a pencil at the field's end. */
.edit {
  display: none;
  flex: none;
  margin-left: auto;
  color: var(--muted);
}
.prows > .edit {
  position: absolute;
  top: 0;
  right: 0;
}
@media (hover: none) {
  .edit {
    display: block;
  }
  .prows {
    padding-right: 20px;
  }
}
.derived .ptotal,
.derived .ppts {
  color: var(--muted);
}
.mega {
  align-self: flex-start;
}
.mega.on {
  background: var(--sel);
}
</style>
