<script setup lang="ts">
import { computed, shallowRef, useId } from 'vue'
import { Pencil } from '@lucide/vue'
import { item, move, pokemon, type MoveId } from '@/data/dex'
import type { TeamEntry } from '@/data/teams'
import { listed } from '@/data/tournaments'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { withPoints } from '@/lib/sim/setup'
import { parsePaste } from '@/lib/pokepaste'
import { BROUGHT, emptyMember, isEmpty, memberFromSlot, setsAs, TEAM_SIZE, type Member } from '@/lib/team'
import { useMeta } from '@/composables/useMeta'
import { useRegulationTeams } from '@/composables/useRegulationTeams'
import { useTeams } from '@/composables/useTeams'
import SimSetDialog from '@/components/SimSetDialog.vue'
import PokemonIcon from '@/components/PokemonIcon'

// A side of the battle simulator before the battle: its team, one of the reader's saved ones, one from the
// latest tournaments or a paste, and the Pokémon it brings, in the order they're picked, the first two leading: its first
// four until changed. A set opens in a dialog to change it (`SimSetDialog`), which adds one too. Team lists have no stat points, so a tournament's take their most used ones.
const props = defineProps<{ side: 'yours' | 'opponent' }>()
const members = defineModel<Member[]>('members', { required: true })
/** The places in the team of those it brings, in order. */
const brought = defineModel<number[]>('brought', { required: true })

const { teams } = useTeams()
const id = useId()
const pasting = shallowRef(false)
const pasted = shallowRef('')
const failed = shallowRef(false)

function take(list: readonly Member[]) {
  const picked = JSON.parse(JSON.stringify(list.filter((m) => !isEmpty(m)))) as Member[]
  members.value = picked
  pasting.value = false
  // From the list itself: the model still reads as before until the page takes it.
  brought.value = picked.slice(0, BROUGHT).map((_, i) => i)
}
function pick(e: Event) {
  const el = e.target as HTMLSelectElement
  const team = teams.value.find((x) => x.id === el.value)
  el.value = ''
  if (team) take(team.members)
}

// The best placed teams of the latest tournaments, by event.
const EVENTS = 5
const PER_EVENT = 8
const { snapshot, data } = useMeta()
const { teams: brackets } = useRegulationTeams(snapshot, shallowRef(true))
const events = computed(() => {
  const by = new Map<string, TeamEntry[]>()
  for (const e of brackets.value ?? []) {
    if (!e.team.every(listed) || !e.team.length) continue
    by.set(e.event.id, [...(by.get(e.event.id) ?? []), e])
  }
  return [...by.values()]
    .sort((a, b) => b[0]!.event.date.localeCompare(a[0]!.event.date))
    .slice(0, EVENTS)
    .map((list) => ({ event: list[0]!.event, top: list.sort((a, b) => a.placing - b.placing).slice(0, PER_EVENT) }))
})
const entryName = (e: TeamEntry) => `${e.placing}. ${e.player}: ${e.team.map(([p]) => refName(pokemon(p))).join(', ')}`
function pickEvent(e: Event) {
  const el = e.target as HTMLSelectElement
  const [event, placing] = el.value.split('#')
  el.value = ''
  const entry = events.value.find((x) => x.event.id === event)?.top.find((x) => x.placing === Number(placing))
  if (entry) take(entry.team.map(memberFromSlot).map((m) => withPoints(m, data.value)))
}
function load() {
  const read = parsePaste(pasted.value).members.filter((m) => !isEmpty(m))
  failed.value = !read.length
  if (failed.value) return
  take(read)
  pasted.value = ''
  pasting.value = false
}
function toggle(i: number) {
  if (brought.value.includes(i)) brought.value = brought.value.filter((x) => x !== i)
  else if (brought.value.length < BROUGHT) brought.value = [...brought.value, i]
}
/** The one whose set is open: its place, or the one after the last to add one. */
const editing = shallowRef<number | null>(null)
const dialog = computed({
  get: () => editing.value !== null,
  set: (on) => {
    if (!on) editing.value = null
  },
})
/** Kept as the dialog closes, which clears `editing` before it says what was done. */
const at = shallowRef(0)
function edit(i: number) {
  at.value = i
  editing.value = i
}
function save(m: Member) {
  const i = at.value
  const added = i >= members.value.length
  members.value = added ? [...members.value, m] : members.value.map((x, k) => (k === i ? m : x))
  if (added && brought.value.length < BROUGHT) brought.value = [...brought.value, i]
}
function remove() {
  const i = at.value
  members.value = members.value.filter((_, k) => k !== i)
  brought.value = brought.value.filter((k) => k !== i).map((k) => (k > i ? k - 1 : k))
}
const movesOf = (m: Member) =>
  m.moves
    .filter((x): x is MoveId => !!x)
    .map((x) => refName(move(x)))
    .join(', ')
const roleOf = (i: number) => {
  const at = brought.value.indexOf(i)
  return at < 0 ? '' : t(at < 2 ? 'sim.lead' : 'sim.back')
}
</script>

