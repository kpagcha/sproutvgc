<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarRange, ChevronDown, Search, X } from '@lucide/vue'
import type { TournamentCategory, TournamentEvent } from '@/data/tournaments'
import { t } from '@/i18n'
import { fold } from '@/lib/search'
import { DEFAULT_WINDOW, RECENT_SPANS, type TeamWindow, type TeamsWho } from '@/lib/teamWindow'
import ModalDialog from '@/components/ModalDialog.vue'
import SegmentedControl from '@/components/SegmentedControl.vue'

// Which teams the Teams page counts, a button saying it in short opening a dialog of it all: the tournaments' category
// (official, online or both), whose teams (everyone, Day 2, the top cut) and the window (`teamWindow.ts`): the recent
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

const open = ref(false)

const category = computed({
  get: () => (categories.value.length === 2 ? 'both' : categories.value[0]!),
  set: (c: 'official' | 'online' | 'both') => (categories.value = c === 'both' ? ['official', 'online'] : [c]),
})
const categoryOptions = computed(() => [
  { value: 'official' as const, label: t('teams.cat.official') },
  { value: 'online' as const, label: t('teams.cat.online') },
  { value: 'both' as const, label: t('teams.cat.both') },
])
const whoOptions = computed(() => [
  { value: 'all' as const, label: t('teams.who.all') },
  { value: 'day2' as const, label: t('teams.who.day2') },
  { value: 'topcut' as const, label: t('teams.who.topcut') },
])

const regulations = computed(() => [...new Set(props.events.map((e) => e.regulation))])
const weeks = (days: number) => Math.round(days / 7)

/** The window, in a few words. */
const summary = computed(() => {
  const w = window.value
  switch (w.kind) {
    case 'recent':
      return t('teams.window.recentShort', { n: weeks(w.days) })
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
      <span class="what">{{ summary }}</span>
      <span class="sep" aria-hidden="true">·</span>
      <span class="what muted">{{ t(`teams.cat.${category}`) }}</span>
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
          <div class="row">
            <SegmentedControl
              v-model="category"
              class="soft"
              :label="t('teams.cat.label')"
              :options="categoryOptions"
            />
            <SegmentedControl v-model="who" class="soft" :label="t('teams.who.label')" :options="whoOptions" />
          </div>

          <div class="kinds" role="radiogroup" :aria-label="t('teams.window.label')">
            <div v-for="k in kinds" :key="k.kind" class="kind" :class="{ on: window.kind === k.kind }">
              <label class="kind-head">
                <input type="radio" name="teams-window" :checked="window.kind === k.kind" @change="pick(k.kind)" />
                <span class="text">
                  <span class="name">{{ k.label }}</span>
                  <span class="desc muted">{{ k.desc }}</span>
                </span>
              </label>
              <!-- Its settings, under it while it's picked. -->
              <div v-if="window.kind === k.kind && window.kind === 'recent'" class="kind-body chips">
                <button
                  v-for="d in RECENT_SPANS"
                  :key="d"
                  type="button"
                  class="chip tactile"
                  :class="{ on: window.days === d }"
                  @click="window = { kind: 'recent', days: d }"
                >
                  {{ t('teams.window.weeks', { n: weeks(d) }) }}
                </button>
              </div>
              <div v-else-if="window.kind === k.kind && window.kind === 'regulation'" class="kind-body chips">
                <button
                  v-for="r in regulations"
                  :key="r"
                  type="button"
                  class="chip tactile"
                  :class="{ on: window.regulation === r }"
                  @click="window = { kind: 'regulation', regulation: r }"
                >
                  {{ r }}
                </button>
              </div>
              <div v-else-if="window.kind === k.kind && window.kind === 'dates'" class="kind-body dates">
                <label
                  >{{ t('teams.window.from') }}
                  <input
                    type="date"
                    :value="window.from"
                    @change="
                      window = {
                        kind: 'dates',
                        from: ($event.target as HTMLInputElement).value,
                        to: window.kind === 'dates' ? window.to : '',
                      }
                    "
                /></label>
                <label
                  >{{ t('teams.window.to') }}
                  <input
                    type="date"
                    :value="window.to"
                    @change="
                      window = {
                        kind: 'dates',
                        from: window.kind === 'dates' ? window.from : '',
                        to: ($event.target as HTMLInputElement).value,
                      }
                    "
                /></label>
              </div>
              <div
                v-else-if="window.kind === k.kind && (window.kind === 'since' || window.kind === 'events')"
                class="kind-body"
              >
                <label class="event-search">
                  <Search :size="14" aria-hidden="true" />
                  <input v-model="query" type="search" :placeholder="t('teams.window.searchEvents')" />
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
            </div>
          </div>
          <p class="foot muted small">
            {{ t('teams.window.foot', { events: shown.length, teams: teams.toLocaleString() }) }}
          </p>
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
}
.what {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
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
  gap: 14px;
}
.row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px 18px;
}
.kinds {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--border-strong);
}
.kind + .kind {
  border-top: 1px solid var(--border);
}
.kind.on {
  background: color-mix(in srgb, var(--sel) 35%, transparent);
}
.kind-head {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  padding: 8px 10px;
  cursor: pointer;
}
.kind-head input {
  margin-top: 3px;
}
.text {
  display: flex;
  flex-direction: column;
}
.name {
  font-weight: 700;
}
.desc {
  font-size: 0.85em;
}
.kind-body {
  padding: 0 10px 10px 34px;
}
.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
.chip {
  padding: 2px 10px;
  font: inherit;
  font-size: 0.9em;
  cursor: pointer;
}
.dates {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.dates label {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.9em;
}
.event-search {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 6px;
  padding: 3px 8px;
  border: 1px solid var(--border-strong);
  background: var(--panel);
  color: var(--muted);
}
.event-search input {
  flex: 1;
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
  margin: 0;
}
</style>
