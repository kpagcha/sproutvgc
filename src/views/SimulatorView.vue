<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { until, useElementVisibility, useElementSize, useScroll } from '@vueuse/core'
import { useRoute, useRouter } from 'vue-router'
import { Check, History, Keyboard, Link2, Play, Users } from '@lucide/vue'
import { t, tSplit } from '@/i18n'
import { POKEMON } from '@/data/pokemon'
import { copy } from '@/lib/clipboard'
import { revealAll, revealMiddle, revealTop } from '@/lib/reveal'
import { BROUGHT, emptyMember, type Member } from '@/lib/team'
import {
  battleOf,
  beginOf,
  newSeed,
  outlineOf,
  queryOf,
  setupOf,
  SIDES,
  stepsOf,
  withPoints,
  type Setup,
  type SimQuery,
  type Start,
} from '@/lib/sim/setup'
import type { Actions, BattleView, MonRef, SideId, Step } from '@/lib/sim/types'
import { confirmDialog } from '@/composables/useConfirm'
import { useBattleSim } from '@/composables/useBattleSim'
import { simWorker } from '@/lib/sim/start'
import { useMeta } from '@/composables/useMeta'
import { useHeldScroll } from '@/composables/useHeldScroll'
import { usePlayback } from '@/composables/usePlayback'
import { openNames, useSideNames } from '@/composables/useSideNames'
import { hasKeyboard } from '@/composables/useSimKeys'
import { useSimSettings } from '@/composables/useSimSettings'
import OptionsMenu from '@/components/OptionsMenu.vue'
import SetupStar from '@/components/SetupStar.vue'
import SimChoices from '@/components/SimChoices.vue'
import SimDock from '@/components/SimDock.vue'
import SimKeys from '@/components/SimKeys.vue'
import SimViews from '@/components/SimViews.vue'
import SimOutline from '@/components/SimOutline.vue'
import SimOver from '@/components/SimOver.vue'
import SimPlayback from '@/components/SimPlayback.vue'
import SimFailed from '@/components/SimFailed.vue'
import SimField from '@/components/SimField.vue'
import SimSetDialog from '@/components/SimSetDialog.vue'
import SimStep from '@/components/SimStep.vue'
import SimTeam from '@/components/SimTeam.vue'

// The battle goes as the game's does: the choices, one Pokémon at a time (`SimChoices`), then the turn played out event by
// event (`SimPlayback`, the field and the log following), then the next turn's choices.
// The battle simulator: two teams, the Pokémon each brings, and the battle played out on Showdown's simulator with both
// sides' choices and every roll the reader's to set (`src/lib/sim/`). The teams are kept in this browser. The battle is in
// the URL as it's played (`setup.ts`), so it's a link to share, and to star; opened with a damage calc's two sides alone,
// the page has them as each team's first Pokémon, the battle to start as they stood there.

const KEY = 'sproutvgc.sim.v1'
interface Side {
  members: Member[]
  brought: number[]
}
type Teams = Record<SideId, Side> & { start?: Start | null }
const none = (): Teams => ({ p1: { members: [], brought: [] }, p2: { members: [], brought: [] } })
function read(): Teams {
  try {
    const x = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Teams | null
    // A Pokémon a later regulation doesn't have can't be shown.
    const fine = (s: Side) => s.members.every((m) => m.pokemon && m.pokemon in POKEMON) && Array.isArray(s.brought)
    return x && fine(x.p1) && fine(x.p2) ? x : none()
  } catch {
    return none()
  }
}
const teams = ref(read())
watch(
  teams,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // Storage unavailable: the teams last for this page load.
    }
  },
  { deep: true },
)

