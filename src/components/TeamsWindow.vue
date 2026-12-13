<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarRange, ChevronDown, RotateCcw, Search, X } from '@lucide/vue'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { fold } from '@/lib/search'
import {
  DEFAULT_WINDOW,
  MIN_PLAYERS,
  RECENT_DAYS,
  RECENT_SPANS,
  type MinPlayers,
  type TeamWindow,
  type TeamsWho,
} from '@/lib/teamWindow'
import ModalDialog from '@/components/ModalDialog.vue'
import CheckChip from '@/components/CheckChip.vue'

// Which teams the Teams page counts, a button saying it in short opening a dialog of it all: the tournaments' category
// (official, online or both, the online ones of a size), whose teams (everyone, Day 2, the top cut) and the window (`teamWindow.ts`): the recent
// events (the default, over a span), a regulation's, those since one, those picked, or those between two dates. Each
// change applies at once.

const props = defineProps<{
  /** Every event of the categories picked, the latest first, to pick from. */
  events: readonly TournamentEvent[]
  /** The events the window takes, for its summary. */
  shown: readonly TournamentEvent[]
  /** How many teams that is. */
  teams: number
}>()
const window = defineModel<TeamWindow>('window', { required: true })
const categories = defineModel<TournamentCategory[]>('categories', { required: true })
const who = defineModel<TeamsWho>('who', { required: true })
const minPlayers = defineModel<MinPlayers>('minPlayers', { required: true })
/** Everything back to its default, in one change (the three models one at a time would each undo the one before). */
const emit = defineEmits<{ reset: [] }>()
const isDefault = computed(
  () =>
    window.value.kind === 'recent' &&
    window.value.days === RECENT_DAYS &&
    categories.value.length === 1 &&
    categories.value[0] === 'official' &&
    minPlayers.value === '20' &&
    who.value === 'all',
)

const open = ref(false)

const category = computed(() => (categories.value.length === 2 ? 'both' : categories.value[0]!))
// Official and other events, each on or off as the tournaments' timeline has them, one always on.
const withOfficial = computed({
  get: () => categories.value.includes('official'),
  set: (on: boolean) => (categories.value = on ? ['official', 'online'] : ['online']),
})
const withOnline = computed({
  get: () => categories.value.includes('online'),
  set: (on: boolean) => (categories.value = on ? ['official', 'online'] : ['official']),
})
const whoOptions = computed(() => [
  { value: 'all' as const, label: t('teams.who.all') },
  { value: 'day2' as const, label: t('teams.who.day2') },
  { value: 'topcut' as const, label: t('teams.who.topcut') },
])

/** The regulations to pick from: those of the events of the categories picked, and the one picked even with none (a
 * link naming a regulation that has none of them yet), so the choice never shows empty. */
const regulations = computed(() => {
  const list = [...new Set(props.events.map((e) => e.regulation))]
  const w = window.value
  if (w.kind === 'regulation' && w.regulation && !list.includes(w.regulation)) list.unshift(w.regulation)
  return list
})
const weeks = (days: number) => Math.round(days / 7)
const weeksLabel = (days: number) =>
  weeks(days) === 1 ? t('teams.window.week') : t('teams.window.weeks', { n: weeks(days) })

/** The window, in a few words. */
const summary = computed(() => {
  const w = window.value
  switch (w.kind) {
    case 'recent':
      return weeks(w.days) === 1 ? t('teams.window.recentWeek') : t('teams.window.recentShort', { n: weeks(w.days) })
    case 'regulation':
      return t('teams.window.regShort', { reg: w.regulation })
    case 'since':
      return t('teams.window.sinceShort', { name: props.events.find((e) => e.id === w.event)?.name ?? w.event })
    case 'events':
      return t('teams.window.eventsShort', { n: w.events.length })
    case 'dates':
      return t('teams.window.datesShort', { from: w.from, to: w.to })
  }
  return ''
})

