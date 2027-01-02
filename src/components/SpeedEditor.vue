<script setup lang="ts">
import { computed, shallowRef, useTemplateRef, watch, type Component } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import { ArrowLeftRight, ChevronsDown, ChevronsUp, Ellipsis, Trash2, Undo2, Wind, Zap } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { NATURE_EFFECTS, NATURES_BY_EFFECT } from '@/lib/speed'
import { benchmark, MAX_POINTS, type NatureEffect } from '@/lib/stats'
import type { Unknowns } from '@/lib/speedReverse'
import type { Source } from '@/lib/pickData'
import { buildSpeed, modButtons, toggled, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import ItemIcon from '@/components/ItemIcon.vue'
import PointsBar from '@/components/PointsBar.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PickField from '@/components/PickField.vue'
import SpeedPickDrawer from '@/components/SpeedPickDrawer.vue'
import SourceNote from '@/components/SourceNote.vue'
import ScrollRow from '@/components/ScrollRow.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'
import StageStepper from '@/components/StageStepper.vue'

// One of the comparison's Pokémon and its Speed build, to change (its buttons as the speed tiers' yours has them):
// the Pokémon (picked as the damage calculator's are, then its Speed, `SpeedPickDrawer`), Clear in a menu at the row's
// end, the panel's top right, as the damage calculator's "…" (and in its picker, over the list), its
// Speed, the meta's common builds of it, its nature's effect, its points, its modifiers and its stage. In a side's panel, and under its band in the comparison's
// list. Where it can be at its sets (`atSets` given), a switch over its build says which, "One build" or "Every set": at
// its sets, its Speed is their range, and its nature and points stay in place with nothing picked, so its panel is as tall
// either way, a tap on either going back to one build.
const props = withDefaults(
  defineProps<{
    id: PokemonId | null
    build: SpeedBuild
    speed: number | null
    /** Its stat as built, before modifiers. */
    stat: number | null
    /** The meta's most common builds of it. */
    common: readonly { effect: NatureEffect; points: number; share: number }[]
    /** Where those are from, when they aren't its usage data's. */
    source?: Source
    /** What it's picked for, on the picking dialog's band on phones, and its color there. */
    title: string
    tone?: 'yours' | 'opponent'
    /** The picker's text while none is picked: who it's picking. */
    placeholder?: string
    /** Its menu's item moving it to the other team, where it can go there: the item's text. */
    moveLabel?: string
    /** Pokémon already on its team, which it can't be (nor one of their species). */
    taken?: readonly PokemonId[]
    /** Whether it's at its sets, where it can be; and then, its Speeds from the slowest to the fastest. */
    atSets?: boolean
    range?: readonly [number, number] | null
    /** Read backwards (the speed solver): what of it is worked out, its nature, its points, either or both, toggled
     * by the solver's goal; what's worked out picks nothing or is a dashed stretch of what it could be. */
    work?: Unknowns
    /** Its Pokémon and Speed said elsewhere (the speed solver's band, which opens its picker): no picker field, Clear
     * nor Speed here, Clear in the picker instead. */
    noHead?: boolean
    /** Worked out, the Speed it needs in short, said in its points' place. */
    needs?: string | null
    /** What of its points outspeeds the other side: in words, and the point it starts or ends at. */
    mark?: { at: number | null; text: string } | null
    /** What each modifier does in a tooltip, where there's hover (the speed tiers' yours). */
    tips?: boolean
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
  /** Moved to the other team. */
  move: []
  /** Its points let go or stepped, for a page that follows a drag only as a draft. */
  settled: [points: number]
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
// Read backwards, what's worked out is said by "? Unknown" in its part's heading; its control then picks nothing (its
// nature) or is a dashed stretch (its points), a tap on it setting it, so no longer worked out (in one change, the
// build and what's worked out together).
const natureValue = computed(() => (sets.value || props.work?.nature ? ('' as NatureEffect) : props.build.effect))
const natureOptions = computed(() =>
  NATURE_EFFECTS.map((e) => ({
    value: e,
    label: t(`speed.effect.${e}`),
    icon: EFFECT_ICONS[e],
    short: t('stat.spe'),
  })),
)
/** Its parts set from unknown, by hand, with what they were at: a way back beside each, until it's unknown again, it's another
 * Pokémon or the page forgets it (another goal). */
const setFrom = shallowRef<{ nature?: NatureEffect; points?: number }>({})
function remember(...parts: (keyof Unknowns)[]) {
  const next = { ...setFrom.value }
  if (parts.includes('nature') && props.work?.nature) next.nature = props.build.effect
  if (parts.includes('points') && props.work?.points) next.points = props.build.points
  setFrom.value = next
}
const forget = () => void (setFrom.value = {})
watch(() => props.id, forget)
watch(
  () => [props.work?.nature, props.work?.points],
  ([nature, points]) => {
    const next = { ...setFrom.value }
    if (nature) delete next.nature
    if (points) delete next.points
    setFrom.value = next
  },
)
const canUndo = (part: keyof Unknowns) => !!props.work && !props.work[part] && setFrom.value[part] !== undefined
/** A part back to unknown, at what it was. */
function backToUnknown(part: keyof Unknowns) {
  const was = setFrom.value[part]
  if (!props.work || was === undefined) return
  emit('build', part === 'nature' ? { effect: was as NatureEffect } : { points: was as number }, {
    ...props.work,
    [part]: true,
  })
}
function setNature(v: NatureEffect) {
  remember('nature')
  emit('build', { effect: v }, props.work?.nature ? { ...props.work, nature: false } : undefined)
}
function setPoints(p: number) {
  remember('points')
  emit('build', { points: p }, props.work?.points ? { ...props.work, points: false } : undefined)
}
/** A common build used: its nature and points, neither worked out then. */
function useCommon(b: { effect: NatureEffect; points: number }) {
  const w = props.work
  remember('nature', 'points')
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
defineExpose({
  openPicker: (at: 'pokemon' | 'speed' = 'pokemon') => (step.value = at),
  /** Before the page sets parts of it from unknown itself, so there's a way back. */
  remember,
  forget,
})

const toggle = (k: BuildToggle) => emit('build', { toggles: toggled(props.build.toggles, k) })

/** The Speed stages its stepper goes through. */
const STAGE_MIN = -6
const STAGE_MAX = 6
/** At one build, or at every one its players run. */
/** Its natures named in its cell's head, in its label's place: neutral ones are too many. */
const named = computed(
  () => !sets.value && !props.work?.nature && !canUndo('nature') && props.build.effect !== 'neutral',
)
const setOptions = computed(() => [
  { value: 'one' as const, label: t('compare.oneBuild') },
  { value: 'sets' as const, label: t('compare.atSets') },
])
/** Its modifiers' buttons: its doubling abilities' by name, only those it can have. */
const mods = computed(() => modButtons(props.id))
const canHover = window.matchMedia('(hover: hover)').matches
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
      <section class="part build">
        <!-- At one build or at every set, where it can be: a choice of its own at the end of its heading, over the build
             it's of. -->
        <div class="part-strip" :class="{ first: props.noHead }">
          <h3>{{ t('compare.build') }}</h3>
          <SegmentedControl
            v-if="props.atSets !== undefined && (props.common.length || sets)"
            class="cells picks"
            :model-value="sets ? 'sets' : 'one'"
            :label="t('compare.build')"
            hide-label
            :options="setOptions"
            @update:model-value="(v: 'one' | 'sets') => emit('sets', v === 'sets')"
          />
        </div>
        <SourceNote v-if="props.source" :source="props.source" />
        <!-- The meta's builds of it, to pick one in a tap. On one line,
             scrolling sideways when they don't fit; on phones, wrapping. Each Pokémon's from its start, not where the last
             one's was left. -->
        <div v-if="props.common.length" class="commons">
          <span class="part-label">{{ t('compare.common') }}</span>
          <ScrollRow :key="props.id" wrap-on-phones class="builds"><CommonChips /></ScrollRow>
        </div>

        <div class="two">
          <!-- Its nature's effect; worked out, none of the three picked (a tap on one setting it); none either at every set,
             a tap going back to one build. -->
          <div class="cell" :class="{ unset: sets || props.work?.nature }" data-part="nature">
            <WorkHead part="nature" :label="t('speed.natureLabel')">
              <span v-if="!props.work?.nature && !sets && !canUndo('nature')" class="note">{{
                naturesOf(props.build.effect)
              }}</span>
            </WorkHead>
            <SegmentedControl
              class="cells"
              :model-value="natureValue"
              :label="t('speed.natureLabel')"
              hide-label
              no-tips
              :options="natureOptions"
              @update:model-value="setNature"
            />
          </div>

          <!-- Its points: the team builder's bar; worked out or at every set, a stretch of the Speeds it could be at in its
             place, as tall, a tap setting them. -->
          <div class="cell" :class="{ unset: sets || props.work?.points }" data-part="points">
            <WorkHead part="points" :label="t('compare.points')">
              <!-- What of them outspeeds the other side: marked on the bar, a tap setting it. -->
              <template v-if="mark && !sets && !props.work">
                <button
                  v-if="mark.at !== null && mark.at !== props.build.points"
                  type="button"
                  class="need"
                  @click="(setPoints(mark.at), emit('settled', mark.at))"
                >
                  {{ mark.text }}
                </button>
                <span v-else class="note">{{ mark.text }}</span>
              </template>
            </WorkHead>
            <div class="points-row">
              <button
                v-if="sets || props.work?.points"
                type="button"
                class="worked-track"
                @click="setPoints(props.build.points)"
              >
                <template v-if="sets">{{
                  t('compare.asRunSpeeds', { from: props.range![0], to: props.range![1] })
                }}</template>
                <b v-else-if="props.needs">{{ t('reverse.workedNeeds', { need: props.needs }) }}</b>
                <template v-else>{{ t('reverse.workedPoints', { from: span![0], to: span![1] }) }}</template>
              </button>
              <PointsBar
                v-else
                :model-value="props.build.points"
                :base="POKEMON[props.id].stats[5]"
                :effect="props.build.effect"
                :limit="MAX_POINTS"
                :label="t('speed.pointsLabel')"
                @update:model-value="setPoints"
                @change="(p: number) => emit('settled', p)"
              />
              <span
                v-if="mark && mark.at !== null && !sets && !props.work"
                class="need-mark"
                :style="{ '--at': mark.at / MAX_POINTS }"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>
      </section>
    </template>
  </DefineBuild>
  <!-- A part's heading; worked out, said so at its end. -->
  <DefineWorkHead v-slot="{ part, label, $slots }">
    <div class="cell-head">
      <!-- Its natures by name need no heading. -->
      <span class="part-label" :class="{ said: part === 'nature' && named }">{{ label }}</span>
      <component :is="$slots.default" v-if="$slots.default" />
      <span v-if="props.work?.[part]" class="unknown"
        ><span aria-hidden="true">? </span>{{ t('calc.set.unknown') }}</span
      >
      <!-- Set from unknown: the way back. -->
      <button
        v-else-if="canUndo(part)"
        type="button"
        class="undo"
        :aria-label="t('reverse.goal.backToUnknown', { part: label })"
        @click="backToUnknown(part)"
      >
        <Undo2 :size="12" aria-hidden="true" />{{ t('calc.set.unknown') }}
      </button>
    </div>
  </DefineWorkHead>
  <DefineCommonChips>
    <button
      v-for="b in props.common"
      :key="`${b.effect}:${b.points}`"
      type="button"
      class="chip"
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
      <span class="share">{{ (props.source ? '~' : '') + percent(b.share) }}</span>
    </button>
  </DefineCommonChips>
  <div ref="root" class="speed-editor" :class="[props.tone, { bare: props.noHead }]">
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
        :clearable="!!props.id"
        @clear="emit('clear')"
        @pick="(id: PokemonId) => emit('pick', id)"
        @team="(id: PokemonId, b: SpeedBuild) => emit('pick', id, b)"
      >
        <template #speed
          ><div class="look speed-editor in-picker" :class="props.tone"><Build /></div
        ></template>
      </SpeedPickDrawer>
      <!-- What can be done with it, a menu at the panel's top right, as the damage calculator's "…": clear it. -->
      <OptionsMenu
        v-if="props.id && !props.noHead"
        v-slot="{ close }"
        class="pick-menu"
        :title="t('speed.menu')"
        no-tip
        :icon="Ellipsis"
      >
        <button v-if="moveLabel" type="button" class="menu-item" @click="(close(), emit('move'))">
          <ArrowLeftRight :size="14" aria-hidden="true" />{{ moveLabel }}
        </button>
        <button type="button" class="menu-item danger" @click="(close(), emit('clear'))">
          <Trash2 :size="14" aria-hidden="true" />{{ t('speed.clear') }}
        </button>
      </OptionsMenu>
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
        <h3 class="part-strip">{{ t('speed.modifiers') }}</h3>
        <!-- Joined tiles, on in the selection's color: its stage, then what it has on. -->
        <div class="tiles">
          <StageStepper
            :model-value="props.build.stage"
            :min="STAGE_MIN"
            :max="STAGE_MAX"
            @update:model-value="(n: number) => emit('build', { stage: n })"
          />
          <button
            v-for="m in mods"
            :key="m.key"
            v-tip="props.tips && canHover && m.tip"
            type="button"
            class="tile no-lift"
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
    </template>
  </div>
</template>

<style scoped>
.speed-editor {
  --side: var(--text);
  container-type: inline-size;
}
.speed-editor.yours {
  --side: var(--accent);
}
.speed-editor.opponent {
  --side: var(--opponent);
}
.small {
  font-size: 0.875em;
}
.pick-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}
.pick-row.bare {
  display: contents;
}
/* The field at its usual width (a search box's, 320px) or less where the row is narrower. */
.pick-row > .picker {
  flex: 0 1 320px;
  min-width: 0;
}
/* Its menu at the row's end, the panel's top right. */
.pick-menu {
  align-self: flex-start;
  margin-left: auto;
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
/* Its parts, each under a strip across the panel; the first joined to the band over it. */
.part {
  display: flex;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
  --strip-gap: 4px;
}
.part.build {
  margin-top: 14px;
  padding-bottom: 14px;
}
.speed-editor.bare > .part.build {
  margin-top: 0;
}
/* In its picker its name's over it, with no panel's edges to reach. */
.in-picker {
  --panel-pad: 0px;
  --strip-pad: 9px;
}
.in-picker > .part.build {
  margin-top: 0;
  padding-bottom: 0;
}
/* A part's name, small and quiet over what it holds, as in the calculator's cells. */
.part-label {
  flex: none;
  color: var(--muted);
  font-size: 0.81em;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
/* Its nature beside its points where there's room, their two heads one line each. */
.two {
  display: grid;
  gap: 8px;
}
@container (min-width: 400px) {
  .two {
    grid-template-columns: minmax(0, 47fr) minmax(0, 53fr);
  }
}
/* What's set: outlined thin, its name in its corner over its control. */
.cell {
  background: var(--cell);
  border: 1px solid var(--ink);
}
.cell-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  min-height: 26px;
  padding: 0 9px;
}
.part-label.said {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.note {
  min-width: 0;
  font-size: 0.85em;
  color: var(--muted);
  text-align: right;
}
/* Nothing set: worked out, or at every set. */
.cell.unset {
  background: none;
  border: 1px dashed color-mix(in srgb, var(--muted) 60%, var(--line));
}
/* A choice's options, joined cells of one width with a hairline between, the picked one in the quiet yellow, as one always
   is. */
.cells :deep(.segments) {
  flex: 1;
  display: grid;
  grid-auto-columns: minmax(0, 1fr);
  grid-auto-flow: column;
  border: 0;
  border-top: 1px solid var(--line);
  box-shadow: none;
}
.cells.picks {
  margin: 4px -4px 4px auto;
  font-size: 1em;
}
.cells.picks :deep(.segments) {
  border: 1px solid var(--ink);
}
.part-strip h3 {
  margin: 0;
  font-size: 1em;
}
.cells :deep(.segments label) {
  display: inline-flex;
  justify-content: center;
  align-items: center;
  gap: 2px;
  height: 30px;
  padding: 0 8px;
  background: var(--cell);
  transition: background-color 0.12s;
}
.cells.picks :deep(.segments label) {
  height: 24px;
  padding: 0 12px;
  letter-spacing: 0;
  text-transform: none;
  color: var(--text);
}
.cells.picks :deep(.segments label.on) {
  color: var(--sel-text);
}
.unset .cells :deep(.segments label) {
  background: none;
}
.cells :deep(.segments label + label) {
  border-left: 1px solid var(--line);
}
.cells :deep(.segments label:hover) {
  background: var(--hover);
}
.cells :deep(.segments label.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.cells :deep(.segments label:has(:focus-visible)) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* The meta's builds: chips, the one it's at in the quiet yellow. */
.commons {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}
.builds {
  --gap: 6px;
}
.chip {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 9px;
  color: var(--text);
  font: inherit;
  font-size: 0.88em;
  white-space: nowrap;
  background: var(--cell);
  border: 1px solid var(--ink);
  cursor: pointer;
  transition: background-color 0.12s;
}
.chip:hover {
  background: var(--hover);
}
.chip.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.chip:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.share {
  color: var(--muted);
}
.chip.on .share {
  color: inherit;
}
/* Worked out: the reader's doing, so in the brighter yellow. */
.unknown {
  flex: none;
  margin-right: -4px;
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 18px;
  color: var(--sel-text);
  white-space: nowrap;
  background: var(--sel);
}
.undo {
  position: relative;
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 3px;
  height: 20px;
  margin-right: -4px;
  padding: 0 6px;
  font: inherit;
  font-size: 0.85em;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--line);
  cursor: pointer;
}
/* Room for a finger round it. */
.undo::after {
  content: '';
  position: absolute;
  inset: -4px;
}
.undo:hover {
  background: var(--hover);
}
.undo:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* The points' bar, flat and its side's color faint, so it isn't read as a result; one height set or not. */
.points-row {
  display: flex;
  align-items: center;
  position: relative;
  --steps: 62px;
  height: 26px;
  margin: 0 9px 5px;
}
.points-row > :not(.need-mark) {
  flex: 1;
  min-width: 0;
}
.points-row :deep(.invest) {
  height: 26px;
  background: var(--groove);
  box-shadow: none;
}
.points-row :deep(.invest .invest-bar) {
  background: color-mix(in srgb, var(--side) 38%, var(--groove));
}
.points-row :deep(.invest .ghost) {
  background: color-mix(in srgb, var(--side) 20%, transparent);
}
.points-row :deep(.invest .invest-val) {
  color: var(--text);
}
.points-row :deep(.step) {
  width: 28px;
  height: 26px;
  background: var(--panel);
  border: 1px solid var(--line);
}
.points-row :deep(.step:hover:not(:disabled)) {
  background: var(--hover);
}
.points-row :deep(:is(.invest, .step):focus-visible) {
  outline: 3px solid var(--focus);
}
/* Where its points start (or stop) outspeeding the other side: a line across the bar, a tap on what it says setting them. */
.need-mark {
  position: absolute;
  inset-block: -4px;
  left: calc((100% - var(--steps)) * var(--at));
  width: 3px;
  margin-left: -1px;
  background: var(--text);
  box-shadow: 0 0 0 1px var(--cell);
  pointer-events: none;
}
.need {
  flex: none;
  margin-right: -5px;
  padding: 0 6px;
  font: inherit;
  font-size: 0.85em;
  line-height: 18px;
  color: var(--text);
  white-space: nowrap;
  background: var(--panel);
  border: 1px solid var(--line);
  cursor: pointer;
}
.need:hover {
  background: var(--hover);
}
.need:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.worked-track {
  display: flex;
  align-items: center;
  gap: 2px;
  height: 26px;
  padding: 0 8px;
  color: var(--text);
  font: inherit;
  font-size: 0.875em;
  text-align: left;
  background: repeating-linear-gradient(
    -45deg,
    color-mix(in srgb, var(--side) 14%, transparent) 0 6px,
    transparent 6px 12px
  );
  border: 1px dashed color-mix(in srgb, var(--muted) 60%, var(--line));
  cursor: pointer;
}
.worked-track:hover {
  background-color: var(--hover);
}
.worked-track:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* Its modifiers: joined tiles, two to a row so every name fits on one line, the last taking what's left of its row. */
.tiles {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--line);
}
.tile,
.tiles :deep(.stepper.stepper) {
  display: flex;
  align-items: center;
  min-width: 0;
  min-height: 34px;
  font: inherit;
  font-size: 0.88em;
  color: var(--text);
  background: var(--cell);
  border: 0;
  box-shadow: none;
}
.tile {
  gap: 7px;
  padding: 4px 6px 4px 9px;
  line-height: 1.15;
  text-align: left;
  cursor: pointer;
}
.tiles > :last-child:nth-child(odd) {
  grid-column: span 2;
}
/* Three to a row where every name fits, the last taking what's left. */
@container (min-width: 400px) {
  .tiles {
    grid-template-columns: minmax(0, 1.05fr) minmax(0, 1fr) minmax(0, 1.2fr);
  }
  .tiles > :last-child:nth-child(3n) {
    grid-column: auto;
  }
  .tiles > :last-child:nth-child(3n + 2) {
    grid-column: span 2;
  }
  .tiles > :last-child:nth-child(3n + 1) {
    grid-column: span 3;
  }
}
.tile:hover {
  background: var(--hover);
}
.tile:is(.on, :active) {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
@media (hover: hover) {
  .tile.on:hover {
    background: var(--sel-hover);
  }
}
.tile:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.tiles :deep(.stepper .label) {
  flex: 1;
  padding-left: 9px;
}
.tiles :deep(.stepper .value) {
  font-weight: bold;
}
.tiles :deep(.stepper :is(.step, .value)) {
  align-self: stretch;
}
.tiles :deep(.stepper .step) {
  min-width: 28px;
  justify-content: center;
}
.tiles :deep(.stepper.on),
.tiles :deep(.stepper.on .step) {
  color: var(--sel-text);
}
.tiles :deep(.stepper.stepper.on) {
  background: var(--sel);
}
.tiles :deep(.stepper.on .step:hover:not(:disabled)) {
  background: rgb(0 0 0 / 0.12);
}
.tiles :deep(.step:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.mod-item {
  margin-block: -2px;
}
/* Room for a finger. */
@media (max-width: 720px) {
  .chip,
  .cells :deep(.segments label) {
    height: 34px;
  }
  .cells.picks :deep(.segments label) {
    height: 30px;
  }
  .need {
    line-height: 26px;
  }
  .undo {
    height: 26px;
  }
  .cell-head {
    min-height: 32px;
  }
  .points-row {
    --steps: 74px;
    height: 34px;
    margin-bottom: 9px;
  }
  .points-row :deep(:is(.invest, .step)),
  .worked-track {
    height: 34px;
  }
  .points-row :deep(.step) {
    width: 34px;
  }
}
</style>
