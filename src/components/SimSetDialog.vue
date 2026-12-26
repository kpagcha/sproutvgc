<script setup lang="ts">
import { computed, nextTick, shallowRef, watch } from 'vue'
import { createReusableTemplate, useMediaQuery } from '@vueuse/core'
import { pokemon, type AbilityId, type ItemId, type MoveId, type PokemonId } from '@/data/dex'
import { POKEMON } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { commonForme, commonSets } from '@/lib/commonSet'
import { withPoints } from '@/lib/sim/setup'
import { emptyMember, nextField, pickedAs, setsAs, type Field, type Member } from '@/lib/team'
import { confirmDialog } from '@/composables/useConfirm'
import { useMeta } from '@/composables/useMeta'
import { useStepBack } from '@/composables/useStepBack'
import { useTournamentBuilds } from '@/composables/useTournamentBuilds'
import CommonSetOffer from '@/components/CommonSetOffer.vue'
import LoadSet from '@/components/LoadSet.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import SideDrawer from '@/components/SideDrawer.vue'
import TeamPicker from '@/components/TeamPicker.vue'
import TeamSlot from '@/components/TeamSlot.vue'

// A Pokémon's set in the battle simulator, picked as the team builder's are: a drawer beside its place on wide screens
// (`anchor`), a dialog on phones. An empty place's goes through the parts, the Pokémon first (or a whole set, pasted, of
// the reader's teams or a common one, which closes it); a set there already opens on its card, each part a way to its
// step. It needs a move at least: before a battle each pick is kept as it's made (`save`) from its first move on, and let
// go before that, the place is as it was. In one (`replay`) nothing's changed until it's done, the
// battle then played again with it. Its Mega is the battle's: the card shows the Pokémon as it comes in.
const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{
  member: Member
  others: readonly Member[]
  side: 'yours' | 'opponent'
  anchor?: HTMLElement | null
  replay?: boolean
}>()
const emit = defineEmits<{ save: [member: Member]; remove: [] }>()

const { data, snapshot } = useMeta()
const builds = useTournamentBuilds(snapshot)
const wide = useMediaQuery('(min-width: 900px)')
const [DefineSet, ReuseSet] = createReusableTemplate()

const draft = shallowRef<Member>(emptyMember())
const ready = computed(() => !!draft.value.pokemon && draft.value.moves.some(Boolean))
/** The part being picked: `back`, from the stat points' step, to go back to; `common`, the Pokémon just picked, whose
 * common sets are offered. None: its card. `at` tells one opening's steps from the last's. */
interface Step {
  at: number
  field: Field
  back?: Field
  common?: PokemonId
}
const step = shallowRef<Step | null>(null)
const { canBack, back } = useStepBack(step, (s) => s.at)
/** Opened on an empty place. */
const fresh = shallowRef(false)
let at = 0
watch(
  open,
  (on) => {
    if (!on) return
    at++
    draft.value = props.member
    fresh.value = !props.member.pokemon
    step.value = fresh.value ? { at, field: 'pokemon' } : null
  },
  { immediate: true },
)
const show = (field: Field, more: Partial<Step> = {}) => (step.value = { at, field, ...more })
function change(patch: Partial<Member>) {
  draft.value = { ...draft.value, ...patch }
  if (!props.replay && ready.value) emit('save', draft.value)
}
/** On to the next part, or with none left closed, or back to the card it was opened on. */
function next(field: Field | null, more?: Partial<Step>) {
  if (field !== null) show(field, more)
  else if (fresh.value && !ready.value) show(0)
  else if (fresh.value && !props.replay) open.value = false
  else step.value = null
}

function pick(value: string) {
  const s = step.value
  if (!s) return
  const f = s.field
  const m = draft.value
  let common: PokemonId | undefined
  if (f === 'pokemon') {
    const id = value as PokemonId
    const { pokemon: base, item } = pickedAs(id)
    if (base !== m.pokemon) {
      // Another Pokémon: a set of its own. One with a single ability has it already.
      const abilities = POKEMON[base].abilities
      const ability = abilities.length === 1 ? abilities[0]! : null
      change({ ...emptyMember(), pokemon: base, item: item ?? null, ability })
      common = commonForme(id, builds.value)
    } else if (id !== setsAs(m)) {
      // Its Mega, holding its stone, or back from it, the rest of its set kept.
      change({ item: item ?? null })
      common = commonForme(id, builds.value)
    }
  } else if (f === 'item') change({ item: (value || null) as ItemId | null })
  else if (f === 'ability') change({ ability: value as AbilityId })
  else if (f === 'nature') change({ nature: value })
  else if (typeof f === 'number') {
    const mv = (value || null) as MoveId | null
    if (mv && m.moves.includes(mv) && m.moves[f] !== mv) return
    change({ moves: m.moves.map((x, i) => (i === f ? mv : x)) })
  }
  next(s.back ?? nextField(draft.value, f), common && { common })
}
/** The part left as it is, its moves all at once. */
function skip() {
  const f = step.value?.field
  if (f !== undefined) next(nextField(draft.value, typeof f === 'number' ? 3 : f))
}
function goBack() {
  if (canBack.value) back()
  else step.value = null
}