const {
  from,
  session,
  setup,
  busy,
  slow,
  error,
  before,
  wentBack,
  send,
  load,
  edit,
  goBack,
  putBack,
  stillBack,
  end,
  readLast,
  saveLast,
} = useBattleSim()
const settings = useSimSettings()
/** Whether the next turn's rolls are at random, as the last one's were until the reader says otherwise. */
const random = ref(settings.value.random)
const asLast = () => {
  const last = session.value?.steps.at(-1)
  if (last) random.value = last.luck !== undefined
}
asLast()
const armed = computed(() =>
  SIDES.every((s) => teams.value[s].brought.every((i) => teams.value[s].members[i]?.moves.some(Boolean))),
)
const ready = computed(() => armed.value && SIDES.every((s) => teams.value[s].brought.length > 0))
const plain = <T,>(x: T) => JSON.parse(JSON.stringify(x)) as T
/** A battle from its start, with luck of its own. */
const begin = (to: Setup) => load(to, [{ actions: null, chosen: {}, ...(random.value && { luck: 0 }) }], true)
async function start() {
  const of = (s: Side) => plain(s.brought.map((i) => s.members[i]!))
  const brought = { p1: [...teams.value.p1.brought], p2: [...teams.value.p2.brought] }
  const members = { p1: of(teams.value.p1), p2: of(teams.value.p2) }
  random.value = settings.value.random
  if (await begin({ members, start: plain(teams.value.start ?? null), seed: newSeed() })) from.value = brought
}
/** The same battle from its start. */
/** The same battle from its start, asked first: the one there goes. */
async function again() {
  const n = steps.value.at(-1)?.turn ?? 0
  const ok = await confirmDialog({
    message: n > 1 ? t('sim.again.ask', { n }) : t('sim.again.askOne'),
    confirm: t('sim.again.confirm'),
  })
  if (ok && setup.value && !busy.value) void begin({ ...setup.value, seed: newSeed() })
}
const fromTournaments = computed(() => tSplit('sim.fromTournaments', 'tournaments'))
// Both teams done, each bringing as many as it can and no picker of theirs open: down to Start, flashing once. Not for
// teams there already as the page opens.
const picking = ref({ p1: false, p2: false })
const full = computed(() => ready.value && SIDES.every((s) => teams.value[s].brought.length === BROUGHT))
/** Taken there already for these teams: a set of theirs changed after doesn't again. */
let taken = full.value
const startButton = useTemplateRef<HTMLElement>('startButton')
const flash = ref(false)
let toStart: ReturnType<typeof setTimeout> | undefined
watch([full, () => picking.value.p1 || picking.value.p2], ([on, busyPicking]) => {
  clearTimeout(toStart)
  flash.value = false
  if (!on) taken = false
  if (!on || busyPicking || taken) return
  taken = true
  // Once the picker's out of the way.
  toStart = setTimeout(() => {
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    startButton.value?.scrollIntoView({ block: 'nearest', behavior: still ? 'auto' : 'smooth' })
    flash.value = !!startButton.value
  }, 250)
})
onBeforeUnmount(() => clearTimeout(toStart))
/** What's missing to start, if anything. */
const need = computed(() => {
  const [p1, p2] = SIDES.map((x) => teams.value[x].members.length > 0)
  if (!p1 || !p2) return t(p1 ? 'sim.need.p2' : p2 ? 'sim.need.p1' : 'sim.need.both')
  if (ready.value) return ''
  return t(armed.value ? 'sim.need.bring' : 'sim.need.moves')
})
/** Back to the teams, with the sets as the battle has them: those changed in it, or all of them, of a battle opened. */
function leave() {
  const members = setup.value?.members
  if (members)
    for (const s of SIDES) {
      const places = from.value?.[s]
      if (places) places.forEach((i, k) => (teams.value[s].members[i] = plain(members[s][k]!)))
      else teams.value[s] = { members: plain(members[s]), brought: members[s].map((_, i) => i) }
    }
  if (members && !from.value) teams.value.start = plain(setup.value!.start)
  end()
}

// ---------- The URL ----------
const route = useRoute()
const router = useRouter()
const { data } = useMeta()
const { given } = useSideNames()
const same = (x: SimQuery, y: SimQuery) =>
  (['a', 'b', 'f', 'p', 'na', 'nb'] as const).every((k) => (x[k] ?? '') === (y[k] ?? ''))
