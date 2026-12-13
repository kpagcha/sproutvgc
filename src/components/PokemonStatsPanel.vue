<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useMediaQuery } from '@vueuse/core'
import { ChevronDown, ChevronUp } from '@lucide/vue'
import { pokemon } from '@/data/dex'
import { percent } from '@/data/meta'
import { splitForme } from '@/data/pokemon'
import { locale, t, tSplit } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import { fold, sliceMarks, split, type Marks } from '@/lib/search'
import { chartReach, MIN_MATCHES, pinned, strength, type Day, type PokemonStat } from '@/lib/tournamentStats'
import { useSort } from '@/composables/useSort'
import { useUnfolded } from '@/composables/useUnfolded'
import AppLink from '@/components/AppLink'
import Marked from '@/components/Marked'
import OptionsMenu from '@/components/OptionsMenu.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SearchBox from '@/components/SearchBox.vue'
import SortHeader from '@/components/SortHeader.vue'
import WinRateChart from '@/components/WinRateChart.vue'

// Some teams' Pokémon (an event's Pokémon tab, `TournamentView`; the tournaments' over a window of events,
// `TournamentPokemon`): their win rate against their usage on a chart (`WinRateChart`, as many of the most used as its
// slider says, `?chart=`), then a table of each one's usage, win rate, record and best placing, sorted by any (on phones
// a list, sorted by what's picked over it), the top ones until unfolded. The choice of whose teams leads the controls'
// row (`choice` slot).

const props = defineProps<{
  stats: readonly PokemonStat[]
  /** Whose teams they are, which sets how many matches a win rate needs. */
  day: Day
  /** Where a Pokémon leads. */
  to: (s: PokemonStat) => NamedLocation
  /** Its best placing: what it says, where it leads, its medal, who it was and the tooltip saying so. */
  best: (s: PokemonStat) => { label: string; to: NamedLocation; medal?: string; who?: string; tip?: string }
  /** Whether the teams are still loading, and what's said meanwhile. */
  loading?: boolean
  loadingText?: string
  /** The key its unfolding is remembered by for the visit (`useUnfolded`). */
  unfoldKey: string
  /** What a Pokémon leads to, the Pokémon column's tooltip. */
  pokemonTip?: string
}>()

const route = useRoute()
const router = useRouter()
const stats = computed(() => [...props.stats])

const {
  sorted: sortedStats,
  key: statKey,
  desc: statDesc,
  toggle: sortStats,
} = useSort({
  rows: stats,
  value: (s, k: 'usage' | 'winRate' | 'best') => (k === 'usage' ? s.teams : k === 'best' ? s.best : (s.winRate ?? -1)),
  initial: 'usage' as 'usage' | 'winRate' | 'best',
  // The best placing from the first; the rest, the most first.
  startsDesc: (k) => k !== 'best',
  locale,
})
/** What a phone's list of them can be sorted by, picked over it. */
const STAT_SORTS = ['usage', 'winRate', 'best'] as const
/** In that list, a win rate's hint: the good color over even, the bad under, muted with too few matches. */
const wrHint = (s: PokemonStat) => (s.winRate === null || unsure(s) ? 'muted' : s.winRate >= 0.5 ? 'wr-up' : 'wr-down')
/** The words around the numbers in its line: after a win rate, and around a best placing's badge. */
const wonText = computed(() => tSplit('tournaments.line.winRate', 'n'))
const bestText = computed(() => tSplit('tournaments.line.best', 'placing'))
const TOP = 20
const minMatches = computed(() => MIN_MATCHES[props.day])
const enough = (s: PokemonStat) => s.wins + s.losses >= minMatches.value
/** The Pokémon as sorted, those with too few matches last when sorted by win rate. */
const rankedStats = computed(() =>
  statKey.value === 'winRate'
    ? [...sortedStats.value.filter(enough), ...stats.value.filter((s) => !enough(s))]
    : sortedStats.value,
)
/** The Pokémon with a win rate, the most used first; the chart's, the first of them. */
const chartable = computed(() => stats.value.filter((s) => s.winRate !== null))
const phone = useMediaQuery('(max-width: 720px)')
/** How many of them the chart shows at fewest. */
const CHART_MIN = 5
/** On a phone, fewer: more crowd its narrow chart. */
const chartDefault = computed(() => (phone.value ? 15 : 30))
/** How many of the most used the chart shows, kept in the URL (`?chart=`): 30 (15 on a phone) unless another's
 * picked, all of them when there are no more. */
