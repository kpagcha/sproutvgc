<script setup lang="ts">
import { computed, nextTick, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { ArrowLeftRight, ChevronDown, Dices, Percent, Play, Undo2 } from '@lucide/vue'
import type { MoveId, PokemonId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { t, type MessageKey } from '@/i18n'
import { effectName, mark, monName, partsOf, plainName } from '@/lib/sim/words'
import { expectedOf, type Expected } from '@/lib/sim/damage'
import { stoneMega, type Member } from '@/lib/team'
import type { Action, Actions, Ask, BattleView, MonRef, MoveOption, SideId, SlotAsk } from '@/lib/sim/types'
import SimName from '@/components/SimName.vue'
import SimReady from '@/components/SimReady.vue'
import SimText from '@/components/SimText.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SimDamage from '@/components/SimDamage.vue'
import StepBack from '@/components/StepBack.vue'
import TypeIcon from '@/components/TypeIcon'

// The turn's choices as the game asks them, one at a time: each of the reader's Pokémon, then each of the opponent's,
// its move, then who it's aimed at; the band in the color of the side choosing, as the pickers'. Over them, everyone's
// choice so far, each a way back to it. The last one made, the turn is there to play. Pokémon coming in for those that
// left go straight in.
const props = defineProps<{
  ask: Ask
  view: BattleView
  /** The sets brought, for the damage expected. */
  members: Record<SideId, readonly Member[]>
  busy: boolean
  /** The choices of a step taken back: made again, to change one or play them. */
  kept?: Actions | null
  /** The outcomes that step had chosen. */
  keptRolls?: Record<string, string>
  /** What taking the last step back is called; none to take back. */
  undo?: string
}>()
const emit = defineEmits<{ play: [actions: Actions, chosen: Record<string, string>]; undo: [] }>()

const SIDES = ['p1', 'p2'] as const
type Asked = Exclude<SlotAsk, { kind: 'none' }>
interface Place {
  side: SideId
  i: number
  slot: Asked
}
const places = computed(() =>
  SIDES.flatMap((side) =>
    props.ask.sides[side].slots.flatMap((slot, i): Place[] => (slot.kind === 'none' ? [] : [{ side, i, slot }])),
  ),
)
const forced = computed(() => places.value.some((p) => p.slot.kind === 'switch'))

/** Everyone's place in the row of choices, a side a line: asked, out but with nothing to choose (Tatsugiri in Dondozo's
 * mouth), or empty, so the others keep theirs. */
const chips = computed(() =>
  SIDES.filter((side) => places.value.some((p) => p.side === side)).flatMap((side) =>
    [0, 1].map((i) => {
      const k = places.value.findIndex((p) => p.side === side && p.i === i)
      const idle = props.view.mons.find((m) => m.ref.startsWith(side) && m.slot === i && m.on.includes('commanding'))
      return { key: `${side}${i}`, side, k, p: places.value[k], idle: idle?.ref }
    }),
  ),
)

const picked = shallowRef<Record<SideId, (Action | null)[]>>({ p1: [], p2: [] })
/** The place on each side that Mega Evolves. */
const mega = shallowRef<Record<SideId, number | null>>({ p1: null, p2: null })
/** Where it's at: a place, or past the last, ready to play. */
const at = shallowRef(0)
/** Its move picked, who it's aimed at to pick. */
const aiming = shallowRef(false)

const at_ = (side: SideId, i: number) => picked.value[side][i] ?? null
const set = (p: Place, a: Action | null) =>
  (picked.value = { ...picked.value, [p.side]: [0, 1].map((k) => (k === p.i ? a : at_(p.side, k))) })
const comingIn = (p: Place, ref: MonRef) =>
  picked.value[p.side].some((a, k) => k !== p.i && a?.do === 'switch' && a.to === ref)

const monAt = (side: SideId, slot: number) =>
  props.view.mons.find((m) => m.ref.startsWith(side) && m.slot === slot && !m.fainted && !m.on.includes('commanding'))
/** The Pokémon a move can be aimed at, by Showdown's place; none when it isn't to be chosen. */
function targetsOf({ side, i }: Place, m: MoveOption | undefined): { loc: number; ref: MonRef }[] {
  const foe = side === 'p1' ? 'p2' : 'p1'
  const of = (s: SideId, slots: number[], sign: 1 | -1) =>
    slots.flatMap((k) => {
      const mon = monAt(s, k)
      return mon ? [{ loc: sign * (k + 1), ref: mon.ref }] : []
    })
  if (m?.target === 'normal' || m?.target === 'any') return [...of(foe, [0, 1], 1), ...of(side, [1 - i], -1)]
  if (m?.target === 'adjacentFoe') return of(foe, [0, 1], 1)
  if (m?.target === 'adjacentAllyOrSelf') return of(side, [0, 1], -1)
  return []
}
const optionOf = (p: Place, a: Action | null) =>
  a?.do === 'move' && p.slot.kind === 'move' ? p.slot.moves.find((m) => m.id === a.move) : undefined

/** Whether a place still has something to choose. */
function missing(p: Place): boolean {
  const a = at_(p.side, p.i)
  // Two fainted and one left to come in: the other place stays empty.
  if (!a) return !(p.slot.kind === 'switch' && props.ask.sides[p.side].bench.every((ref) => comingIn(p, ref)))
  return a.do === 'move' && a.target === undefined && targetsOf(p, optionOf(p, a)).length > 0
}
const now = computed(() => places.value[at.value])

// ---------- From one to the next ----------
const root = useTemplateRef<HTMLElement>('root')
const title = useTemplateRef<HTMLElement>('title')
const playButton = useTemplateRef<{ focus: () => void }>('playButton')
/** What was pressed goes away with its step: the focus goes on to the next one's heading, or to Play. */
async function show(place: number, aim = false) {
  const held = root.value?.contains(document.activeElement)
  at.value = place
  aiming.value = aim
  // Its moves stay as the targets come in under them: so does the focus.
  if (!held || aim) return
  await nextTick()
  if (playButton.value) playButton.value.focus()
  else title.value?.focus({ preventScroll: true })
}
function next() {
  const list = places.value
  const after = list.findIndex((p, k) => k > at.value && missing(p))
  const any = after < 0 ? list.findIndex(missing) : after
  if (any >= 0) void show(any)
  else if (forced.value) play()
  else void show(list.length)
}
function back() {
  if (aiming.value) void show(at.value)
  else void show(Math.max(0, at.value - 1))
}
function pickMove(p: Place, m: MoveOption) {
  // The one picked, pressed again while aiming: back to every move.
  if (aiming.value && picks(p, m.id)) return void (aiming.value = false)
  const targets = targetsOf(p, m)
  const was = at_(p.side, p.i)
  const kept = was?.do === 'move' && was.move === m.id ? was.target : undefined
  set(p, { do: 'move', move: m.id, target: targets.length === 1 ? targets[0]!.loc : kept })
  if (targets.length > 1) void show(at.value, true)
  else next()
}
function aim(p: Place, target: number) {
  const a = at_(p.side, p.i)
  if (a?.do === 'move') set(p, { ...a, target })
  next()
}
function sendIn(p: Place, to: MonRef) {
  set(p, { do: 'switch', to })
  if (mega.value[p.side] === p.i) mega.value = { ...mega.value, [p.side]: null }
  next()
}
/** What the one choosing Mega Evolves into. */
const megaOf = computed(() => {
  const p = now.value
  const m = p?.slot.kind === 'move' ? props.members[p.side][Number(p.slot.mon.slice(3))] : undefined
  return m ? stoneMega(m) : null
})
/** One Pokémon of a side Mega Evolves: on for one, it's off for the other. */
const toggleMega = (p: Place) => (mega.value = { ...mega.value, [p.side]: mega.value[p.side] === p.i ? null : p.i })

const made = computed((): Actions => {
  const of = (side: SideId) =>
    [0, 1].map((i): Action => {
      const a = at_(side, i)
      return !a ? { do: 'pass' } : a.do === 'move' ? { ...a, mega: mega.value[side] === i } : a
    })
  return { p1: of('p1'), p2: of('p2') }
})
/** The outcomes set for the turn, by their rolls' keys; those of a choice since changed just don't come up. */
const chosen = shallowRef<Record<string, string>>({})
const play = () => emit('play', made.value, chosen.value)

watch(
  () => props.ask,
  () => {
    const kept = (side: SideId) =>
      [0, 1].map((i) => {
        const a = props.kept?.[side][i]
        const p = places.value.find((x) => x.side === side && x.i === i)
        return a && a.do !== 'pass' && p ? a : null
      })
    picked.value = { p1: kept('p1'), p2: kept('p2') }
    const evolving = (side: SideId) => {
      const i = picked.value[side].findIndex((a) => a?.do === 'move' && a.mega)
      return i < 0 ? null : i
    }
    mega.value = { p1: evolving('p1'), p2: evolving('p2') }
    aiming.value = false
    chosen.value = { ...props.keptRolls }
    const first = places.value.findIndex(missing)
    at.value = first >= 0 ? first : forced.value ? 0 : places.value.length
  },
  { immediate: true },
)
onMounted(() => root.value?.scrollIntoView?.({ block: 'nearest' }))

// ---------- The damage expected ----------
const expected = (p: Place, m: MoveOption, ally: boolean) =>
  expectedOf(props.view, props.members, p.slot.mon, m, mega.value[p.side] === p.i, ally)
/** What each move of the one choosing would do, by the move's ID. */
const damage = computed(() => {
  const p = now.value
  if (p?.slot.kind !== 'move') return new Map<string, Expected[]>()
  return new Map(p.slot.moves.map((m) => [m.id, expected(p, m, false)]))
})
/** What the one being aimed would, its ally too. */
const aimed = computed(() => {
  const p = now.value
  const m = aiming.value && p ? optionOf(p, at_(p.side, p.i)) : undefined
  return m ? expected(p!, m, true) : []
})
const aimedAt = (ref: MonRef) => aimed.value.filter((x) => x.target === ref)

// ---------- In words ----------
const typeOf = (id: string) => (id in MOVES ? MOVES[id as MoveId].type : null)
const mon = (ref: MonRef) => props.view.mons.find((x) => x.ref === ref)!
const icon = (ref: MonRef) => (mon(ref).species in POKEMON ? (mon(ref).species as PokemonId) : null)
const hp = (ref: MonRef) => `${Math.ceil((mon(ref).hp / mon(ref).maxhp) * 100)}%`
/** Everyone a move that isn't aimed hits, where it's more than its user. */
function spreadOf({ side, i }: Place, m: MoveOption | undefined): MonRef[] {
  if (m?.target !== 'allAdjacentFoes' && m?.target !== 'allAdjacent') return []
  const foes = [0, 1].map((k) => monAt(side === 'p1' ? 'p2' : 'p1', k))
  return [...foes, m.target === 'allAdjacent' ? monAt(side, 1 - i) : undefined].flatMap((x) => (x ? [x.ref] : []))
}
/** Whom a move that isn't aimed is for, on its button, when no damage there says it. */
const FOR: Record<string, MessageKey> = {
  self: 'sim.for.self',
  adjacentAlly: 'sim.for.ally',
  allies: 'sim.for.side',
  allySide: 'sim.for.side',
  allyTeam: 'sim.for.team',
  foeSide: 'sim.for.foeSide',
  allAdjacentFoes: 'sim.for.foes',
  allAdjacent: 'sim.for.others',
  all: 'sim.for.field',
}
/** What leaves the others for the one it's held to, rather than ruling some out. */
const LOCKS = new Set(['choiceband', 'choicescarf', 'choicespecs', 'encore', 'gorillatactics'])
const whyText = (why: string) =>
  why === 'pp' ? t('sim.why.pp') : t(LOCKS.has(why) ? 'sim.why.locked' : 'sim.why', { what: effectName(why) })
const forText = (m: MoveOption) => (m.target && FOR[m.target] ? t(FOR[m.target]!) : '')
function choiceText(p: Place): string {
  const a = at_(p.side, p.i)
  if (a?.do === 'switch') return t('sim.switchesTo', { name: mark(a.to) })
  if (a?.do !== 'move') return ''
  const target = targetsOf(p, optionOf(p, a)).find((x) => x.loc === a.target)
  const name = effectName(a.move)
  const hits = target ? [target.ref] : spreadOf(p, optionOf(p, a))
  const said = hits.length ? t('sim.moveOn', { move: name, target: hits.map(mark).join(' ') }) : name
  return mega.value[p.side] === p.i ? `${t('sim.mega')} ${said}` : said
}
/** The same, read out. */
const spoken = (text: string) =>
  partsOf(text)
    .map((x) => (typeof x === 'string' ? x : monName(props.view, x.mon)))
    .join('')
const heading = computed(() => {
  const p = now.value
  if (!p) return t('sim.ready')
  const name = plainName(props.view, p.slot.mon)
  const theirs = p.side === 'p2'
  const a = at_(p.side, p.i)
  if (aiming.value && a?.do === 'move') return t('sim.aim', { move: effectName(a.move) })
  if (p.slot.kind === 'switch') return t(theirs ? 'sim.whoComesInTheirs' : 'sim.whoComesIn', { name })
  return t(theirs ? 'sim.whatWillTheirs' : 'sim.whatWill', { name })
})
/** Where the one choosing aims already, come back to. */
const aimedLoc = computed(() => {
  const p = now.value
  const a = p && at_(p.side, p.i)
  return a?.do === 'move' ? a.target : undefined
})
const picks = (p: Place, what: string) => {
  const a = at_(p.side, p.i)
  return a?.do === 'move' ? a.move === what : a?.do === 'switch' && a.to === what
}
</script>

<template>
  <section ref="root" class="panel banded choices" :class="now ? now.side : 'grey'">
    <h2 class="band">
      <StepBack v-if="at > 0 || aiming" @back="back" />
      <span ref="title" class="heading" tabindex="-1">{{ heading }}</span>
      <button v-if="undo" type="button" class="undo" :disabled="busy" @click="emit('undo')">
        <Undo2 :size="14" aria-hidden="true" /><span>{{ undo }}</span>
      </button>
    </h2>
    <!-- Everyone's choice so far: a way back to any of them. -->
    <ol class="made">
      <li v-for="{ key, side, k, p, idle } in chips" :key>
        <button
          v-if="p"
          type="button"
          class="chip"
          :class="[side, { current: k === at, open: missing(p) }]"
          :aria-current="k === at ? 'step' : undefined"
          :aria-label="`${monName(view, p.slot.mon)}: ${spoken(choiceText(p)) || t('sim.toChoose')}`"
          @click="show(k)"
        >
          <PokemonIcon v-if="icon(p.slot.mon)" :id="icon(p.slot.mon)!" />
          <SimText :text="choiceText(p) || t('sim.toChoose')" :view bare />
        </button>
        <span v-else-if="idle" class="chip idle">
          <PokemonIcon v-if="icon(idle)" :id="icon(idle)!" />
          <span class="sr-only">{{ monName(view, idle) }}</span>
          <span>{{ effectName('commander') }}</span>
        </span>
      </li>
    </ol>
    <div class="step">
      <template v-if="!now">
        <SimReady ref="playButton" v-model:chosen="chosen" :actions="made" :view :busy :turn="view.turn" @play="play" />
      </template>
      <template v-else>
        <template v-if="now.slot.kind === 'move'">
          <div class="options moves" :class="{ aiming }">
            <button
              v-for="m in now.slot.moves"
              :key="m.id"
              type="button"
              class="cell no-lift"
              :class="{ on: picks(now, m.id) }"
              :disabled="m.disabled"
              @click="pickMove(now, m)"
            >
              <TypeIcon v-if="typeOf(m.id)" :type="typeOf(m.id)!" />
              <span class="name">{{ effectName(m.id) }}</span>
              <small v-if="m.pp !== undefined">{{ m.pp }}/{{ m.maxpp }}</small>
              <SimDamage
                v-if="!m.disabled && damage.get(m.id)?.length"
                class="damage"
                :hits="damage.get(m.id)!"
                :view
              />
              <span v-else-if="m.why ?? forText(m)" class="damage for">{{ m.why ? whyText(m.why) : forText(m) }}</span>
            </button>
          </div>
          <button
            v-if="now.slot.mega"
            type="button"
            class="cell mega"
            :class="{ on: mega[now.side] === now.i }"
            :aria-pressed="mega[now.side] === now.i"
            @click="toggleMega(now)"
          >
            <PokemonIcon v-if="megaOf" :id="megaOf" :scale="0.6" />{{ t('sim.megaEvolve') }}
          </button>
        </template>
        <!-- Who it's aimed at, where the switches were: the moves stay, to see the one picked or take another. -->
        <div v-if="aiming" class="under">
          <p class="muted">{{ t('sim.target') }}</p>
          <div class="options targets">
            <button
              v-for="x in targetsOf(now, optionOf(now, at_(now.side, now.i)))"
              :key="x.loc"
              type="button"
              class="cell"
              :class="{ on: aimedLoc === x.loc }"
              @click="aim(now, x.loc)"
            >
              <SimName class="name" :view :mon="x.ref" />
              <small>{{ x.loc < 0 ? t('sim.ally') : '' }} {{ t('sim.hpLeft', { pct: hp(x.ref) }) }}</small>
              <SimDamage v-if="aimedAt(x.ref).length" class="damage" :hits="aimedAt(x.ref)" :view alone />
            </button>
          </div>
        </div>
        <div v-else-if="now.slot.kind === 'switch' || now.slot.canSwitch" class="bench under">
          <p v-if="now.slot.kind === 'move'" class="muted switch-to">
            <ArrowLeftRight :size="14" aria-hidden="true" />{{ t('sim.switchTo') }}
          </p>
          <div class="options">
            <button
              v-for="ref in ask.sides[now.side].bench"
              :key="ref"
              type="button"
              class="cell"
              :class="{ on: picks(now, ref) }"
              :disabled="comingIn(now, ref)"
              @click="sendIn(now, ref)"
            >
              <PokemonIcon v-if="icon(ref)" :id="icon(ref)!" />
              <span class="name">{{ plainName(view, ref) }}</span>
              <small>{{ hp(ref) }}</small>
            </button>
          </div>
        </div>
      </template>
    </div>
    <!-- What comes once everyone has a move, there from the start to be known of. -->
    <div v-if="now && !forced" class="later">
      <button type="button" class="btn" disabled>
        <Play :size="16" aria-hidden="true" />{{ t('sim.play', { n: view.turn }) }}
      </button>
      <button type="button" class="btn" disabled>
        <Percent :size="16" aria-hidden="true" />{{ t('sim.odds')
        }}<ChevronDown class="down" :size="16" aria-hidden="true" />
      </button>
      <button type="button" class="btn" disabled>
        <Dices :size="16" aria-hidden="true" />{{ t('sim.setRolls')
        }}<ChevronDown class="down" :size="16" aria-hidden="true" />
      </button>
      <span class="muted">{{ t('sim.chooseFirst') }}</span>
    </div>
  </section>
</template>

<style scoped>
.choices {
  margin: 0;
}
/* The opponent's choices: its side's color. */
:root:root .choices.p2 > .band {
  color: var(--opponent-text);
  background: var(--opponent);
}
.band {
  display: flex;
  align-items: center;
  min-height: 42px;
  font-size: 1.1em;
}
.heading {
  flex: 1;
}
.heading:focus {
  outline: none;
}
.undo {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-left: auto;
  padding: 2px 0 2px 12px;
  white-space: nowrap;
  font: inherit;
  font-size: 0.8em;
  color: inherit;
  background: none;
  border: 0;
  cursor: pointer;
}
.undo > span {
  text-decoration: underline;
}
.made {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.chip,
.cell {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-width: 0;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.chip {
  min-height: 34px;
  padding: 0 8px 0 2px;
  font-size: 0.85em;
}
.chip.open {
  color: var(--muted);
  background: none;
  outline: 1px dashed var(--muted);
  outline-offset: -1px;
}
/* Nothing to choose: a plain edge, dashed being for what's still to pick. */
.chip.idle {
  color: var(--muted);
  background: none;
  outline: 1px solid var(--line);
  outline-offset: -1px;
  cursor: default;
}
.chip.idle > :first-child {
  opacity: 0.6;
  filter: grayscale(1);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.chip.current {
  outline: 3px solid var(--accent);
  outline-offset: -3px;
}
.chip.current.p2 {
  outline-color: var(--opponent);
}
.step {
  container-type: inline-size;
  display: grid;
  align-content: start;
  gap: 12px;
  margin-top: 12px;
}
.options {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.cell {
  flex-wrap: wrap;
  align-content: center;
  gap: 2px 8px;
  min-height: 46px;
  padding: 4px 9px;
}
.options .name {
  /* Its longest word at least: what's after it goes on to the next line rather than over it. */
  flex: 1;
  min-width: min-content;
}
.bench .name,
.targets .name {
  flex: 0 1 auto;
  min-width: 0;
  overflow-wrap: anywhere;
}
.options small {
  margin-left: auto;
}
.damage {
  flex-basis: 100%;
}
.targets .cell {
  min-height: 62px;
}
.for {
  font-size: 0.85em;
  color: var(--muted);
}
.cell.on .for {
  color: inherit;
}
.cell small {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.chip:not(.idle):hover,
.cell:hover:not(:disabled) {
  background: var(--hover);
}
.cell.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
/* Picked, it keeps its color under the pointer, a touch off. */
.cell.on:hover:not(:disabled) {
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
.cell.on small {
  color: inherit;
}
.cell:disabled {
  color: var(--muted);
  background: none;
  cursor: default;
}
/* Small: its sprite as those by the damage. */
.mega {
  gap: 4px;
  width: fit-content;
  min-height: 28px;
  padding-block: 2px;
  font-size: 0.92em;
}
/* A move is as tall as its two lines, the second as tall whatever it says, its name at the top: so level with the one
   beside it, and as far from the edge over it as under. */
.moves .cell {
  align-content: start;
  row-gap: 4px;
  min-height: 0;
  padding-block: 8px;
}
.moves .damage {
  min-height: 20px;
  line-height: 20px;
}
@media (max-width: 720px) {
  .mega {
    min-height: 34px;
  }
}
.under p {
  margin: 0 0 6px;
  font-size: 0.85em;
}
.switch-to {
  display: flex;
  align-items: center;
  gap: 6px;
}
.later .btn {
  gap: 6px;
}
.later {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}
@media (max-width: 720px) {
  /* A finger's room round the arrow and Undo, without making the band taller. */
  .band :deep(.step-back),
  .undo {
    position: relative;
  }
  .band :deep(.step-back)::after,
  .undo::after {
    content: '';
    position: absolute;
    inset: -8px;
  }
}
/* A move to a line where two would squeeze their damage. */
@container (max-width: 420px) {
  .moves {
    grid-template-columns: minmax(0, 1fr);
  }
  /* The one picked alone, for its targets to be right under it. */
  .moves.aiming .cell:not(.on) {
    display: none;
  }
}
</style>