/** The battle as it was last written to the URL. */
let written: SimQuery = {}
let shown = true
/** Opened with a battle that can't be read. */
const badLink = ref(false)
/** The battle of a link that couldn't be played, to try again: the page is on the teams, or the battle there was. */
const failedLink = shallowRef<SimQuery | null>(null)
// Anything else done since: what's said is of that.
watch(busy, (now) => now && (failedLink.value = null), { flush: 'sync' })
onBeforeUnmount(() => (shown = false))
async function write() {
  if (!session.value || !setup.value) {
    // A link's on its way: it stays, for a reload to open it again.
    if (opening.value) return
    written = {}
    if (route.query.a || route.query.p) await router.replace({ query: {} })
    return
  }
  const now = session.value
  const { p1: na, p2: nb } = given.value
  const q = { ...(await queryOf(setup.value, stepsOf(now.steps))), ...(na && { na }), ...(nb && { nb }) }
  // Played on meanwhile, or left.
  if (!shown || session.value !== now) return
  saveLast(q)
  written = q
  if (!same(route.query as SimQuery, q)) await router.replace({ query: { ...q } })
}
/** The battle a link has, while it's played again. */
const opening = shallowRef<{ view: BattleView; loading: 'start' | 'all' } | null>(null)
/** What the page is opened with: a battle, played again, or a damage calc's sides. */
async function open(query: SimQuery) {
  if (same(query, written) || !(query.a || query.b)) return
  failedLink.value = null
  if (query.p) {
    const { members } = setupOf(query as Record<string, unknown>)
    const now = { view: outlineOf(members), loading: 'all' as 'start' | 'all' }
    // Drawn at once in the battle's place, rather than the teams to pick; not over a battle already here.
    opening.value = SIDES.every((s) => members[s].length) ? now : null
    try {
      const battle = await battleOf(query as Record<string, unknown>)
      badLink.value = !battle
      if (!battle) return
      from.value = null
      openNames(query.na, query.nb)
      if (battle.steps.length < 2) opening.value = { ...now, loading: 'start' }
      if (await load(battle.setup, battle.steps)) asLast()
      else {
        failedLink.value = query
        // Out of the URL, so reloading doesn't go through it again; not when only the simulator is missing.
        if (shown && error.value !== 'load') await router.replace({ query: { ...written } })
      }
    } finally {
      opening.value = null
    }
    return
  }
  end()
  const calc = setupOf(query as Record<string, unknown>)
  teams.value = {
    p1: { members: calc.members.p1, brought: calc.members.p1.map((_, i) => i) },
    p2: { members: calc.members.p2, brought: calc.members.p2.map((_, i) => i) },
    start: calc.start,
  }
  // At its average build there, it has no stat points of its own: its most used ones.
  await until(data).not.toBeNull()
  for (const s of SIDES) {
    const m = teams.value[s].members[0]
    if (m && m === teams.value[s].members[teams.value[s].brought[0]!] && !m.points.some(Boolean))
      teams.value[s].members[0] = withPoints(m, data.value)
  }
}
watch(
  () => route.query,
  async (q) => {
    if (route.name !== 'simulator') return
    await open(q as SimQuery)
    if (shown && !q.p) await write()
  },
  { immediate: true },
)
watch([session, setup, given], write)

const linkError = computed(() => (error.value === 'load' ? t('sim.error.load') : t('sim.error.link')))
const notStarted = useTemplateRef<HTMLElement>('notStarted')
// Said over the choices, or by Start: brought into view when it's past the screen.
watch(error, async (now) => {
  if (!now) return
  await nextTick()
  if (session.value) revealTop(panels.value)
  else revealAll(notStarted.value)
})

const lastBattle = shallowRef(readLast())
// The one just left, too.
watch(session, (now) => !now && (lastBattle.value = readLast()))
// Picking the teams: the simulator loads meanwhile, once the page is in, for Start to find it there.
const warm = setTimeout(() => simWorker(), 1000)
onBeforeUnmount(() => clearTimeout(warm))
const copied = ref(false)
async function copyLink() {
  copied.value = await copy(location.href)
  setTimeout(() => (copied.value = false), 2000)
}

