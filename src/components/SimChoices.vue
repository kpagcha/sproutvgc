<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useTemplateRef, watch } from 'vue'
import { ArrowLeftRight, ChevronDown, Dices, ListOrdered, Percent, Play, Undo2 } from '@lucide/vue'
import type { MoveId, PokemonId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import { t, tSplit, type MessageKey } from '@/i18n'
import { effectName, moveName, mark, monName, noneText, partsOf, plainName, signed } from '@/lib/sim/words'
import { revealAll, revealTop } from '@/lib/reveal'
import { aimSlip } from '@/lib/sim/aim'
import { stoneMega, type Member } from '@/lib/team'
import type {
  Action,
  Actions,
  Ask,
  BattleView,
  Expected,
  MonRef,
  MoveExpected,
  MoveOption,
  SideId,
  SlotAsk,
  Turn,
} from '@/lib/sim/types'
import SimFailed from '@/components/SimFailed.vue'
import SimKey from '@/components/SimKey.vue'
import SimPlan, { type Planned } from '@/components/SimPlan.vue'
import SimReady from '@/components/SimReady.vue'
import SimRollsName from '@/components/SimRollsName.vue'
import SimText from '@/components/SimText.vue'
import SkeletonBone from '@/components/SkeletonBone.vue'
import { useBattleSim } from '@/composables/useBattleSim'
import { confirmDialog } from '@/composables/useConfirm'
import { keysOn, useSimKeys, type Shortcut } from '@/composables/useSimKeys'
import { useSimSettings, useSimShown } from '@/composables/useSimSettings'
import CategoryIcon from '@/components/CategoryIcon'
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
  /** The sets brought, for what each Mega Evolves into. */
  members: Record<SideId, readonly Member[]>
  busy: boolean
  /** What was pressed is taking long. */
  slow: boolean
  /** The choices of a step taken back: made again, to change one or play them. */
  kept?: Actions | null
  /** The outcomes that step had chosen. */
  keptRolls?: Record<string, string>
  /** What taking the last step back is called; none to take back. */
  undo?: string
}>()
/** Whether the turn's rolls that aren't set come out at random (`SimRollMode`). */
const random = defineModel<boolean>('random', { required: true })
const emit = defineEmits<{
  play: [actions: Actions, chosen: Record<string, string>]
  undo: []
  evolving: [speeds: ReadonlyMap<MonRef, number>]
}>()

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

const settings = useSimSettings()
/** What the reader's view shows. */
const shown = useSimShown()
const inView = (x: Expected) => (x.none ? shown.value.fails : shown.value.damage)
const picked = shallowRef<Record<SideId, (Action | null)[]>>({ p1: [], p2: [] })
/** The place on each side that Mega Evolves. */
const mega = shallowRef<Record<SideId, number | null>>({ p1: null, p2: null })
/** Where it's at: a place; past the last, ready to play; or none open, some still to choose. */
const CLOSED = -1
/** Come back to who comes in, all picked already: a new pick goes on by itself, these need a button to. */
const resumed = shallowRef(false)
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
/** Everyone has an action, one of them open or not: the turn can be played. */
const complete = computed(() => !places.value.some(missing))
const ready = computed(() => at.value >= places.value.length)

// ---------- From one to the next ----------
/** The panel of the turn's to have open as it's come to, by its button under a choice come back to. */
const opening = shallowRef<'odds' | 'rolls'>()
function openReady(what: 'odds' | 'rolls') {
  opening.value = what
  void show(places.value.length)
}
const root = useTemplateRef<HTMLElement>('root')
const title = useTemplateRef<HTMLElement>('title')
const targetsEl = useTemplateRef<HTMLElement>('targetsEl')
const playButton = useTemplateRef<{ focus: () => void }>('playButton')
/** A move left without its target isn't picked: nothing of it stays marked. */
function dropUnaimed() {
  const p = now.value
  if (aiming.value && p && missing(p)) set(p, null)
}
/** What was pressed goes away with its step: the focus goes on to the next one's heading, or to Play. */
async function show(place: number, aim = false) {
  if (!aim) dropUnaimed()
  if (place < places.value.length) opening.value = undefined
  const held = root.value?.contains(document.activeElement)
  at.value = place
  aiming.value = aim
  await nextTick()
  // Its moves stay as the targets come in under them: so does the focus.
  if (aim) return revealAll(targetsEl.value)
  // The next one's from the top, if that was scrolled past.
  revealTop(root.value)
  // Closed, its chip is still there: so is the focus.
  if (!held || place === CLOSED) return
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
  else reopen(Math.max(0, at.value - 1))
}
/** Back to one that has chosen, as it was left: its move with who it's aimed at under it, to take another. */
function reopen(place: number) {
  // The one open, pressed again: closed, on to Play if everyone has a move.
  if (place === at.value) {
    dropUnaimed()
    return void show(forced.value || places.value.some(missing) ? CLOSED : places.value.length)
  }
  const p = places.value[place]
  const a = p && at_(p.side, p.i)
  void show(place, a?.do === 'move' && a.target !== undefined && targetsOf(p!, optionOf(p!, a)).length > 1)
}
function pickMove(p: Place, m: MoveOption) {
  // The one picked, pressed again: unpicked.
  if (picks(p, m.id)) {
    set(p, null)
    aiming.value = false
    return
  }
  const targets = targetsOf(p, m)
  set(p, { do: 'move', move: m.id, target: targets.length === 1 ? targets[0]!.loc : undefined })
  if (targets.length > 1) void show(at.value, true)
  else next()
}
/** What's off about aiming the move picked there, if anything. */
function slipOf(p: Place, target: number) {
  const m = optionOf(p, at_(p.side, p.i))
  return m ? aimSlip(m.id, m.target, target) : null
}
async function aim(p: Place, target: number) {
  const a = at_(p.side, p.i)
  const slip = slipOf(p, target)
  // Asked once: not where it's aimed already.
  if (slip && settings.value.askAim && a?.do === 'move' && a.target !== target) {
    const ref = targetsOf(p, optionOf(p, a)).find((x) => x.loc === target)!.ref
    const ok = await confirmDialog({
      message: t(`sim.slip.${slip}`, { move: moveName(a.move), name: plainName(props.view, ref) }),
      move: a.move in MOVES ? (a.move as MoveId) : undefined,
      confirm: t('sim.slip.go'),
      never: { label: t('sim.slip.never'), set: () => (settings.value.askAim = false) },
    })
    if (!ok) return
  }
  if (a?.do === 'move') set(p, { ...a, target })
  next()
}
function sendIn(p: Place, to: MonRef) {
  // As a move: pressed again, unpicked.
  if (picks(p, to)) return set(p, null)
  set(p, { do: 'switch', to })
  if (mega.value[p.side] === p.i) mega.value = { ...mega.value, [p.side]: null }
  next()
}
/** What a Pokémon Mega Evolves into, holding its stone. */
function megaFor(p: Place | undefined) {
  const m = p?.slot.kind === 'move' ? props.members[p.side][Number(p.slot.mon.slice(3))] : undefined
  return m ? stoneMega(m) : null
}
const megaOf = computed(() => megaFor(now.value))
const evolves = (p: Place) => mega.value[p.side] === p.i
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