const chartN = computed<number>({
  get: () => {
    const n = Number(route.query.chart)
    return Math.min(Number.isInteger(n) && n >= CHART_MIN ? n : chartDefault.value, chartable.value.length)
  },
  set: (n) =>
    void router.replace({ query: { ...route.query, chart: n === chartDefault.value ? undefined : String(n) } }),
})
/** The slider's value while it's dragged, the chart following only once it's let go. */
const draggedN = ref<number | null>(null)
function releaseN(e: Event) {
  chartN.value = Number((e.target as HTMLInputElement).value)
  draggedN.value = null
}
/** A number typed in its box, within the slider's range; one that isn't a number puts the box back. */
function typeN(e: Event) {
  const box = e.target as HTMLInputElement
  const n = Math.round(Number(box.value))
  if (box.value !== '' && Number.isFinite(n)) chartN.value = Math.min(Math.max(n, CHART_MIN), chartable.value.length)
  box.value = String(chartN.value)
}
const charted = computed(() => chartable.value.slice(0, chartN.value))
/** Where those with too few matches start, when sorted by win rate and some are, a line over them saying so. */
const fewFrom = computed(() => (statKey.value === 'winRate' ? shownStats.value.findIndex((s) => !enough(s)) : -1))
/** How far from even a win rate's bar can reach, its half filled from there on: most sit close to even (a Pokémon on
 * many teams meets itself often, a win and a loss), so the bar's scale is that close range, not 0% to 100%. */
const WR_RANGE = 0.1
const wrStyle = (s: PokemonStat) =>
  s.winRate === null
    ? undefined
    : { '--dev': Math.min(Math.abs(s.winRate - 0.5) / WR_RANGE, 1), '--strength': strength(s, props.day) }
/** Whether a win rate has too few matches to go by, its number faint too. */
const unsure = (s: PokemonStat) => !enough(s)
/** The most used Pokémon's usage, the one its bars are against. */
const topUsage = computed(() => stats.value[0]?.usage ?? 0)
const allStats = useUnfolded(() => props.unfoldKey)
// The table searched by name, each found keeping its rank; every one found shown, whatever's unfolded.
const text = ref('')
const query = computed(() => fold(text.value.trim()))
const rankOf = computed(() => new Map(rankedStats.value.map((s, i) => [s.id, i + 1])))
/** Each one found's name split by the search's matches (`split`: each word at the start of one of the name's), its
 * species' and forme's marks apart, as they're shown apart. */
const marks = computed(() => {
  const q = query.value
  if (!q) return null
  const out = new Map<PokemonStat['id'], { species: Marks; forme?: Marks }>()
  for (const s of rankedStats.value) {
    const name = refName(pokemon(s.id))
    const parts = split(name, q)
    if (!parts) continue
    const { species, forme } = monName(s.id)
    out.set(s.id, {
      species: sliceMarks(parts, species, 0),
      ...(forme && { forme: sliceMarks(parts, forme, name.length - forme.length - 1) }),
    })
  }
  return out
})
const found = computed(() => (marks.value ? rankedStats.value.filter((s) => marks.value!.has(s.id)) : null))
const shownStats = computed(() => found.value ?? (allStats.value ? rankedStats.value : rankedStats.value.slice(0, TOP)))
/** What the chart's marks say: that they fade with fewer matches, when one does, and that those past its scale are at
 * its edge, when one is. */
const chartAbout = computed(() => {
  const reach = chartReach(charted.value, props.day)
  const faded = charted.value.some((s) => strength(s, props.day) < 1)
  const edge = charted.value.some((s) => pinned(s, reach))
  return faded && edge
    ? t('tournaments.chartNoteFadedEdge', { n: minMatches.value })
    : faded
      ? t('tournaments.chartNoteFaded')
      : ''
})
const monName = (id: PokemonStat['id']) => splitForme(id, refName(pokemon(id)))
</script>