// ---------- The battle ----------
const steps = computed(() => session.value?.steps ?? [])
const view = computed(() => steps.value.at(-1)?.after)
const { playing, text, acting, part, hit, start: playOut, next, stop } = usePlayback()
const stage = useTemplateRef<HTMLElement>('stage')
// Scrolled past, the field stays in sight in short (`SimDock`).
/** Those chosen to Mega Evolve, and the Speed they'll have. */
const evolving = shallowRef<ReadonlyMap<MonRef, number>>(new Map())
const stageSeen = useElementVisibility(stage, { initialValue: true })
/** The battle as it's shown: at the event being played out, else as it stands. */
const seen = computed(() => (playing.value ? playing.value.views[playing.value.i] : view.value))
watch(session, (now) => {
  if (!now?.frames) return stop()
  playOut(now.frames.step, now.steps[now.frames.step]!.events, now.frames.views)
})
// The view stays on the panel under the field, whatever's in it (the choices, the turn playing out, the end), its top
// the same place: it's scrolled to only when it's out of sight, but for a turn playing out.
const page = useTemplateRef<HTMLElement>('page')
const panels = useTemplateRef<HTMLElement>('panels')
const log = useTemplateRef<HTMLElement>('log')
const { height: logHeight } = useElementSize(log)
const { height: turnsHeight } = useElementSize(useTemplateRef<HTMLElement>('turns'))
/** The log scrolls on its own: only then does it keep the wheel from the page. */
const long = computed(() => turnsHeight.value > logHeight.value + 1)
const { y: logTop } = useScroll(log)
/** Whether there's more of it above, and below, what's in view: that edge fades. */
const above = computed(() => long.value && logTop.value > 1)
const below = computed(() => long.value && logTop.value + logHeight.value < turnsHeight.value - 1)
useHeldScroll(
  page,
  computed(() => !!session.value),
)
const showing = computed(() =>
  playing.value ? 'turn' : session.value?.ask ? 'choices' : session.value ? 'over' : null,
)
const playback = useTemplateRef<InstanceType<typeof SimPlayback>>('playback')
// A turn playing out, or one of the log again: the field and the panel under it in the middle of the screen, as the
// choices there were are often taller.
watch(session, () => playing.value && revealMiddle(stage.value, playback.value?.$el), { flush: 'post' })
watch(
  showing,
  (now, before) => {
    // Opened from a link, the page is seen from its top.
    if (now && now !== 'turn' && before) revealTop(panels.value)
  },
  { flush: 'post' },
)
// The latest turn is the log's first.
watch(
  () => steps.value.length,
  () => log.value?.scrollTo?.({ top: 0 }),
  { flush: 'post' },
)
/** No battle conditions on: their row's room is left under the field, so what's there stays put as they come and go. */
const clear = computed(() => {
  const now = seen.value ?? view.value
  return !now?.weather && !now?.terrain && !now?.field.length
})
/** The choices of the step taken back, to change one of them. */
const kept = shallowRef<Actions | null>(null)
const keptRolls = shallowRef<Record<string, string>>({})
/** Its luck too, so changing a choice is all that changes. */
let keptLuck = 0
/** Takes a step's choices, and how its rolls came out, to play it again; none, nothing kept. */
function keep(s?: Step) {
  kept.value = s?.actions ?? null
  keptRolls.value = s?.chosen ?? {}
  keptLuck = s?.luck ?? 0
  if (s) random.value = s.luck !== undefined
}
async function play(actions: Actions, chosen: Record<string, string>) {
  const luck = random.value ? keptLuck : undefined
  const was = [kept.value, keptRolls.value, keptLuck] as const
  keep()
  // Not played: its choices are still there, and what they were kept from.
  if (!(await send({ do: 'play', actions, chosen, luck }))) [kept.value, keptRolls.value, keptLuck] = was
}
async function undo() {
  if (busy.value) return
  keep(steps.value.at(-1))
  if (!(await goBack(steps.value.length - 1))) {
    keep()
    return asLast()
  }
  await nextTick()
  // With nothing before it to undo, its button is gone.
  if (document.activeElement === document.body) backNotice.value?.focus({ preventScroll: true })
}
/** The last turn with the same choices and other luck. */
function reroll() {
  keep()
  void send({ do: 'reroll' })
}
const nameOf = (s: Step) => t(s.kind === 'switch' ? 'sim.goBack.switches' : 'sim.goBack.turn', { n: s.turn })
/** The turns after a step, its own left out: a turn's switches go with it. */
const turnsAfter = (s: Step, after: readonly Step[]) =>
  new Set(after.map((x) => x.turn).filter((n) => n !== s.turn)).size
