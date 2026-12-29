<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, useTemplateRef, watch } from 'vue'
import { ChevronDown, Dices, Percent, Play } from '@lucide/vue'
import { t } from '@/i18n'
import { revealAll } from '@/lib/reveal'
import { likeliest, reasonsOf, type Reason, type Side } from '@/lib/sim/reasons'
import type { MoveId } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { moveName, hitOf, isQuiet, mark, monName, outcomeText, rollName } from '@/lib/sim/words'
import type { Actions, BattleView, Dealt, MonRef, Roll, Turn } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import { chancePct } from '@/components/calcKo'
import { useSimShown } from '@/composables/useSimSettings'
import SimKey from '@/components/SimKey.vue'
import SimFailed from '@/components/SimFailed.vue'
import SimName from '@/components/SimName.vue'
import SkeletonBone from '@/components/SkeletonBone.vue'
import SimRollMode from '@/components/SimRollMode.vue'
import SimRollGroup from '@/components/SimRollGroup.vue'
import SimRollsName from '@/components/SimRollsName.vue'
import SimText from '@/components/SimText.vue'
import TypeIcon from '@/components/TypeIcon'

// The turn with everyone's choice made: to play, or first, its rolls to set (each attack's, as they'd come up: Showdown
// plays it without keeping it), and its odds: how often each Pokémon faints over hundreds of goes with every roll but those
// set left to chance, and how often what the reader picks all happens together.
const props = defineProps<{
  actions: Actions
  view: BattleView
  busy: boolean
  /** What was pressed is taking long. */
  slow: boolean
  /** Each one's place in the turn, once it's known. */
  order: ReadonlyMap<MonRef, Turn>
  /** The panel to start with open. */
  opening?: 'odds' | 'rolls'
}>()
/** The outcomes set, by their rolls' keys. */
const chosen = defineModel<Record<string, string>>('chosen', { required: true })
/** Whether the others come out at random. */
const random = defineModel<boolean>('random', { required: true })
const emit = defineEmits<{ play: [] }>()

const { ask } = useBattleSim()
/** What the reader's view shows. */
const shown = useSimShown()
const playButton = useTemplateRef<HTMLButtonElement>('playButton')
defineExpose({
  focus: () => {
    const to = props.opening === 'odds' ? oddsButton : props.opening === 'rolls' ? rollsButton : playButton
    to.value?.focus({ preventScroll: true })
  },
})
// Under the buttons, past the screen's foot as they may be at.
const slowEl = useTemplateRef<HTMLElement>('slowEl')
watch(slowEl, (el) => revealAll(el), { flush: 'post' })
let gone = false
onBeforeUnmount(() => (gone = true))