/** Each kind of window, picked: its own settings from the window it had, or its defaults. */
function pick(kind: TeamWindow['kind']) {
  if (window.value.kind === kind) return
  const latest = props.events[0]
  const shown = props.shown
  switch (kind) {
    case 'recent':
      window.value = DEFAULT_WINDOW
      break
    case 'regulation':
      window.value = { kind, regulation: shown[0]?.regulation ?? latest?.regulation ?? '' }
      break
    case 'since':
      window.value = { kind, event: shown.at(-1)?.id ?? latest?.id ?? '' }
      break
    case 'events':
      window.value = { kind, events: shown.map((e) => e.id) }
      break
    case 'dates':
      window.value = {
        kind,
        from: shown.at(-1)?.date ?? latest?.date ?? '',
        to: shown[0]?.date ?? latest?.date ?? '',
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
  { kind: 'recent' as const, label: t('teams.window.recent'), desc: t('teams.window.recentDesc') },
  { kind: 'regulation' as const, label: t('teams.window.reg'), desc: t('teams.window.regDesc') },
  { kind: 'since' as const, label: t('teams.window.since'), desc: t('teams.window.sinceDesc') },
  { kind: 'events' as const, label: t('teams.window.events'), desc: t('teams.window.eventsDesc') },
  { kind: 'dates' as const, label: t('teams.window.dates'), desc: t('teams.window.datesDesc') },
])
const shortDate = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC' })
</script>

<template>
  <div class="teams-window">
    <button
      type="button"
      class="btn small quiet toggle"
      :aria-expanded="open"
      aria-haspopup="dialog"
      @click="open = !open"
    >
      <CalendarRange :size="16" aria-hidden="true" />
      <span class="parts">
        <span class="what">{{ summary }}</span>
        <span class="what muted"><span class="sep" aria-hidden="true">· </span>{{ t(`teams.cat.${category}`) }}</span>
        <span v-if="withOnline && minPlayers !== '20'" class="what muted"
          ><span class="sep" aria-hidden="true">· </span
          >{{ minPlayers === '0' ? t('teams.anySize') : t('teams.minPlayers', { n: minPlayers }) }}</span
        >
        <span v-if="who !== 'all'" class="what muted"
          ><span class="sep" aria-hidden="true">· </span>{{ t(`teams.who.${who}`) }}</span
        >
      </span>
      <ChevronDown :size="14" class="chevron" :class="{ open }" aria-hidden="true" />
    </button>
    <ModalDialog v-model:open="open" :label="t('teams.window.title')">
      <div class="panel banded window-card">
        <div class="band">
          <span>{{ t('teams.window.title') }}</span>
          <button type="button" class="btn on-band close" :aria-label="t('picker.close')" @click="open = false">
            <X :size="16" aria-hidden="true" />
          </button>
        </div>
        <div class="body">
          <div class="fields">
            <span class="label">{{ t('teams.cat.label') }}</span>
            <span class="controls">
              <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" :disabled="!withOnline" />
              <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" :disabled="!withOfficial" />
              <select
                v-if="withOnline"
                v-model="minPlayers"
                class="search compact"
                :class="{ picked: minPlayers !== '20' }"
                :aria-label="t('tournaments.minPlayers')"
              >
                <option v-for="n in MIN_PLAYERS" :key="n" :value="n">
                  {{ n === '0' ? t('tournaments.anySizeOnline') : t('tournaments.minPlayersOnline', { n }) }}
                </option>
              </select>
            </span>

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
                :value="window.regulation"
                class="search compact"
                :aria-label="t('teams.window.reg')"
                @change="window = { kind: 'regulation', regulation: ($event.target as HTMLSelectElement).value }"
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
                <label
                  class="event"
                  :class="{ on: window.kind === 'since' ? window.event === e.id : picked.has(e.id) }"
                >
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
              {{ t('teams.window.foot', { events: shown.length, teams: teams.toLocaleString() }) }}
            </p>
            <button v-if="!isDefault" type="button" class="btn small quiet" @click="emit('reset')">
              <RotateCcw :size="14" aria-hidden="true" />
              {{ t('teams.window.reset') }}
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.toggle {
  gap: 6px;
  font-weight: normal;
  max-width: 100%;
  height: auto;
  text-align: left;
}
/* The parts wrapping onto another line where they don't fit, a part's separator going with it; a part wraps within
   itself only when it alone doesn't fit. */
.parts {
  display: flex;
  flex-wrap: wrap;
  column-gap: 0.4em;
  min-width: 0;
}
.what {
  white-space: normal;
}
.sep {
  color: var(--muted);
}
.chevron {
  flex: none;
  transition: transform 0.15s;
}
.chevron.open {
  transform: rotate(180deg);
}
:global(:root:root .modal-dialog > .window-card) {
  max-width: 560px;
  margin: 0;
}
:root:root .window-card > .band {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
/* Each setting a row: its name, then its controls, as the tournaments' timeline has them. */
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