// ---------- The turn's order ----------
/** The order they'd act in, once everyone has a choice: the turn played without keeping it (`orderOf`, in `engine.ts`). */
const order = shallowRef<ReadonlyMap<MonRef, Turn>>(new Map())
/** Whether it's in, or couldn't be told: not shown in another order for a moment before. */
const ordered = shallowRef(false)
const orderFailed = shallowRef(false)
/** How many times it's been asked for again. */
const orderTries = shallowRef(0)
const { ask: askEngine } = useBattleSim()
let asked = 0
watch(
  () =>
    ready.value && !forced.value && shown.value.review
      ? { actions: made.value, chosen: chosen.value, again: orderTries.value }
      : null,
  async (turn) => {
    const id = ++asked
    if (orderFailed.value) ordered.value = false
    orderFailed.value = false
    if (!turn) {
      order.value = new Map()
      ordered.value = false
      return
    }
    const a = await askEngine({ do: 'order', actions: turn.actions, chosen: turn.chosen })
    if (id !== asked) return
    orderFailed.value = !a?.order
    order.value = new Map((a?.order ?? []).map((x) => [x.mon, x]))
    ordered.value = true
  },
  { immediate: true },
)
onBeforeUnmount(() => asked++)
/** One's place in it, and why it isn't its Speed's. */
function turnOf(p: Place) {
  const x = order.value.get(p.slot.mon)
  if (!x) return null
  const note = x.fainted
    ? t(random.value ? 'sim.faintsFirst.likely' : 'sim.faintsFirst')
    : x.priority
      ? t('sim.priority', { n: signed(x.priority) })
      : x.tied
        ? t('sim.speedTie')
        : ''
  return { place: x.place, note }
}
/** Who's to Mega Evolve, for the field to show the Speed they'll have. */
watch(
  () =>
    places.value.flatMap((p) =>
      evolves(p) && p.slot.kind === 'move' && p.slot.megaSpeed ? [[p.slot.mon, p.slot.megaSpeed] as const] : [],
    ),
  (list) => emit('evolving', new Map(list)),
  { immediate: true },
)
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
    resumed.value = forced.value && first < 0
    at.value = first >= 0 ? first : forced.value ? 0 : places.value.length
  },
  { immediate: true },
)

// ---------- The damage expected ----------
/** What each one's moves would do, by the simulator itself (`expectedOf`, in `engine.ts`), as it is and Mega Evolved first: asked
 * for as the turn's choices are, everyone's, to be there by the time they're chosen for; the one choosing always next, so
 * going straight to another, or Mega Evolving, doesn't wait for the rest. */
const said = shallowRef<ReadonlyMap<string, Record<string, MoveExpected>>>(new Map())
const saidKey = (mon: MonRef, evolved: boolean) => `${mon}${evolved ? '+' : ''}`
/** Those that couldn't be told. */
const unsaid = shallowRef<ReadonlySet<string>>(new Set())
let saying = 0
watch(
  [() => props.ask, () => shown.value.damage || shown.value.fails],
  ([, wanted]) => {
    said.value = new Map()
    unsaid.value = new Set()
    const asking = wanted ? places.value.flatMap(({ slot }) => (slot.kind === 'move' ? [slot] : [])) : []
    const list = [
      ...asking.map((s) => ({ mon: s.mon, mega: false })),
      ...asking.flatMap((s) => (s.mega ? [{ mon: s.mon, mega: true }] : [])),
    ]
    void readDamage(list)
  },
  { immediate: true },
)
async function readDamage(list: { mon: MonRef; mega: boolean }[]) {
  const id = ++saying
  while (list.length) {
    const p = now.value
    const choosing = p && saidKey(p.slot.mon, evolves(p))
    const next = list.findIndex((x) => saidKey(x.mon, x.mega) === choosing)
    const x = list.splice(Math.max(0, next), 1)[0]!
    const a = await askEngine({ do: 'expected', ...x })
    if (id !== saying) return
    const key = saidKey(x.mon, x.mega)
    if (!a?.expected) unsaid.value = new Set(unsaid.value).add(key)
    said.value = new Map(said.value).set(key, a?.expected ?? {})
  }
}
/** Asks again for those that couldn't be told, everyone's that failed. */
function readUnsaid() {
  const failed = unsaid.value
  unsaid.value = new Set()
  said.value = new Map([...said.value].filter(([key]) => !failed.has(key)))
  void readDamage([...failed].map((key) => ({ mon: key.replace('+', '') as MonRef, mega: key.endsWith('+') })))
}
onBeforeUnmount(() => saying++)
const saidOf = (p: Place) => said.value.get(saidKey(p.slot.mon, evolves(p)))
/** To each it could hit, its ally too with `ally`; a status move, those it'd do nothing to. */
function expected(p: Place, m: MoveOption, ally: boolean): readonly Expected[] {
  const on = (saidOf(p)?.[m.id]?.on ?? []).filter(inView)
  const all = ally || m.target === 'allAdjacent' || m.target === 'adjacentAlly'
  return all ? on : on.filter((x) => !x.target.startsWith(p.side))
}
/** What each move of the one choosing would do, by the move's ID. */
const damage = computed(() => {
  const p = now.value
  if (p?.slot.kind !== 'move') return new Map<string, readonly Expected[]>()
  return new Map(p.slot.moves.map((m) => [m.id, expected(p, m, false)]))
})
/** Its numbers still being worked out: their line is kept for them. */
const working = (p: Place, m: MoveOption) =>
  shown.value.damage && !m.disabled && !saidOf(p) && m.id in MOVES && MOVES[m.id as MoveId].category !== 'status'
