<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import type { MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import { effectName, monName } from '@/lib/sim/words'
import type { Action, Actions, Ask, BattleView, MonRef, MoveOption, SideId, SlotAsk } from '@/lib/sim/types'
import TypeIcon from '@/components/TypeIcon'

// What both sides do next: for each Pokémon on the field a move (with its target, where it's to be chosen, and whether
// it Mega Evolves) or a switch, or who comes in for one that left. Played once every one has its choice.
const props = defineProps<{ ask: Ask; view: BattleView; busy: boolean }>()
const emit = defineEmits<{ play: [actions: Actions] }>()

const SIDES = ['p1', 'p2'] as const
const picked = shallowRef<Record<SideId, (Action | null)[]>>({ p1: [], p2: [] })
watch(
  () => props.ask,
  () => (picked.value = { p1: [null, null], p2: [null, null] }),
  { immediate: true },
)
const set = (side: SideId, i: number, a: Action | null) =>
  (picked.value = { ...picked.value, [side]: picked.value[side].map((x, k) => (k === i ? a : x)) })

const forced = computed(() => SIDES.some((s) => props.ask.sides[s].slots.some((x) => x.kind === 'switch')))

const at = (side: SideId, slot: number) =>
  props.view.mons.find((m) => m.ref.startsWith(side) && m.slot === slot && !m.fainted)
/** The Pokémon a move can be aimed at, by Showdown's place; none when it isn't to be chosen. */
function targetsOf(side: SideId, i: number, m: MoveOption): { loc: number; ref: MonRef }[] {
  const foe = side === 'p1' ? 'p2' : 'p1'
  const of = (s: SideId, slots: number[], sign: 1 | -1) =>
    slots.flatMap((k) => {
      const mon = at(s, k)
      return mon ? [{ loc: sign * (k + 1), ref: mon.ref }] : []
    })
  if (m.target === 'normal' || m.target === 'any') return [...of(foe, [0, 1], 1), ...of(side, [1 - i], -1)]
  if (m.target === 'adjacentFoe') return of(foe, [0, 1], 1)
  if (m.target === 'adjacentAllyOrSelf') return of(side, [0, 1], -1)
  return []
}
function pickMove(side: SideId, i: number, m: MoveOption) {
  const now = picked.value[side][i]
  const targets = targetsOf(side, i, m)
  const foes = targets.filter((x) => x.loc > 0)
  // With one opponent left, that's who it's aimed at until told otherwise.
  const target = targets.length === 1 ? targets[0]!.loc : foes.length === 1 ? foes[0]!.loc : undefined
  set(side, i, { do: 'move', move: m.id, target, mega: now?.do === 'move' && now.mega })
}
const moveOf = (side: SideId, i: number) => {
  const a = picked.value[side][i]
  return a?.do === 'move' ? a : null
}
const picking = (side: SideId, i: number, slot: SlotAsk) => {
  const a = moveOf(side, i)
  const m = a && slot.kind === 'move' ? slot.moves.find((x) => x.id === a.move) : undefined
  return m ? targetsOf(side, i, m) : []
}
function aim(side: SideId, i: number, target: number) {
  const a = moveOf(side, i)
  if (a) set(side, i, { ...a, target })
}
/** One Pokémon of a side Mega Evolves: turning it on for one turns it off for the other. */
function toggleMega(side: SideId, i: number) {
  const on = !moveOf(side, i)?.mega
  picked.value = {
    ...picked.value,
    [side]: picked.value[side].map((a, k) => (a?.do === 'move' ? { ...a, mega: k === i && on } : a)),
  }
}
const comingIn = (side: SideId, i: number, ref: MonRef) =>
  picked.value[side].some((a, k) => k !== i && a?.do === 'switch' && a.to === ref)

/** Whether a slot still has something to choose. */
function missing(side: SideId, i: number): boolean {
  const { slots, bench } = props.ask.sides[side]
  const slot = slots[i]!
  const a = picked.value[side][i]
  if (slot.kind === 'none') return false
  // Two fainted and one left to come in: the other place stays empty.
  if (slot.kind === 'switch' && !a) return !bench.every((ref) => comingIn(side, i, ref))
  if (!a) return true
  return a.do === 'move' && a.target === undefined && picking(side, i, slot).length > 0
}
const ready = computed(() => SIDES.every((s) => props.ask.sides[s].slots.every((_, i) => !missing(s, i))))
function play() {
  const of = (s: SideId) => picked.value[s].map((a): Action => a ?? { do: 'pass' })
  emit('play', { p1: of('p1'), p2: of('p2') })
}
const typeOf = (id: string) => (id in MOVES ? MOVES[id as MoveId].type : null)
const hp = (ref: MonRef) => {
  const m = props.view.mons.find((x) => x.ref === ref)!
  return `${Math.ceil((m.hp / m.maxhp) * 100)}%`
}
</script>

<template>
  <form class="choices" @submit.prevent="play">
    <div class="sides">
      <template v-for="s in SIDES" :key="s">
        <div v-if="ask.sides[s].slots.some((x) => x.kind !== 'none')" class="side">
          <template v-for="(slot, i) in ask.sides[s].slots" :key="i">
            <fieldset v-if="slot.kind !== 'none'">
              <legend>{{ monName(view, slot.mon) }}</legend>
              <template v-if="slot.kind === 'move'">
                <div class="moves">
                  <button
                    v-for="m in slot.moves"
                    :key="m.id"
                    type="button"
                    class="cell"
                    :class="{ on: moveOf(s, i)?.move === m.id }"
                    :aria-pressed="moveOf(s, i)?.move === m.id"
                    :disabled="m.disabled"
                    @click="pickMove(s, i, m)"
                  >
                    <TypeIcon v-if="typeOf(m.id)" :type="typeOf(m.id)!" />
                    <span class="name">{{ effectName(m.id) }}</span>
                    <small v-if="m.pp !== undefined">{{ m.pp }}/{{ m.maxpp }}</small>
                  </button>
                </div>
                <div v-if="picking(s, i, slot).length" class="row" role="group" :aria-label="t('sim.target')">
                  <span class="muted">{{ t('sim.target') }}</span>
                  <button
                    v-for="x in picking(s, i, slot)"
                    :key="x.loc"
                    type="button"
                    class="cell small"
                    :class="{ on: moveOf(s, i)?.target === x.loc }"
                    :aria-pressed="moveOf(s, i)?.target === x.loc"
                    @click="aim(s, i, x.loc)"
                  >
                    {{ monName(view, x.ref) }}
                  </button>
                </div>
                <div v-if="slot.mega && moveOf(s, i)" class="row">
                  <button
                    type="button"
                    class="cell small"
                    :class="{ on: moveOf(s, i)!.mega }"
                    :aria-pressed="!!moveOf(s, i)!.mega"
                    @click="toggleMega(s, i)"
                  >
                    {{ t('sim.megaEvolve') }}
                  </button>
                </div>
              </template>
              <div
                v-if="slot.kind === 'switch' || slot.canSwitch"
                class="row"
                role="group"
                :aria-label="t(slot.kind === 'switch' ? 'sim.sendIn' : 'sim.switchTo')"
              >
                <span class="muted">{{ t(slot.kind === 'switch' ? 'sim.sendIn' : 'sim.switchTo') }}</span>
                <button
                  v-for="ref in ask.sides[s].bench"
                  :key="ref"
                  type="button"
                  class="cell small"
                  :class="{ on: picked[s][i]?.do === 'switch' && (picked[s][i] as { to: MonRef }).to === ref }"
                  :aria-pressed="picked[s][i]?.do === 'switch' && (picked[s][i] as { to: MonRef }).to === ref"
                  :disabled="comingIn(s, i, ref)"
                  @click="set(s, i, { do: 'switch', to: ref })"
                >
                  {{ monName(view, ref) }} <small>{{ hp(ref) }}</small>
                </button>
              </div>
            </fieldset>
          </template>
        </div>
      </template>
    </div>
    <button type="submit" class="btn primary" :disabled="!ready || busy">
      {{ t(forced ? 'sim.playSwitch' : 'sim.play') }}
    </button>
  </form>
</template>

<style scoped>
.choices {
  container-type: inline-size;
  display: grid;
  gap: 16px;
  justify-items: start;
}
.sides {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  width: 100%;
}
.side {
  display: grid;
  align-content: start;
  gap: 16px;
}
fieldset {
  display: grid;
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  margin-bottom: 6px;
  padding: 0;
  font-weight: bold;
}
.moves {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  font-size: 0.92em;
}
.cell {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 34px;
  padding: 4px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.cell.small {
  min-height: 28px;
}
.cell .name {
  flex: 1;
  min-width: 0;
}
.cell small {
  font-variant-numeric: tabular-nums;
}
.cell:hover:not(:disabled) {
  background: var(--hover);
}
.cell.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.cell:disabled {
  color: var(--muted);
  background: none;
  cursor: default;
}
/* By the room it has rather than the window's: beside the log, or alone. */
@container (max-width: 520px) {
  .sides {
    grid-template-columns: minmax(0, 1fr);
  }
}
@media (max-width: 720px) {
  .cell.small {
    min-height: 34px;
  }
}
</style>
