<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch } from 'vue'
import { until } from '@vueuse/core'
import { useRoute, useRouter } from 'vue-router'
import { t } from '@/i18n'
import { POKEMON } from '@/data/pokemon'
import { copy } from '@/lib/clipboard'
import { emptyMember, type Member } from '@/lib/team'
import {
  battleOf,
  beginOf,
  queryOf,
  setupOf,
  SIDES,
  stepsOf,
  withPoints,
  type SimQuery,
  type Start,
} from '@/lib/sim/setup'
import type { MonRef, SideId } from '@/lib/sim/types'
import { useBattleSim } from '@/composables/useBattleSim'
import { useMeta } from '@/composables/useMeta'
import SideLayout from '@/components/SideLayout.vue'
import SetupStar from '@/components/SetupStar.vue'
import SimChoices from '@/components/SimChoices.vue'
import SimField from '@/components/SimField.vue'
import SimSetDialog from '@/components/SimSetDialog.vue'
import SimStep from '@/components/SimStep.vue'
import SimTeam from '@/components/SimTeam.vue'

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

const { from, session, setup, busy, error, before, send, load, edit, putBack, end, readLast, saveLast } = useBattleSim()
const ready = computed(() => SIDES.every((s) => teams.value[s].brought.length > 0))
const plain = <T,>(x: T) => JSON.parse(JSON.stringify(x)) as T
async function start() {
  const of = (s: Side) => plain(s.brought.map((i) => s.members[i]!))
  const brought = { p1: [...teams.value.p1.brought], p2: [...teams.value.p2.brought] }
  const members = { p1: of(teams.value.p1), p2: of(teams.value.p2) }
  if (await load({ members, start: plain(teams.value.start ?? null) })) from.value = brought
}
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
const same = (x: SimQuery, y: SimQuery) => (['a', 'b', 'f', 'p'] as const).every((k) => (x[k] ?? '') === (y[k] ?? ''))
/** The battle as it was last written to the URL. */
let written: SimQuery = {}
let shown = true
/** Opened with a battle that can't be read. */
const badLink = ref(false)
onBeforeUnmount(() => (shown = false))
async function write() {
  if (!session.value || !setup.value) {
    written = {}
    if (route.query.a || route.query.p) await router.replace({ query: {} })
    return
  }
  const now = session.value
  const q = await queryOf(setup.value, stepsOf(now.steps))
  // Played on meanwhile, or left.
  if (!shown || session.value !== now) return
  saveLast(q)
  written = q
  if (!same(route.query as SimQuery, q)) await router.replace({ query: { ...q } })
}
/** What the page is opened with: a battle, played again, or a damage calc's sides. */
async function open(query: SimQuery) {
  if (same(query, written) || !(query.a || query.b)) return
  if (query.p) {
    const battle = await battleOf(query as Record<string, unknown>)
    badLink.value = !battle
    if (!battle) return
    from.value = null
    await load(battle.setup, battle.steps)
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
watch([session, setup], write)

const lastBattle = readLast()
const copied = ref(false)
async function copyLink() {
  copied.value = await copy(location.href)
  setTimeout(() => (copied.value = false), 2000)
}

// ---------- The battle ----------
const steps = computed(() => session.value?.steps ?? [])
const view = computed(() => steps.value.at(-1)?.after)
const result = computed(() => {
  const w = view.value?.winner
  return w ? t(w === 'p1' ? 'sim.youWin' : w === 'p2' ? 'sim.theyWin' : 'sim.draw') : ''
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
  <div class="sim">
    <h1>{{ t('title.sim') }}<SetupStar /></h1>
    <p v-if="error" class="problem" role="alert">{{ t('sim.failed', { error }) }}</p>
    <p v-if="badLink && !session" class="problem" role="alert">{{ t('sim.badLink') }}</p>
    <template v-if="!session || !view">
      <p v-if="beginOf(teams.start ?? null)" class="from-calc">
        {{ t('sim.fromCalc') }}
        <button type="button" class="btn small" @click="teams.start = null">{{ t('sim.fresh') }}</button>
      </p>
      <div class="teams">
        <SimTeam v-model:members="teams.p1.members" v-model:brought="teams.p1.brought" side="yours" />
        <SimTeam v-model:members="teams.p2.members" v-model:brought="teams.p2.brought" side="opponent" />
      </div>
      <div class="actions">
        <button type="button" class="btn primary" :disabled="!ready || busy" @click="start">
          {{ t(busy ? 'sim.starting' : 'sim.start') }}
        </button>
        <button v-if="lastBattle?.p" type="button" class="btn" :disabled="busy" @click="open(lastBattle)">
          {{ t('sim.last') }}
        </button>
      </div>
    </template>
    <template v-else>
      <div class="actions">
        <button
          type="button"
          class="btn"
          :disabled="busy || steps.length < 2"
          @click="send({ do: 'back', steps: steps.length - 1 })"
        >
          {{ t('sim.undo') }}
        </button>
        <button type="button" class="btn" @click="copyLink">{{ t(copied ? 'speed.copied' : 'sim.copyLink') }}</button>
        <button type="button" class="btn" :disabled="busy" @click="leave">{{ t('sim.new') }}</button>
      </div>
      <p v-if="session.dropped" class="problem" role="status">
        {{ t('sim.dropped', { n: session.dropped }) }}
        <button v-if="before" type="button" class="btn small" :disabled="busy" @click="putBack">
          {{ t('calc.change.undo') }}
        </button>
      </p>
      <!-- What it stands at and what's next, the log beside them where there's room; under them, else. -->
      <SideLayout class="battle">
        <section class="panel">
          <h2 v-if="result" class="result">{{ result }}</h2>
          <SimField :view @edit="openSet" />
        </section>
        <section v-if="session.ask" class="panel">
          <h2>{{ t('sim.choices', { n: view.turn }) }}</h2>
          <SimChoices :ask="session.ask" :view :busy @play="(actions) => send({ do: 'play', actions })" />
        </section>
        <!-- The latest first, by the choices that come next. -->
        <template #side
          ><section class="panel log">
            <SimStep
              v-for="i in steps.length"
              :key="steps.length - i"
              :step="steps[steps.length - i]!"
              :busy
              @roll="(key, value) => send({ do: 'roll', step: steps.length - i, key, value })"
            /></section
        ></template>
      </SideLayout>
      <SimSetDialog
        v-model:open="setOpen"
        :member="edited.member"
        :others="edited.others"
        replay
        @save="(m) => edit(editing, m)"
      />
    </template>
  </div>
</template>

<style scoped>
/* The design system's colors that aren't the whole site's yet (docs/design-system.md, Rollout). */
.sim {
  --cell: #efe6d2;
  --hover: #e4d8bd;
  --line: #d4c9b1;
  --groove: #cfc4ac;
  --sel-text: #141414;
  --sunk: inset 1px 1px 0 rgb(0 0 0 / 0.22);
}
@media (prefers-color-scheme: dark) {
  :root:not([data-theme='light']) .sim {
    --cell: #3b3a43;
    --hover: #484752;
    --line: #4c4b55;
    --groove: #1a191e;
    --sel: #e6c34f;
    --muted: #b0aba1;
  }
}
:root[data-theme='dark'] .sim {
  --cell: #3b3a43;
  --hover: #484752;
  --line: #4c4b55;
  --groove: #1a191e;
  --sel: #e6c34f;
  --muted: #b0aba1;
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
.result {
  font-size: 1.4em;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}
.log {
  padding-block: 0;
}
/* Wider than the site's pages, for the log beside the field. */
@media (min-width: 1100px) {
  .battle {
    --side-width: 23rem;
    --width: min(1240px, 100vw - 56px);
    width: var(--width);
    margin-inline: calc((100% - var(--width)) / 2);
  }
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
@media (max-width: 900px) {
  .teams {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
