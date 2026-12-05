<script setup lang="ts">
import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ChevronDown, ListFilter } from '@lucide/vue'
import { EVENTS, ONLINE_EVENTS } from '@/data/tournaments'
import { loadOnlinePlayers, loadPlayers, type PlayerRun, type TournamentPlayer } from '@/data/tournamentPlayers'
import { locale, t } from '@/i18n'
import { useActiveQuery } from '@/composables/useActiveQuery'
import { useSort } from '@/composables/useSort'
import { medalOf } from '@/lib/tournamentStats'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import PokemonIcon from '@/components/PokemonIcon'
import SearchBox from '@/components/SearchBox.vue'
import ChoiceCard from '@/components/ChoiceCard.vue'
import ModalDialog from '@/components/ModalDialog.vue'
import OptionsMenu from '@/components/OptionsMenu.vue'
import SortHeader from '@/components/SortHeader.vue'
import CheckChip from '@/components/CheckChip.vue'

// The official tournaments' players, across every event generated (`tournamentPlayers.ts`): each a row with their name
// and country (the way to their page, `PlayerRecordView`), their events, top cuts, Day 2s, record over them and best
// placing, and the six they brought to their latest; sorted by any of those (by top cuts first, then Day 2s, then
// matches won over lost), searched by name (`?q=`) and narrowed to one regulation's events (`?reg=`), the numbers then
// that regulation's alone. The first `PAGE` rows, more on asking. The official events' players by default; the online
// ones' too, or alone, on asking (`?cat=online`, `?cat=both`, two chips on and off, one always on), each their own row,
// by their Limitless handle (never matched to an official player: no Day 2s, their pages at an address of their own),
// their numbers over the online events of `?min=` players or more (20 by default).
const PAGE = 50

const router = useRouter()
const query = useActiveQuery()

/** Whose players: the official events' (the default), the online ones', or both, kept in the URL. */
type Category = 'official' | 'online' | 'both'
const category = computed<Category>(() =>
  query.value.cat === 'online' || query.value.cat === 'both' ? query.value.cat : 'official',
)
const setCategory = (official: boolean, online: boolean) => {
  const c: Category = official && online ? 'both' : online ? 'online' : 'official'
  void router.replace({
    query: {
      ...query.value,
      cat: c === 'official' ? undefined : c,
      reg: undefined,
      ...(!online && { min: undefined }),
    },
  })
}
const withOfficial = computed({
  get: () => category.value !== 'online',
  set: (on) => setCategory(on, withOnline.value),
})
const withOnline = computed({
  get: () => category.value !== 'official',
  set: (on) => setCategory(withOfficial.value, on),
})
/** The fewest players of the online events counted, 20 by default (`?min=`, `0` any). */
const SIZES = ['0', '20', '50', '100'] as const
type Size = (typeof SIZES)[number]
const minPlayers = computed<Size>({
  get: () => SIZES.find((n) => n === query.value.min) ?? '20',
  set: (n) => void router.replace({ query: { ...query.value, min: n === '20' ? undefined : n } }),
})

// Each category's players, loaded once asked for.
const officialAll = shallowRef<Map<string, TournamentPlayer> | null>(null)
const onlineAll = shallowRef<Map<string, TournamentPlayer> | null>(null)
const failed = shallowRef(false)
watch(
  [withOfficial, withOnline],
  ([official, online]) => {
    if (official && !officialAll.value)
      loadPlayers().then(
        (p) => (officialAll.value = p),
        () => (failed.value = true),
      )
    if (online && !onlineAll.value)
      loadOnlinePlayers().then(
        (p) => (onlineAll.value = p),
        () => (failed.value = true),
      )
  },
  { immediate: true },
)
/** Every category picked is in. */
const all = computed(() => (!withOfficial.value || !!officialAll.value) && (!withOnline.value || !!onlineAll.value))

// The regulations with events, the latest first, and the one picked (all of them by default).
const REGULATIONS = computed(() => [
  ...new Set(
    [...(withOfficial.value ? EVENTS : []), ...(withOnline.value ? ONLINE_EVENTS.value : [])]
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((e) => e.regulation),
  ),
])
const regulation = computed({
  get: () => {
    const r = query.value.reg
    return typeof r === 'string' && REGULATIONS.value.includes(r) ? r : 'all'
  },
  set: (r) => void router.replace({ query: { ...query.value, reg: r === 'all' ? undefined : r } }),
})
const regulationOptions = computed(() => [
  { value: 'all', label: t('players.allRegulations') },
  ...REGULATIONS.value.map((r) => ({ value: r, label: r })),
])
const regulationOpen = shallowRef(false)
// On phones a dialog over the page rather than a drop-down (as `ChoiceDialog`'s), opened from the same icon.
const phoneQuery = window.matchMedia('(max-width: 720px)')
const phone = shallowRef(phoneQuery.matches)
const onPhone = (e: MediaQueryListEvent) => (phone.value = e.matches)
phoneQuery.addEventListener('change', onPhone)
onBeforeUnmount(() => phoneQuery.removeEventListener('change', onPhone))
function pickRegulation(r: string) {
  regulation.value = r
  regulationOpen.value = false
}

