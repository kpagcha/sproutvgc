<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { ChevronDown, Dices, Percent, Play } from '@lucide/vue'
import { t, type MessageKey } from '@/i18n'
import { revealAll } from '@/lib/reveal'
import { likeliest, reasonsOf, type Reason, type Side } from '@/lib/sim/reasons'
import type { MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { effectName, isQuiet, mark, monName, outcomeText, rollName } from '@/lib/sim/words'
import type { Actions, BattleView, Dealt, MonRef, Roll, Turn } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import { chancePct } from '@/components/calcKo'
import SimName from '@/components/SimName.vue'
import SimRollGroup from '@/components/SimRollGroup.vue'
import SimText from '@/components/SimText.vue'
import TypeIcon from '@/components/TypeIcon'

// The turn with everyone's choice made: to play, or first, its rolls to set (each attack's, as they'd come up: Showdown
// plays it without keeping it), and its odds: how often each Pokémon faints over hundreds of goes with every roll but those
// set left to chance, and how often what the reader picks all happens together.
const props = defineProps<{
  actions: Actions
  view: BattleView
  busy: boolean
  turn: number
  /** Each one's place in the turn, once it's known. */
  order: ReadonlyMap<MonRef, Turn>
}>()
/** The outcomes set, by their rolls' keys. */
const chosen = defineModel<Record<string, string>>('chosen', { required: true })
const emit = defineEmits<{ play: [] }>()

const { ask } = useBattleSim()
const playButton = useTemplateRef<HTMLButtonElement>('playButton')
defineExpose({ focus: () => playButton.value?.focus({ preventScroll: true }) })
let gone = false
onBeforeUnmount(() => (gone = true))

// ---------- The rolls ----------
const rolls = shallowRef<Roll[]>([])
async function readRolls() {
  const a = await ask({ do: 'rolls', actions: props.actions, chosen: chosen.value })
  if (!gone && a?.rolls) rolls.value = a.rolls
}
onMounted(readRolls)
const setting = shallowRef(false)
const count = computed(() => rolls.value.filter((r) => r.set).length)
/** What rolls for: an attack's on one of its targets, or one on its own (a tie, a Quick Claw). */
interface Group {
  key: string
  /** Who or what it's about, its Pokémon marked. */
  text: string
  rolls: Roll[]
}
/** The attacks in the order they're made, each with whom it hits; then the rest, those that seldom matter last. */
const attacks = computed(() => {
  const by = new Map<string, { key: string; source: MonRef; move: string; targets: Map<string, Group> }>()
  for (const r of rolls.value) {
    if (!isAttack(r)) continue
    const key = `${r.source}|${r.move}`
    const a = by.get(key) ?? { key, source: r.source!, move: r.move!, targets: new Map<string, Group>() }
    by.set(key, a)
    const target = r.target ?? r.source!
    const g = a.targets.get(target) ?? { key: `${key}|${target}`, text: mark(target), rolls: [] }
    a.targets.set(target, { ...g, rolls: [...g.rolls, r] })
  }
  return [...by.values()].map((a) => ({ ...a, targets: [...a.targets.values()] }))
})
const others = computed(() => {
  const rest = rolls.value.filter((r) => !isAttack(r))
  return [...rest.filter((r) => !isQuiet(r)), ...rest.filter(isQuiet)].map((r): Group => ({
    key: r.key,
    text: rollName(r, props.view, true),
    rolls: [r],
  }))
})
const isAttack = (r: Roll) => !!r.move && !!r.source && !r.effect
/** The damage rolls with a word of their own. */
const DAMAGE: Record<string, MessageKey> = { 15: 'sim.roll.lowest', 7: 'sim.roll.average', 0: 'sim.roll.highest' }
/** A group's rolls as they stand, in short, each thing once: an added effect only when it comes, or was set not to. */
function summary(g: Group) {
  const out = new Map<string, boolean>()
  for (const r of g.rolls) {
    if (r.kind === 'secondary' && r.value !== 'yes' && !r.set) continue
    const o = r.options.find((x) => x.value === r.value)
    if (!o) continue
    const text = r.kind === 'damage' && DAMAGE[r.value] ? t(DAMAGE[r.value]!) : outcomeText(r, o, props.view)
    out.set(text, out.get(text) || r.set)
  }
  return [...out].map(([text, set]) => ({ text, set }))
}
/** The groups open, by key. */
const open = shallowRef<ReadonlySet<string>>(new Set())
function toggle(g: Group) {
  const next = new Set(open.value)
  if (!next.delete(g.key)) next.add(g.key)
  open.value = next
  void readDealt()
}
/** What each outcome of a damage roll takes, by the roll's key, for the groups open. */
const dealt = shallowRef<Record<string, Record<string, Dealt>>>({})
let reading = 0
async function readDealt() {
  const id = ++reading
  const wanted = attacks.value.flatMap((a) => a.targets.filter((g) => open.value.has(g.key)).flatMap((g) => g.rolls))
  const next: typeof dealt.value = {}
  for (const { key, kind } of wanted) {
    if (kind !== 'damage') continue
    const a = await ask({ do: 'damages', actions: props.actions, chosen: chosen.value, key })
    // Others set, or opened, since.
    if (gone || id !== reading) return
    if (a?.damages) next[key] = a.damages
    dealt.value = { ...dealt.value, ...next }
  }
  dealt.value = next
}
async function resetAll() {
  chosen.value = {}
  await nextTick()
  await changed()
}
async function choose(key: string, value: string | null) {
  const next = { ...chosen.value }
  if (value === null) delete next[key]
  else next[key] = value
  chosen.value = next
  await nextTick()
  await changed()
}
/** Other rolls set: those of the turn now, what they take, and its odds. */
async function changed() {
  await readRolls()
  void readDealt()
  // Folded, worked out again once they're next opened.
  if (oddsOpen.value) void readOdds()
  else {
    asked++
    goes.value = null
  }
}

// ---------- The odds ----------
/** So many goes at a time, for the numbers to fill in as they come and the page to answer meanwhile. An odd number in all: no
 * share is then exactly half a percent, which would round up both for an outcome and for its opposite. */
const GOES = 399
const AT_ONCE = 57
/** Each go's Pokémon fainted; null until asked for. */
const goes = shallowRef<MonRef[][] | null>(null)
/** Their outcomes, by their rolls' keys, and those rolls. */
const made = shallowRef<Record<string, string>[]>([])
const kinds = shallowRef<Roll[]>([])
/** Whether they're all in, for the rolls as they're set. */
const settled = shallowRef(false)
const cameIn = shallowRef(false)
const oddsOpen = shallowRef(false)
function toggleOdds() {
  oddsOpen.value = !oddsOpen.value
  if (!oddsOpen.value) return
  if (!goes.value) void readOdds()
  void nextTick(() => revealAll(oddsEl.value))
}
function toggleRolls() {
  setting.value = !setting.value
  if (setting.value) void nextTick(() => revealAll(rollsEl.value))
}
const oddsEl = useTemplateRef<HTMLElement>('oddsEl')
const rollsEl = useTemplateRef<HTMLElement>('rollsEl')
let asked = 0
async function readOdds() {
  const id = ++asked
  // What's there stays, faint, until the first of the new ones are in.
  goes.value ??= []
  settled.value = false
  let [fainted, outcomes, seen, came]: [MonRef[][], Record<string, string>[], Roll[], boolean] = [[], [], [], false]
  while (fainted.length < GOES) {
    const a = await ask({ do: 'odds', actions: props.actions, chosen: chosen.value, runs: AT_ONCE })
    // Another set of rolls asked about since, or the turn left.
    if (gone || id !== asked) return
    if (!a?.fainted) {
      goes.value = null
      oddsOpen.value = false
      return
    }
    const known = new Set(seen.map((r) => r.key))
    seen = [...seen, ...(a.kinds ?? []).filter((r) => !known.has(r.key))]
    outcomes = [...outcomes, ...(a.made ?? [])]
    fainted = [...fainted, ...a.fainted]
    came ||= !!a.cameIn
    kinds.value = seen
    made.value = outcomes
    cameIn.value = came
    settled.value = fainted.length >= GOES
    goes.value = fainted
  }
}
/** Those out in the order they move, as their chips are numbered; who faints before its time last. */
const placeOf = (ref: MonRef) => props.order.get(ref)?.place ?? 9
const out = computed(() =>
  props.view.mons
    .filter((m) => m.slot !== null && !m.fainted)
    .sort(
      (a, b) =>
        placeOf(a.ref) - placeOf(b.ref) || a.ref.slice(0, 2).localeCompare(b.ref.slice(0, 2)) || a.slot! - b.slot!,
    )
    .map((m) => m.ref),
)
/** What the reader wants to happen: that a Pokémon faints, or that it doesn't. */
const wanted = shallowRef<ReadonlyMap<MonRef, 'faints' | 'survives'>>(new Map())
function want(ref: MonRef, what: 'faints' | 'survives') {
  const next = new Map(wanted.value)
  if (next.get(ref) === what) next.delete(ref)
  else next.set(ref, what)
  wanted.value = next
}
const share = (test: (fainted: readonly MonRef[]) => boolean) => {
  const all = goes.value
  if (!all?.length) return '…'
  const n = all.filter(test).length
  // Never seen isn't never: but a turn that can't knock it out says 0%.
  return n ? chancePct(n / all.length) : '0%'
}
const faints = (ref: MonRef) => share((f) => f.includes(ref))
/** What's left of its chance to faint, so the two always make 100%. */
const survives = (ref: MonRef) => {
  const x = faints(ref)
  if (x === '…') return x
  return x === '<1%' ? '>99%' : x === '>99%' ? '<1%' : `${100 - parseInt(x)}%`
}
const FATES = ['faints', 'survives'] as const
/** As long as how often it happens. */
function widthOf(ref: MonRef, what: 'faints' | 'survives') {
  const all = goes.value
  if (!all?.length) return '0%'
  const n = all.filter((f) => f.includes(ref) === (what === 'faints')).length
  return `${(n / all.length) * 100}%`
}
const chanceOf = (ref: MonRef, what: 'faints' | 'survives') => (what === 'faints' ? faints(ref) : survives(ref))
const met = (f: readonly MonRef[]) => [...wanted.value].every(([ref, what]) => f.includes(ref) === (what === 'faints'))
const together = computed(() => share(met))

// ---------- What decides them ----------
/** Each go, once they're all in, by whether what the reader picked came about. */
const tried = computed(() =>
  wanted.value.size && goes.value && settled.value
    ? goes.value.map((f, i) => ({ made: made.value[i] ?? {}, met: met(f) }))
    : null,
)
/** Kept, faint, while the odds are worked out again. */
const reasons = shallowRef<Reason[]>([])
/** An outcome in words, from a damage roll's or a number of hits up, or under it. */
function sideText(r: Roll, s: Side) {
  if (s.how === 'is')
    return outcomeText(
      r,
      r.options.find((o) => o.value === s.value)!,
      props.view,
    )
  return r.kind === 'damage'
    ? t(`sim.odds.damage.${s.how}`, { pct: 100 - Number(s.value) })
    : t(`sim.odds.hits.${s.how}`, { n: s.value })
}
/** Who does what to whom, or what else it's of, for the Pokémon to be drawn by their icons. */
const rollText = (r: Roll) =>
  !isAttack(r)
    ? rollName(r, props.view, true)
    : r.target && r.target !== r.source
      ? `${mark(r.source!)} ${t('sim.moveOn', { move: effectName(r.move!), target: mark(r.target) })}`
      : `${mark(r.source!)} ${effectName(r.move!)}`
/** The outcomes to set for it to come about, the likeliest way it did; none when it does as they stand. */
const way = shallowRef<Record<string, string> | null>(null)
let looking = 0
watch(tried, async (all) => {
  const id = ++looking
  if (!all) {
    if (!wanted.value.size) [reasons.value, way.value] = [[], null]
    return
  }
  reasons.value = reasonsOf(kinds.value, all)
  const go = likeliest(kinds.value, all)
  if (!go) return void (way.value = null)
  const plan = [...wanted.value].map(([ref, what]): [MonRef, boolean] => [ref, what === 'faints'])
  const a = await ask({ do: 'way', actions: props.actions, chosen: chosen.value, plan, go: { ...go.made } })
  if (!gone && id === looking) way.value = a?.way ?? null
})
const wayRolls = computed(() =>
  Object.entries(way.value ?? {}).flatMap(([key, value]) => {
    const roll = kinds.value.find((r) => r.key === key)
    const o = roll?.options.find((x) => x.value === value)
    return roll && o ? [{ roll, said: outcomeText(roll, o, props.view) }] : []
  }),
)
async function setWay() {
  chosen.value = { ...chosen.value, ...way.value }
  await nextTick()
  await changed()
  // Its button goes away with what it did: on to Play.
  playButton.value?.focus({ preventScroll: true })
}
</script>

<template>
  <div class="ready">
    <div class="buttons">
      <button ref="playButton" type="button" class="btn primary play" :disabled="busy" @click="emit('play')">
        <Play :size="16" aria-hidden="true" />{{ t('sim.play', { n: turn }) }}
      </button>
      <button type="button" class="btn fold" :disabled="busy" :aria-expanded="oddsOpen" @click="toggleOdds">
        <Percent :size="16" aria-hidden="true" />{{ t('sim.odds')
        }}<ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
      <button v-if="rolls.length" type="button" class="btn fold" :aria-expanded="setting" @click="toggleRolls">
        <Dices :size="16" aria-hidden="true" />{{ t('sim.setRolls') }}
        <span v-if="count" class="count">{{ count }}</span
        ><ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
    </div>

    <section v-if="oddsOpen && goes" ref="oddsEl" class="odds" :aria-busy="!settled">
      <div class="strip">
        <h3>{{ t('sim.odds') }}</h3>
      </div>
      <div class="fates">
        <p v-for="what in FATES" :key="what" class="col" aria-hidden="true">{{ t(`sim.odds.${what}`) }}</p>
        <template v-for="ref in out" :key="ref">
          <p class="who">
            <span v-if="order.get(ref)?.place" class="nth">{{ order.get(ref)!.place }}</span>
            <SimName :view :mon="ref" />
          </p>
          <button
            v-for="what in FATES"
            :key="what"
            type="button"
            class="outcome"
            :class="[ref.slice(0, 2), what, { on: wanted.get(ref) === what }]"
            :aria-label="`${monName(view, ref)}: ${t(`sim.odds.${what}`)} ${chanceOf(ref, what)}`"
            :aria-pressed="wanted.get(ref) === what"
            @click="want(ref, what)"
          >
            <span class="bar"><span :style="{ width: widthOf(ref, what) }"></span></span>
            <b>{{ chanceOf(ref, what) }}</b>
          </button>
        </template>
      </div>
      <p v-if="wanted.size" class="plan" aria-live="polite">
        {{ t(wanted.size > 1 ? 'sim.odds.together' : 'sim.odds.one') }} <b>{{ together }}</b>
      </p>
      <p v-else class="muted">{{ t('sim.odds.pick') }}</p>
      <div v-if="reasons.length" class="reasons" :class="{ stale: !tried }">
        <h4>{{ t('sim.odds.reasons') }}</h4>
        <div v-for="x in reasons" :key="x.roll.key" class="reason">
          <SimText :text="rollText(x.roll)" :view bare />
          <span class="sides">
            <button
              v-for="s in x.sides"
              :key="s.how + s.value"
              type="button"
              :disabled="busy"
              @click="choose(x.roll.key, s.set)"
            >
              {{ sideText(x.roll, s) }} <b>{{ chancePct(s.p) }}</b>
            </button>
          </span>
        </div>
      </div>
      <div v-if="wayRolls.length" class="reasons" :class="{ stale: !tried }">
        <h4>{{ t('sim.odds.way') }}</h4>
        <ul class="way">
          <li v-for="x in wayRolls" :key="x.roll.key">
            <SimText :text="rollText(x.roll)" :view bare /> <b>{{ x.said }}</b>
          </li>
        </ul>
        <button type="button" class="btn small set-way" :disabled="busy" @click="setWay">
          {{ t(wayRolls.length > 1 ? 'sim.odds.setWay' : 'sim.odds.setWayOne') }}
        </button>
      </div>
      <p v-if="cameIn" class="muted">{{ t('sim.odds.cameIn') }}</p>
    </section>

    <section v-if="setting" ref="rollsEl" class="set">
      <div class="strip">
        <h3>{{ t('sim.setRolls') }}</h3>
        <button v-if="count" type="button" class="reset" @click="resetAll">{{ t('sim.resetAll') }}</button>
      </div>
      <p v-if="oddsOpen" class="muted">{{ t('sim.odds.left') }}</p>
      <div v-for="a in attacks" :key="a.key" class="attack">
        <p class="what">
          <SimName :view :mon="a.source" />
          <TypeIcon v-if="a.move in MOVES" :type="MOVES[a.move as MoveId].type" />
          <b>{{ effectName(a.move) }}</b>
        </p>
        <SimRollGroup
          v-for="g in a.targets"
          :key="g.key"
          :text="g.text"
          :rolls="g.rolls"
          :says="summary(g)"
          :open="open.has(g.key)"
          :dealt
          :view
          :busy
          @toggle="toggle(g)"
          @choose="choose"
        />
      </div>
      <div v-if="others.length" class="attack">
        <SimRollGroup
          v-for="g in others"
          :key="g.key"
          :text="g.text"
          :rolls="g.rolls"
          :says="summary(g)"
          :open="open.has(g.key)"
          :dealt
          :view
          :busy
          @toggle="toggle(g)"
          @choose="choose"
        />
      </div>
    </section>
  </div>
</template>

<style scoped>
.ready {
  display: grid;
  gap: 16px;
}
.buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}
.buttons .btn {
  min-height: 46px;
}
.play {
  gap: 8px;
  padding-inline: 28px;
  font-size: 1.1em;
}
.fold {
  gap: 6px;
}
.arrow {
  color: var(--muted);
  transition: transform 0.15s;
}
.fold[aria-expanded='true'] .arrow {
  transform: rotate(180deg);
}
.count {
  padding: 0 7px;
  font-size: 0.85em;
  line-height: 20px;
  color: var(--sel-text);
  background: var(--sel);
}
h3,
p {
  margin: 0;
}
/* Who's out, a row each in the turn's order: how often it faints, and how often it doesn't. */
.fates {
  display: grid;
  grid-template-columns: auto repeat(2, minmax(0, 1fr));
  align-items: center;
  gap: 6px 1px;
}
.who {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 12px;
}
.nth {
  flex: none;
  width: 22px;
  font-size: 0.92em;
  font-weight: bold;
  line-height: 22px;
  text-align: center;
  color: var(--panel);
  background: var(--text);
}
.col {
  font-size: 0.85em;
  color: var(--muted);
  padding-left: 9px;
}
.col:first-child {
  grid-column: 2;
}
.bar {
  flex: 1;
  height: 10px;
  overflow: hidden;
  background: var(--groove);
}
/* Fainting is what stands out: an opponent's is good for the reader, one of theirs bad. */
.bar > span {
  display: block;
  height: 100%;
  background: var(--lost);
  transition: width 0.15s;
}
.faints.p1 .bar > span {
  background: var(--opponent);
}
.faints.p2 .bar > span {
  background: #23803a;
}
.on .bar {
  background: rgb(0 0 0 / 0.18);
}
.outcome {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 2px 9px;
  font: inherit;
  font-variant-numeric: tabular-nums;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.outcome b {
  width: 3.6em;
  text-align: right;
}
.outcome:hover {
  background: var(--hover);
}
.outcome.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.outcome.on:hover {
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
.plan b {
  font-variant-numeric: tabular-nums;
}
.plan {
  font-size: 1.1em;
}
.plan b {
  font-size: 1.3em;
}
.odds {
  display: grid;
  gap: 12px;
}
/* The rolls it hangs on, each with how often it happens either way. */
.reasons {
  display: grid;
  gap: 6px;
}
.stale {
  opacity: 0.5;
}
h4 {
  margin: 0;
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
}
.reason {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 12px;
  padding: 6px 9px;
  background: var(--cell);
}
.sides {
  display: flex;
  flex-wrap: wrap;
  gap: 1px;
}
.sides button {
  min-height: 28px;
  padding: 2px 9px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 0;
  cursor: pointer;
}
.sides button:hover {
  background: var(--hover);
}
.sides b {
  font-variant-numeric: tabular-nums;
}
.way {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.set-way {
  justify-self: start;
}
.odds,
.set {
  scroll-margin: 56px 0 20px;
}
.set {
  display: grid;
  gap: 12px;
}
/* A part's heading, across the panel. */
.strip {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 34px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 0 var(--panel-pad);
  background: var(--panel-alt);
  border-block: 1px solid var(--line);
}
.strip h3 {
  margin: 0;
  font-size: 0.85em;
  color: var(--muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
}
.reset {
  padding: 2px 4px;
  font: inherit;
  color: var(--muted);
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
}
/* An attack, over a line for each it hits. */
.attack {
  display: grid;
  gap: 6px;
}
.what {
  --icon-scale: 0.8;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 6px;
}
@media (max-width: 720px) {
  .reset {
    min-height: 34px;
  }
  .sides {
    flex: 1 0 100%;
  }
  .sides button {
    flex: 1;
    min-height: 34px;
  }
  /* Its name over the two. */
  .fates {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .col:first-child {
    grid-column: 1;
  }
  .who {
    grid-column: 1 / -1;
  }
  /* Play across, the other two under it. */
  .buttons {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .buttons .btn {
    justify-content: center;
    gap: 4px;
    padding-inline: 4px;
  }
  .play {
    grid-column: 1 / -1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .arrow,
  .bar > span {
    transition: none;
  }
}
</style>
