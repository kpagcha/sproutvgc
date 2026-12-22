<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
import { ChevronDown } from '@lucide/vue'
import { loadOnlineEvents, ONLINE_EVENTS, type TournamentCategory } from '@/data/tournaments'
import { loadPlayersIn, type PlayerRun, type TournamentPlayer } from '@/data/tournamentPlayers'
import { locale, t } from '@/i18n'
import { useTeamsWindow } from '@/composables/useTeamsWindow'
import { useSort } from '@/composables/useSort'
import { medalOf } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import PokemonIcon from '@/components/PokemonIcon'
import SearchBox from '@/components/SearchBox.vue'
import SortHeader from '@/components/SortHeader.vue'
import TournamentFilters from '@/components/TournamentFilters.vue'

// The official tournaments' players, across every event generated (`tournamentPlayers.ts`): each a row with their name
// and country (the way to their page, `PlayerRecordView`), their events, top cuts, Day 2s, record over them and best
// placing, and the six they brought to their latest; sorted by any of those (by top cuts first, then Day 2s, then
// matches won over lost), searched by name (`?q=`). Their numbers over the events and runs the tournaments' tabs'
// filters take (`TournamentFilters`, `useTeamsWindow`: the window, by default the latest regulation's, the categories,
// the online events' size and whose runs), those with none left out. The first `PAGE` rows, more on asking. Only
// the players of the regulations those events are of are loaded, the rows before staying, faded, meanwhile. The
// official events' players by default; the online ones' too, or alone, each their own row, by their Limitless handle
// (never matched to an official player: no Day 2s, their pages at an address of their own).
const PAGE = 50

// An older link's regulation (`?reg=`): the window of its events.
const {
  query,
  setQuery,
  resetIncluded,
  window: eventWindow,
  categories,
  minPlayers,
  who,
  pool,
  shownEvents,
} = useTeamsWindow(undefined, (q) => (typeof q.reg === 'string' ? { reg: undefined, w: `reg-${q.reg}` } : null), {
  teams: false,
})
const withOfficial = computed(() => categories.value.includes('official'))
const withOnline = computed(() => categories.value.includes('online'))

// The players of the regulations the events taken are of, by category, loaded as they're needed; null while the online
// events themselves aren't in, as which regulations those are isn't known yet.
const needed = computed(() =>
  withOnline.value && !ONLINE_EVENTS.value.length
    ? null
    : categories.value
        .map((category) => ({
          category,
          regulations: [
            ...new Set(shownEvents.value.filter((e) => e.category === category).map((e) => e.regulation)),
          ].sort(),
        }))
        .filter((x) => x.regulations.length),
)
const neededKey = computed(() => needed.value && JSON.stringify(needed.value))
const loaded = shallowRef<{ key: string; players: [TournamentCategory, Map<string, TournamentPlayer>][] } | null>(null)
const failed = shallowRef(false)
watch(
  neededKey,
  (key) => {
    failed.value = false
    const fail = () => {
      if (neededKey.value === key) failed.value = true
    }
    if (key === null) return void loadOnlineEvents().catch(fail)
    void Promise.all(
      needed.value!.map(
        async ({ category, regulations }) => [category, await loadPlayersIn(category, regulations)] as const,
      ),
    ).then((players) => {
      if (neededKey.value === key) loaded.value = { key, players: players.map(([c, p]) => [c, p]) }
    }, fail)
  },
  { immediate: true },
)
/** The players needed are in. */
const ready = computed(() => !!loaded.value && loaded.value.key === neededKey.value)
/** The events the filters take. */
const inWindow = computed(() => new Set(shownEvents.value.map((e) => e.id)))
/** How far a run must have made it to count. */
const counts = (r: PlayerRun) =>
  who.value === 'all' || (who.value === 'topcut' ? r.stage === 'topCut' : r.stage !== 'day1')

// The search, the URL following it.
const text = shallowRef(typeof query.value.q === 'string' ? query.value.q : '')
watch(text, (q) => setQuery({ q: q || undefined }))

interface Row {
  /** Unique across both: an official player's slug and an online player's handle can match. */
  key: string
  /** An online player's (no Day 2s, their page at an address of their own). */
  online: boolean
  slug: string
  name: string
  country: string
  events: number
  topCuts: number
  day2s: number
  wins: number
  losses: number
  best: PlayerRun
  latest: PlayerRun
  /** Their name, folded for the search. */
  folded: string
}
const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