// ---------- A whole set ----------
const pasting = shallowRef(false)
/** A set brought in whole, once confirmed where it replaces one: done with, but in a battle, or with no moves. */
async function load(m: Member) {
  const had = draft.value
  if (had.pokemon && had.moves.some(Boolean) && !props.replay) {
    const message = t('calc.replaceConfirm', { name: refName(pokemon(had.pokemon)) })
    if (!(await confirmDialog({ message, confirm: t('calc.replace') }))) return
  }
  const whole = JSON.parse(JSON.stringify(m)) as Member
  change(whole.points.some(Boolean) ? whole : withPoints(whole, data.value))
  if (!whole.moves.some(Boolean)) next(nextField(draft.value, 'pokemon'))
  else if (props.replay) step.value = null
  else open.value = false
}
const offered = computed(() => (step.value?.common ? commonSets(step.value.common, data.value, builds.value) : []))
function loadCommon(i: number) {
  const set = offered.value[i]
  if (!set) return
  change(set.member)
  if (props.replay) step.value = null
  else open.value = false
}

const spreads = computed(() => (draft.value.pokemon ? data.value?.[setsAs(draft.value)!]?.spreads : undefined))
function clear() {
  open.value = false
  emit('remove')
}
function done() {
  open.value = false
  if (props.replay) emit('save', draft.value)
}
/** Not by the Escape that closes the paste's dialog over it. */
function close() {
  if (!pasting.value) open.value = false
}

// Each part from its top.
const drawer = shallowRef<InstanceType<typeof SideDrawer> | null>(null)
const box = shallowRef<HTMLElement | null>(null)
watch(step, async () => {
  await nextTick()
  ;(drawer.value?.el ?? box.value)?.scrollTo({ top: 0 })
})
</script>

<template>
  <DefineSet>
    <div class="set-edit">
      <TeamPicker
        v-if="step"
        :member="draft"
        :others
        :field="step.field"
        :side
        :data
        :snapshot
        :spreads
        :can-back="canBack || !fresh"
        :can-skip="!step.back && (fresh || !!step.common) && (typeof step.field !== 'number' || ready)"
        :set-of="offered.length ? step.common : undefined"
        no-done
        @pick="pick"
        @skip="skip"
        @back="goBack"
        @change="change"
        @nature="show('nature', { back: 'points' })"
        @close="open = false"
      >
        <LoadSet v-if="step.field === 'pokemon'" v-model:pasting="pasting" @load="load" />
        <CommonSetOffer v-if="offered.length" :sets="offered" :first="step.field" @load="loadCommon" />
      </TeamPicker>
      <ul v-else>
        <TeamSlot :member="draft" :active="null" no-menu @field="show($event)" @change="change" />
      </ul>
      <!-- Always in sight, whatever's being picked. -->
      <div v-if="draft.pokemon" class="foot">
        <button v-if="replay" type="button" class="btn" @click="open = false">{{ t('builder.cancel') }}</button>
        <button v-else-if="member.pokemon" type="button" class="btn quiet clear" @click="clear">
          {{ t('builder.clearSlot') }}
        </button>
        <span v-if="!ready" class="muted">{{ t('sim.need.move') }}</span>
        <button type="button" class="btn primary" :disabled="!ready" @click="done">
          {{ t(replay ? 'sim.replay' : 'sim.done') }}
        </button>
      </div>
    </div>
  </DefineSet>

  <SideDrawer
    v-if="wide"
    ref="drawer"
    :open
    :anchor
    :from="side === 'yours' ? 'right' : 'left'"
    :label="t('sim.set')"
    defer
    @close="close"
  >
    <ReuseSet />
  </SideDrawer>
  <ModalDialog v-else v-model:open="open" :label="t('sim.set')" :fill="!!step && step.field !== 'points'">
    <div v-if="open" ref="box" class="panel box"><ReuseSet /></div>
  </ModalDialog>
</template>

<style scoped>
.box {
  overflow: auto;
}
.set-edit {
  display: flex;
  flex-direction: column;
  min-height: 100%;
}
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
/* Stuck to the foot of what scrolls, over its padding. */
.foot {
  position: sticky;
  bottom: calc(-1 * var(--panel-pad));
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  margin: auto calc(-1 * var(--panel-pad)) calc(-1 * var(--panel-pad));
  padding: 10px var(--panel-pad);
  background: var(--panel);
  border-top: 1px solid var(--border);
}
.set-edit > :not(.foot) {
  margin-bottom: 16px;
}
.clear {
  margin-right: auto;
  color: var(--bad) !important;
}
</style>
