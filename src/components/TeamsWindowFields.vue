<script setup lang="ts">
import { computed, ref } from 'vue'
import { RotateCcw, Search } from '@lucide/vue'
import { latestFirst } from '@/data/regulationDates'
import { DEFAULT_CATEGORIES } from '@/data/teams'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { fold } from '@/lib/search'
import {
  DEFAULT_MIN,
  DEFAULT_WINDOW,
  isDefaultWindow,
  MIN_PLAYERS,
  RECENT_DAYS,
  RECENT_SPANS,
  regulationOf,
  sameCategories,
  type MinPlayers,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import CheckChip from '@/components/CheckChip.vue'

// Which teams count, every setting of it (`teamWindow.ts`), each change applying at once: the tournaments' category
// (official, other or both; `categories`, where they're not in sight already), the online ones' size, whose teams
// (everyone, Day 2, the top cut) and the window: the latest regulation's (the default), the recent events (over a
// span), a regulation's, those since one, those picked, or those between two dates. Then how many events (and teams)
// that is, and the way back to the default. In the Teams page's dialog (`TeamsWindow`) and the tournaments' tabs'
// filters (`TournamentFilters`).

const props = defineProps<{
  /** Every event of the categories picked, the latest first, to pick from. */
  events: readonly TournamentEvent[]
  /** The events the window takes. */
  shown: readonly TournamentEvent[]
  /** How many teams that is, where they're counted. */
  teams?: number
  /** The categories' checkboxes too. */
  categories?: boolean
  /** Its controls quiet (in a drop-down): outlined faintly, no hard shadow. */
  quiet?: boolean
  /** The online events' size by default, where it's the page's own. */
  defaultMin?: MinPlayers
}>()
const window = defineModel<TeamWindow>('window', { required: true })
const cats = defineModel<TournamentCategory[]>('cats', { required: true })
const who = defineModel<TeamsWho>('who', { required: true })
const minPlayers = defineModel<MinPlayers>('minPlayers', { required: true })
/** Everything back to its default, in one change (the models one at a time would each undo the one before). */
const emit = defineEmits<{ reset: [] }>()
const isDefault = computed(
  () =>
    isDefaultWindow(window.value) &&
    sameCategories(cats.value, DEFAULT_CATEGORIES) &&
    minPlayers.value === (props.defaultMin ?? DEFAULT_MIN) &&
    who.value === 'all',
)

// Official and other events, each on or off as the tournaments' timeline has them, one always on: the last one on,
// turned off, turns the other on.
const withOfficial = computed({
  get: () => cats.value.includes('official'),
  set: (on: boolean) => (cats.value = on ? ['official', 'online'] : ['online']),
})
const withOnline = computed({
  get: () => cats.value.includes('online'),
  set: (on: boolean) => (cats.value = on ? ['official', 'online'] : ['official']),
})
const whoOptions = computed(() => [
  { value: 'all' as const, label: t('teams.who.all') },
  { value: 'day2' as const, label: t('teams.who.day2') },
  { value: 'topcut' as const, label: t('teams.who.topcut') },
])

/** The regulations to pick from: those of the events of the categories picked, and the one picked even with none (a
 * link naming a regulation that has none of them yet), so the choice never shows empty. The latest started first, not
 * by their events: an earlier regulation's can go on after the next one starts. */
const regulations = computed(() => {
  const list = props.events.map((e) => e.regulation)
  const w = window.value
  if (w.kind === 'regulation' && w.regulation) list.push(w.regulation)
  return latestFirst(list)
})
/** The latest regulation: picked, the default, which follows the next one when it starts. */
const latest = computed(() => regulationOf({ kind: 'regulation', regulation: '' }, props.events))
function pickRegulation(reg: string) {
  window.value = { kind: 'regulation', regulation: reg === latest.value ? '' : reg }
}
const weeks = (days: number) => Math.round(days / 7)
const weeksLabel = (days: number) =>
  weeks(days) === 1 ? t('teams.window.week') : t('teams.window.weeks', { n: weeks(days) })

/** Each kind of window, picked: its own settings from the window it had, or its defaults. */
function pick(kind: TeamWindow['kind']) {
  if (window.value.kind === kind) return
  const first = props.events[0]
  const shown = props.shown
  switch (kind) {
    case 'recent':
      window.value = { kind, days: RECENT_DAYS }
      break
    case 'regulation':
      window.value = DEFAULT_WINDOW
      break
    case 'since':
      window.value = { kind, event: shown.at(-1)?.id ?? first?.id ?? '' }
      break
    case 'events':
      window.value = { kind, events: shown.map((e) => e.id) }
      break
    case 'dates':
      window.value = {
        kind,
        from: shown.at(-1)?.date ?? first?.date ?? '',
        to: shown[0]?.date ?? first?.date ?? '',
      }
  }
}

// The events to pick from (since one, or one by one): searched by name, the latest first.
const query = ref('')
const listed = computed(() => {
  const q = fold(query.value.trim())
  return q ? props.events.filter((e) => fold(e.name).includes(q)) : props.events
})
const LIST_CAP = 200
const picked = computed(() => new Set(window.value.kind === 'events' ? window.value.events : []))
function toggleEvent(id: string) {
  if (window.value.kind !== 'events') return
  const next = new Set(window.value.events)
  if (!next.delete(id)) next.add(id)
  window.value = { kind: 'events', events: props.events.filter((e) => next.has(e.id)).map((e) => e.id) }
}

const kinds = computed(() => [
  { kind: 'regulation' as const, label: t('teams.window.reg'), desc: t('teams.window.regDesc') },
  { kind: 'recent' as const, label: t('teams.window.recent'), desc: t('teams.window.recentDesc') },
  { kind: 'since' as const, label: t('teams.window.since'), desc: t('teams.window.sinceDesc') },
  { kind: 'events' as const, label: t('teams.window.events'), desc: t('teams.window.eventsDesc') },
  { kind: 'dates' as const, label: t('teams.window.dates'), desc: t('teams.window.datesDesc') },
])
const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
</script>

<template>
  <div class="window-fields" :class="{ quiet }">
    <div class="fields">
      <template v-if="categories">
        <span class="label">{{ t('teams.cat.label') }}</span>
        <span class="controls">
          <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" />
          <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" />
        </span>
      </template>

      <template v-if="withOnline">
        <label class="label" for="teams-min">{{ t('tournaments.minPlayers') }}</label>
        <span class="controls">
          <select
            id="teams-min"
            v-model="minPlayers"
            class="search compact"
            :class="{ picked: minPlayers !== (defaultMin ?? DEFAULT_MIN) }"
          >
            <option v-for="n in MIN_PLAYERS" :key="n" :value="n">
              {{ n === '0' ? t('tournaments.anySizeOnline') : t('tournaments.minPlayersOnline', { n }) }}
            </option>
          </select>
        </span>
      </template>

      <label class="label" for="teams-who">{{ t('teams.who.label') }}</label>
      <span class="controls">
        <select id="teams-who" v-model="who" class="search compact" :class="{ picked: who !== 'all' }">
          <option v-for="o in whoOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
        </select>
      </span>

      <label class="label" for="teams-kind">{{ t('teams.window.kind') }}</label>
      <span class="controls">
        <select
          id="teams-kind"
          :value="window.kind"
          class="search compact"
          :class="{ picked: !isDefaultWindow(window) }"
          @change="pick(($event.target as HTMLSelectElement).value as TeamWindow['kind'])"
        >
          <option v-for="k in kinds" :key="k.kind" :value="k.kind">{{ k.label }}</option>
        </select>
        <!-- Its settings, beside it. -->
        <select
          v-if="window.kind === 'recent'"
          :value="window.days"
          class="search compact"
          :aria-label="t('teams.window.recent')"
          @change="window = { kind: 'recent', days: Number(($event.target as HTMLSelectElement).value) }"
        >
          <option v-for="d in RECENT_SPANS" :key="d" :value="d">{{ weeksLabel(d) }}</option>
        </select>
        <select
          v-else-if="window.kind === 'regulation'"
          :value="regulationOf(window, events)"
          class="search compact"
          :class="{ picked: !isDefaultWindow(window) }"
          :aria-label="t('teams.window.reg')"
          @change="pickRegulation(($event.target as HTMLSelectElement).value)"
        >
          <option v-for="r in regulations" :key="r" :value="r">{{ t('meta.regulation', { reg: r }) }}</option>
        </select>
        <template v-else-if="window.kind === 'dates'">
          <input
            type="date"
            class="search compact"
            :aria-label="t('teams.window.from')"
            :value="window.from"
            @change="
              window = {
                kind: 'dates',
                from: ($event.target as HTMLInputElement).value,
                to: window.kind === 'dates' ? window.to : '',
              }
            "
          />
          <span class="muted">–</span>
          <input
            type="date"
            class="search compact"
            :aria-label="t('teams.window.to')"
            :value="window.to"
            @change="
              window = {
                kind: 'dates',
                from: window.kind === 'dates' ? window.from : '',
                to: ($event.target as HTMLInputElement).value,
              }
            "
          />
        </template>
      </span>
    </div>
    <p class="desc muted small">{{ kinds.find((k) => k.kind === window.kind)?.desc }}</p>

    <!-- The events to pick from: since one, or one by one. -->
    <div v-if="window.kind === 'since' || window.kind === 'events'" class="events">
      <label class="event-search">
        <Search :size="14" aria-hidden="true" />
        <input v-model="query" type="text" :placeholder="t('teams.window.searchEvents')" />
      </label>
      <ul class="event-list">
        <li v-for="e in listed.slice(0, LIST_CAP)" :key="e.id">
          <label class="event" :class="{ on: window.kind === 'since' ? window.event === e.id : picked.has(e.id) }">
            <input
              v-if="window.kind === 'since'"
              type="radio"
              name="teams-since"
              :checked="window.event === e.id"
              @change="window = { kind: 'since', event: e.id }"
            />
            <input v-else type="checkbox" :checked="picked.has(e.id)" @change="toggleEvent(e.id)" />
            <span class="ev-date num muted">{{ shortDate(e.date) }}</span>
            <span class="ev-name">{{ e.name }}</span>
            <span class="ev-tag">{{ e.regulation }}</span>
            <span class="ev-players num muted">{{ e.players.toLocaleString() }}</span>
          </label>
        </li>
      </ul>
      <p v-if="listed.length > LIST_CAP" class="muted small">
        {{ t('teams.window.moreEvents', { n: listed.length - LIST_CAP }) }}
      </p>
    </div>
    <div class="foot">
      <p class="muted small">
        {{
          teams == null
            ? t('teams.window.footEvents', { events: shown.length })
            : t('teams.window.foot', { events: shown.length, teams: teams.toLocaleString() })
        }}
      </p>
      <button v-if="!isDefault" type="button" class="btn small quiet" @click="emit('reset')">
        <RotateCcw :size="14" aria-hidden="true" />
        {{ t('teams.window.reset') }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.window-fields {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.small {
  font-size: 0.875em;
}
/* Each setting a row: its name, then its controls. */
.fields {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 10px 14px;
}
.label {
  color: var(--muted);
  font-size: 0.9em;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* As tall as the chips beside it, outlined as they are; in the accent once picked away from the default. */
.compact.search {
  width: auto;
  max-width: none;
  margin: 0;
  padding: 3px 4px;
  line-height: 1.1;
  font-size: 0.875em;
  border-width: 1px;
  box-shadow: var(--hard-sm);
}
.compact.picked {
  color: var(--accent);
  border-color: var(--accent);
}
/* Quiet, as the quiet buttons are: no fill nor shadow, a faint outline, the ink's when pointed at. */
:root:root .quiet .compact.search {
  background: transparent;
  border-color: var(--border);
  box-shadow: none;
}
:root:root .quiet .compact.search:hover,
:root:root .quiet .compact.search:focus-visible {
  border-color: var(--ink);
}
:root:root .quiet .compact.picked {
  border-color: var(--accent);
}
.quiet .event-search {
  border-color: var(--border);
}
.desc {
  margin: -4px 0 0;
}
.event-search {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  padding: 4px 8px;
  border: 1px solid var(--ink);
  background: var(--panel);
  color: var(--muted);
}
.event-search:focus-within {
  border-color: var(--accent);
}
.event-search input {
  flex: 1;
  padding: 0;
  border: 0;
  outline: 0;
  background: none;
  color: var(--text);
  font: inherit;
}
.event-list {
  max-height: 16rem;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
  border: 1px solid var(--border);
  background: var(--panel);
}
.event {
  display: grid;
  grid-template-columns: auto 4.2em minmax(0, 1fr) auto 3.5em;
  align-items: center;
  gap: 8px;
  padding: 4px 8px;
  cursor: pointer;
  font-size: 0.9em;
}
.event:hover {
  background: var(--hover);
}
.event.on {
  font-weight: 600;
}
.ev-name {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.ev-tag {
  font-size: 0.8em;
  padding: 0 4px;
  border: 1px solid var(--border-strong);
}
.ev-players {
  text-align: right;
}
.foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.foot p {
  margin: 0;
}
</style>