// Each player's numbers over the runs the filters take, those with none left out; ordered by top cuts, Day 2s and
// matches won over lost, the order ties keep whatever the sort.
// While the players they need load, the rows before.
const rows = computed((before?: Row[]): Row[] => {
  if (!ready.value) return before ?? []
  const events = inWindow.value
  const out: Row[] = []
  const players = loaded.value!.players.flatMap(([category, all]) =>
    [...all.values()].map((p) => [p, category === 'online'] as const),
  )
  for (const [p, online] of players) {
    const runs = p.runs.filter((r) => events.has(r.event.id) && counts(r))
    if (!runs.length) continue
    let wins = 0
    let losses = 0
    let topCuts = 0
    let day2s = 0
    let best = runs[0]!
    for (const r of runs) {
      wins += r.wins
      losses += r.losses
      if (r.stage === 'topCut') topCuts++
      if (r.stage !== 'day1') day2s++
      if (r.placing < best.placing) best = r
    }
    out.push({
      key: `${online ? 'online' : 'official'}:${p.slug}`,
      online,
      slug: p.slug,
      name: p.name,
      country: p.country,
      events: runs.length,
      topCuts,
      day2s,
      wins,
      losses,
      best,
      latest: runs[0]!,
      folded: fold(p.name),
    })
  }
  return out.sort(
    (a, b) =>
      b.topCuts - a.topCuts ||
      b.day2s - a.day2s ||
      b.wins - b.losses - (a.wins - a.losses) ||
      a.best.placing - b.best.placing ||
      a.name.localeCompare(b.name),
  )
})

const found = computed(() => {
  const q = fold(text.value.trim())
  return q ? rows.value.filter((r) => r.folded.includes(q)) : rows.value
})

type Key = 'name' | 'events' | 'topCuts' | 'day2s' | 'record' | 'best'
const rate = (r: Row) => (r.wins + r.losses ? r.wins / (r.wins + r.losses) : 0)
const { sorted, key, desc, toggle } = useSort<Row, Key>({
  rows: found,
  value: (r, k) =>
    k === 'name' ? r.name : k === 'record' ? rate(r) * 1e4 + r.wins / 1e3 : k === 'best' ? r.best.placing : r[k],
  initial: 'topCuts',
  startsDesc: (k) => k !== 'name' && k !== 'best',
  locale,
  remember: 'tournamentPlayers',
})

// The rows shown: the first `PAGE`, more on asking; back to the first as the list changes.
const shown = shallowRef(PAGE)
watch([text, rows, key, desc], () => (shown.value = PAGE))
const visible = computed(() => sorted.value.slice(0, shown.value))
const more = computed(() => Math.min(PAGE * 2, sorted.value.length - shown.value))

const num = (n: number) => n.toLocaleString(locale.value)
/** How many, and of which regulation when the events are all of one; as it was while the players needed load. */
const countText = computed((before?: string): string => {
  if (!ready.value && before) return before
  const n = num(found.value.length)
  const [reg, ...others] = new Set(shownEvents.value.map((e) => e.regulation))
  return reg && !others.length
    ? t('players.countIn', { n, reg: t('meta.regulation', { reg }) })
    : t('players.count', { n })
})
const pct = (r: Row) =>
  (r.wins + r.losses ? rate(r) : 0).toLocaleString(locale.value, { style: 'percent', maximumFractionDigits: 0 })
const header = (k: Key, label: string, right = true) => ({
  label,
  right,
  active: key.value === k,
  desc: desc.value,
  k,
})
const headers = computed(() => [
  header('name', t('players.col.player'), false),
  header('events', t('players.col.events')),
  header('topCuts', t('players.col.topCuts')),
  ...(withOfficial.value ? [header('day2s', t('players.col.day2s'))] : []),
  header('record', t('players.col.record')),
  header('best', t('players.col.best')),
])
</script>

