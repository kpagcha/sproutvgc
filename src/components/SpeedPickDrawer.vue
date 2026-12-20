<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue'
import { createReusableTemplate, useMediaQuery } from '@vueuse/core'
import { ClipboardPaste, Trash2, Users, X } from '@lucide/vue'
import { pokemon, type PokemonId } from '@/data/dex'
import { speciesOf } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { natureEffect } from '@/lib/speed'
import { togglesFor, type BuildToggle, type SpeedBuild } from '@/lib/speedBuild'
import { emptyMember, setsAs, type Member } from '@/lib/team'
import { useMeta } from '@/composables/useMeta'
import { useTeams } from '@/composables/useTeams'
import ModalDialog from '@/components/ModalDialog.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PasteSetDialog from '@/components/PasteSetDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SideDrawer from '@/components/SideDrawer.vue'
import StepBack from '@/components/StepBack.vue'
import TeamPicker from '@/components/TeamPicker.vue'

// The speed pages' picking, as the damage calculator's: a drawer beside what it's for on wide screens (`anchor`), a
// dialog on phones. First the Pokémon, from the calc's picker (`TeamPicker`: by usage, searched and filtered, the
// Pokémon picked lately and the favorites over them), or one of the reader's teams' Pokémon at its Speed build there
// (its nature's effect, its Speed points, a Choice Scarf or Iron Ball it holds; its Mega for one holding its stone);
// then, where the page gives one (the `speed` slot), its Speed: the meta's builds of it, its nature and points, or what
// of them is worked out, closed by Done. The step shown is the model: `pokemon`, `speed`, or closed.
const props = defineProps<{
  /** The one picked, if any: the picker's row marked, and the Speed step's subject. */
  id: PokemonId | null
  /** Pokémon on its team, which it can't be (nor one of their species): shown as clashing, not picked. */
  taken?: readonly PokemonId[]
  anchor?: HTMLElement | null
  /** The Speed step's heading. */
  speedTitle?: string
  /** Clear offered over the list, at the end of the row of Load from your teams. */
  clearable?: boolean
  /** The Teams page's cores: the list by each Pokémon's teams counted there (`TeamPicker`'s `counts`), no Speed. */
  counts?: ReadonlyMap<PokemonId, { n: number; share: number }>
  countsLabel?: string
  takenLabel?: string
  /** The Teams page's cores: each row's Build button (`TeamPicker`'s `buildable`), on to the `build` slot's step, for
   * `buildFor`; back from it to the list unless `buildAlone` (opened on it, from a slot's card). */
  buildable?: boolean
  buildFor?: PokemonId | null
  buildAlone?: boolean
}>()
const emit = defineEmits<{
  pick: [id: PokemonId]
  /** One of the reader's teams' Pokémon, at its build there. */
  team: [id: PokemonId, build: SpeedBuild]
  clear: []
  /** A row's Build button: the page sets `buildFor`, and the step goes on to the build. */
  build: [id: PokemonId]
}>()
const step = defineModel<'pokemon' | 'speed' | 'build' | null>('step', { required: true })
const slots = defineSlots<{ speed?: () => unknown; build?: () => unknown }>()

const { snapshot, data } = useMeta()
const { teams } = useTeams()
const wide = useMediaQuery('(min-width: 900px)')
const [DefineStep, ReuseStep] = createReusableTemplate()

const member = computed((): Member => ({ ...emptyMember(), pokemon: props.id }))
const others = computed((): Member[] => (props.taken ?? []).map((id) => ({ ...emptyMember(), pokemon: id })))
const takenSpecies = computed(() => new Set((props.taken ?? []).map(speciesOf)))
const isTaken = (id: PokemonId) => takenSpecies.value.has(speciesOf(id))

/** On to the Speed step, where there's one (shown once the page has the Pokémon); else closed. Straight on, never
 * closed in between: a dialog closed fires its close event a moment later, which would close it again. */
function clear() {
  step.value = null
  emit('clear')
}
function then() {
  step.value = slots.speed ? 'speed' : null
}
function pick(value: string) {
  const id = value as PokemonId
  if (isTaken(id)) return
  emit('pick', id)
  then()
}