/** Stand-ins for those numbers, one for each it could hit, unseen: they wrap as the numbers will, so nothing moves once those
 * are in. */
function standIns(p: Place, m: MoveOption): Expected[] {
  const foes = [0, 1].map((k) => monAt(p.side === 'p1' ? 'p2' : 'p1', k))
  const ally = m.target === 'allAdjacent' || m.target === 'adjacentAlly' ? monAt(p.side, 1 - p.i) : undefined
  return [ally, ...(m.target === 'adjacentAlly' ? [] : foes)].flatMap((x) =>
    x ? [{ target: x.ref, min: 50, max: 60, ko: 0 }] : [],
  )
}
/** What the one being aimed would, its ally too. */
const aimed = computed(() => {
  const p = now.value
  const m = aiming.value && p ? optionOf(p, at_(p.side, p.i)) : undefined
  return m ? expected(p!, m, true) : []
})
// ---------- The accuracy ----------
/** A move's chance to hit each of `on`, in percent. */
const chances = (p: Place, m: MoveOption, on: readonly MonRef[]) => {
  const by = evolves(p) ? m.megaAccuracy : m.accuracy
  return on.map((ref) => by?.[ref] ?? 100)
}
/** On its button, when it can miss: against the opponents, and its ally when it hits it too; lowest to highest where they differ. */
function accuracyText(p: Place, m: MoveOption): string {
  if (!shown.value.accuracy) return ''
  const spread = spreadOf(p, m)
  const on = spread.length ? spread : targetsOf(p, m).flatMap((x) => (x.loc > 0 ? [x.ref] : []))
  const all = chances(p, m, on)
  const [lo, hi] = [Math.min(...all), Math.max(...all)]
  if (!all.length || lo >= 100) return ''
  return t('sim.acc', { n: lo === hi ? `${lo}` : `${lo} – ${hi}` })
}
/** Its priority, where it has any. */
function priorityText(p: Place, m: MoveOption): string {
  if (!shown.value.accuracy) return ''
  const n = evolves(p) ? m.megaPriority : m.priority
  return n ? t('sim.priority', { n: signed(n) }) : ''
}
/** On a target's, only where it isn't the same on each. */
function aimAccuracy(p: Place, ref: MonRef): string {
  if (!shown.value.accuracy) return ''
  const m = optionOf(p, at_(p.side, p.i))
  const all = m
    ? chances(
        p,
        m,
        targetsOf(p, m).map((x) => x.ref),
      )
    : []
  return new Set(all).size > 1 ? t('sim.acc', { n: chances(p, m!, [ref])[0]! }) : ''
}
const aimedAt = (ref: MonRef) => aimed.value.filter((x) => x.target === ref)

