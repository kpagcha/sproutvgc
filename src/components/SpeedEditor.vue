<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, type Component } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ChevronsDown, ChevronsUp, Trash2, Wind, Zap } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { NATURE_EFFECTS, NATURES_BY_EFFECT } from '@/lib/speed'
import { benchmark, MAX_POINTS, type NatureEffect } from '@/lib/stats'
import type { Unknowns } from '@/lib/speedReverse'
import { buildSpeed, modButtons, toggled, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import ItemIcon from '@/components/ItemIcon.vue'
import PointsBar from '@/components/PointsBar.vue'
import PickField from '@/components/PickField.vue'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'
import ScrollRow from '@/components/ScrollRow.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StageStepper from '@/components/StageStepper.vue'

// One of the comparison's Pokémon and its Speed build, to change (its buttons as the speed tiers' yours has them):
// the Pokémon (picked as the damage calculator's are, then its Speed, `SpeedPickDrawer`), with Clear beside it, its
// Speed, the meta's common builds of it, its nature's effect, its points, its modifiers and its stage; where it folds away
// (`confirmable`), Confirm at its end, folding it as it is. In a side's panel, and under its band in the comparison's
// list. Where it can be at its sets (`atSets` given), the first of the common builds is "Every set": on, its Speed is
// its sets' range, and its nature and points are theirs, their controls giving way to a note.
const props = withDefaults(
  defineProps<{
    id: PokemonId | null
    build: SpeedBuild
    speed: number | null
    /** Its stat as built, before modifiers. */
    stat: number | null
    /** The meta's most common builds of it. */
    common: readonly { effect: NatureEffect; points: number; share: number }[]
    /** What it's picked for, on the picking dialog's band on phones, and its color there. */
    title: string
    tone?: 'yours' | 'opponent'
    /** The picker's text while none is picked: who it's picking. */
    placeholder?: string
    confirmable?: boolean
    /** Pokémon already on its team, which it can't be (nor one of their species). */
    taken?: readonly PokemonId[]
    /** Whether it's at its sets, where it can be; and then, its Speeds from the slowest to the fastest. */
    atSets?: boolean
    range?: readonly [number, number] | null
    /** Read backwards (the speed solver): what of it is worked out, its nature, its points, either or both, toggled
     * by "? Work out" in each one's heading; what's worked out picks nothing or is a dashed stretch of what it could be. */
    work?: Unknowns
    /** Its Pokémon and Speed said elsewhere (the speed solver's band, which opens its picker): no picker field, Clear
     * nor Speed here, Clear in the picker instead. */
    noHead?: boolean
  }>(),
  // Unsaid, not `false`: only where it can be at its sets is "Every set" offered (a boolean prop left out is `false`).
  { atSets: undefined },
)
const emit = defineEmits<{
  /** A Pokémon picked: at the build given (one of the reader's teams' Pokémon), else as the page picks one. */
  pick: [id: PokemonId, build?: SpeedBuild]
  /** Its build changed; read backwards, with what's worked out then, set with it in one change. */
  build: [b: Partial<SpeedBuild>, work?: Unknowns]
  sets: [on: boolean]
  clear: []
  confirm: []
  work: [w: Unknowns]
}>()
const sets = computed(() => !!props.atSets && !!props.range)
/** Its Speed with no stat points and a neutral nature: a stat, as the game has it, rather than its base. */
/** With its nature or points worked out, its Speed from the slowest it could be to the fastest, with its modifiers. */
const unknown = computed(() => !!props.work && (props.work.nature || props.work.points))
const span = computed(() => {
  if (!props.id || !props.work) return null
  const { nature, points } = props.work
  const ends = (e: NatureEffect, p: number) => buildSpeed(props.id!, { ...props.build, effect: e, points: p })
  const lo = ends(nature ? 'down' : props.build.effect, points ? 0 : props.build.points)
  const hi = ends(nature ? 'up' : props.build.effect, points ? MAX_POINTS : props.build.points)
  return [lo, hi] as const
})
// Read backwards, what's worked out is said by "? Work out" in its part's heading; its control then picks nothing (its
// nature) or is a dashed stretch (its points), a tap on it setting it, so no longer worked out (in one change, the
// build and what's worked out together).
const natureValue = computed(() => (props.work?.nature ? ('' as NatureEffect) : props.build.effect))
const natureOptions = computed(() =>
  NATURE_EFFECTS.map((e) => ({
    value: e,
    label: t(`speed.effect.${e}`),
    icon: EFFECT_ICONS[e],
    short: t('stat.spe'),
  })),
)
function setNature(v: NatureEffect) {
  emit('build', { effect: v }, props.work?.nature ? { ...props.work, nature: false } : undefined)
}
function setPoints(p: number) {
  emit('build', { points: p }, props.work?.points ? { ...props.work, points: false } : undefined)
}
/** A common build used: its nature and points, neither worked out then. */
function useCommon(b: { effect: NatureEffect; points: number }) {
  const w = props.work
  emit(
    'build',
    { effect: b.effect, points: b.points },
    w && (w.nature || w.points) ? { nature: false, points: false } : undefined,
  )
}
const uninvested = computed(() => (props.id ? benchmark(POKEMON[props.id].stats[5], 'none') : 0))

// Its picking, as the damage calculator's: a drawer beside it (a dialog on phones), the Pokémon and then its Speed, the
// build's controls below (`Build`) there too. A page can open it straight away (a slot tapped with none picked), or at
// its Speed (a slot just added).
const step = shallowRef<'pokemon' | 'speed' | null>(null)
const root = useTemplateRef<HTMLElement>('root')
const anchor = computed(() => (step.value ? (root.value?.closest<HTMLElement>('.panel') ?? root.value) : null))
const [DefineBuild, Build] = createReusableTemplate()
const [DefineCommonChips, CommonChips] = createReusableTemplate()
const [DefineWorkHead, WorkHead] = createReusableTemplate<{ part: keyof Unknowns; label: string }>()
defineExpose({ openPicker: (at: 'pokemon' | 'speed' = 'pokemon') => (step.value = at) })

const toggle = (k: BuildToggle) => emit('build', { toggles: toggled(props.build.toggles, k) })

/** The Speed stages its stepper goes through. */
const STAGE_MIN = -6
const STAGE_MAX = 6
/** Its modifiers' buttons: its doubling abilities' by name, only those it can have. */
const mods = computed(() => modButtons(props.id))
/** The nature effects' choice shows them as arrows beside "Spe", up and down, neutral as a word. */
const EFFECT_ICONS = { up: ChevronsUp, neutral: undefined, down: ChevronsDown }
/** The modifiers with no item to show, by an icon: Tailwind's wind, paralysis' bolt. */
const MOD_ICONS: Partial<Record<string, Component>> = { tailwind: Wind, paralysis: Zap }
const naturesOf = (e: NatureEffect) =>
  e === 'neutral' ? t('speed.naturesNeutral') : NATURES_BY_EFFECT[e].map(natureName).join(', ')
</script>

<template>
  <!-- Its build: what of it is worked out, the meta's builds of it, its nature's effect and its points; on the editor
       and in its picking's Speed step. -->
  <DefineBuild>
    <template v-if="props.id">
      <!-- The meta's builds of it, to pick one in a tap; read backwards they're under the points instead. -->
      <section v-if="props.common.length && !props.work" class="part">
        <span class="part-label">{{ t('compare.common') }}</span>
        <!-- On one line, scrolling sideways when they don't fit; on phones, wrapping. Each Pokémon's from its start,
           not where the last one's was left. -->
        <ScrollRow :key="props.id" wrap-on-phones class="builds part-body">
          <button
            v-if="props.atSets !== undefined"
            type="button"
            class="chip"
            :class="{ on: sets }"
            :aria-pressed="sets"
            @click="emit('sets', !sets)"
          >
            {{ t('compare.atSets') }}
          </button>
          <CommonChips />
        </ScrollRow>
      </section>

      <!-- Its nature's effect; read backwards, "? Work out" in its heading working it out, none of the three picked then
           (a tap on one setting it). -->
      <section v-if="!sets" class="part" data-part="nature">
        <WorkHead part="nature" :label="t('speed.natureLabel')" />
        <div class="part-body">
          <SegmentedControl
            class="ghost-seg"
            :class="{ 'work-on': props.work?.nature }"
            :model-value="natureValue"
            :label="t('speed.natureLabel')"
            no-tips
            :options="natureOptions"
            @update:model-value="setNature"
          />
          <p class="muted small">
            {{ props.work?.nature ? t('reverse.workedNature') : naturesOf(props.build.effect) }}
          </p>
        </div>
      </section>

      <!-- Its points: the team builder's bar; read backwards, "? Work out" in its heading working them out, the bar then
           a dashed stretch of the Speeds it could be at, a tap setting them again; and its common builds under it. -->
      <section v-if="!sets" class="part" data-part="points">
        <WorkHead part="points" :label="t('speed.pointsLabel')" />
        <div class="part-body">
          <div class="points-row">
            <button v-if="props.work?.points" type="button" class="worked-track" @click="setPoints(props.build.points)">
              <span class="q" aria-hidden="true">?</span
              >{{ t('reverse.workedPoints', { from: span![0], to: span![1] }) }}
            </button>
            <PointsBar
              v-else
              :model-value="props.build.points"
              :base="POKEMON[props.id].stats[5]"
              :effect="props.build.effect"
              :limit="MAX_POINTS"
              :label="t('speed.pointsLabel')"
              @update:model-value="setPoints"
            />
          </div>
          <!-- Its common builds, shortcuts under the bar: their label outside the row, so it stays as the row scrolls. -->
          <div v-if="props.work && props.common.length && !props.work.points" class="commons">
            <span class="commons-label">{{ t('compare.common') }}</span>
            <ScrollRow :key="props.id" wrap-on-phones class="builds">
              <CommonChips />
            </ScrollRow>
          </div>
        </div>
      </section>
    </template>
  </DefineBuild>
  <!-- A part's heading; read backwards, "? Work out" at its end, dashed while on. -->
  <DefineWorkHead v-slot="{ part, label }">
    <div class="part-head" :class="{ working: props.work }">
      <span class="part-label">{{ label }}</span>
      <button
        v-if="props.work"
        type="button"
        class="work-toggle"
        :class="{ on: props.work[part] }"
        :aria-pressed="props.work[part]"
        :aria-label="`${t('reverse.workOut')}: ${label}`"
        @click="emit('work', { ...props.work, [part]: !props.work[part] })"
      >
        <span class="q" aria-hidden="true">?</span>{{ t('reverse.workOut') }}
      </button>
    </div>
  </DefineWorkHead>
  <DefineCommonChips>
    <button
      v-for="b in props.common"
      :key="`${b.effect}:${b.points}`"
      type="button"
      class="chip quiet"
      :class="{
        on:
          !sets &&
          !props.work?.nature &&
          !props.work?.points &&
          props.build.effect === b.effect &&
          props.build.points === b.points,
      }"
      @click="useCommon(b)"
    >
      <component :is="EFFECT_ICONS[b.effect]" v-if="EFFECT_ICONS[b.effect]" :size="14" aria-hidden="true" />{{
        t('speed.points', { n: b.points })
      }}
      <span class="share">{{ percent(b.share) }}</span>
    </button>
  </DefineCommonChips>
  <div ref="root" class="speed-editor" :class="{ bare: props.noHead }">
    <div class="pick-row" :class="{ bare: props.noHead }">
      <PickField
        v-if="!props.noHead"
        :id="props.id"
        :placeholder="props.placeholder ?? t('compare.pick')"
        class="picker"
        @click="step = 'pokemon'"
      />
      <SpeedPickDrawer
        v-model:step="step"
        :id="props.id"
        :taken="props.taken"
        :anchor
        :speed-title="t(props.work ? 'speedPick.speedWork' : 'speedPick.speed')"
        :clearable="props.noHead && !!props.id"
        @clear="emit('clear')"
        @pick="(id: PokemonId) => emit('pick', id)"
        @team="(id: PokemonId, b: SpeedBuild) => emit('pick', id, b)"
      >
        <template #speed><Build /></template>
      </SpeedPickDrawer>
      <button v-if="props.id && !props.noHead" type="button" class="btn inverted pick-clear" @click="emit('clear')">
        <Trash2 :size="14" aria-hidden="true" />{{ t('speed.clear') }}
      </button>
    </div>
    <template v-if="props.id">
      <!-- Its Speed, large, with its stat as built when modifiers change it, and its Speed uninvested (no points, a
           neutral nature: a stat, rather than its base). -->
      <template v-if="props.noHead" />
      <p v-else-if="unknown" class="speed">
        <span class="speed-number">{{ span![0] }}–{{ span![1] }}</span>
        <span class="muted small">{{ t('reverse.span') }}</span>
      </p>
      <p v-else-if="sets" class="speed">
        <span class="speed-number">{{
          props.range![0] === props.range![1] ? props.range![0] : `${props.range![0]}–${props.range![1]}`
        }}</span>
        <span class="muted small">{{ t('compare.setsRange', { speed: props.speed! }) }}</span>
        <span v-tip="t('speed.benchTip.none')" class="muted small">{{ t('compare.base', { n: uninvested }) }}</span>
      </p>
      <p v-else class="speed">
        <span class="speed-number">{{ props.speed }}</span>
        <span v-if="props.stat !== props.speed" class="muted small">{{
          t('compare.stat', { stat: props.stat! })
        }}</span>
        <span v-tip="t('speed.benchTip.none')" class="muted small">{{ t('compare.base', { n: uninvested }) }}</span>
      </p>

      <Build />

      <section class="part" data-part="mods">
        <span class="part-label">{{ t('speed.modifiers') }}</span>
        <div class="mods part-body">
          <StageStepper
            :model-value="props.build.stage"
            :min="STAGE_MIN"
            :max="STAGE_MAX"
            @update:model-value="(n: number) => emit('build', { stage: n })"
          />
          <button
            v-for="m in mods"
            :key="m.key"
            type="button"
            class="chip"
            :class="{ on: props.build.toggles.includes(m.key) }"
            :aria-pressed="props.build.toggles.includes(m.key)"
            @click="toggle(m.key)"
          >
            <ItemIcon v-if="m.item" :id="m.item" :scale="0.75" class="mod-item" /><component
              :is="MOD_ICONS[m.key]"
              v-else-if="MOD_ICONS[m.key]"
              :size="16"
              aria-hidden="true"
            />{{ m.label }}
          </button>
        </div>
      </section>
      <slot />
      <div v-if="props.confirmable" class="confirm-row">
        <!-- As the speed tiers' Confirm, putting yours away. -->
        <button type="button" class="confirm" @click="emit('confirm')">{{ t('compare.confirm') }}</button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.pick-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}