// The search, the URL following it.
const text = shallowRef(typeof query.value.q === 'string' ? query.value.q : '')
watch(text, (q) => void router.replace({ query: { ...query.value, q: q || undefined } }))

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

// Each player's numbers over the regulation picked, those with no event in it left out; ordered by top cuts, Day 2s
// and matches won over lost, the order ties keep whatever the sort.
const rows = computed((): Row[] => {
  if (!all.value) return []
  const reg = regulation.value
  const min = Number(minPlayers.value)
  const out: Row[] = []
  const players = [
    ...(withOfficial.value ? [...officialAll.value!.values()].map((p) => [p, false] as const) : []),
    ...(withOnline.value ? [...onlineAll.value!.values()].map((p) => [p, true] as const) : []),
  ]
  for (const [p, online] of players) {
    const runs = p.runs.filter(
      (r) => (reg === 'all' || r.event.regulation === reg) && (!online || r.event.players >= min),
    )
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
watch([text, regulation, category, key, desc], () => (shown.value = PAGE))
const visible = computed(() => sorted.value.slice(0, shown.value))
const more = computed(() => Math.min(PAGE * 2, sorted.value.length - shown.value))

const num = (n: number) => n.toLocaleString(locale.value)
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
      <span class="cats">
        <CheckChip v-model="withOfficial" :label="t('tournaments.category.official')" :disabled="!withOnline" />
        <CheckChip v-model="withOnline" :label="t('tournaments.category.online')" :disabled="!withOfficial" />
        <select
          v-if="withOnline"
          v-model="minPlayers"
          class="search min-players"
          :aria-label="t('tournaments.minPlayers')"
        >
          <option v-for="n in SIZES" :key="n" :value="n">
            {{ n === '0' ? t('tournaments.anySizeOnline') : t('tournaments.minPlayersOnline', { n }) }}
          </option>
        </select>
      </span>
    </div>
    <p v-if="failed" class="muted">{{ t('players.none') }}</p>
    <p v-else-if="!all" class="muted">{{ t('players.loading') }}</p>
    <template v-else>
      <!-- How many, and the regulation they're of: all of them, or one picked from the drop-down at the line's end. -->
      <div class="count-row">
        <p class="muted small count">
          {{
            regulation === 'all'
              ? t('players.count', { n: num(found.length) })
              : t('players.countIn', { n: num(found.length), reg: regulation })
          }}
        </p>
        <template v-if="REGULATIONS.length > 1 && phone">
          <button
            type="button"
            class="reg-toggle"
            :class="{ open: regulationOpen, picked: regulation !== 'all' }"
            :aria-expanded="regulationOpen"
            aria-haspopup="dialog"
            :aria-label="t('players.regulation')"
            @click="regulationOpen = true"
          >
            <ListFilter :size="16" aria-hidden="true" />
          </button>
          <ModalDialog v-model:open="regulationOpen" :label="t('players.regulation')">
            <ChoiceCard
              :label="t('players.regulation')"
              :options="regulationOptions"
              :picked="regulation"
              @pick="pickRegulation"
              @close="regulationOpen = false"
            />
          </ModalDialog>
        </template>
        <OptionsMenu
          v-else-if="REGULATIONS.length > 1"
          v-model:open="regulationOpen"
          class="reg-menu"
          :class="{ picked: regulation !== 'all' }"
          :title="t('players.regulation')"
          :icon="ListFilter"
        >
          <fieldset>
            <legend>{{ t('players.regulation') }}</legend>
            <label v-for="o in regulationOptions" :key="o.value">
              <input
                type="radio"
                name="players-regulation"
                :value="o.value"
                :checked="regulation === o.value"
                @change="pickRegulation(o.value)"
              />{{ o.label }}
            </label>
          </fieldset>
        </OptionsMenu>
      </div>
      <p v-if="!found.length" class="muted">{{ t('players.none') }}</p>
      <div
        v-else
        role="table"
        class="dex-table"
        :class="{ online: !withOfficial }"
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
.count-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-bottom: 6px;
}
.count {
  margin: 0;
}
/* The regulation's icon (on phones a button of its own, drawn as `OptionsMenu`'s), in the accent while one is picked. */
.reg-toggle {
  display: inline-flex;
  padding: 2px;
  color: var(--muted);
  background: none;
  border: 1px solid transparent;
  border-radius: 3px;
  box-shadow: none;
  cursor: pointer;
}
.reg-toggle.open {
  color: var(--text);
  border-color: var(--border);
}
.reg-menu.picked :deep(.toggle),
.reg-toggle.picked {
  color: var(--accent);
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
/* Whose players, after the search. */
.cats {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
/* As tall as the chips beside it, outlined as they are (no field's margin under it). */
.min-players.search {
  width: auto;
  margin: 0;
  padding: 3px 4px;
  line-height: 1.1;
  font-size: 0.875em;
  border-width: 1px;
  box-shadow: var(--hard-xs);
}
</style>