const backNotice = useTemplateRef<HTMLElement>('backNotice')
/** Back to an earlier turn, its choices kept, to play on from there. */
async function backTo(to: number) {
  const s = steps.value[to]!
  const n = turnsAfter(s, steps.value.slice(to + 1))
  const ok = await confirmDialog({
    message: [t('sim.goBack.ask', { turn: nameOf(s) }), n ? t('sim.goBack.removes', { n }) : ''].join(' ').trim(),
    confirm: t('sim.goBack'),
  })
  if (!ok || busy.value) return
  keep(s)
  if (!(await goBack(to))) {
    keep()
    return asLast()
  }
  await nextTick()
  // The button pressed is gone with its turn: the focus goes on to what it did, over the choices.
  backNotice.value?.focus({ preventScroll: true })
  revealTop(panels.value)
}
/** The turns gone put back, as they were. */
async function restore() {
  const still = stillBack()
  keep(still)
  await putBack()
  if (!still) asLast()
  await nextTick()
  // Its button is gone with what it said.
  panels.value?.focus({ preventScroll: true })
}
const canReroll = computed(() => {
  const s = steps.value.at(-1)
  return !!s && s.kind !== 'start' && s.luck !== undefined && s.rolls.some((r) => !r.set)
})
const undoLabel = computed(() => {
  const s = steps.value.at(-1)
  if (!s || s.kind === 'start') return undefined
  return s.kind === 'switch' ? t('sim.undoSwitch') : t('sim.undoTurn', { n: s.turn })
})
const playingTitle = computed(() => {
  const s = playing.value && steps.value[playing.value.step]
  return !s || s.kind === 'start' ? t('sim.leads') : t('sim.turn', { n: s.turn })
})
/** The Pokémon whose set is open, kept as the dialog closes. */
const editing = shallowRef<MonRef>('p1:0')
const setOpen = ref(false)
const edited = computed(() => {
  const side = setup.value?.members[editing.value.slice(0, 2) as SideId] ?? []
  const at = Number(editing.value.slice(3))
  return { member: side[at] ?? emptyMember(), others: side.filter((_, i) => i !== at) }
})
function openSet(mon: MonRef) {
  editing.value = mon
  setOpen.value = true
}
</script>