/* With no field nor Clear, the drawer alone: no row taking room, and its first part with no rule over it. */
.speed-editor.bare > .part:first-of-type {
  margin-top: 0;
  padding-top: 0;
  border-top: 0;
}
.pick-row.bare {
  display: contents;
}
/* The field at its usual width (a search box's, 320px) or less where the row is narrower, Clear right after it: the
   two one control, whatever the panel's width. */
.pick-row > .picker {
  flex: 0 1 320px;
  min-width: 0;
}
/* At the end, on its right, under a line. */
.confirm-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}
/* Confirm: flat, as the panel's controls are (no hard shadow; it only folds the panel), outlined in ink, filled on
   hover. */
.confirm {
  height: 30px;
  padding: 0 16px;
  font: inherit;
  font-size: 0.875em;
  font-weight: bold;
  color: var(--text);
  background: transparent;
  border: 1px solid var(--ink);
  cursor: pointer;
  transition:
    background-color 0.12s,
    color 0.12s;
}
.confirm:hover {
  color: var(--panel);
  background: var(--text);
}
.confirm:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
.pick-clear {
  flex: none;
  gap: 4px;
}
.speed {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 10px;
  margin: 10px 0 0;
}
.speed-number {
  font-size: 2em;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}
/* Each part under a line, a label above what it labels; a part slotted in after them too. */
.part,
.speed-editor :slotted(.part) {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--border);
}
.part > p {
  margin: 0;
}
.mods {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* Its controls: picked filled (the text's color behind, the panel's in front), the rest ghosts (plain on a soft
   background, outlined only on hover), so what's on stands out; never bold, so nothing shifts. Hard shadows are for
   what changes the page, not the controls in a side's panel. */
.chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 10px;
  color: var(--text);
  font: inherit;
  font-size: 0.875em;
  white-space: nowrap;
  background: var(--panel-alt);
  border: 1px solid transparent;
  cursor: pointer;
  transition:
    background-color 0.12s,
    border-color 0.12s,
    color 0.12s;
}
.chip:hover {
  border-color: color-mix(in srgb, var(--text) 45%, transparent);
}
.chip.on {
  color: var(--panel);
  background: var(--text);
  border-color: var(--text);
}
.chip:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
/* Shortcuts (the common builds): no background, underlined on hover. */
.chip.quiet {
  padding: 0 6px;
  background: transparent;
}
.chip.quiet:hover {
  border-color: transparent;
  text-decoration: underline;
}
.chip.quiet.on {
  text-decoration: none;
  background: var(--text);
}
.share {
  color: var(--muted);
}
.chip.on .share {
  color: color-mix(in srgb, var(--panel) 70%, transparent);
}
.q {
  margin-right: 3px;
  font-weight: bold;
}
/* A part's heading, "? Work out" at its end: outlined, muted; on, dashed in the text's color over a wash. */
.part-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  align-self: stretch;
}
/* Read backwards, as tall as its "? Work out" button; else as tall as the other parts' headings. */
.part-head.working {
  min-height: 22px;
}
.work-toggle {
  display: inline-flex;
  align-items: center;
  height: 22px;
  padding: 0 8px;
  color: var(--muted);
  font: inherit;
  font-size: 0.75em;
  white-space: nowrap;
  background: transparent;
  border: 1px solid var(--border);
  cursor: pointer;
}
.work-toggle:hover {
  color: var(--text);
  border-color: color-mix(in srgb, var(--text) 45%, transparent);
}
.work-toggle.on {
  color: var(--text);
  background: color-mix(in srgb, var(--text) 10%, transparent);
  border: 1px dashed currentColor;
}
.work-toggle:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
/* The nature's choice as the chips: one soft strip across the part, its options one width, the picked one filled; its
   label said by the part's heading. Worked out, none picked, the strip dashed. */