<template>
  <div>
    <div class="stats-controls">
      <slot name="choice" />
      <!-- How many the chart shows, in a drop-down beside the day's choice. -->
      <OptionsMenu v-if="chartable.length > CHART_MIN" class="chart-options" :title="t('tournaments.chartOptions')">
        <label class="chart-n">
          <span class="muted">{{ t('tournaments.chartShown') }}</span>
          <input
            type="range"
            :min="CHART_MIN"
            :max="chartable.length"
            :value="draggedN ?? chartN"
            @input="draggedN = Number(($event.target as HTMLInputElement).value)"
            @change="releaseN"
          />
          <span class="chart-n-value">
            <input
              type="number"
              class="chart-n-box"
              :min="CHART_MIN"
              :max="chartable.length"
              :value="draggedN ?? chartN"
              :aria-label="t('tournaments.chartShown')"
              @change="typeN"
            />
            {{ t('tournaments.chartOf', { of: chartable.length }) }}
          </span>
        </label>
      </OptionsMenu>
    </div>
    <p v-if="chartAbout" class="muted small about">{{ chartAbout }}</p>
    <p v-if="loading" class="muted">{{ loadingText ?? t('tournaments.loading') }}</p>
    <WinRateChart v-if="!loading && charted.length" :stats="charted" :day :to />
    <!-- The table's search, a rule over it setting the table apart from the chart. -->
    <div v-if="!loading && stats.length" class="stats-search">
      <SearchBox
        v-model="text"
        icon
        :placeholder="t('tournaments.searchPokemon')"
        :aria-label="t('tournaments.searchPokemon')"
      />
    </div>
    <p v-if="found && !found.length" class="muted">{{ t('usage.noMatch') }}</p>
    <div
      v-if="!loading && !phone && found?.length !== 0"
      class="dex-table stats"
      role="table"
      :aria-label="t('tournaments.pokemonStats')"
    >
      <div class="row head" role="row">
        <div role="columnheader" class="r">#</div>
        <div role="columnheader">
          <span v-tip="pokemonTip ?? t('tournaments.teamsWithTip')" class="tipped">{{
            t('tournaments.col.pokemon')
          }}</span>
        </div>
        <SortHeader
          :label="t('tournaments.col.usage')"
          :tip="t('tournaments.col.usageTip')"
          right
          :active="statKey === 'usage'"
          :desc="statDesc"
          @sort="sortStats('usage')"
        />
        <SortHeader
          :label="t('tournaments.col.winRate')"
          :tip="t('tournaments.col.winRateTip')"
          right
          :active="statKey === 'winRate'"
          :desc="statDesc"
          @sort="sortStats('winRate')"
        />
        <div role="columnheader" class="r">{{ t('tournaments.col.record') }}</div>
        <SortHeader
          :label="t('tournaments.col.best')"
          :tip="t('tournaments.col.bestTip')"
          right
          :active="statKey === 'best'"
          :desc="statDesc"
          @sort="sortStats('best')"
        />
      </div>
      <template v-for="(s, i) in shownStats" :key="s.id">
        <div v-if="i === fewFrom" class="few" role="row">
          <div role="cell">{{ t('tournaments.fewMatches', { n: minMatches }) }}</div>
        </div>
        <div class="row" role="row">
          <div role="cell" class="r num muted">{{ rankOf.get(s.id) }}</div>
          <div role="cell" class="mon-cell">
            <!-- The teams with it. -->
            <AppLink :to="to(s)" class="mon">
              <PokemonIcon :id="s.id" /><span class="mon-name"
                ><span
                  ><Marked v-if="marks?.get(s.id)" :p="marks.get(s.id)!.species" /><template v-else>{{
                    monName(s.id).species
                  }}</template></span
                ><span v-if="monName(s.id).forme" class="forme"
                  ><Marked v-if="marks?.get(s.id)?.forme" :p="marks.get(s.id)!.forme!" /><template v-else>{{
                    monName(s.id).forme
                  }}</template></span
                ></span
              >
            </AppLink>
          </div>
          <div role="cell" class="r num meter" :style="{ '--share': s.usage / (topUsage || 1) }">
            {{ percent(s.usage) }}
          </div>
          <div
            role="cell"
            class="r num"
            :class="s.winRate === null ? 'muted' : ['wr', s.winRate >= 0.5 ? 'up' : 'down', { unsure: unsure(s) }]"
            :style="wrStyle(s)"
          >
            {{ s.winRate === null ? '—' : percent(s.winRate) }}
          </div>
          <div role="cell" class="r num record-wl">
            <span :class="{ more: s.wins > s.losses }">{{ s.wins }}</span
            >–<span :class="{ more: s.losses > s.wins }">{{ s.losses }}</span>
          </div>
          <div role="cell" class="r">
            <AppLink v-tip="best(s).tip" :to="best(s).to" class="best num" :class="best(s).medal">{{
              best(s).label
            }}</AppLink>
          </div>
        </div>
      </template>
    </div>
    <!-- On phones, a list rather than columns: what it's sorted by picked over it, and in each row that number at
       its end with its bar under it, the rest a line of small text under them. -->
    <template v-else-if="!loading && phone && found?.length !== 0">
      <div class="stat-sort" role="group" :aria-label="t('tournaments.sortBy')">
        <span class="muted">{{ t('tournaments.sortBy') }}</span>
        <span class="segments">
          <button
            v-for="k in STAT_SORTS"
            :key="k"
            type="button"
            :class="{ on: statKey === k }"
            :aria-pressed="statKey === k"
            @click="sortStats(k)"
          >
            <span class="label" :data-label="t(`tournaments.col.${k}`)">{{ t(`tournaments.col.${k}`) }}</span
            ><span class="arrow" :class="{ shown: statKey === k, up: !statDesc }" aria-hidden="true">▾</span>
          </button>
        </span>
      </div>
      <ol class="stat-list" :aria-label="t('tournaments.pokemonStats')">
        <template v-for="(s, i) in shownStats" :key="s.id">
          <li v-if="i === fewFrom" class="few">{{ t('tournaments.fewMatches', { n: minMatches }) }}</li>
          <li class="stat-item">
            <span class="rank num muted">{{ rankOf.get(s.id) }}</span>
            <AppLink :to="to(s)" class="mon">
              <PokemonIcon :id="s.id" /><span class="mon-name"
                ><span
                  ><Marked v-if="marks?.get(s.id)" :p="marks.get(s.id)!.species" /><template v-else>{{
                    monName(s.id).species
                  }}</template></span
                ><span v-if="monName(s.id).forme" class="forme"
                  ><Marked v-if="marks?.get(s.id)?.forme" :p="marks.get(s.id)!.forme!" /><template v-else>{{
                    monName(s.id).forme
                  }}</template></span
                ></span
              >
            </AppLink>
            <AppLink v-if="statKey === 'best'" :to="best(s).to" class="lead best soft num" :class="best(s).medal">{{
              best(s).label
            }}</AppLink>
            <!-- A win rate with its record beside it, what it's of. -->
            <span v-else-if="statKey === 'winRate'" class="lead num"
              ><span :class="wrHint(s)">{{ s.winRate === null ? '—' : percent(s.winRate) }}</span>
              <span class="record-wl"
                >(<span :class="{ more: s.wins > s.losses }">{{ s.wins }}</span
                >–<span :class="{ more: s.losses > s.wins }">{{ s.losses }}</span
                >)</span
              ></span
            >
            <span v-else class="lead num">{{ percent(s.usage) }}</span>
            <span
              v-if="statKey === 'usage'"
              class="lead-bar meter"
              :style="{ '--share': s.usage / (topUsage || 1) }"
              aria-hidden="true"
            ></span>
            <p class="line muted num">
              <AppLink v-if="statKey === 'best'" :to="best(s).to" class="who">{{ best(s).who }}</AppLink>
              <span v-if="statKey !== 'usage'">{{ t('tournaments.line.usage', { n: percent(s.usage) }) }}</span>
              <span v-if="statKey !== 'winRate'"
                ><template v-if="s.winRate !== null"
                  >{{ wonText[0] }}<span :class="wrHint(s)">{{ percent(s.winRate) }}</span
                  >{{ `${wonText[1]} ` }}</template
                ><span class="record-wl"
                  >(<span :class="{ more: s.wins > s.losses }">{{ s.wins }}</span
                  >–<span :class="{ more: s.losses > s.wins }">{{ s.losses }}</span
                  >)</span
                ></span
              >
              <span v-if="statKey !== 'best'"
                >{{ bestText[0]
                }}<AppLink v-tip="best(s).tip" :to="best(s).to" class="best soft num" :class="best(s).medal">{{
                  best(s).label
                }}</AppLink
                >{{ bestText[1] }}</span
              >
            </p>
          </li>
        </template>
      </ol>
    </template>
    <button
      v-if="stats.length > TOP && !found"
      type="button"
      class="more-toggle"
      :aria-pressed="allStats"
      @click="allStats = !allStats"
    >
      <component :is="allStats ? ChevronUp : ChevronDown" :size="14" aria-hidden="true" />{{
        allStats ? t('tournaments.showTop', { n: TOP }) : t('tournaments.showAllMons', { n: stats.length })
      }}
    </button>
  </div>
