<script setup lang="ts">
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import { watchDebounced } from '@vueuse/core'
import { move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { percent, type MetaData } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { splitForme } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { TournamentBuilds } from '@/lib/commonSet'
import { battlerOf, damaging, hpShown, koKind, type Battlefield, type Fighter, type Hit } from '@/lib/damage'
import { dangerOf, leanOf, matchupSteps, shareOf, within, type Matchup } from '@/lib/metaMatchups'
import { runSliced } from '@/lib/slices'
import { chancePct, wholePct } from '@/components/calcKo'
import FolderTabs from '@/components/FolderTabs.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SortHeader from '@/components/SortHeader.vue'
import TypeIcon from '@/components/TypeIcon'

// Your Pokémon against the meta, the calculator's Meta tab: the most used Pokémon of the data shown, each at its most
// common set (`metaFoes`), on the calculator's field, theirs as they come in (the weather or terrain their ability sets
// over it). Two views: the matchups, a row each (your hardest hit on it, its hardest on yours, who moves first, and who
// wins trading them one on one, as a threat meter: `src/lib/metaMatchups.ts`), sorted by usage, by threat, by target or
// by danger (threat times usage), each by its column's heading; or your moves, a column each headed by how much of the meta, by usage, it knocks out
// in one hit and in two. Over them, how yours does against the whole of it. A row taps into the damage tab as the
// opponent. Its first 15 until unfolded.
const props = defineProps<{
  yours: Fighter
  field: Battlefield
  data: MetaData | null
  /** The tournaments' whole sets, the foes' most common ones. */
  builds: TournamentBuilds | null
}>()
const emit = defineEmits<{ pick: [f: Fighter] }>()

type View = 'matchups' | 'moves'
type Sort = 'usage' | 'threat' | 'target' | 'danger'
const TOPS = ['25', '50', '100'] as const
const VIEW_KEY = 'sproutvgc.calc.metaMode'
const TOP_KEY = 'sproutvgc.calc.metaTop'
const SORT_KEY = 'sproutvgc.calc.metaSort'
const view = shallowRef<View>('matchups')
const top = shallowRef<(typeof TOPS)[number]>('50')
const sort = shallowRef<Sort>('usage')
try {
  const v = localStorage.getItem(VIEW_KEY)
  if (v === 'matchups' || v === 'moves') view.value = v
  const n = localStorage.getItem(TOP_KEY)
  if ((TOPS as readonly (string | null)[]).includes(n)) top.value = n as (typeof TOPS)[number]
  const s = localStorage.getItem(SORT_KEY)
  if (s === 'usage' || s === 'threat' || s === 'target' || s === 'danger') sort.value = s
} catch {
  // Storage unavailable: as it is.
}
watch([view, top, sort], ([v, n, s]) => {
  try {
    localStorage.setItem(VIEW_KEY, v)
    localStorage.setItem(TOP_KEY, n)
    localStorage.setItem(SORT_KEY, s)
  } catch {
    // Storage unavailable: for this visit.
  }
})
const views = computed(() => [
  { value: 'matchups' as const, label: t('calc.meta.matchups') },
  { value: 'moves' as const, label: t('calc.meta.byMove') },
])
const tops = computed(() => TOPS.map((n) => ({ value: n, label: n })))
const yourId = computed(() => battlerOf(props.yours))
const yourMoves = computed(() => props.yours.member.moves.filter(damaging))

// Worked out a slice at a time once the inputs settle (a slider dragged doesn't start it over at every step), a run
// gone stale dropped; the rows shown meanwhile those before, faded.
const rows = shallowRef<Matchup[] | null>(null)
const working = shallowRef(false)
let stop: (() => void) | null = null
function start() {
  stop?.()
  stop = null
  if (!yourId.value || !props.data) {
    rows.value = null
    working.value = false
    return
  }
  const n = Number(top.value)
  working.value = true
  stop = runSliced(
    matchupSteps(props.yours, props.data, n, props.field, props.builds),
    n,
    () => {},
    (r) => {
      rows.value = r
      working.value = false
      stop = null
    },
  )
}
watch(yourId, () => (rows.value = null))
watch(() => [top.value, props.data, props.builds] as const, start, { immediate: true })
watchDebounced(() => [props.yours, props.field] as const, start, { debounce: 150 })
onUnmounted(() => stop?.())

const sorted = computed(() => {
  const r = rows.value ?? []
  const by: Record<Sort, (a: Matchup, b: Matchup) => number> = {
    usage: (a, b) => b.usage - a.usage,
    threat: (a, b) => b.threat - a.threat || b.lead - a.lead || b.usage - a.usage,
    target: (a, b) => a.threat - b.threat || a.lead - b.lead || b.usage - a.usage,
    danger: (a, b) => dangerOf(b) - dangerOf(a) || b.lead - a.lead || b.usage - a.usage,
  }
  return [...r].sort(by[sort.value])
})

// How yours does against the whole of it, by usage.
const summary = computed(() => {
  const r = rows.value ?? []
  return {
    wins: shareOf(r, (m) => (lean(m) === 'target' ? 1 : 0)),
    loses: shareOf(r, (m) => (lean(m) === 'threat' ? 1 : 0)),
    yourOne: shareOf(r, (m) => within(m.mine, 1)),
    yourTwo: shareOf(r, (m) => within(m.mine, 2)),
    theirOne: shareOf(r, (m) => within(m.theirs, 1)),
    theirTwo: shareOf(r, (m) => within(m.theirs, 2)),
  }
})
const moveSummaries = computed(() =>
  yourMoves.value.map((mv, j) => ({
    mv,
    one: shareOf(rows.value ?? [], (m) => within(m.hits[j], 1)),
    two: shareOf(rows.value ?? [], (m) => within(m.hits[j], 2)),
  })),
)

/** A verdict in a few characters: "OHKO", "62% 2HKO", "4HKO"; nothing past 4 hits. */
function short(h: Hit | null | undefined): string {
  if (!h || h.none) return t('calc.noEffect')
  if (!h.koHits || h.koHits > 4) return ''
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  return h.koChance >= 1 ? n : `${chancePct(h.koChance)} ${n}`
}
const range = (h: Hit | null | undefined) => (h && !h.none ? `${wholePct(h.minPct)}–${wholePct(h.maxPct)}%` : '')
const pct = (x: number) => `${Math.round(x * 100)}%`

/** The meter in words, and its side to color it by. */
const VERDICTS = {
  target: 'calc.meta.wins',
  targetLikely: 'calc.meta.winsLikely',
  even: 'calc.meta.even',
  threatLikely: 'calc.meta.losesLikely',
  threat: 'calc.meta.loses',
} as const
const verdict = (m: Matchup) => t(VERDICTS[leanOf(m.threat)])
/** The likelier one's chance, where it's neither certain nor even. */
const odds = (m: Matchup) => (leanOf(m.threat).endsWith('Likely') ? chancePct(Math.max(m.threat, 1 - m.threat)) : '')
const lean = (m: Matchup) => {
  const l = leanOf(m.threat)
  return l === 'even' ? l : l.startsWith('threat') ? 'threat' : 'target'
}
/** The meter's bar, from its middle: toward the right a threat, toward the left a target, as long as the winner has HP
 * left. */
const meterStyle = (m: Matchup) => {
  const w = Math.abs(m.lead) * 50
  return m.lead >= 0 ? { left: '50%', width: `${w}%` } : { left: `${50 - w}%`, width: `${w}%` }
}
/** Why, its tooltip: the hits each needs to knock the other out (and the chance, when it isn't sure), and who moves
 * first. */
function hitsText(h: Hit | null | undefined): string {
  if (!h || h.none || !h.koHits) return t('calc.meta.why.noKo')
  const n = t(h.koHits === 1 ? 'calc.meta.why.hit' : 'calc.meta.why.hits', { n: h.koHits })
  return h.koChance >= 1 ? n : `${n} (${chancePct(h.koChance)})`
}
const FIRST = { a: 'calc.meta.why.youFirst', b: 'calc.meta.why.itFirst', tie: 'calc.meta.why.tie' } as const
function why(m: Matchup): string {
  const parts = [
    t('calc.meta.why.you', { hits: hitsText(m.mine) }),
    t('calc.meta.why.it', { hits: hitsText(m.theirs) }),
  ]
  if (m.duel) parts.push(t(FIRST[m.duel.first]))
  // Next to none left: it falls with the other (to Rough Skin, to its own recoil).
  const left = Math.abs(m.lead) * 100
  if (lean(m) !== 'even')
    parts.push(left < 0.5 ? t('calc.meta.why.both') : t('calc.meta.why.left', { hp: hpShown(left) }))
  return parts.join(' · ')
}

const TOP = 15
const all = shallowRef(false)
/** Its name, its forme apart, a chip under the species ("Charizard", "Mega-Y"), so the column stays narrow. */
const split = (id: PokemonId) => splitForme(id, refName(pokemon(id)))
const moveName = (id: MoveId) => refName(move(id))
</script>

<template>
  <section class="panel banded grey meta soft-badges" :class="{ working: working && rows }">
    <!-- Its title, and how much of the meta it's against at the row's end. -->
    <div class="band meta-head">
      <h2 class="meta-title">{{ t('calc.meta.title') }}</h2>
      <SegmentedControl v-model="top" class="soft tops" :label="t('calc.meta.top')" :options="tops" />
    </div>
    <p v-if="!yourId" class="muted intro">{{ t('calc.meta.pickYours') }}</p>
    <div v-if="yourId && rows" class="loads-in-stagger">
      <!-- How yours does against the whole of it, by usage: one on one, its hits, theirs. -->
      <div class="summary">
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.duel') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.wins) }}</span> {{ t('calc.meta.win') }}
            <span class="minor">{{ t('calc.meta.lose', { share: pct(summary.loses) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="good" :style="{ width: pct(summary.wins) }"></span><span class="rest"></span
            ><span class="bad" :style="{ width: pct(summary.loses) }"></span
          ></span>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.yours') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.yourOne) }}</span> OHKO
            <span class="minor">{{ t('calc.meta.within2', { share: pct(summary.yourTwo) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="good" :style="{ width: pct(summary.yourOne) }"></span
            ><span class="good-light" :style="{ width: pct(Math.max(0, summary.yourTwo - summary.yourOne)) }"></span
          ></span>
        </div>
        <div class="stat">
          <span class="stat-label">{{ t('calc.meta.summary.theirs') }}</span>
          <span class="stat-nums"
            ><span class="big">{{ pct(summary.theirOne) }}</span> OHKO
            <span class="minor">{{ t('calc.meta.within2', { share: pct(summary.theirTwo) }) }}</span></span
          >
          <span class="share-bar" aria-hidden="true"
            ><span class="bad" :style="{ width: pct(summary.theirOne) }"></span
            ><span class="bad-light" :style="{ width: pct(Math.max(0, summary.theirTwo - summary.theirOne)) }"></span
          ></span>
        </div>
      </div>

      <!-- Which table: joined cells, a choice in the panel. -->
      <FolderTabs v-model="view" class="view-tabs" :label="t('calc.meta.show')" :options="views" />

      <!-- The matchups, a row each, sorted by their columns' headings: the threat's both ways, threats or targets first.
           On phones two lines a row, the hits under. -->
      <template v-if="view === 'matchups'">
        <div class="matchups" role="table" :aria-label="t('calc.meta.matchups')">
          <div role="row" class="tr head">
            <SortHeader
              class="who-col"
              :label="t('calc.meta.sort.usage')"
              :active="sort === 'usage'"
              desc
              @sort="sort = 'usage'"
            />
            <div role="none" class="meter-col">
              <SortHeader
                :label="t('calc.meta.threat')"
                :tip="t('calc.meta.threatTip')"
                :active="sort === 'threat' || sort === 'target'"
                :desc="sort !== 'target'"
                @sort="sort = sort === 'threat' ? 'target' : 'threat'"
              />
              <SortHeader
                :label="t('calc.meta.sort.danger')"
                :tip="t('calc.meta.sortTip')"
                :active="sort === 'danger'"
                desc
                @sort="sort = 'danger'"
              />
            </div>
            <div role="columnheader" class="mine">{{ t('calc.meta.yourHit') }}</div>
            <div role="columnheader" class="theirs">{{ t('calc.meta.theirHit') }}</div>
          </div>
          <div v-for="m in sorted.slice(0, all ? undefined : TOP)" :key="m.id" role="row" class="tr">
            <div role="rowheader" class="who-col">
              <button type="button" class="who" @click="emit('pick', m.set)">
                <PokemonIcon :id="m.id" />
                <span class="who-text">
                  <span class="who-name">{{ split(m.id).species }}</span>
                  <span v-if="split(m.id).forme" class="forme">{{ split(m.id).forme }}</span>
                  <span class="usage">{{ percent(m.usage) }}</span>
                </span>
              </button>
            </div>
            <div v-tip="why(m)" role="cell" aria-colspan="2" class="meter-col" :class="lean(m)">
              <span class="meter" aria-hidden="true"><span class="meter-fill" :style="meterStyle(m)"></span></span>
              <span class="meter-text">{{ verdict(m) }} {{ odds(m) }}</span>
            </div>
            <div role="cell" class="cell mine" :class="koKind(m.mine)">
              <template v-if="m.mine">
                <span class="cell-move"><TypeIcon :type="MOVES[m.mine.move].type" />{{ moveName(m.mine.move) }}</span>
                <span class="cell-result">
                  <span v-if="short(m.mine)" class="ko">{{ short(m.mine) }}</span>
                  <span class="cell-range">{{ range(m.mine) }}</span>
                </span>
              </template>
              <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
            </div>
            <div role="cell" class="cell theirs" :class="koKind(m.theirs)">
              <template v-if="m.theirs">
                <span class="cell-move"
                  ><TypeIcon :type="MOVES[m.theirs.move].type" />{{ moveName(m.theirs.move) }}</span
                >
                <span class="cell-result">
                  <span v-if="short(m.theirs)" class="ko">{{ short(m.theirs) }}</span>
                  <span class="cell-range">{{ range(m.theirs) }}</span>
                </span>
              </template>
              <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
            </div>
          </div>
        </div>
        <MoreToggle v-if="sorted.length > TOP" v-model:all="all" :n="sorted.length" :top="TOP" />
      </template>

      <!-- Your moves: a column each, headed by how much of the meta it knocks out. -->
      <template v-else>
        <p v-if="!yourMoves.length" class="muted">{{ t('calc.meta.noMoves') }}</p>
        <template v-else>
          <table class="by-move">
            <thead>
              <tr>
                <th class="who-col" scope="col">{{ t('calc.meta.sort.usage') }}</th>
                <th v-for="s in moveSummaries" :key="s.mv" scope="col" class="move-col">
                  <span class="move-head"><TypeIcon :type="MOVES[s.mv].type" />{{ moveName(s.mv) }}</span>
                  <span class="ko-share">
                    <span class="share-bar" aria-hidden="true"
                      ><span class="good" :style="{ width: pct(s.one) }"></span
                      ><span class="good-light" :style="{ width: pct(Math.max(0, s.two - s.one)) }"></span
                    ></span>
                    <span class="share-text">{{
                      t('calc.meta.koShare', { one: percent(s.one), two: percent(s.two) })
                    }}</span>
                  </span>
                </th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in (rows ?? []).slice(0, all ? undefined : TOP)" :key="m.id">
                <th scope="row" class="who-col">
                  <button type="button" class="who" @click="emit('pick', m.set)">
                    <PokemonIcon :id="m.id" />
                    <span class="who-text">
                      <span class="who-name">{{ split(m.id).species }}</span>
                      <span v-if="split(m.id).forme" class="forme">{{ split(m.id).forme }}</span>
                      <span class="usage">{{ percent(m.usage) }}</span>
                    </span>
                  </button>
                </th>
                <td v-for="(h, j) in m.hits" :key="j" class="cell" :class="koKind(h)">
                  <span v-if="short(h)" class="ko">{{ short(h) }}</span>
                  <span class="cell-range">{{ range(h) }}</span>
                </td>
              </tr>
            </tbody>
          </table>
          <MoreToggle v-if="rows.length > TOP" v-model:all="all" :n="rows.length" :top="TOP" />
        </template>
      </template>
    </div>
    <p v-else-if="yourId && working" class="muted loads-in">{{ t('calc.meta.working') }}</p>
  </section>
</template>

<style scoped>
.meta {
  /* The summary's bars toned down: blended into the panel. */
  --good-fill: color-mix(in srgb, var(--good) 65%, var(--panel));
  --bad-fill: color-mix(in srgb, var(--bad) 65%, var(--panel));
  /* The type badges at their small size on phones too, as the threats' list has them. */
  --icon-scale: 1;
  margin: 0;
  min-width: 0;
  transition: opacity 0.15s;
}
.meta.working {
  opacity: 0.5;
}
/* Its band: its title, and how much of the meta at its end; under it where they don't fit. */
.meta-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px 16px;
}
.meta-title {
  margin: 0;
  font-size: 1.05em;
}
/* One of several, always one: joined cells, a hairline between, the one shown gold. */
.tops :deep(.segments) {
  gap: 1px;
  background: var(--line);
  border: 1px solid var(--ink);
}
.tops :deep(.segments label) {
  padding: 3px 11px;
  background: var(--panel);
  border: 0;
}
.tops :deep(.segments label:hover) {
  background: var(--hover);
}
.tops :deep(.segments label.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.tops :deep(.segments label:has(:focus-visible)) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.meta .view-tabs {
  gap: 1px;
  width: fit-content;
  margin-bottom: 10px;
  padding: 0;
  background: var(--line);
}
.meta .view-tabs :deep(.tab) {
  margin: 0;
  padding: 5px 16px;
  color: var(--muted);
  background: var(--cell);
  border: 0;
}
.meta .view-tabs :deep(.tab:hover) {
  color: var(--text);
  background: var(--hover);
}
.meta .view-tabs :deep(.tab.on) {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.intro {
  margin: 0;
  font-size: 0.85em;
}
/* How yours does against the whole of it: three parts side by side, a hairline between. */
.summary {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  margin-bottom: 16px;
}
.stat {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
  padding-inline: 12px;
}
.stat:first-child {
  padding-left: 0;
}
.stat:last-child {
  padding-right: 0;
}
.stat + .stat {
  border-left: 1px solid var(--line);
}
.stat-label {
  font-size: 0.85em;
  color: var(--muted);
}
/* Its headline number large, what it is after it, the other number smaller and muted. */
.stat-nums {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  font-size: 0.85em;
}
.big {
  font-size: 1.65em;
  font-weight: bold;
  line-height: 1.1;
  font-variant-numeric: tabular-nums;
}
.minor {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
/* How much of the meta: in one hit, solid; in two, lighter; the rest empty (one on one, its middle undecided). */
.share-bar {
  display: flex;
  height: 8px;
  margin-top: auto;
  background: var(--groove);
}
.share-bar .rest {
  flex: 1;
}
.share-bar .good {
  background: var(--good-fill);
}
.share-bar .good-light {
  background: color-mix(in srgb, var(--good) 35%, var(--groove));
}
.share-bar .bad {
  background: var(--bad-fill);
}
.share-bar .bad-light {
  background: color-mix(in srgb, var(--bad) 35%, var(--groove));
}
/* A matchup a row, a hairline between them. */
.tr {
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) 124px repeat(2, minmax(0, 1fr));
  grid-template-areas: 'who meter mine theirs';
  align-items: center;
  column-gap: 12px;
  padding: 6px 4px;
}
.tr + .tr {
  border-top: 1px solid var(--line);
}
.tr > .who-col {
  grid-area: who;
}
.tr > .meter-col {
  grid-area: meter;
}
.tr > .mine {
  grid-area: mine;
}
.tr > .theirs {
  grid-area: theirs;
}
/* Its headings, those that sort it buttons, the one sorted by bold. */
.head {
  padding-block: 0;
  font-size: 0.85em;
  color: var(--muted);
}
.head .meter-col {
  display: flex;
  justify-content: space-between;
}
.head :deep(.sort) {
  min-height: 32px;
  padding: 0;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.head :deep(.sort:hover) {
  color: var(--text);
}
.head :deep(.sort.active) {
  font-weight: bold;
  color: var(--text);
}
.head :deep(.sort:focus-visible),
.who:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
@media (hover: hover) {
  .tr:not(.head):hover,
  .by-move tbody tr:hover {
    background: var(--hover);
  }
}
.who {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 34px;
  padding: 0;
  font: inherit;
  color: var(--link);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
.who:hover .who-name {
  text-decoration: underline;
}
/* Its name, its forme and its usage, on as many lines as they take. */
.who-text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 1px 6px;
  min-width: 0;
  line-height: 1.25;
}
.who-name {
  min-width: 0;
  font-weight: bold;
  overflow-wrap: anywhere;
}
.forme,
.usage {
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
}
.usage {
  flex: 0 0 100%;
  font-variant-numeric: tabular-nums;
}
/* A hit: its move, then its knockout and what it deals. */
.cell {
  min-width: 0;
  font-variant-numeric: tabular-nums;
}
.cell-move {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.92em;
  line-height: 1.25;
}
.cell-result {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 6px;
  margin-top: 3px;
}
.cell-range {
  font-size: 0.85em;
  white-space: nowrap;
}
/* The knockout, as the moves' own: filled at one hit, a wash of its color at two, quiet past that. */
.ko {
  padding: 0 6px;
  font-size: 0.85em;
  line-height: 20px;
  color: var(--muted);
  white-space: nowrap;
}
.more .ko {
  background: var(--cell);
}
.two .ko {
  font-weight: bold;
  color: var(--good);
  background: color-mix(in srgb, var(--good) 18%, var(--cell));
}
.theirs.two .ko {
  color: var(--bad);
  background: color-mix(in srgb, var(--bad) 18%, var(--cell));
}
.ohko .ko {
  font-weight: bold;
  color: #ffffff;
  background: #23803a;
}
.theirs.ohko .ko {
  background: var(--opponent);
}
.none .ko {
  padding: 0;
}
/* The threat meter: a bar from its middle, toward the right a threat, toward the left a target. */
.meter {
  position: relative;
  display: block;
  height: 8px;
  background: var(--groove);
}
.meter::after {
  content: '';
  position: absolute;
  inset-block: -2px;
  left: 50%;
  width: 2px;
  margin-left: -1px;
  background: var(--text);
}
.meter-fill {
  position: absolute;
  inset-block: 0;
  background: var(--muted);
}
.threat .meter-fill {
  background: var(--bad);
}
.target .meter-fill {
  background: var(--good);
}
.meter-text {
  display: block;
  margin-top: 4px;
  font-size: 0.85em;
}
.threat .meter-text {
  font-weight: bold;
  color: var(--bad);
}
.target .meter-text {
  font-weight: bold;
  color: var(--good);
}
/* Your moves: a column each, as wide as one another, headed by how much of the meta it knocks out. */
.by-move {
  width: 100%;
  table-layout: fixed;
  border-collapse: collapse;
}
.by-move :is(th, td) {
  padding: 6px 4px;
  text-align: left;
  vertical-align: middle;
}
.by-move tr {
  border-bottom: 1px solid var(--line);
}
.by-move tbody tr:last-child {
  border-bottom: 0;
}
.by-move thead th {
  font-weight: normal;
  vertical-align: bottom;
}
.by-move .who-col {
  width: 27%;
}
.by-move thead .who-col {
  font-size: 0.85em;
  color: var(--muted);
}
.move-head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 0.92em;
  font-weight: bold;
  line-height: 1.2;
  overflow-wrap: anywhere;
}
.ko-share {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin-top: 5px;
  font-size: 0.85em;
}
.share-text {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.by-move .cell > .cell-range {
  display: block;
  margin-top: 2px;
}
.meta .more-toggle {
  min-height: 30px;
  margin-top: 10px;
  padding: 0 12px 0 8px;
  color: var(--text);
  background: var(--cell);
}
.meta .more-toggle:hover {
  background: var(--hover);
}
.meta .more-toggle:active {
  color: var(--sel-text);
  background: var(--sel);
  box-shadow: var(--sunk);
}
/* Phones: a matchup on two lines, its name and threat over the two hits; nothing scrolls sideways. */
@media (max-width: 720px) {
  .tr {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas: 'who meter' 'mine theirs';
    gap: 6px 12px;
    padding-block: 9px;
  }
  .tr.head {
    row-gap: 0;
    padding-block: 0 6px;
  }
  .stat {
    padding-inline: 8px;
  }
  .meta .view-tabs {
    width: auto;
  }
  .tops :deep(.segments label) {
    padding-block: 5px;
  }
  .meta .more-toggle {
    min-height: 34px;
  }
  /* Each Pokémon its icon over its name, each move's badge over its own. */
  .by-move :is(th, td) {
    padding-inline: 2px;
  }
  .by-move .who-col {
    width: 24%;
  }
  .by-move .who {
    flex-direction: column;
    align-items: flex-start;
    gap: 0;
  }
  .by-move .who-text {
    font-size: 0.8em;
  }
  .by-move .move-head {
    flex-direction: column;
    align-items: flex-start;
    font-size: 0.8em;
  }
  .by-move :is(.ko, .ko-share, .cell-range) {
    font-size: 0.72em;
  }
  .by-move .ko {
    display: inline-block;
    padding-inline: 3px;
  }
}
</style>