<template>
  <div ref="page" class="sim">
    <!-- On the row of the way back to Tools, as the other tools' Reset all. -->
    <Teleport to="#back-actions-simulator" defer>
      <button
        v-if="session && (session.ask || playing)"
        type="button"
        class="btn inverted"
        :disabled="busy"
        @click="leave"
      >
        <Users :size="16" aria-hidden="true" />{{ t('sim.new') }}
      </button>
    </Teleport>
    <div class="top">
      <h1>{{ t('title.sim') }}<SetupStar /></h1>
      <span class="tools">
        <span v-if="slow && opening && !session" class="muted wait" role="status">{{ t('sim.slow') }}</span>
        <!-- Its room there as a battle opens, for nothing to move once it's in. -->
        <button
          v-else-if="session || opening"
          type="button"
          class="btn quiet small"
          :class="{ unseen: !session }"
          :disabled="!session"
          @click="copyLink"
        >
          <component :is="copied ? Check : Link2" :size="14" aria-hidden="true" />{{
            t(copied ? 'speed.copied' : 'sim.copyLink')
          }}
        </button>
        <OptionsMenu v-if="hasKeyboard" :title="t('sim.keys')" :icon="Keyboard"><SimKeys /></OptionsMenu>
        <OptionsMenu :title="t('sim.settings')">
          <SimViews />
          <hr class="menu-divider" />
          <label><input v-model="settings.askAim" type="checkbox" />{{ t('sim.settings.askAim') }}</label>
        </OptionsMenu>
      </span>
    </div>
    <SimFailed v-if="failedLink" class="said" :text="linkError" @again="open(failedLink)" />
    <p v-if="badLink && !session" class="said problem" role="alert">{{ t('sim.badLink') }}</p>
    <SimOutline v-if="opening && !session" :view="opening.view" :loading="opening.loading" />
    <template v-else-if="!session || !view">
      <p v-if="beginOf(teams.start ?? null)" class="from-calc">
        {{ t('sim.fromCalc') }}
        <button type="button" class="btn small" @click="teams.start = null">{{ t('sim.fresh') }}</button>
      </p>
      <p class="from-tournaments muted">
        {{ fromTournaments[0] }}<RouterLink :to="{ name: 'tournaments' }">{{ t('nav.tournaments') }}</RouterLink
        >{{ fromTournaments[1] }}
      </p>
      <div class="teams">
        <SimTeam
          v-model:members="teams.p1.members"
          v-model:brought="teams.p1.brought"
          v-model:picking="picking.p1"
          side="yours"
          :hint="!teams.p1.members.length"
        />
        <SimTeam
          v-model:members="teams.p2.members"
          v-model:brought="teams.p2.brought"
          v-model:picking="picking.p2"
          side="opponent"
          :hint="!!teams.p1.members.length && !teams.p2.members.length"
        />
      </div>
      <!-- By the button that was pressed. -->
      <p v-if="error && !failedLink" ref="notStarted" class="said problem" role="alert">
        {{ t(error === 'load' ? 'sim.error.load' : 'sim.error.start') }}
      </p>
      <div class="actions">
        <button
          type="button"
          ref="startButton"
          class="btn primary start"
          :class="{ flash }"
          @animationend="flash = false"
          :disabled="!ready || busy"
          @click="start"
        >
          <Play :size="14" aria-hidden="true" />{{ t(busy ? 'sim.starting' : 'sim.start') }}
        </button>
        <span v-if="need" class="muted">{{ need }}</span>
        <span v-else-if="slow" class="muted" role="status">{{ t('sim.slow') }}</span>
        <button v-if="lastBattle?.p" type="button" class="btn" :disabled="busy" @click="open(lastBattle)">
          <History :size="14" aria-hidden="true" />{{ t('sim.last') }}
        </button>
      </div>
    </template>
    <template v-else>
      <SimDock :view="seen ?? view" :shown="!stageSeen" @up="stage?.scrollIntoView({ block: 'start' })" />
      <section ref="stage" class="panel stage" :class="{ clear }">
        <SimField
          :view="seen ?? view"
          :acting
          :hit
          :evolving="showing === 'choices' ? evolving : undefined"
          @edit="openSet"
        />
      </section>
      <div ref="panels" class="battle" tabindex="-1">
        <p v-if="error && !failedLink" class="notice" role="alert">
          <span class="lost">{{ t(`sim.error.${error}`) }}</span>
        </p>
        <p v-else-if="slow && showing !== 'choices'" class="notice muted" role="status">{{ t('sim.slow') }}</p>
        <p v-if="session.dropped" class="notice" role="status">
          <span class="lost">{{
            t(view.winner === 'limit' ? 'sim.goBack.removed' : 'sim.dropped', { n: session.dropped })
          }}</span>
          <button v-if="before" type="button" class="btn small" :disabled="busy" @click="restore">
            {{ t('calc.change.undo') }}
          </button>
        </p>
        <p v-else-if="wentBack && before" ref="backNotice" class="notice" role="status" tabindex="-1">
          <span>{{ t('sim.goBack.done', { turn: nameOf(wentBack.step) }) }}</span>
          <span v-if="turnsAfter(wentBack.step, wentBack.steps)">{{
            t('sim.goBack.removed', { n: turnsAfter(wentBack.step, wentBack.steps) })
          }}</span>
          <button type="button" class="btn small" :disabled="busy" @click="restore">
            {{
              wentBack.steps.length ? t('sim.goBack.undo') : t('sim.goBack.undoOne', { turn: nameOf(wentBack.step) })
            }}
          </button>
        </p>
        <SimPlayback
          v-if="playing && part"
          ref="playback"
          :title="playingTitle"
          :text
          :part
          :view="seen ?? view"
          @next="next"
          @skip="stop"
        />
        <SimChoices
          v-else-if="session.ask && setup"
          :members="setup.members"
          :ask="session.ask"
          :view
          :busy
          :slow
          :kept
          :kept-rolls
          :undo="undoLabel"
          v-model:random="random"
          @play="play"
          @evolving="evolving = $event"
          @undo="undo"
        />
        <SimOver v-else :view :busy :undo="undoLabel" @again="again" @teams="leave" @undo="undo" />
        <!-- The latest turn first; the one playing out, as far as it's got. -->
        <section ref="log" class="panel log" :class="{ long, above, below }">
          <div ref="turns">
            <template v-for="i in steps.length" :key="steps.length - i">
              <SimStep
                v-if="setup && (!playing || steps.length - i <= playing.step)"
                :step="steps[steps.length - i]!"
                :at="steps.length - i"
                :members="setup.members"
                :busy
                :latest="i === 1"
                :up-to="playing?.step === steps.length - i ? playing.i : undefined"
                @roll="(key, value) => send({ do: 'roll', step: steps.length - i, key, value })"
                :can-back="i > 1 && steps.length - i > 0"
                @watch="send({ do: 'watch', step: steps.length - i })"
                :can-reroll="i === 1 && canReroll"
                @reroll="reroll"
                @back="backTo(steps.length - i)"
              />
            </template>
          </div>
        </section>
      </div>
      <SimSetDialog
        v-model:open="setOpen"
        :member="edited.member"
        :others="edited.others"
        :side="editing.startsWith('p1') ? 'yours' : 'opponent'"
        replay
        @save="(m) => edit(editing, m)"
      />
    </template>
  </div>