</template>

<style scoped>
/* The Pokémon: the day they're of, then their table as the rankings' (rank, Pokémon, usage, win rate, record, the way
   to its meta page), the top ones and a toggle for the rest. */
/* The day, and beside it the button to how many the chart shows. */
.stats-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 8px;
}
.chart-n {
  display: flex;
  align-items: center;
  gap: 8px;
}
.chart-n input {
  width: 10rem;
}
/* As wide as its longest, so the slider doesn't shift as the number changes. */
.chart-n-value {
  min-width: 6ch;
  font-variant-numeric: tabular-nums;
}
.chart-n .chart-n-box {
  width: 4em;
  font: inherit;
}
/* Its label on a row of its own, the slider and the number under it: a grid, as a wrapping flex row's width is still
   that of everything on one line, so the drop-down came out wider than what it shows. */
.chart-options .chart-n {
  display: grid;
  grid-template-columns: minmax(0, auto) auto;
  gap: 2px 8px;
}
.chart-n > .muted {
  grid-column: 1 / -1;
}
/* Its drop-down opening rightward, from the button beside the day's choice. */
.chart-options :deep(.pop) {
  right: auto;
  left: 0;
  transform-origin: top left;
}
/* Where the row doesn't fit, two: the choice's label with the button at the row's end, then the choice (the event's
   day choice laid out so by `TournamentView`); the drop-down opening leftward from the button, kept on the screen. */