<template>
  <section class="panel banded" :class="props.side">
    <h2 class="band">{{ t(side === 'yours' ? 'sim.yourTeam' : 'sim.theirTeam') }}</h2>
    <div class="from">
      <label v-if="teams.length" class="pick">
        <span class="sr-only">{{ t('sim.savedTeam') }}</span>
        <select :id @change="pick">
          <option value="">{{ t('sim.savedTeam') }}</option>
          <option v-for="x in teams" :key="x.id" :value="x.id">{{ x.name }}</option>
        </select>
      </label>
      <label v-if="events.length" class="pick">
        <span class="sr-only">{{ t('sim.tournamentTeam') }}</span>
        <select @change="pickEvent">
          <option value="">{{ t('sim.tournamentTeam') }}</option>
          <optgroup v-for="x in events" :key="x.event.id" :label="x.event.name">
            <option v-for="e in x.top" :key="e.placing" :value="`${x.event.id}#${e.placing}`">
              {{ entryName(e) }}
            </option>
          </optgroup>
        </select>
      </label>
      <button type="button" class="btn" :aria-expanded="pasting" @click="pasting = !pasting">
        {{ t('calc.paste') }}
      </button>
    </div>
    <form v-if="pasting" class="paste" @submit.prevent="load">
      <textarea v-model="pasted" rows="8" spellcheck="false" :aria-label="t('calc.paste')"></textarea>
      <p v-if="failed" class="bad" role="alert">{{ t('calc.pasteFailed') }}</p>
      <button type="submit" class="btn primary" :disabled="!pasted.trim()">{{ t('builder.importGo') }}</button>
    </form>
    <template v-if="members.length">
      <p class="muted">{{ t('sim.bring', { n: brought.length, max: Math.min(BROUGHT, members.length) }) }}</p>
      <ul>
        <li v-for="(m, i) in members" :key="i" class="row">
          <button
            type="button"
            class="mon"
            :class="{ on: brought.includes(i) }"
            :aria-pressed="brought.includes(i)"
            :disabled="!brought.includes(i) && brought.length >= BROUGHT"
            @click="toggle(i)"
          >
            <span class="order" aria-hidden="true">{{ brought.indexOf(i) + 1 || '' }}</span>
            <PokemonIcon :id="setsAs(m)!" />
            <span class="set">
              <b>{{ refName(pokemon(m.pokemon!)) }}</b>
              <small>{{ [m.item && refName(item(m.item)), movesOf(m)].filter(Boolean).join(' · ') }}</small>
            </span>
            <span class="role">{{ roleOf(i) }}</span>
          </button>
          <button
            type="button"
            class="edit"
            :aria-label="t('sim.editSet', { name: refName(pokemon(m.pokemon!)) })"
            @click="edit(i)"
          >
            <Pencil :size="16" aria-hidden="true" />
          </button>
        </li>
      </ul>
    </template>
    <p v-else-if="!pasting" class="empty">{{ t('sim.noTeam') }}</p>
    <button v-if="members.length < TEAM_SIZE" type="button" class="btn add" @click="edit(members.length)">
      {{ t('sim.add') }}
    </button>
    <SimSetDialog
      v-model:open="dialog"
      :member="members[at] ?? emptyMember()"
      :others="members.filter((_, i) => i !== at)"
      @save="save"
      @remove="remove"
    />
  </section>
</template>

<style scoped>
.pick,
.pick select {
  max-width: 100%;
}
.pick select {
  width: 220px;
}
.panel {
  margin: 0;
}
.opponent > .band {
  background: var(--opponent) !important;
}
h2,
p {
  margin: 0;
}
h2 {
  font-size: 1em;
}
.from,
.paste {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.paste {
  margin-top: 8px;
}
.paste textarea {
  width: 100%;
  font-family: ui-monospace, monospace;
  font-size: max(0.9em, 13px);
}
.bad {
  width: 100%;
  color: var(--bad);
}
.muted {
  margin: 12px 0 6px;
}
.empty {
  margin-top: 12px;
  padding: 16px;
  text-align: center;
  color: var(--muted);
  border: 1px dashed var(--muted);
}
ul {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.mon {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 4px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.mon:hover:not(:disabled) {
  background: var(--hover);
}
/* Brought: its place in the order. Left out: no fill, faint. Nothing's yellow, as most always are brought. */
.order {
  display: grid;
  flex: none;
  place-items: center;
  width: 24px;
  height: 24px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
  border: 1px dashed var(--muted);
}
.on .order {
  color: var(--panel);
  background: var(--text);
  border: 1px solid var(--ink);
}
.mon:not(.on) {
  color: var(--muted);
  background: none;
}
.mon:disabled {
  cursor: default;
}
.row {
  display: flex;
  gap: 1px;
}
.edit {
  display: grid;
  place-items: center;
  flex: none;
  width: 38px;
  color: var(--muted);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.edit:hover {
  color: var(--text);
  background: var(--hover);
}
.add {
  margin-top: 8px;
}
.set {
  display: grid;
  flex: 1;
  min-width: 0;
}
.set small {
  font-size: 0.85em;
}
.role {
  font-size: 0.85em;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 720px) {
  select,
  textarea {
    font-size: 16px !important;
  }
}
</style>
