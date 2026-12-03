<script setup lang="ts">
import { computed } from 'vue'
import { ChevronsDown, ChevronsUp, Pencil } from '@lucide/vue'
import { ability, item, type PokemonId } from '@/data/dex'
import { natureName } from '@/data/natures'
import { itemBound, POKEMON, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Fighter } from '@/lib/damage'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import { natureEffectOn } from '@/data/natures'
import { MAX_POINTS, statValue } from '@/lib/stats'
import { stoneMega, type Field } from '@/lib/team'
import ItemIcon from '@/components/ItemIcon.vue'
import EffectTag from '@/components/EffectTag'

// The damage solver's side's set, in the speed solver's panel's style (`SpeedEditor`): a part each, its item, its
// ability, its nature and its stat points, each headed in small capitals, "? Work out" at the end of the heading of
// what can be worked out (its item but where it can't be another, its nature, its points): on, dashed, its field then
// "? Worked out", dashed too. Each field a ghost (plain on a soft background), a tap opening its step in the picker
// (`field`), where it's set, no longer worked out, or "Don't know: work it out". No hard shadows; nothing hidden.
// Its Pokémon (sprite, name, types) on its band's readout, over it.
const props = defineProps<{
  fighter: Fighter
  /** The Pokémon it battles as (its Mega while it Mega Evolves). */
  battler: PokemonId
  work: OpponentUnknowns
  /** The part being picked, outlined. */
  active: Field | null
  /** At every set, its points and stats pooled. */
  pooled?: { points: readonly number[]; stats: readonly number[] }
}>()
const emit = defineEmits<{ field: [f: Field]; work: [w: OpponentUnknowns]; mega: [] }>()

const m = computed(() => props.fighter.member)
const mega = computed(() => stoneMega(m.value))
/** Its item can't be another (a Mega's stone, Ogerpon's mask): never worked out. */
const itemFixed = computed(() => !!mega.value || (!!m.value.pokemon && itemBound(m.value.pokemon)))
const atSets = computed(() => !!props.fighter.sets && !!props.pooled)
const toggle = (part: keyof OpponentUnknowns) => emit('work', { ...props.work, [part]: !props.work[part] })

/** What its nature does: the stat it raises and the one it lowers, if any. */
const natureEffects = computed(() => {
  const n = m.value.nature
  if (!n) return []
  return STATS.flatMap((stat) => {
    const e = natureEffectOn(n, stat)
    return e === 'neutral' ? [] : [{ stat, effect: e }]
  }).sort((x) => (x.effect === 'up' ? -1 : 1))
})
/** Each stat as the compact row shows it: its shorthand over the stat it gives (at every set, the pooled one). */
const cells = computed(() =>
  STATS.map((stat, i) => {
    const effect = m.value.nature && !atSets.value ? natureEffectOn(m.value.nature, stat) : 'neutral'
    const base = POKEMON[props.battler]!.stats[i]!
    const points = atSets.value ? Math.round(props.pooled!.points[i]!) : m.value.points[i]!
    return {
      stat,
      effect,
      points,
      value: atSets.value ? props.pooled!.stats[i]! : statValue(base, points, effect, i === 0),
    }
  }),
)
</script>