@media (max-width: 720px) {
  .stats-controls {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: 6px 8px;
  }
  .chart-options {
    grid-row: 1;
    grid-column: 2;
  }
  .chart-options :deep(.pop) {
    right: 0;
    left: auto;
    transform-origin: top right;
    max-width: calc(100vw - 32px);
  }
  .chart-n input[type='range'] {
    width: 100%;
    min-width: 6rem;
  }
}
.about {
  margin: 2px 0 8px;
}
/* Its rows laid out from the start, not when they come into view as dex tables' are: a few dozen at most, and laid out
   as the page scrolls into them, the page's length changed under the scroll, making it jump. */
.dex-table.stats .row {
  content-visibility: visible;
}
/* Its columns in rem, not em: the header row's text is smaller than the rows', and em widths would shrink with it,
   leaving the header out of line with the numbers under it. */
.dex-table.stats {
  --cols: 2.5rem minmax(0, 1fr) 5rem 5.5rem 6rem 3.75rem;
}
/* On phones, what the list is sorted by, its options joined in one outlined strip as `SegmentedControl`'s, tapped again
   to reverse it. Each option takes the same room picked or not,
   as `SortHeader` does, so picking one doesn't resize the strip: its label as wide as in bold, and room for the
   arrow. */
.stat-sort {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0 0 4px;
  font-size: 0.875em;
}
/* The table's search, under a rule setting the table apart from the chart. */
.stats-search {
  margin-top: 8px;
  padding-top: 14px;
  border-top: 1px solid var(--border);
}
.stats-search :deep(.search-box) {
  margin-bottom: 8px;
}
.stat-sort .segments {
  display: flex;
  border: 2px solid var(--ink);
  box-shadow: var(--hard-sm);
}
.stat-sort button {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 1px 10px;
  font: inherit;
  color: inherit;
  background: var(--panel-alt);
  border: none;
  cursor: pointer;
}
.stat-sort button + button {
  border-left: 2px solid var(--ink);
}
.stat-sort button.on {
  background: var(--sel);
}
.stat-sort .arrow {
  font-size: 0.8em;
  font-weight: normal;
}
.stat-sort .arrow:not(.shown) {
  visibility: hidden;
}
/* A bold copy of the label, out of sight, keeps it as wide as when it's bold. */
.stat-sort .label {
  display: inline-flex;
  flex-direction: column;
}
.stat-sort .label::after {
  content: attr(data-label);
  height: 0;
  overflow: hidden;
  visibility: hidden;
  font-weight: bold;
}
.stat-sort .arrow.up {
  transform: scaleY(-1);
}
/* Each row its rank, its Pokémon, and the number it's sorted by at its end, usage's bar under that number (a win rate
   in the good or bad color instead), the rest a line of small text under them, every row the same height: the forme on the name's line, plain. */