<template>
  <div class="players">
    <div class="controls">
      <SearchBox v-model="text" icon :placeholder="t('players.search')" :aria-label="t('players.search')" />
      <TournamentFilters
        v-model:window="eventWindow"
        v-model:categories="categories"
        v-model:min-players="minPlayers"
        v-model:who="who"
        :events="pool"
        :shown="shownEvents"
        @reset="resetIncluded"
      />
    </div>
    <p v-if="failed" class="muted">{{ t('players.none') }}</p>
    <p v-else-if="!loaded" class="muted">{{ t('players.loading') }}</p>
    <template v-else>
      <!-- How many. -->
      <p class="muted small count">{{ countText }}</p>
      <p v-if="!found.length" class="muted">{{ t('players.none') }}</p>
      <div
        v-else
        role="table"
        class="dex-table meta-swap"
        :class="{ online: !withOfficial, 'meta-stale': !ready }"
        :aria-label="t('title.tournamentPlayers')"
      >
        <div role="row" class="row head">
          <SortHeader
            v-for="h in headers"
            :key="h.k"
            :class="[
              `col-${h.k}`,
              { r: h.right, 'wide-only': h.k === 'day2s' || h.k === 'events' || h.k === 'topCuts' },
            ]"
            :label="h.label"
            :right="h.right"
            :active="h.active"
            :desc="h.desc"
            @sort="toggle(h.k)"
          />
          <div role="columnheader" class="col-team wide-only">{{ t('players.col.team') }}</div>
        </div>
        <AppLink
          v-for="r in visible"
          :key="r.key"
          v-memo="[r, locale, withOfficial]"
          role="row"
          class="row"
          :to="{ name: r.online ? 'onlinePlayerRecord' : 'playerRecord', params: { player: r.slug } }"
        >
          <span role="cell" class="col-name"
            ><span class="name">{{ r.name }}</span> <CountryFlag :code="r.country"
          /></span>
          <span role="cell" class="col-events num wide-only">{{ r.events }}</span>
          <span role="cell" class="col-topCuts num wide-only" :class="{ zero: !r.topCuts }">{{ r.topCuts }}</span>
          <span
            v-if="withOfficial"
            role="cell"
            class="col-day2s num wide-only"
            :class="{ zero: r.online || !r.day2s }"
            >{{ r.online ? '–' : r.day2s }}</span
          >
          <span role="cell" class="col-record num"
            >{{ r.wins }}–{{ r.losses }} <span class="muted small pct">{{ pct(r) }}</span></span
          >
          <span v-tip="r.best.event.name" role="cell" class="col-best num"
            ><span class="placing" :class="[medalOf(r.best.placing), { soft: r.best.placing <= 8 }]"
              >#{{ r.best.placing }}</span
            ></span
          >
          <span role="cell" class="col-team team wide-only" :aria-label="t('players.col.team')">
            <PokemonIcon v-for="(p, i) in r.latest.team" :id="p" :key="i" />
          </span>
        </AppLink>
      </div>
      <button v-if="more > 0" type="button" class="more" @click="shown += PAGE * 2">
        <ChevronDown :size="14" aria-hidden="true" />{{ t('players.more', { n: num(more) }) }}
      </button>
    </template>
  </div>
</template>

<style scoped>
.small {
  font-size: 0.875em;
}
.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 8px;
}
.controls :deep(.search-box) {
  flex: 1 1 220px;
  margin: 0;
}
.count {
  margin: 0 0 6px;
}
/* The table: the player and their numbers, their latest six at the end. */
.dex-table {
  --cols: minmax(0, 1fr) 5em 5.5em 5em 7em 4em 248px;
}
/* The online players': no Day 2s. */
.dex-table.online {
  --cols: minmax(0, 1fr) 5em 5.5em 7em 4em 248px;
}
a.row {
  color: inherit;
  text-decoration: none;
}
a.row:hover {
  background: var(--hover);
}
.col-name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}
.name {
  overflow: hidden;
  font-weight: bold;
  color: var(--link);
  text-overflow: ellipsis;
  white-space: nowrap;
}
.num {
  text-align: right;
}
.zero {
  color: var(--muted);
}
.col-record {
  white-space: nowrap;
}
.placing {
  display: inline-block;
  min-width: 2.5em;
  padding: 0 4px;
  text-align: center;
}
.team {
  display: flex;
  justify-content: flex-end;
}
/* More rows: quiet, as the folded lists' way to unfold (`MoreToggle`), at the table's foot on the left. */
.more {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-top: 8px;
  padding: 2px 6px 2px 2px;
  font: inherit;
  font-size: 0.9em;
  font-weight: bold;
  color: var(--muted);
  background: none;
  border: none;
  box-shadow: none;
  cursor: pointer;
}
.more:hover {
  color: var(--text);
  background: var(--hover);
}
/* Narrower: no events, top cuts, Day 2s nor team, the rest closer. */
@media (max-width: 720px) {
  .dex-table,
  .dex-table.online {
    --cols: minmax(0, 1fr) 4.25em 3.75em;
  }
  .col-team,
  .pct {
    display: none;
  }
  .dex-table .row > * {
    padding-inline: 3px;
  }
}
</style>