.ghost-seg > :deep(span[id]) {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
/* As wide as its heading, as the points' bar under it is, so the two line up with "? Work out" at their end. */
.ghost-seg {
  align-self: stretch;
}
.ghost-seg :deep(.segments) {
  flex: 1;
  display: grid;
  grid-auto-columns: 1fr;
  grid-auto-flow: column;
  gap: 2px;
  padding: 2px;
  background: var(--panel-alt);
  border: 1px solid transparent;
  box-shadow: none;
}
.ghost-seg.work-on :deep(.segments) {
  border: 1px dashed color-mix(in srgb, var(--text) 45%, transparent);
}
.ghost-seg :deep(.segments label) {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 2px;
  height: 24px;
  padding: 0 12px;
  background: transparent;
  border: 1px solid transparent;
  transition:
    background-color 0.12s,
    color 0.12s;
}
.ghost-seg :deep(.segments label + label) {
  border-left: 1px solid transparent;
}
.ghost-seg :deep(.segments label:hover) {
  background: transparent;
  border-color: color-mix(in srgb, var(--text) 45%, transparent);
}
.ghost-seg :deep(.segments label.on) {
  color: var(--panel);
  background: var(--text);
  border-color: var(--text);
}
/* The points' bar the part's main control: as tall as its row, filled in the text's color (its nature's effect still
   its own), its steps ghosts. */
.points-row :deep(.invest) {
  height: 30px;
}
.points-row :deep(.invest:not(.up) .invest-bar) {
  background: color-mix(in srgb, var(--text) 26%, transparent);
}
.points-row :deep(.step) {
  height: 30px;
  background: var(--panel-alt);
  border-color: transparent;
}
.points-row :deep(.step:hover:not(:disabled)) {
  border-color: color-mix(in srgb, var(--text) 45%, transparent);
}
/* The stage's stepper first among them, set apart: outlined rather than a ghost, no fill until it's not 0, a little
   room after it. */
.mods :deep(.stepper.stepper) {
  min-height: 28px;
  margin-right: 6px;
  font-weight: normal;
  font-size: 0.875em;
  background: transparent;
  border: 1px solid color-mix(in srgb, var(--text) 35%, transparent);
  box-shadow: none;
}
.mods :deep(.stepper.stepper.on) {
  color: var(--panel);
  background: var(--text);
}
.mods :deep(.stepper.on .step) {
  color: var(--panel);
}
/* Each part its label on a row of its own over what it sets: small capitals, set apart from the text under it. Its
   points' row one height whether set or worked out (the bar's, as tall as fingers need), so nothing shifts. */
.part-label {
  display: block;
  color: var(--muted);
  font-size: 0.75em;
  font-weight: bold;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.part-body {
  align-self: stretch;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-width: 0;
}
.part-body > p {
  margin: 0;
}
.part-body.builds,
.part-body > .builds {
  align-self: stretch;
}
/* The row itself a part's body: its track as wide as the part, scrolling, rather than as wide as all its chips (a body's
   children start-aligned would take their own width, spilling out of a narrow panel). */
.part-body.builds {
  align-items: stretch;
}
.mods.part-body {
  flex-direction: row;
  flex-wrap: wrap;
  align-items: center;
}
/* The common builds under the bar: their label, then the row. */
.commons {
  display: flex;
  align-items: center;
  gap: 6px;
  align-self: stretch;
  min-width: 0;
}
.commons-label {
  flex: none;
  color: var(--muted);
  font-size: 0.875em;
}
.commons > .builds {
  flex: 1;
}
.points-row {
  display: flex;
  align-items: center;
  height: 30px;
  gap: 8px;
  align-self: stretch;
}
.points-row > :first-child {
  flex: 1;
  min-width: 0;
}
/* Its points worked out: a dashed stretch where the bar is, the Speeds it could be at, a tap setting them. */
.worked-track {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 100%;
  padding: 0 10px;
  color: var(--text);
  font: inherit;
  font-size: 0.875em;
  text-align: left;
  background: repeating-linear-gradient(
    -45deg,
    color-mix(in srgb, var(--tone) 8%, transparent) 0 6px,
    transparent 6px 12px
  );
  border: 1px dashed currentColor;
  cursor: pointer;
}
.worked-track:hover {
  border-style: solid;
}
.mod-item {
  margin-block: -2px;
}
.field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  align-self: stretch;
}
</style>