// The reader's teams with a Pokémon, each one's to load at its build there.
const savedTeams = computed(() => teams.value.filter((tm) => tm.members.some((m) => m.pokemon)))
const SPEED_ITEMS: Partial<Record<string, BuildToggle>> = { choicescarf: 'scarf', ironball: 'ironball' }
function fromTeam(m: Member, close: () => void) {
  close()
  loadSet(m)
}
/** A set brought in at its Speed build (from the reader's teams, or a paste); whether it could be. */
function loadSet(m: Member): boolean {
  const id = setsAs(m)
  if (!id || isTaken(id)) return false
  const toggle = m.item ? SPEED_ITEMS[m.item] : undefined
  emit('team', id, {
    effect: m.nature ? natureEffect(m.nature) : 'neutral',
    points: m.points[5] ?? 0,
    toggles: toggle ? togglesFor(id, [toggle]) : [],
    stage: 0,
  })
  then()
  return true
}
// Load from paste, as the calc's: the picker let go for the paste, and back on its list if the paste's let go without
// one, or brings one it can't be.
const pasteOpen = shallowRef(false)
let pasteBack = false
function pasteInstead() {
  pasteBack = true
  step.value = null
  pasteOpen.value = true
}
watch(pasteOpen, (on) => {
  if (!on && pasteBack) step.value = 'pokemon'
  pasteBack = false
})
function loadPaste(m: Member) {
  if (loadSet(m)) pasteBack = false
}

const open = computed({
  get: () => !!step.value,
  set: (on) => {
    if (!on) step.value = null
  },
})
// Each step from its top.
const drawer = shallowRef<InstanceType<typeof SideDrawer> | null>(null)
const box = shallowRef<HTMLElement | null>(null)
watch(step, async () => {
  await nextTick()
  ;(drawer.value?.el ?? box.value)?.scrollTo({ top: 0 })
})
function toBuild(id: PokemonId) {
  if (isTaken(id)) return
  emit('build', id)
  step.value = 'build'
}
const label = computed(() =>
  step.value === 'speed'
    ? (props.speedTitle ?? t('speedPick.speed'))
    : step.value === 'build'
      ? t('teams.build.title')
      : t('builder.picker'),
)
</script>

<template>
  <!-- One step's content, in the drawer or the dialog. -->
  <DefineStep>
    <TeamPicker
      v-if="step === 'pokemon'"
      :member
      :others
      field="pokemon"
      :speed="!props.counts"
      :counts="props.counts"
      :counts-label="props.countsLabel"
      :taken-label="props.takenLabel"
      :buildable="props.buildable"
      :data
      :snapshot
      @pick="pick"
      @build="toBuild"
      @close="step = null"
    >
      <div class="quick">
        <div class="quick-load">
          <button type="button" class="btn quiet small" @click="pasteInstead">
            <ClipboardPaste :size="14" aria-hidden="true" /><span>{{ t('calc.paste') }}</span>
          </button>
          <OptionsMenu
            v-if="savedTeams.length"
            :title="t('calc.fromTeams')"
            :label="t('calc.fromTeams')"
            :icon="Users"
            align="left"
          >
            <template #default="{ close }">
              <div class="load">
                <div v-for="tm in savedTeams" :key="tm.id" class="load-team">
                  <span class="load-team-name">{{ tm.name || t('builder.untitled') }}</span>
                  <span class="load-team-mons">
                    <template v-for="(m, i) in tm.members" :key="i">
                      <button
                        v-if="m.pokemon"
                        v-tip="refName(pokemon(m.pokemon))"
                        type="button"
                        class="load-mon"
                        :class="{ clash: isTaken(setsAs(m)!) }"
                        :aria-label="refName(pokemon(m.pokemon))"
                        @click="fromTeam(m, close)"
                      >
                        <PokemonIcon :id="m.pokemon" />
                      </button>
                    </template>
                  </span>
                </div>
              </div>
            </template>
          </OptionsMenu>
          <!-- Clear on the same row, at its end. -->
          <button v-if="props.clearable && props.id" type="button" class="btn quiet small quick-clear" @click="clear">
            <Trash2 :size="14" aria-hidden="true" /><span>{{ t('speed.clear') }}</span>
          </button>
        </div>
        <p class="or muted">{{ t('calc.orPick') }}</p>
      </div>
    </TeamPicker>
    <div v-else-if="step === 'speed' && props.id" class="speed-step">
      <div class="picker-head">
        <StepBack @back="step = 'pokemon'" />
        <h2>{{ label }}</h2>
        <button type="button" class="close" :aria-label="t('builder.closePicker')" @click="step = null">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
      <p class="subject"><PokemonIcon :id="props.id" />{{ refName(pokemon(props.id)) }}</p>
      <slot name="speed" />
      <div class="done-row">
        <button type="button" class="done" @click="step = null">{{ t('speedPick.done') }}</button>
      </div>
    </div>
    <!-- A Pokémon's build, the page's (`build`), under a heading as the Speed step's. -->
    <div v-else-if="step === 'build' && props.buildFor" class="speed-step">
      <div class="picker-head">
        <StepBack v-if="!props.buildAlone" @back="step = 'pokemon'" />
        <h2>{{ label }}</h2>
        <button type="button" class="close" :aria-label="t('builder.closePicker')" @click="step = null">
          <X :size="18" aria-hidden="true" />
        </button>
      </div>
      <p class="subject"><PokemonIcon :id="props.buildFor" />{{ refName(pokemon(props.buildFor)) }}</p>
      <slot name="build" />
    </div>
  </DefineStep>

  <SideDrawer v-if="wide" ref="drawer" :open :anchor="props.anchor" :label defer @close="step = null">
    <ReuseStep />
  </SideDrawer>
  <ModalDialog v-else v-model:open="open" :label fill>
    <div v-if="step" ref="box" class="panel picker-dialog"><ReuseStep /></div>
  </ModalDialog>
  <PasteSetDialog v-model:open="pasteOpen" @load="loadPaste" />