<template>
  <div class="set">
    <!-- Its item: what it holds, or none; worked out, dashed. -->
    <div class="part item-part">
      <span class="part-head">
        <span class="part-label">{{ t('builder.item') }}</span>
        <button
          v-if="!itemFixed"
          type="button"
          class="work-toggle"
          :class="{ on: work.item }"
          :aria-pressed="work.item"
          @click="toggle('item')"
        >
          <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
        </button>
      </span>
      <button
        type="button"
        class="field"
        :class="{ worked: work.item && !itemFixed, active: active === 'item' }"
        @click="emit('field', 'item')"
      >
        <template v-if="work.item && !itemFixed"
          ><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedOut') }}</template
        >
        <template v-else-if="m.item"><ItemIcon :id="m.item" />{{ refName(item(m.item)) }}</template>
        <span v-else class="muted">{{ t('builder.noItem') }}</span>
        <Pencil :size="14" class="edit" aria-hidden="true" />
      </button>
    </div>
    <!-- Its ability: never worked out. -->
    <div class="part ability-part">
      <span class="part-head"
        ><span class="part-label">{{ t('builder.ability') }}</span></span
      >
      <button type="button" class="field" :class="{ active: active === 'ability' }" @click="emit('field', 'ability')">
        <template v-if="m.ability">{{ refName(ability(m.ability)) }}</template>
        <span v-else class="muted">{{ t('builder.ability') }}</span>
        <Pencil :size="14" class="edit" aria-hidden="true" />
      </button>
    </div>
    <!-- Its nature: worked out, dashed; at every set, crossed out (not what it battles with). -->
    <div class="part nature-part">
      <span class="part-head">
        <span class="part-label">{{ t('builder.nature') }}</span>
        <button
          type="button"
          class="work-toggle"
          :class="{ on: work.nature }"
          :aria-pressed="work.nature"
          @click="toggle('nature')"
        >
          <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
        </button>
      </span>
      <button
        type="button"
        class="field"
        :class="{ worked: work.nature, active: active === 'nature' }"
        @click="emit('field', 'nature')"
      >
        <template v-if="work.nature"><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedOut') }}</template>
        <template v-else-if="m.nature"
          ><span :class="{ struck: atSets }">{{ natureName(m.nature) }}</span
          ><span v-for="e in natureEffects" :key="e.stat" class="nature-eff"
            ><EffectTag :effect="e.effect" :stat="e.stat" /></span
        ></template>
        <span v-else class="muted">{{ t('builder.nature') }}</span>
        <Pencil :size="14" class="edit" aria-hidden="true" />
      </button>
    </div>
    <!-- Its stat points, down the right: a row per stat, its name, a thin bar of its points (none to all, its nature's
         effect in its color), its points and the stat they give, the editor's bars in short; the whole a tap opening
         their step. Worked out, dashed. Holding its Mega Stone, whether it Mega Evolves under them. -->
    <div class="part points">
      <span class="part-head">
        <span class="part-label">{{ t('builder.points') }}</span>
        <button
          type="button"
          class="work-toggle"
          :class="{ on: work.points }"
          :aria-pressed="work.points"
          @click="toggle('points')"
        >
          <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
        </button>
      </span>
      <button
        type="button"
        class="field points-field"
        :class="{ worked: work.points, active: active === 'points', derived: atSets && !work.points }"
        :aria-label="t('builder.editPoints')"
        @click="emit('field', 'points')"
      >
        <template v-if="work.points"><span class="q" aria-hidden="true">?</span>{{ t('calc.set.workedOut') }}</template>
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
          <Pencil :size="14" class="edit" aria-hidden="true" />
        </span>
      </button>
      <button
        v-if="mega"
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
}
@container set (max-width: 360px) {
  /* Its stats one under another. */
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
}
.part-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 22px;
}
.part-label {
  color: var(--muted);
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* "? Work out", at its heading's end: outlined, muted; on, dashed in the text's color over a wash. */
.work-toggle {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  height: 22px;
  padding: 0 8px;
  color: var(--muted);
  font: inherit;
  font-size: 0.8125em;
  background: none;
  border: 1px solid color-mix(in srgb, var(--text) 25%, transparent);
  cursor: pointer;
}
.work-toggle:hover {
  color: var(--text);
  border-color: color-mix(in srgb, var(--text) 50%, transparent);
}
.work-toggle.on {
  color: var(--text);
  background: color-mix(in srgb, var(--text) 8%, transparent);
  border: 1px dashed var(--text);
}
.q {
  font-weight: bold;
}
/* A field: a ghost (plain on a soft background), outlined on hover; worked out, dashed; being picked, in the accent. */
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
  text-align: left;
  /* A wash of the text's color, not a grey: it sits on the set's grey, which would hide a grey box. */
  background: color-mix(in srgb, var(--text) 7%, transparent);
  border: 1px solid transparent;
  cursor: pointer;
}
.field:hover {
  background: color-mix(in srgb, var(--text) 10%, transparent);
  border-color: color-mix(in srgb, var(--text) 45%, transparent);
}
.field.worked {
  background: transparent;
  border: 1px dashed color-mix(in srgb, var(--text) 55%, transparent);
}
.field.active {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.field:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.struck {
  text-decoration: line-through;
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
  color: var(--panel);
  background: var(--text);
  border-color: var(--text);
}
</style>