.stat-list {
  margin: 0;
  padding: 0;
  list-style: none;
}
.stat-item {
  display: grid;
  grid-template-columns: 1.75rem minmax(0, 1fr) auto;
  grid-template-areas: 'rank mon lead' 'rank mon bar' '. line line';
  align-items: center;
  column-gap: 8px;
  padding: 8px 4px 6px;
  border-bottom: 1px solid var(--border);
}
.stat-item .rank {
  grid-area: rank;
  align-self: start;
  padding-top: 2px;
  font-size: 0.9em;
}
.stat-item .mon {
  grid-area: mon;
}
.stat-item .mon-name {
  flex-wrap: nowrap;
}
.stat-item .forme {
  padding: 0;
  border: none;
}
.stat-item .lead {
  grid-area: lead;
  font-weight: bold;
}
.stat-item .lead-bar {
  grid-area: bar;
  align-self: start;
  height: 8px;
  --inset: 0px;
}
.stat-item .line {
  grid-area: line;
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.4em;
  margin: 2px 0 0;
  font-size: 0.85em;
}
.stat-item .line > * + *::before {
  content: '·';
  margin-right: 0.4em;
}
.stat-item .who {
  color: inherit;
}
/* A win rate's hint, subtle: the text's color tinted toward the good or the bad. */
.wr-up {
  color: color-mix(in srgb, var(--good) 45%, var(--text));
}
.wr-down {
  color: color-mix(in srgb, var(--bad) 45%, var(--text));
}
/* Its record beside it as the lead, at the line's size and weight. */
.stat-item .lead .record-wl {
  font-size: 0.8em;
  font-weight: normal;
}
/* The line over those with too few matches to sort by their win rate. */
.few {
  padding: 10px 8px 4px;
  border-top: 1px dashed var(--border);
  color: var(--muted);
  font-size: 0.85em;
}
.mon-cell {
  overflow: hidden;
}
.mon {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  margin: -3px 0;
  color: inherit;
  font-weight: bold;
}
/* Its name cut short where its room ends (never into the numbers); its forme a small tag after it, under it when it
   doesn't fit, as the rankings show it. */
.mon-name {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  min-width: 0;
}
.mon-name > :first-child {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.forme {
  padding: 0 5px;
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
  white-space: nowrap;
  border: 1px solid var(--border);
  border-radius: 3px;
}
.more-toggle {
  display: inline-flex;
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
  cursor: pointer;
}
.more-toggle:hover {
  color: var(--text);
  background: var(--hover);
}
/* A header with a tooltip: underlined dotted, as `SortHeader`'s are. */
.tipped {
  text-decoration: underline dotted;
  text-underline-offset: 2px;
}
/* Usage as the rankings show it: a bar along the bottom of the cell, from the left, on a faint track the cell's width,
   against the most used Pokémon's (`--share`, 0 to 1), so the top of the event reads at a glance. */
.meter {
  --inset: 6px;
  position: relative;
}
.meter::before,
.meter::after {
  content: '';
  position: absolute;
  left: var(--inset);
}
.meter::before {
  right: var(--inset);
  bottom: 4px;
  height: 1px;
  background: var(--border);
}
.meter::after {
  bottom: 3px;
  width: calc((100% - 2 * var(--inset)) * var(--share, 0));
  height: 3px;
  background: var(--accent);
}
/* Win rate: a bar from the middle of a faint track (even, marked), rightwards in the good color above it, leftwards
   in the bad below, as far as it's from even (`--dev`, 0 to 1, the half filled `WR_RANGE` from even), as solid as the
   matches behind it make it (`--strength`, 0 to 1); one under the day's minimum, its number faint too. */
.wr {
  --inset: 6px;
  position: relative;
}
.wr::before,
.wr::after {
  content: '';
  position: absolute;
}
.wr::before {
  right: var(--inset);
  bottom: 1px;
  left: var(--inset);
  height: 8px;
  background:
    linear-gradient(var(--muted), var(--muted)) 50% 0 / 1px 100% no-repeat,
    linear-gradient(var(--border), var(--border)) 0 calc(100% - 3px) / 100% 1px no-repeat;
}
.wr::after {
  bottom: 3px;
  width: calc((100% - 2 * var(--inset)) / 2 * var(--dev, 0));
  height: 3px;
  opacity: calc(0.25 + 0.75 * var(--strength, 1));
}
.wr.up::after {
  left: 50%;
  background: var(--good);
}
.wr.down::after {
  right: 50%;
  background: var(--bad);
}
.wr.unsure {
  color: var(--muted);
}
/* A record, muted, the larger of its wins and losses in the text's color. */
.record-wl {
  color: var(--muted);
}
.record-wl .more {
  color: var(--text);
}
/* Its best placing, the way to that player's page: a medal in the top 8, else plain. */
.best {
  color: inherit;
  font-size: 0.9em;
}
.about {
  margin: 2px 0 8px;
}
</style>