</template>

<style scoped>
.picker-dialog {
  width: min(560px, 100vw - 24px);
  max-height: 100%;
  overflow: auto;
}
/* The reader's teams' way over the list, as the calc's picker has it. */
.quick {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.quick-load {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
/* Its two buttons one height, their words centered by their capitals rather than their line (whose room under the
   baseline left them sitting high), level with their icons. */
.quick-load :deep(.btn) {
  height: 28px;
}
.quick-load :deep(.btn > span) {
  text-box: trim-both cap alphabetic;
}
/* Clear at the row's end, on the row of the teams' button. */
.quick-clear {
  flex: none;
  gap: 4px;
  margin-left: auto;
}
.quick-load :deep(.options-menu) {
  position: static;
}
.quick-load :deep(.pop) {
  max-width: 100%;
}
.load {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 220px;
}
.load-team {
  display: flex;
  flex-direction: column;
  padding: 2px 6px;
}
.load-team-name {
  overflow: hidden;
  font-size: 0.875em;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.load-team-mons {
  display: flex;
  flex-wrap: wrap;
}
.load-mon {
  display: flex;
  padding: 0;
  line-height: 0;
  background: none;
  border: 1px solid transparent;
  cursor: pointer;
}
.load-mon:hover {
  background: var(--hover);
  border-color: var(--border);
}
/* On its team already: faded, not picked. */
.load-mon.clash {
  opacity: 0.35;
  cursor: not-allowed;
}
.or {
  display: flex;
  align-items: center;
  gap: 10px;
  margin: 0;
  font-size: 0.875em;
}
.or::before,
.or::after {
  content: '';
  flex: 1;
  border-top: 1px solid var(--border);
}
/* Its Speed: the page's controls for it under a heading as the picker's, Done at its foot. */
.speed-step {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.picker-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.picker-head h2 {
  flex: 1;
  margin: 0;
  font-size: calc(13px * var(--display-scale, 1) * var(--text-scale));
}
.close {
  padding: 2px;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.subject {
  --icon-scale: 1;
  display: flex;
  align-items: center;
  gap: 6px;
  margin: 0;
  font-weight: bold;
}
.done-row {
  display: flex;
  justify-content: flex-end;
  margin-top: 12px;
}
/* Closing it, as the damage calculator's stat points' step does (`PointsPicker`'s `.done`): as wide as its label, a
   2px ink border on the alternate panel, bold, no hard shadow. */
.done {
  display: inline-flex;
  align-items: center;
  min-height: 30px;
  padding: 2px 14px;
  color: var(--text);
  font: inherit;
  font-size: 0.9375em;
  font-weight: bold;
  background: var(--panel-alt);
  border: 2px solid var(--ink);
  cursor: pointer;
}
.done:hover {
  background: var(--hover);
}
.done:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}
</style>
