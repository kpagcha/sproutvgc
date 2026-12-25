<script setup lang="ts">
import { shallowRef, useId } from 'vue'
import { item, move, pokemon, type MoveId } from '@/data/dex'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { parsePaste } from '@/lib/pokepaste'
import { isEmpty, BROUGHT, setsAs, type Member } from '@/lib/team'
import { useTeams } from '@/composables/useTeams'
import PokemonIcon from '@/components/PokemonIcon'

// A side of the battle simulator before the battle: its team, one of the reader's saved ones or a paste, and the
// Pokémon it brings, in the order they're picked, the first two leading.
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
  members.value = JSON.parse(JSON.stringify(list.filter((m) => !isEmpty(m)))) as Member[]
  brought.value = []
}
function pick(e: Event) {
  const el = e.target as HTMLSelectElement
  const team = teams.value.find((x) => x.id === el.value)
  el.value = ''
  if (team) take(team.members)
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
        <li v-for="(m, i) in members" :key="i">
          <button
            type="button"
            class="mon"
            :class="{ on: brought.includes(i) }"
            :aria-pressed="brought.includes(i)"
            :disabled="!brought.includes(i) && brought.length >= BROUGHT"
            @click="toggle(i)"
          >
            <PokemonIcon :id="setsAs(m)!" />
            <span class="set">
              <b>{{ refName(pokemon(m.pokemon!)) }}</b>
              <small>{{ [m.item && refName(item(m.item)), movesOf(m)].filter(Boolean).join(' · ') }}</small>
            </span>
            <span class="role">{{ roleOf(i) }}</span>
          </button>
        </li>
      </ul>
    </template>
    <p v-else class="empty">{{ t('sim.noTeam') }}</p>
  </section>
</template>

<style scoped>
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
.mon.on {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
.mon:disabled {
  color: var(--muted);
  cursor: default;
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