// ---------- The rolls ----------
const rolls = shallowRef<Roll[]>([])
const rollsFailed = shallowRef(false)
async function readRolls() {
  const a = await ask({ do: 'rolls', actions: props.actions, chosen: chosen.value })
  if (gone) return
  rollsFailed.value = !a?.rolls
  if (a?.rolls) rolls.value = a.rolls
}
onMounted(async () => {
  if (props.opening === 'odds') toggleOdds()
  await readRolls()
  if (!gone && props.opening === 'rolls') toggleRolls()
})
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
  const all = [...by.values()].map((a) => ({ ...a, targets: [...a.targets.values()] }))
  // The order they're made in would tell who moves first: by side and place instead, where the view leaves that out.
  if (shown.value.review) return all
  const slot = (ref: MonRef) => props.view.mons.find((m) => m.ref === ref)?.slot ?? 9
  return all.sort((a, b) => a.source.slice(0, 2).localeCompare(b.source.slice(0, 2)) || slot(a.source) - slot(b.source))
})
const others = computed(() => {
  const all = rolls.value
    .filter((r) => !isAttack(r))
    .map((r): Group => ({ key: r.key, text: rollName(r, props.view, true), rolls: [r] }))
  return { shown: all.filter((g) => !isQuiet(g.rolls[0]!)), quiet: all.filter((g) => isQuiet(g.rolls[0]!)) }
})
const quietOpen = shallowRef(false)
const quietSet = computed(() => others.value.quiet.filter((g) => g.rolls[0]!.set).length)
const isAttack = (r: Roll) => !!r.move && !!r.source && !r.effect
/** What each outcome of a damage roll takes, by the roll's key, while the rolls are shown. */
const dealt = shallowRef<Record<string, Record<string, Dealt>>>({})
/** The attacks, on each target, with every hit shown rather than the first alone: each takes a while to work out. */
const laterShown = new Set<string>()
function showLater(g: Group) {
  laterShown.add(g.key)
  void readDealt()
}
let reading = 0
async function readDealt() {
  const id = ++reading
  if (!setting.value || !shown.value.rolls) return
  const wanted = attacks.value.flatMap((a) =>
    a.targets.flatMap((g) => {
      const damage = g.rolls.filter((r) => r.kind === 'damage')
      return laterShown.has(g.key) ? damage : damage.slice(0, 1)
    }),
  )
  const next: typeof dealt.value = {}
  for (const { key } of wanted) {
    const a = await ask({ do: 'damages', actions: props.actions, chosen: chosen.value, key })
    // Others set since, or the rolls closed.
    if (gone || id !== reading) return
    if (a?.damages) next[key] = a.damages
    dealt.value = { ...dealt.value, ...next }
  }
  dealt.value = next
}
const exceptEl = useTemplateRef<HTMLElement>('exceptEl')
async function resetAll() {
  chosen.value = {}
  // Its button goes away with what it did.
  exceptEl.value?.focus({ preventScroll: true })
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
/** So few goes at a time that the first numbers are soon in, and that Play never waits long behind them. An odd number in all:
 * no share is then exactly half a percent, which would round up both for an outcome and for its opposite. */
const GOES = 399
const AT_ONCE = 19
/** The numbers shown change only once so many more are in, not to flicker. */
const SHOWN_EVERY = 57
/** How many are in, for the line that fills under the heading. */
const done = shallowRef(0)
/** Those shown are of other rolls than the ones set now, until the first of the new ones are in. */
const stale = shallowRef(false)
/** Each go's Pokémon fainted; null until asked for. */
const goes = shallowRef<MonRef[][] | null>(null)
/** Their outcomes, by their rolls' keys, and those rolls. */
const made = shallowRef<Record<string, string>[]>([])
const kinds = shallowRef<Roll[]>([])
/** Whether they're all in, for the rolls as they're set. */
const settled = shallowRef(false)
const oddsFailed = shallowRef(false)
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
  void readDealt()
  if (setting.value) void nextTick(() => revealAll(rollsEl.value))
}
/** Folded from its own heading, which goes with it: the focus goes to the button that opens it again. */
const oddsButton = useTemplateRef<HTMLButtonElement>('oddsButton')
const rollsButton = useTemplateRef<HTMLButtonElement>('rollsButton')
function foldOdds() {
  toggleOdds()
  oddsButton.value?.focus({ preventScroll: true })
}
function foldRolls() {
  toggleRolls()
  rollsButton.value?.focus({ preventScroll: true })
}
const oddsEl = useTemplateRef<HTMLElement>('oddsEl')
const rollsEl = useTemplateRef<HTMLElement>('rollsEl')
let asked = 0
// Another view picked meanwhile.
watch(
  () => shown.value.odds,
  (on) => {
    if (on) return
    asked++
    oddsOpen.value = false
    goes.value = null
  },
)
watch(
  () => shown.value.rolls,
  () => void readDealt(),
)
async function readOdds() {
  const id = ++asked
  goes.value ??= []
  stale.value = goes.value.length > 0
  done.value = 0
  settled.value = false
  oddsFailed.value = false
  let [fainted, outcomes, seen, came]: [MonRef[][], Record<string, string>[], Roll[], boolean] = [[], [], [], false]
  while (fainted.length < GOES) {
    const a = await ask({ do: 'odds', actions: props.actions, chosen: chosen.value, runs: AT_ONCE })
    // Another set of rolls asked about since, or the turn being played.
    if (gone || id !== asked || props.busy) return
    if (!a?.fainted) {
      goes.value = null
      oddsFailed.value = true
      return
    }
    const known = new Set(seen.map((r) => r.key))
    seen = [...seen, ...(a.kinds ?? []).filter((r) => !known.has(r.key))]
    outcomes = [...outcomes, ...(a.made ?? [])]
    fainted = [...fainted, ...a.fainted]
    came ||= !!a.cameIn
    done.value = fainted.length
    if (!stale.value && goes.value?.length && done.value < GOES && done.value - goes.value.length < SHOWN_EVERY)
      continue
    stale.value = false
    kinds.value = seen
    made.value = outcomes
    cameIn.value = came
    settled.value = fainted.length >= GOES
    goes.value = fainted
  }
}
// The turn couldn't be played after all: on with them.
watch(
  () => props.busy,
  (busy) => !busy && oddsOpen.value && !settled.value && !oddsFailed.value && void readOdds(),
)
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
/** As long as how often it faints. */
function widthOf(ref: MonRef) {
  const all = goes.value
  if (!all?.length) return '0%'
  const n = all.filter((f) => f.includes(ref)).length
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
  if (r.kind === 'damage') return t(`sim.odds.damage.${s.how}`, { pct: 100 - Number(s.value) })
  if (s.how !== 'is') return t(`sim.odds.hits.${s.how}`, { n: s.value })
  return outcomeText(
    r,
    r.options.find((o) => o.value === s.value)!,
    props.view,
  )
}
/** Who does what to whom, or what else it's of, for the Pokémon to be drawn by their icons. */
const rollText = (r: Roll) => {
  const hit = kinds.value.some((x) => x.move === r.move && x.source === r.source && hitOf(x) > 1)
  return whoseText(r) + (isAttack(r) && hit ? ` (${t('sim.roll.nth', { n: hitOf(r) })})` : '')
}
const whoseText = (r: Roll) =>
  !isAttack(r)
    ? rollName(r, props.view, true)
    : r.target && r.target !== r.source
      ? `${mark(r.source!)} ${t('sim.moveOn', { move: moveName(r.move!), target: mark(r.target) })}`
      : `${mark(r.source!)} ${moveName(r.move!)}`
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
        <SimKey k="↵" /><Play :size="16" aria-hidden="true" />{{ t('sim.play') }}
      </button>
      <button
        v-if="shown.odds"
        ref="oddsButton"
        type="button"
        class="btn fold"
        :disabled="busy"
        :aria-expanded="oddsOpen"
        @click="toggleOdds"
      >
        <Percent :size="16" aria-hidden="true" />{{ t('sim.odds')
        }}<ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
      <button
        ref="rollsButton"
        type="button"
        class="btn fold"
        :class="{ whole: !shown.odds }"
        :aria-expanded="setting"
        @click="toggleRolls"
      >
        <Dices :size="16" aria-hidden="true" /><SimRollsName :random />
        <span v-if="count" class="count">{{ count }}</span
        ><ChevronDown class="arrow" :size="16" aria-hidden="true" />
      </button>
      <p v-if="slow" ref="slowEl" class="slow muted" role="status">{{ t('sim.slow') }}</p>
    </div>

    <section v-if="oddsOpen && (goes || oddsFailed)" ref="oddsEl" class="odds" :aria-busy="!settled && !oddsFailed">
      <h3>
        <button type="button" class="strip" aria-expanded="true" @click="foldOdds">
          <span class="label">{{ t('sim.odds') }}</span>
          <ChevronDown class="arrow" :size="16" aria-hidden="true" />
          <Transition name="counting">
            <span
              v-if="!settled && !oddsFailed"
              class="counting"
              :style="{ transform: `scaleX(${done / GOES})` }"
            ></span>
          </Transition>
        </button>
      </h3>
      <SimFailed v-if="oddsFailed" :text="t('sim.error.odds')" @again="readOdds" />
      <div v-if="goes" class="fates" :class="{ stale }">
        <p class="heads" aria-hidden="true">
          <span class="chance">{{ t('sim.odds.chance') }}</span
          ><span class="goal">{{ t('sim.odds.plan') }}</span>
        </p>
        <div v-for="ref in out" :key="ref" class="fate" :class="ref.slice(0, 2)">
          <p class="who">
            <span class="nth">{{ order.get(ref)?.place }}</span>
            <SimName :view :mon="ref" />
          </p>
          <span class="bar" aria-hidden="true"><span :style="{ width: widthOf(ref) }"></span></span>
          <b class="num" :class="{ none: faints(ref) === '0%' }" aria-hidden="true"
            ><SkeletonBone v-if="!goes.length" width="2.2em" /><template v-else>{{ faints(ref) }}</template></b
          >
          <span class="goals">
            <button
              v-for="what in FATES"
              :key="what"
              type="button"
              :class="{ on: wanted.get(ref) === what }"
              :aria-label="`${monName(view, ref)}: ${t(`sim.odds.${what}`)} ${chanceOf(ref, what)}`"
              :aria-pressed="wanted.get(ref) === what"
              @click="want(ref, what)"
            >
              {{ t(`sim.odds.${what}`) }}
            </button>
          </span>
        </div>
      </div>
      <p v-if="goes" class="plan" :class="{ stale }" aria-live="polite">
        <template v-if="wanted.size"
          >{{ t(wanted.size > 1 ? 'sim.odds.together' : 'sim.odds.one') }}
          <b
            ><SkeletonBone v-if="!goes.length" width="2.2em" /><template v-else>{{ together }}</template></b
          ></template
        >
        <span v-else class="muted">{{ t('sim.odds.pick') }}</span>
      </p>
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
              {{ sideText(x.roll, s) }} <b>{{ s.p ? chancePct(s.p) : '0%' }}</b>
            </button>
          </span>
        </div>
      </div>
      <div v-if="wayRolls.length" class="reasons" :class="{ stale: !tried }">
        <h4>{{ t('sim.odds.way') }}</h4>
        <div class="reason" :class="{ several: wayRolls.length > 1 }">
          <ul class="way">
            <li v-for="x in wayRolls" :key="x.roll.key">
              <SimText :text="rollText(x.roll)" :view bare /> <b>{{ x.said }}</b>
            </li>
          </ul>
          <button type="button" class="set-way" :disabled="busy" @click="setWay">
            {{ t(wayRolls.length > 1 ? 'sim.odds.setWay' : 'sim.odds.setWayOne') }}
          </button>
        </div>
      </div>
      <p v-if="cameIn" class="muted">{{ t('sim.odds.cameIn') }}</p>
    </section>

    <section v-if="setting" ref="rollsEl" class="set">
      <h3>
        <button type="button" class="strip" aria-expanded="true" @click="foldRolls">
          <span class="label">{{ t('sim.rolls') }}</span>
          <ChevronDown class="arrow" :size="16" aria-hidden="true" />
        </button>
      </h3>
      <!-- The rule, then its exceptions: the two names read on, "Every roll: Random. Except those you set". -->
      <div class="every">
        <h4 class="part">{{ t('sim.rolls.every') }}</h4>
        <SimRollMode v-model="random" />
      </div>
      <SimFailed v-if="rollsFailed" :text="t('sim.error.rolls')" @again="changed" />
      <div v-if="rolls.length" class="except">
        <h4 ref="exceptEl" class="part" tabindex="-1">{{ t('sim.rolls.except') }}</h4>
        <span v-if="count" class="count">{{ count }}</span>
        <button v-if="count" type="button" class="reset" :aria-label="t('sim.resetAll')" @click="resetAll">
          {{ t('sim.rolls.reset') }}
        </button>
      </div>
      <div v-for="a in attacks" :key="a.key" class="attack">
        <p class="what">
          <SimName :view :mon="a.source" />
          <TypeIcon v-if="a.move in MOVES" :type="MOVES[a.move as MoveId].type" />
          <b>{{ moveName(a.move) }}</b>
        </p>
        <SimRollGroup
          v-for="g in a.targets"
          :key="g.key"
          :text="g.text"
          :rolls="g.rolls"
          :dealt
          :view
          :busy
          :random
          :plain="!shown.rolls"
          @later="showLater(g)"
          @choose="choose"
        />
      </div>
      <div v-if="others.shown.length" class="attack">
        <SimRollGroup
          v-for="g in others.shown"
          :key="g.key"
          :text="g.text"
          :rolls="g.rolls"
          :dealt
          :view
          :busy
          :random
          :plain="!shown.rolls"
          @choose="choose"
        />
      </div>
      <!-- Those that seldom matter. -->
      <template v-if="others.quiet.length">
        <button type="button" class="seldom" :aria-expanded="quietOpen" @click="quietOpen = !quietOpen">
          <span class="label">{{ t('sim.setRolls.others') }}</span>
          <span v-if="quietSet" class="count">{{ quietSet }}</span>
          <ChevronDown class="arrow" :size="16" aria-hidden="true" />
        </button>
        <div v-if="quietOpen" class="attack">
          <SimRollGroup
            v-for="g in others.quiet"
            :key="g.key"
            :text="g.text"
            :rolls="g.rolls"
            :dealt
            :view
            :busy
            :random
            :plain="!shown.rolls"
            @choose="choose"
          />
        </div>
      </template>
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
  gap: 8px;
}
.buttons .btn {
  min-height: 46px;
}
/* On a line of its own under them, by what was pressed. */
.slow {
  flex-basis: 100%;
  scroll-margin-bottom: 24px;
  grid-column: 1 / -1;
}
.play {
  gap: 8px;
  padding-inline: 28px;
  font-size: 1.1em;
}
/* Its key takes the room from its sides, for the three to stay on a line. */
.play:has(> .keycap) {
  padding-inline: 16px;
}
.fold {
  gap: 6px;
}
.arrow {
  color: var(--muted);
  transition: transform 0.15s;
}
[aria-expanded='true'] > .arrow {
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
/* Who's out, a row each in the turn's order: how often it faints, then what the reader wants of it. */
.fates {
  display: grid;
  grid-template-columns: auto minmax(40px, 1fr) auto auto;
  column-gap: 12px;
}
.heads,
.fate {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
}
/* A table's rows, a hairline between. */
.fate {
  padding: 5px 0;
  border-top: 1px solid var(--line);
}
.heads {
  padding-bottom: 4px;
  font-size: 0.85em;
  color: var(--muted);
}
.chance {
  grid-column: 2 / 4;
}
.goal {
  grid-column: 4;
}
.who {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
}
.nth {
  flex: none;
  width: 1em;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.bar {
  height: 10px;
  overflow: hidden;
  background: var(--groove);
}
/* An opponent's to faint is good for the reader, one of theirs bad. */
.bar > span {
  display: block;
  height: 100%;
  background: var(--opponent);
  box-shadow:
    inset 0 2px 0 rgb(255 255 255 / 0.18),
    inset 0 -2px 0 rgb(0 0 0 / 0.14);
  transition: width 0.15s;
}
.p2 .bar > span {
  background: #23803a;
}
.num {
  min-width: 3em;
  font-variant-numeric: tabular-nums;
  text-align: right;
}
/* One that can't faint steps back. */
.num.none {
  font-weight: normal;
  color: var(--muted);
}
/* Quiet until picked. */
.goals {
  display: flex;
}
.goals button {
  flex: 1;
  min-height: 28px;
  padding: 2px 9px;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 1px solid var(--line);
  cursor: pointer;
}
.goals button + button {
  border-left: 0;
}
.goals button:hover {
  color: var(--text);
  background: var(--hover);
}
.goals .on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.goals .on:hover {
  background: color-mix(in srgb, var(--sel) 86%, var(--text));
}
/* The panel's answer: whether what's picked comes about. */
.plan {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 40px;
  padding-top: 6px;
  font-size: 1.1em;
  font-weight: bold;
  border-top: 1px solid var(--line);
}
/* As tall with a plan or without. */
.plan .muted {
  font-size: 0.91em;
  font-weight: normal;
}
.plan b {
  font-size: 1.6em;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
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
/* The button by the last of them. */
.reason.several {
  align-items: flex-end;
}
.way {
  display: grid;
  gap: 4px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.set-way {
  min-height: 28px;
  margin-left: auto;
  padding: 2px 9px;
  font: inherit;
  color: var(--text);
  background: var(--panel);
  border: 1px solid var(--line);
  cursor: pointer;
}
.set-way:hover {
  background: var(--hover);
}
.set-way:active {
  box-shadow: var(--sunk);
}
.odds,
.set {
  scroll-margin: 56px 0 20px;
}
.set {
  display: grid;
  gap: 12px;
}
/* A part's heading, across the panel, all of it a press to fold it. */
.strip {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  width: calc(100% + 2 * var(--panel-pad));
  min-height: 34px;
  margin: 0 calc(-1 * var(--panel-pad));
  padding: 0 var(--panel-pad);
  font: inherit;
  color: var(--text);
  background: var(--panel-alt);
  border: solid var(--line);
  border-width: 1px 0;
  cursor: pointer;
}
/* How far the odds have got, along the heading's foot. */
.counting {
  position: absolute;
  inset: auto 0 -1px;
  height: 2px;
  background: var(--muted);
  transform-origin: left;
  transition: transform 0.15s linear;
}
.counting-leave-active {
  transition: opacity 0.2s ease-out;
}
.counting-leave-to {
  opacity: 0;
}
.strip:hover {
  background: var(--hover);
}
.strip:hover :is(.label, .arrow) {
  color: var(--text);
}
.strip:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.part {
  font-size: 1em;
  font-weight: bold;
  color: var(--text);
}
.part:focus {
  outline: none;
}
/* The switch over the rolls' own choices, their column's (`SimRollGroup`). */
.every {
  display: grid;
  grid-template-columns: 9.5em minmax(0, 1fr);
  gap: 12px;
  align-items: center;
}
.except,
.seldom {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 34px;
  padding: 12px 0 0;
  border-top: 1px solid var(--line);
}
.except .reset {
  margin-left: auto;
}
/* The rolls that seldom matter, folded under one. */
.seldom {
  padding-bottom: 0;
  font: inherit;
  color: var(--text);
  background: none;
  border-width: 1px 0 0;
  cursor: pointer;
}
.seldom:hover .label,
.seldom:hover .arrow {
  color: var(--text);
}
.seldom .arrow {
  margin-left: auto;
}
.seldom .label,
.strip .label {
  font-size: 0.85em;
  font-weight: bold;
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
  gap: 8px;
}
/* A hairline between, not a box each: they're the panel's own. */
.attack + .attack {
  padding-top: 12px;
  border-top: 1px solid var(--line);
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
  .every {
    grid-template-columns: auto minmax(0, 1fr);
  }
  .sides {
    flex: 1 0 100%;
  }
  .sides button {
    flex: 1;
    min-height: 34px;
  }
  .set-way {
    flex: 1 0 100%;
    min-height: 34px;
  }
  /* The bar and its number under the name and the plan. */
  .fates {
    grid-template-columns: minmax(0, 1fr) auto;
    column-gap: 8px;
  }
  .chance {
    grid-column: 1;
  }
  .goal {
    grid-column: 2;
  }
  .fate {
    row-gap: 4px;
    padding-block: 6px;
  }
  .goals {
    grid-row: 1;
    grid-column: 2;
  }
  .fate .bar {
    grid-row: 2;
    grid-column: 1;
  }
  .num {
    grid-row: 2;
    grid-column: 2;
    text-align: left;
  }
  .goals button {
    min-height: 34px;
    padding-inline: 6px;
  }
  /* Play across, the other two under it. */
  .buttons {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
  }
  .buttons .btn {
    justify-content: center;
    gap: 4px;
    padding-inline: 4px;
  }
  .play,
  .buttons .whole {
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