// ---------- In words ----------
const mon = (ref: MonRef) => props.view.mons.find((x) => x.ref === ref)!
const icon = (ref: MonRef) => (mon(ref).species in POKEMON ? (mon(ref).species as PokemonId) : null)
const hp = (ref: MonRef) => `${Math.ceil((mon(ref).hp / mon(ref).maxhp) * 100)}%`
/** Everyone a move that isn't aimed hits, where it's more than its user. */
function spreadOf({ side, i }: Place, m: MoveOption | undefined): MonRef[] {
  if (m?.target !== 'allAdjacentFoes' && m?.target !== 'allAdjacent') return []
  const foes = [0, 1].map((k) => monAt(side === 'p1' ? 'p2' : 'p1', k))
  return [...foes, m.target === 'allAdjacent' ? monAt(side, 1 - i) : undefined].flatMap((x) => (x ? [x.ref] : []))
}
/** Whom a move that isn't aimed is for, on its button, when no damage there says it; its user alone goes without saying. */
const FOR: Record<string, MessageKey> = {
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
/** Why a move can't be picked; its own doing, nothing named. */
const whyText = (why: string) =>
  why === 'pp'
    ? t('sim.why.pp')
    : why === 'itself'
      ? t('sim.why.now')
      : t(LOCKS.has(why) ? 'sim.why.locked' : 'sim.why', { what: effectName(why) })
/** Why there's no switching: "Trapped by Infestation", "Locked by Outrage", "Recharging". */
const stuckText = ({ by, lock }: { by?: string; lock?: boolean }) =>
  !by
    ? t('sim.stuck')
    : by === 'recharge'
      ? effectName(by)
      : t(lock ? 'sim.why.locked' : 'sim.stuck.trapped', { what: effectName(by) })
const forText = (p: Place, m: MoveOption) => {
  const fails = saidOf(p)?.[m.id]?.fails
  if (fails && shown.value.fails) return noneText(fails)
  return m.target && FOR[m.target] ? t(FOR[m.target]!) : ''
}
function choiceText(p: Place): string {
  const a = at_(p.side, p.i)
  if (a?.do === 'switch') return t('sim.switchesTo', { name: mark(a.to) })
  if (a?.do !== 'move') return ''
  const target = targetsOf(p, optionOf(p, a)).find((x) => x.loc === a.target)
  const name = moveName(a.move)
  const hits = target ? [target.ref] : spreadOf(p, optionOf(p, a))
  const said = hits.length ? t('sim.moveOn', { move: name, target: hits.map(mark).join(' ') }) : name
  return said
}
/** A choice in full, read out: the Mega Evolution and its place in the turn too, which its chip only shows. */
const spokenChoice = (p: Place) =>
  `${turnOf(p)?.place ? `${t('sim.goes', { place: t(`sim.place.${turnOf(p)!.place as 1 | 2 | 3 | 4}`) })}, ` : ''}${evolves(p) ? `${t('sim.mega')} ` : ''}${spoken(choiceText(p)) || t('sim.toChoose')}`
/** A line's Pokémon by name. */
const spoken = (text: string) =>
  partsOf(text)
    .map((x) => (typeof x === 'string' ? x : monName(props.view, x.mon)))
    .join('')
/** The turn as chosen, in the order they act; those that may not get to, or have nothing to choose, last. */
const plan = computed(() =>
  chips.value
    .flatMap(({ k, p, idle }): Planned[] => {
      const none = { place: null, note: '', mega: null, move: null, switching: false, on: [], whom: '' }
      if (!p) return idle ? [{ ...none, mon: idle, what: effectName('commander') }] : []
      const a = at_(p.side, p.i)
      const turn = turnOf(p)
      const own = {
        ...none,
        mon: p.slot.mon,
        place: turn?.place ?? null,
        note: turn?.note ?? '',
        back: () => reopen(k),
      }
      if (a?.do === 'switch')
        return [
          { ...own, switching: true, what: tSplit('sim.switchTo', 'name')[0].trim(), on: [{ mon: a.to, hits: [] }] },
        ]
      const m = optionOf(p, a)
      if (!m) return []
      const target = targetsOf(p, m).find((x) => a?.do === 'move' && x.loc === a.target)
      // As its time comes; one that never gets to act, as things stand.
      const does = order.value.get(p.slot.mon)?.does
      const planned = target ? [target.ref] : spreadOf(p, m)
      const on = does?.targets.length ? does.targets : does?.cant ? [] : planned
      const failed = (target: MonRef): Expected => ({ target, min: 0, max: 0, ko: 0, none: true, ...does?.fails })
      const hits = (does?.fails ? on.map(failed) : does ? does.on : expected(p, m, true)).filter(inView)
      const made = does?.move ?? m.id
      const drawn = target && does?.targets.length === 1 && does.targets[0] !== target.ref
      const notes = [
        own.note,
        does?.cant && t('sim.plan.cant', { what: effectName(does.cant) }),
        drawn && t('sim.plan.aimedAt', { name: plainName(props.view, target.ref) }),
      ]
      return [
        {
          ...own,
          mega: evolves(p) ? megaFor(p) : null,
          note: notes.filter(Boolean).join(' · '),
          move: made in MOVES ? (made as MoveId) : null,
          what: moveName(made),
          on: on.map((mon) => ({ mon, hits: hits.filter((x) => x.target === mon) })),
          whom: on.length || does?.cant ? '' : does?.fails && shown.value.fails ? noneText(does.fails) : forText(p, m),
        },
      ]
    })
    .sort((x, y) => (x.place ?? 9) - (y.place ?? 9)),
)
/** Moves that keep others' off their user. */
const SHIELDS = new Set([
  'protect',
  'detect',
  'spikyshield',
  'banefulbunker',
  'burningbulwark',
  'silktrap',
  'kingsshield',
])
/** The same until its order's in, unseen, to be as tall as it'll be: what each does alone, plus what may take a line more: a
 * priority, a Protect, and a knockout where they add up to one. */
const planAhead = computed(() => {
  const slower = props.view.field.some((x) => x.id === 'trickroom') ? -1 : 1
  const first = places.value
    .map((p) => {
      const m = optionOf(p, at_(p.side, p.i))
      return { mon: p.slot.mon, id: m?.id ?? '', priority: (evolves(p) ? m?.megaPriority : m?.priority) ?? 0 }
    })
    .sort((x, y) => y.priority - x.priority || slower * ((mon(y.mon).speed?.now ?? 0) - (mon(x.mon).speed?.now ?? 0)))
  const shielded = new Map(first.flatMap((x) => (SHIELDS.has(x.id) ? [[x.mon, x.id] as const] : [])))
  const taken = new Map<MonRef, number>()
  const rows = new Map(plan.value.map((x) => [x.mon, x]))
  for (const { mon: ref, priority } of first) {
    const x = rows.get(ref)
    if (!x) continue
    const on = x.on.map((o) => {
      const by = x.switching ? undefined : shielded.get(o.mon)
      if (by && !o.hits.some((h) => h.none))
        return { ...o, hits: [{ target: o.mon, min: 0, max: 0, ko: 0, none: true, by }].filter(inView) }
      const hits = o.hits.map((h) => {
        const before = taken.get(o.mon) ?? 0
        const left = (mon(o.mon).hp / mon(o.mon).maxhp) * 100 - before
        taken.set(o.mon, before + (h.min + h.max) / 2)
        return h.ko || h.none || !before || left <= 0 || h.max < left ? h : { ...h, ko: 0.5 }
      })
      return { ...o, hits }
    })
    const note = priority ? t('sim.priority', { n: signed(priority) }) : x.note
    rows.set(ref, { ...x, on, note })
  }
  return [...rows.values()]
})
const heading = computed(() => {
  const p = now.value
  if (!p) {
    if (!ready.value) return t('sim.chooseActions')
    return t(shown.value.review ? 'sim.ready' : 'sim.turn', { n: props.view.turn })
  }
  const name = plainName(props.view, p.slot.mon)
  const theirs = p.side === 'p2'
  const a = at_(p.side, p.i)
  if (aiming.value && a?.do === 'move') return t('sim.aim', { move: moveName(a.move) })
  if (p.slot.kind === 'switch' && p.slot.revives) return t('sim.whoRevives', { name })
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

// ---------- By keyboard ----------
/** Who the move picked can be aimed at. */
const targets = computed(() => {
  const p = now.value
  return p ? targetsOf(p, optionOf(p, at_(p.side, p.i))) : []
})
/** Each button's key: the moves' by their place (Struggle, after moves all ruled out, the first's), the switches' after them, whatever
 * the moves; a target's or who comes in by theirs, an ally after both opponents' even with one of them left. */
const moveKey = (m: MoveOption, k: number) => (m.id === 'struggle' ? '1' : `${k + 1}`)
const benchKey = (k: number) => `${k + (now.value?.slot.kind === 'move' ? 5 : 1)}`
const targetKey = (k: number) => (targets.value[k]!.loc < 0 && targets.value[0]!.loc > 0 ? '3' : `${k + 1}`)
const shortcutOf = (key: string) => (keysOn.value ? key : undefined)
/** One picked already goes on with it, where a press of its button unpicks it. */
function goOn(p: Place) {
  if (aimable(p)) void show(at.value, true)
  else if (!forced.value) next()
  // Who comes in, all picked: Continue plays them, not this.
  else if (at.value < places.value.length - 1) void show(at.value + 1)
}
const aimable = (p: Place) => at_(p.side, p.i)?.do === 'move' && targets.value.length > 1
useSimKeys((key): Shortcut | null => {
  if (props.busy) return null
  if (key === 'Backspace') return at.value > 0 || aiming.value ? { does: t('picker.back'), run: back } : null
  if (key === 'Enter') {
    if (!complete.value || (forced.value && !resumed.value)) return null
    return { does: forced.value ? t('sim.continue') : t('sim.play'), run: play }
  }
  const p = now.value
  if (!p) return null
  const { slot } = p
  if (key === 'M')
    return slot.kind === 'move' && slot.mega ? { does: t('sim.megaEvolve'), run: () => toggleMega(p) } : null
  if (aiming.value) {
    const x = targets.value.find((_, k) => targetKey(k) === key)
    return x ? { does: plainName(props.view, x.ref), run: () => void aim(p, x.loc) } : null
  }
  if (slot.kind === 'move') {
    const m = slot.moves.find((x, k) => !x.disabled && moveKey(x, k) === key)
    if (m) return { does: moveName(m.id), run: () => (picks(p, m.id) ? goOn(p) : pickMove(p, m)) }
    if (!slot.canSwitch) return null
  }
  const ref = props.ask.sides[p.side].bench.find((x, k) => !comingIn(p, x) && benchKey(k) === key)
  if (!ref) return null
  const name = plainName(props.view, ref)
  return {
    does: slot.kind === 'move' ? t('sim.switchTo', { name }) : name,
    run: () => (picks(p, ref) ? goOn(p) : sendIn(p, ref)),
  }
})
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
    <!-- Everyone's choice so far: a way back to any of them; all made, the turn they come to, in order. -->
    <div v-if="ready && !forced && shown.review" class="planned" :aria-busy="!ordered">
      <SimPlan :rows="ordered ? plan : planAhead" :view :class="{ waiting: !ordered }" />
      <div v-if="!ordered" class="bones soon" aria-hidden="true">
        <SkeletonBone v-for="x in plan" :key="x.mon" height="100%" />
      </div>
    </div>
    <ol v-else class="made">
      <li v-for="{ key, side, k, p, idle } in chips" :key>
        <button
          v-if="p"
          type="button"
          class="chip"
          :class="[side, { current: k === at, open: missing(p), evolving: evolves(p) }]"
          :aria-current="k === at ? 'step' : undefined"
          :aria-expanded="k === at"
          :aria-label="`${monName(view, p.slot.mon)}: ${spokenChoice(p)}`"
          @click="reopen(k)"
        >
          <span v-if="turnOf(p)?.place" class="nth">{{ turnOf(p)!.place }}</span>
          <PokemonIcon v-if="icon(p.slot.mon)" :id="(evolves(p) && megaFor(p)) || icon(p.slot.mon)!" :scale="1.25" />
          <span class="said">
            <SimText :text="choiceText(p) || t('sim.toChoose')" :view bare />
            <small v-if="turnOf(p)?.note">{{ turnOf(p)!.note }}</small>
          </span>
        </button>
        <span v-else-if="idle" class="chip idle">
          <PokemonIcon v-if="icon(idle)" :id="icon(idle)!" :scale="1.25" />
          <span class="sr-only">{{ monName(view, idle) }}</span>
          <span>{{ effectName('commander') }}</span>
        </span>
      </li>
    </ol>
    <div class="step">
      <template v-if="ready">
        <SimFailed v-if="orderFailed" :text="t('sim.error.order')" @again="orderTries++" />
        <SimReady
          ref="playButton"
          v-model:chosen="chosen"
          v-model:random="random"
          :actions="made"
          :view
          :busy
          :slow
          :order
          :opening
          @play="play"
        />
      </template>
      <template v-else-if="now">
        <template v-if="now.slot.kind === 'move'">
          <SimFailed
            v-if="unsaid.has(saidKey(now.slot.mon, evolves(now)))"
            :text="t('sim.error.damage', { name: plainName(view, now.slot.mon) })"
            @again="readUnsaid"
          />
          <div class="options moves" :class="{ aiming }">
            <button
              v-for="(m, k) in now.slot.moves"
              :key="m.id"
              type="button"
              class="cell no-lift"
              :class="{ on: picks(now, m.id) }"
              :disabled="m.disabled"
              :aria-keyshortcuts="aiming ? undefined : shortcutOf(moveKey(m, k))"
              @click="pickMove(now, m)"
            >
              <SimKey :k="moveKey(m, k)" :idle="m.disabled || aiming" />
              <span v-if="m.id in MOVES" class="badges"
                ><TypeIcon :type="MOVES[m.id as MoveId].type" /><CategoryIcon
                  :category="MOVES[m.id as MoveId].category"
                  :tip="false"
              /></span>
              <span class="name">{{ moveName(m.id) }}</span>
              <small v-if="!m.disabled && priorityText(now, m)" class="weighed">{{ priorityText(now, m) }}</small>
              <small v-if="!m.disabled && accuracyText(now, m)" class="weighed">{{ accuracyText(now, m) }}</small>
              <small v-if="shown.pp && m.pp !== undefined">{{ m.pp }}/{{ m.maxpp }}</small>
              <SimDamage
                v-if="!m.disabled && damage.get(m.id)?.length"
                class="damage"
                :hits="damage.get(m.id)!"
                :view
              />
              <span v-else-if="working(now, m)" class="damage working soon" aria-hidden="true"
                ><SimDamage class="unseen" :hits="standIns(now, m)" :view /><SkeletonBone width="4.5em"
              /></span>
              <span v-else-if="m.why ?? forText(now, m)" class="damage for">{{
                m.why ? whyText(m.why) : forText(now, m)
              }}</span>
            </button>
          </div>
          <button
            v-if="now.slot.mega"
            type="button"
            class="cell mega"
            :class="{ on: mega[now.side] === now.i }"
            :aria-pressed="mega[now.side] === now.i"
            :aria-keyshortcuts="shortcutOf('M')"
            @click="toggleMega(now)"
          >
            <SimKey k="M" /><PokemonIcon v-if="megaOf" :id="megaOf" />{{ t('sim.megaEvolve') }}
          </button>
        </template>
        <!-- Who it's aimed at, where the switches were: the moves stay, to see the one picked or take another. -->
        <div v-if="aiming" ref="targetsEl" class="under targeting">
          <p>{{ t('sim.target') }}</p>
          <div class="options targets">
            <button
              v-for="(x, k) in targets"
              :key="x.loc"
              type="button"
              class="cell"
              :class="[
                x.ref.slice(0, 2),
                {
                  own: x.loc < 0,
                  on: aimedLoc === x.loc,
                  unlikely: aimedLoc !== x.loc && slipOf(now, x.loc),
                },
              ]"
              :aria-keyshortcuts="shortcutOf(targetKey(k))"
              @click="aim(now, x.loc)"
            >
              <SimKey :k="targetKey(k)" />
              <PokemonIcon v-if="icon(x.ref)" :id="icon(x.ref)!" :scale="x.loc < 0 ? 1 : 1.25" />
              <span class="name"
                ><span v-if="x.ref.startsWith('p2')" class="sr-only">{{ t('sim.opposingShort') }}</span
                >{{ plainName(view, x.ref) }}</span
              >
              <small>{{ x.loc < 0 ? t('sim.ally') : '' }} {{ t('sim.hpLeft', { pct: hp(x.ref) }) }}</small>
              <span v-if="aimedAt(x.ref).length || aimAccuracy(now, x.ref)" class="damage aim">
                <SimDamage v-if="aimedAt(x.ref).length" :hits="aimedAt(x.ref)" :view alone />
                <small v-if="aimAccuracy(now, x.ref)" class="weighed">{{ aimAccuracy(now, x.ref) }}</small>
              </span>
            </button>
          </div>
        </div>
        <div v-else-if="now.slot.kind === 'switch' || now.slot.canSwitch" class="bench under">
          <!-- Over them as over the targets, which come up in their place; read out on each. -->
          <p v-if="now.slot.kind === 'move'" class="to" aria-hidden="true">{{ t('sim.switchHeading') }}</p>
          <div class="options">
            <button
              v-for="(ref, k) in ask.sides[now.side].bench"
              :key="ref"
              type="button"
              class="cell"
              :class="{ on: picks(now, ref) }"
              :disabled="comingIn(now, ref)"
              :aria-keyshortcuts="shortcutOf(benchKey(k))"
              @click="sendIn(now, ref)"
            >
              <SimKey :k="benchKey(k)" :idle="comingIn(now, ref)" />
              <template v-if="now.slot.kind === 'move'">
                <ArrowLeftRight class="swap" :size="14" aria-hidden="true" />
                <span class="sr-only">{{ tSplit('sim.switchTo', 'name')[0] }}</span>
              </template>
              <PokemonIcon v-if="icon(ref)" :id="icon(ref)!" :scale="0.8" />
              <span class="name">{{ plainName(view, ref) }}</span>
              <span v-if="now.slot.kind === 'move' && tSplit('sim.switchTo', 'name')[1]" class="sr-only">{{
                tSplit('sim.switchTo', 'name')[1]
              }}</span>
              <small>{{ hp(ref) }}</small>
            </button>
          </div>
        </div>
        <!-- Where the switches would be. -->
        <div v-else-if="now.slot.stuck" class="under">
          <p class="muted switch-to"><ArrowLeftRight :size="14" aria-hidden="true" />{{ stuckText(now.slot.stuck) }}</p>
        </div>
      </template>
    </div>
    <div v-if="resumed" class="resume">
      <button type="button" class="btn primary" :disabled="busy || places.some(missing)" @click="play">
        <SimKey k="↵" /><Play :size="16" aria-hidden="true" />{{ t('sim.continue') }}
      </button>
    </div>
    <!-- What comes once everyone has a move, there from the start to be known of; at hand while one's looked at again. -->
    <div v-if="!ready && !forced" class="later">
      <button type="button" class="btn" :class="{ primary: complete }" :disabled="!complete || busy" @click="play">
        <SimKey k="↵" /><Play :size="16" aria-hidden="true" />{{ t('sim.play') }}
      </button>
      <button v-if="shown.odds" type="button" class="btn" :disabled="!complete || busy" @click="openReady('odds')">
        <Percent :size="16" aria-hidden="true" />{{ t('sim.odds')
        }}<ChevronDown class="down" :size="16" aria-hidden="true" />
      </button>
      <button
        type="button"
        class="btn"
        :class="{ whole: !shown.odds }"
        :disabled="!complete || busy"
        @click="openReady('rolls')"
      >
        <Dices :size="16" aria-hidden="true" /><SimRollsName :random /><ChevronDown
          class="down"
          :size="16"
          aria-hidden="true"
        />
      </button>
      <span class="last">
        <button
          v-if="complete && shown.review"
          type="button"
          class="btn quiet small"
          :disabled="busy"
          @click="show(places.length)"
        >
          <ListOrdered :size="14" aria-hidden="true" />{{ t('sim.review') }}
        </button>
        <span v-else-if="!complete" class="muted">{{ t('sim.chooseFirst') }}</span>
      </span>
    </div>
    <p v-if="slow && !ready" class="slow muted" role="status">{{ t('sim.slow') }}</p>
  </section>
</template>

<style scoped>
.choices {
  /* The Mega Stone's colors: Mega Evolve's, and the edge of who does. */
  --stone: #ff8fb8, #ffc078, #ffe97a, #8ff0b0, #7fd4ff, #c3a2ff, #ff8fb8;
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
/* As tall as it'll be, until its order's in: a bar for each row meanwhile. */
.planned {
  position: relative;
}
.waiting {
  visibility: hidden;
}
.bones {
  position: absolute;
  inset: 0;
  display: grid;
  grid-auto-rows: 1fr;
  gap: 6px;
}
/* What stands in for what's worked out: unseen for a moment, not to flash by when that's quick. */
.soon {
  animation: soon 0.15s linear 0.15s backwards;
}
@keyframes soon {
  from {
    opacity: 0;
  }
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
/* Nearly as tall as a target. */
.chip {
  min-height: 54px;
  padding: 0 9px 0 6px;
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
/* Its place in the turn, once everyone has a choice; why, under it. */
.nth {
  display: grid;
  flex: none;
  place-items: center;
  width: 22px;
  height: 22px;
  margin-left: 6px;
  font-size: 0.94em;
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
.said {
  display: grid;
  min-width: 0;
}
.said small {
  color: var(--muted);
}
/* Mega Evolving: its Mega's sprite, and the button's edge, still. The ring of the one choosing goes inside it. */
.chip.evolving,
.chip.evolving:hover {
  padding: 0 7px 0 4px;
  background:
    linear-gradient(var(--fill, var(--cell)), var(--fill, var(--cell))) padding-box,
    linear-gradient(100deg, var(--stone)) border-box;
  border: 2px solid transparent;
}
.chip.evolving:hover {
  --fill: var(--hover);
}
.chip.evolving.open {
  --fill: var(--panel);
  outline: none;
}
.chip.evolving.current {
  outline: 3px solid var(--accent);
  outline-offset: -5px;
}
.chip.evolving.current.p2 {
  outline-color: var(--opponent);
}
.step {
  container-type: inline-size;
  display: grid;
  align-content: start;
  gap: 12px;
  margin-top: 12px;
}
.resume {
  margin-top: 12px;
}
.slow {
  margin: 12px 0 0;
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
/* What a target's hit does, and its chance to at the end. */
.aim {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
}
/* As on wide screens: phones' larger ones would outweigh the name. */
.badges {
  --icon-scale: 1;
  display: inline-flex;
  flex: none;
  gap: 3px;
}
/* A switch: a slim line, a target being a tall box in its side's color. */
.bench .cell {
  flex-wrap: nowrap;
  gap: 6px;
  min-height: 34px;
  padding-block: 2px;
}
.bench .name,
.targets .name {
  font-weight: bold;
}
.swap {
  flex: none;
}
.bench .cell:not(.on) .swap {
  color: var(--muted);
}
/* Its sprite, then its name and HP over what the move does to it. */
.targets .cell {
  --side: var(--accent);
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: baseline;
  min-height: 62px;
  padding-left: 4px;
}
.targets .p2 {
  --side: var(--opponent);
}
.targets .cell:not(.on) {
  background: color-mix(in srgb, var(--side) 18%, var(--cell));
}
.targets .cell:not(.on):hover {
  background: color-mix(in srgb, var(--side) 28%, var(--cell));
}
/* Muted is too faint on the wash. */
.targets .cell:not(.on) small,
.targets .cell:not(.on) :deep(.hits .muted) {
  color: var(--text);
}
.targets .cell > .sheet-icon {
  grid-row: 1 / span 2;
  align-self: center;
}
/* A move with no damage to say: all on one line. */
.targets .cell:not(:has(.aim)) {
  align-items: center;
}
.targets .cell:not(:has(.aim)) > .sheet-icon {
  grid-row: 1;
}
/* Its key before them, in the middle of both lines. */
.targets .cell:has(> .keycap) {
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  padding-left: 9px;
}
.targets .cell > .keycap {
  grid-row: 1 / span 2;
  align-self: center;
}
.targets .cell:not(:has(.aim)) > .keycap {
  grid-row: 1;
}
.targets .cell:has(> .keycap) .aim {
  grid-column: 3 / -1;
}
.targets .aim {
  grid-column: 2 / -1;
  align-items: baseline;
  font-size: 1.08em;
}
/* As large as on the move's button, for the longest to fit beside the damage. */
.targets .aim :deep(.ko) {
  font-size: 0.79em;
}
/* Nothing coming of it isn't what's weighed: as large as on the move's button. */
.targets .aim :deep(.none) {
  font-size: 0.87em;
}
/* One of its own side on a line of its own, away from the opponents. */
.targets .own {
  grid-column: 1 / -1;
  min-height: 50px;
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
/* Weighed with the damage, so not as quiet as the PP. */
.cell:not(.on) .weighed {
  color: var(--text);
}
.chip:not(.idle, .evolving):hover,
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
/* Quieter than the move's name, as off the yellow, and still 5.6:1 on it. */
.cell.on :deep(.hits .muted) {
  color: color-mix(in srgb, var(--sel-text) 72%, var(--sel));
}
/* Still a box among the others, faded: half their fill, an edge, its badges without their color. */
.cell:disabled {
  color: var(--muted);
  background: color-mix(in srgb, var(--cell) 50%, var(--panel));
  outline: 1px solid var(--border);
  outline-offset: -1px;
  cursor: default;
}
.cell:disabled .badges {
  opacity: 0.55;
  filter: grayscale(1);
}
/* The one special thing here, and it looks it: an edge in the Mega Stone's colors, a glint across it when pointed at;
   on, filled with them, drifting, its Pokémon stepping forward. */
.cell.mega:not(:disabled) {
  position: relative;
  gap: 6px;
  width: fit-content;
  min-height: 40px;
  padding: 2px 14px 2px 6px;
  overflow: hidden;
  font-weight: bold;
  letter-spacing: 0.02em;
  background:
    linear-gradient(var(--panel), var(--panel)) padding-box,
    linear-gradient(100deg, var(--stone)) border-box;
  border: 2px solid transparent;
  box-shadow:
    0 0 0 1px var(--ink),
    3px 3px 0 1px var(--ink);
  transition:
    transform 0.08s ease-out,
    box-shadow 0.15s ease-out;
}
.cell.mega:hover:not(:disabled) {
  transform: translate(-1px, -1px);
  box-shadow:
    0 0 0 1px var(--ink),
    4px 4px 0 1px var(--ink),
    0 0 14px rgb(195 162 255 / 0.55);
}
.cell.mega.on:not(:disabled) {
  color: #141414;
  background: linear-gradient(100deg, var(--stone)) 0 0 / 200% 100% border-box;
  box-shadow:
    0 0 0 1px var(--ink),
    0 0 16px 1px rgb(195 162 255 / 0.7);
  transform: translate(2px, 2px);
  animation: drift 5s linear infinite;
}
.mega.on :deep(.sheet-icon) {
  animation: step-forward 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
}
/* The glint. */
.mega::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: 40%;
  pointer-events: none;
  background: linear-gradient(100deg, transparent, rgb(255 255 255 / 0.55), transparent);
  transform: translateX(-120%);
}
.mega:is(:hover, .on)::after {
  transform: translateX(300%);
  transition: transform 0.6s ease-out;
}
@keyframes drift {
  to {
    background-position: 200% 0;
  }
}
@keyframes step-forward {
  40% {
    transform: scale(1.35);
    filter: brightness(1.6);
  }
}
@media (prefers-reduced-motion: reduce) {
  .cell.mega.on:not(:disabled),
  .mega.on :deep(.sheet-icon) {
    animation: none;
  }
  .mega::after {
    display: none;
  }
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
/* The bar on the first of the lines kept for the numbers. */
.working {
  position: relative;
}
.unseen {
  visibility: hidden;
}
.working > .bone {
  position: absolute;
  top: calc(10px - 0.4em);
  left: 0;
}
/* What's to pick next stands out by the rest stepping back: the others' choices, made or not, and once a move's picked, the
   moves left and Mega Evolve, its targets alone at full strength. All still there to press, back as they're pointed at. */
.made:has(.current) .chip:not(.current),
.moves.aiming .cell:not(.on),
.moves.aiming + .mega:not(.on) {
  opacity: 0.45;
  transition: opacity 0.15s;
}
.made:has(.current) .chip:not(.current, .idle):is(:hover, :focus-visible),
.moves.aiming .cell:not(.on):is(:hover, :focus-visible),
.moves.aiming + .mega:not(.on):is(:hover, :focus-visible) {
  opacity: 1;
}
/* A target the move isn't meant for: a step back, still there to press. */
.targets .unlikely {
  opacity: 0.6;
  transition: opacity 0.15s;
}
.targets .unlikely:is(:hover, :focus-visible) {
  opacity: 1;
}
/* Scrolled to, clear of the screen's foot and of the field in short at its top. */
.targeting {
  scroll-margin: 56px 0 20px;
}
.targeting > p,
.bench > .to {
  font-weight: bold;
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
/* Apart from the turn's buttons, under a hairline; as tall with either, for the panel not to move. */
.later .last {
  display: flex;
  flex: 1 0 100%;
  align-items: center;
  min-height: 49px;
  margin-top: 4px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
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
  /* Its place on its icon's corner, leaving the choice the room. */
  .chip {
    position: relative;
    min-height: 48px;
    padding-left: 2px;
    font-size: 0.92em;
  }
  .chip > .sheet-icon {
    zoom: 0.8;
  }
  .nth {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    width: 18px;
    height: 18px;
    margin: 0;
    font-size: 1em;
  }
  .chip .said {
    padding-block: 3px;
    overflow-wrap: anywhere;
  }
  /* As they'll be once there's a turn to play (`SimReady`). */
  .later {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
  }
  .later .btn {
    justify-content: center;
    gap: 4px;
    padding-inline: 4px;
  }
  .later > :is(:first-child, .last, .whole) {
    grid-column: 1 / -1;
  }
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
/* A switch or a target to a line, its name and damage whole. */
@container (max-width: 420px) {
  .bench .options,
  .targets {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