</template>

<style scoped>
/* The design system's colors that aren't the whole site's yet (docs/design/foundations.md). */
.sim {
  --cell: #efe6d2;
  --hover: #e4d8bd;
  --line: #d4c9b1;
  --groove: #cfc4ac;
  --lost: #a59a84;
  --sel-text: #141414;
  --sel-quiet: var(--sel);
  --sunk: inset 1px 1px 0 rgb(0 0 0 / 0.22);
  --focus: var(--accent);
  --good: #1a6c28;
  --warn: #964a00;
  /* How much of its type's color a status takes, its name still read on it. */
  --status-mix: 45%;
  /* What's left at a quarter or less, on the empty bar. */
  --low: color-mix(in srgb, var(--bad) 75%, #000);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .sim {
    --cell: #3b3a43;
    --hover: #484752;
    --line: #4c4b55;
    --groove: #1a191e;
    --lost: #605e69;
    --sel: #e6c34f;
    --sel-quiet: #c9a23a;
    --focus: #e6c34f;
    --muted: #b0aba1;
    --good: #7fcf86;
    --bad: #f0958a;
    --warn: #ffb04d;
    --status-mix: 32%;
    --low: color-mix(in srgb, var(--bad) 35%, #fff);
  }
}
:root[data-theme='dark'] .sim {
  --cell: #3b3a43;
  --hover: #484752;
  --line: #4c4b55;
  --groove: #1a191e;
  --lost: #605e69;
  --sel: #e6c34f;
  --sel-quiet: #c9a23a;
  --focus: #e6c34f;
  --muted: #b0aba1;
  --good: #7fcf86;
  --bad: #f0958a;
  --warn: #ffb04d;
  --status-mix: 32%;
  --low: color-mix(in srgb, var(--bad) 35%, #fff);
}
.top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 16px;
  margin-bottom: 12px;
}
.top h1 {
  display: flex;
  align-items: center;
  margin: 0;
}
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
}
.teams {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  margin-bottom: 16px;
}
h2 {
  margin: 0 0 12px;
  font-size: 1.1em;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 12px;
}
.start {
  scroll-margin: 72px 0 24px;
}
/* Lit up twice, softly, after the scroll. */
.start.flash {
  animation: flash 0.7s ease-in-out 0.35s 2;
}
@keyframes flash {
  50% {
    filter: brightness(1.35);
  }
}
@media (prefers-reduced-motion: reduce) {
  .start.flash {
    animation: none;
  }
}
:root:root .start:disabled {
  color: var(--muted);
  background: none;
  border-color: var(--border);
  opacity: 1;
}
.stage {
  margin-bottom: 16px;
  padding: 0;
}
/* The room of the battle conditions' row (`SimField`'s `.lasting`). */
.stage.clear {
  margin-bottom: 46px;
}
/* What's scrolled to stops under the field in short. */
.battle > :deep(*) {
  scroll-margin-top: 56px;
}
.battle {
  display: grid;
  gap: 16px;
  scroll-margin-top: 56px;
}
.battle > .panel {
  margin: 0;
}
.log {
  padding-block: 0;
}
/* What a change to an earlier turn did to those after it, over the choices it leads to. */
.notice {
  display: flex;
  flex-wrap: wrap;
  grid-column: 1 / -1;
  align-items: center;
  gap: 6px 10px;
  margin: 0;
}
.notice .lost {
  color: var(--bad);
}
/* What's next, the log beside it. */
@media (min-width: 900px) {
  .battle {
    grid-template-columns: minmax(0, 1fr) 340px;
    align-items: start;
  }
  /* Its own scroll, beside the choices: a long battle doesn't make the page longer. */
  .log {
    position: sticky;
    top: 56px;
    max-height: calc(100vh - 80px);
    overflow-y: auto;
  }
  .log.long {
    overscroll-behavior: contain;
  }
  /* Its edges fading where there's more of it past them, over the turns alone: not its outline, nor its scrollbar. */
  .log::before,
  .log::after {
    position: sticky;
    z-index: 2;
    display: block;
    height: 16px;
    /* Across the panel, as each turn's heading. */
    margin-inline: calc(-1 * var(--panel-pad));
    pointer-events: none;
    content: '';
    opacity: 0;
    transition: opacity 0.15s;
  }
  .log::before {
    top: 0;
    margin-bottom: -16px;
    background: linear-gradient(to bottom, var(--panel), transparent);
  }
  .log::after {
    bottom: 0;
    margin-top: -16px;
    background: linear-gradient(to top, var(--panel), transparent);
  }
  .log.above::before,
  .log.below::after {
    opacity: 0.85;
  }
}
/* A scrollbar of the page's own: square and flat, the darker the nearer to being used. */
.log::-webkit-scrollbar {
  width: 12px;
}
.log::-webkit-scrollbar-track {
  background: var(--panel-alt);
  border-left: 1px solid var(--line);
}
.log::-webkit-scrollbar-thumb {
  background: color-mix(in srgb, var(--muted) 70%, var(--panel-alt));
  background-clip: padding-box;
  border: solid transparent;
  border-width: 2px 2px 2px 3px;
}
.log::-webkit-scrollbar-thumb:hover {
  background-color: var(--muted);
}
.log::-webkit-scrollbar-thumb:active {
  background-color: var(--text);
}
/* Firefox has its colors and width alone. */
@supports not selector(::-webkit-scrollbar) {
  .log {
    scrollbar-color: var(--muted) var(--panel-alt);
    scrollbar-width: thin;
  }
}
.from-tournaments {
  margin: 0 0 12px;
}
.from-calc {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.problem {
  color: var(--bad);
}
/* What went wrong, over the teams or the battle. */
.said {
  margin: 0 0 16px;
  scroll-margin: 72px 0 24px;
}
.unseen {
  visibility: hidden;
}
/* As tall as the button it's in place of. */
.wait {
  display: flex;
  align-items: center;
  min-height: 34px;
}
@media (max-width: 900px) {
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
}
/* The keyboard's ring; on a band, in its text's color, the ring's own being lost there. */
:root:root .sim :deep(:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
:root:root .sim :deep(.band :focus-visible) {
  outline-color: currentColor;
}
:root:root .sim :deep(:is(.heading, .notice, .battle):focus-visible) {
  outline: none;
}
/* A finger's room. */
@media (max-width: 720px) {
  .sim :deep(:is(.btn, select)) {
    min-height: 34px;
  }
}
</style>
