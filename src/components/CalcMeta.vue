<script setup lang="ts">
import { computed, onUnmounted, shallowRef, watch } from 'vue'
import { createReusableTemplate, watchDebounced } from '@vueuse/core'
import { ChevronDown } from '@lucide/vue'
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
import { chancePct, koShort, wholePct } from '@/components/calcKo'
import FolderTabs from '@/components/FolderTabs.vue'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SegmentedControl from '@/components/SegmentedControl.vue'
import SortHeader from '@/components/SortHeader.vue'
import TypeIcon from '@/components/TypeIcon'

// Your Pokémon against the meta, the calculator's Meta tab: the most used Pokémon of the data shown, each at its most
// common set (`metaFoes`), on the calculator's field, theirs as they come in (the weather or terrain their ability sets
// over it). Two views: the matchups, a line each (who wins trading their hardest hits one on one, the row's one strong
// color; what each side's knocks out in; who moves first: `src/lib/metaMatchups.ts`), sorted by usage, by threat, by
// target or by danger (threat times usage), each by its column's heading; or your moves, a column each headed by how
// much of the meta, by usage, it knocks out in one hit and in two. A row unfolds to the rest: its moves, what they deal,
// the HP the winner has left, its usage, and the way to it as the opponent on the damage tab. Over them, how yours does
// against the whole of it. Its first 15 until unfolded.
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

/** A knockout in a few characters ("62% 2HKO", "7HKO"), the row unfolding to it in full. */
function short(h: Hit | null | undefined): string {
  if (!h || h.none) return t('calc.noEffect')
  if (!h.koHits) return koShort(h)
  const n = h.koHits === 1 ? 'OHKO' : `${h.koHits}HKO`
  return !h.koChance || h.koChance >= 1 ? n : `${chancePct(h.koChance)} ${n}`
}
const range = (h: Hit | null | undefined) => (h && !h.none ? `${wholePct(h.minPct)}–${wholePct(h.maxPct)}%` : '')
const pct = (x: number) => `${Math.round(x * 100)}%`

/** Who wins, in a word, with the likelier one's chance where it's neither certain nor even. */
function verdict(m: Matchup): string {
  const l = leanOf(m.threat)
  if (l === 'even') return t('calc.meta.even')
  if (l === 'target') return t('calc.meta.wins')
  if (l === 'threat') return t('calc.meta.loses')
  const chance = chancePct(Math.max(m.threat, 1 - m.threat))
  return t(l === 'targetLikely' ? 'calc.meta.winChance' : 'calc.meta.lossChance', { chance })
}
const likely = (m: Matchup) => leanOf(m.threat).endsWith('Likely')
const lean = (m: Matchup) => {
  const l = leanOf(m.threat)
  return l === 'even' ? l : l.startsWith('threat') ? 'threat' : 'target'
}
const FIRST = { a: 'calc.meta.first.a', b: 'calc.meta.first.b', tie: 'calc.meta.first.tie' } as const
/** Its usage, who moves first and how it ends, for its row unfolded. */
function facts(m: Matchup): string[] {
  const list = [t('calc.meta.usageOn', { usage: percent(m.usage) })]
  if (m.duel) list.push(t(FIRST[m.duel.first]))
  // Next to none left: it falls with the other (to Rough Skin, to its own recoil).
  const left = Math.abs(m.lead) * 100
  if (lean(m) !== 'even') list.push(left < 0.5 ? t('calc.meta.both') : t('calc.meta.left', { hp: hpShown(left) }))
  return list
}

// Which rows are unfolded, the same in both views.
const unfolded = shallowRef<ReadonlySet<PokemonId>>(new Set())
function flip(id: PokemonId) {
  const next = new Set(unfolded.value)
  if (!next.delete(id)) next.add(id)
  unfolded.value = next
}
const [DefineWho, Who] = createReusableTemplate<{ m: Matchup }>()
const [DefineFirst, First] = createReusableTemplate<{ m: Matchup; side: 'a' | 'b' }>()
const [DefineRest, Rest] = createReusableTemplate<{ m: Matchup; yours: (Hit | null)[]; theirs: Hit | null }>()

const TOP = 15
const all = shallowRef(false)
/** Its name, its forme apart, a chip under the species ("Charizard", "Mega-Y"), so the column stays narrow. */
const split = (id: PokemonId) => splitForme(id, refName(pokemon(id)))
const moveName = (id: MoveId) => refName(move(id))
</script>

<template>
  <section class="panel banded grey meta soft-badges" :class="{ working: working && rows }">
    <!-- Its icon and name, the button unfolding its row. -->
    <DefineWho v-slot="{ m }">
      <button type="button" class="who" :aria-expanded="unfolded.has(m.id)">
        <PokemonIcon :id="m.id" class="who-icon" />
        <span class="who-text">
          <span class="who-name">{{ split(m.id).species }}</span>
          <span v-if="split(m.id).forme" class="forme">{{ split(m.id).forme }}</span>
        </span>
      </button>
    </DefineWho>
    <!-- The side that moves first marked, or both on a tie. -->
    <DefineFirst v-slot="{ m, side }">
      <span v-if="m.duel && (m.duel.first === side || m.duel.first === 'tie')" class="first"
        ><span aria-hidden="true">{{ t(m.duel.first === 'tie' ? 'calc.meta.tieMark' : 'calc.meta.firstMark') }}</span
        ><span class="sr-only">{{ t(FIRST[m.duel.first]) }}</span></span
      >
    </DefineFirst>
    <!-- A row unfolded: each hit in full, the rest in words, and the way to it on the damage tab. -->
    <DefineRest v-slot="{ m, yours: mine, theirs }">
      <div role="row" class="rest-row">
        <div role="cell" class="rest-of">
          <ul class="hits">
            <li v-for="(h, i) in [...mine, theirs]" :key="i">
              <span class="whose">{{ t(i < mine.length ? 'calc.meta.yourHit' : 'calc.meta.theirHit') }}</span>
              <template v-if="h">
                <span class="hit-move"><TypeIcon :type="MOVES[h.move].type" />{{ moveName(h.move) }}</span>
                <span class="hit-ko">{{ h.none ? t('calc.noEffect') : koShort(h) }}</span>
                <span class="hit-range">{{ range(h) }}</span>
              </template>
              <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
            </li>
          </ul>
          <p class="facts">{{ facts(m).join(' · ') }}</p>
          <button type="button" class="to-calc no-lift" @click="emit('pick', m.set)">{{ t('calc.meta.open') }}</button>
        </div>
      </div>
    </DefineRest>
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
            <div role="none" class="who-col">
              <span role="columnheader">{{ t('calc.meta.pokemon') }}</span>
              <SortHeader :label="t('calc.meta.sort.usage')" :active="sort === 'usage'" desc @sort="sort = 'usage'" />
            </div>
            <div role="none" class="verdict-col">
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
          <template v-for="m in sorted.slice(0, all ? undefined : TOP)" :key="m.id">
            <div role="row" class="tr" :class="{ open: unfolded.has(m.id) }" @click="flip(m.id)">
              <div role="rowheader" aria-colspan="2" class="who-col"><Who :m /></div>
              <div role="cell" aria-colspan="2" class="verdict-col">
                <span class="verdict" :class="[lean(m), { likely: likely(m) }]">{{ verdict(m) }}</span>
              </div>
              <div role="cell" class="cell mine" :class="koKind(m.mine)">
                <template v-if="m.mine"
                  ><TypeIcon :type="MOVES[m.mine.move].type" /><span class="ko">{{ short(m.mine) }}</span></template
                >
                <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
                <First :m side="a" />
              </div>
              <div role="cell" class="cell theirs" :class="koKind(m.theirs)">
                <template v-if="m.theirs"
                  ><TypeIcon :type="MOVES[m.theirs.move].type" /><span class="ko">{{ short(m.theirs) }}</span></template
                >
                <span v-else class="muted">{{ t('calc.meta.nothing') }}</span>
                <First :m side="b" />
              </div>
              <ChevronDown :size="16" class="way" aria-hidden="true" />
            </div>
            <Rest v-if="unfolded.has(m.id)" :m :yours="[m.mine]" :theirs="m.theirs" />
          </template>
        </div>
        <MoreToggle v-if="sorted.length > TOP" v-model:all="all" :n="sorted.length" :top="TOP" />
      </template>

      <!-- Your moves: a column each, headed by how much of the meta it knocks out. -->
      <template v-else>
        <p v-if="!yourMoves.length" class="muted">{{ t('calc.meta.noMoves') }}</p>
        <template v-else>
          <!-- On phones each Pokémon over its moves, two by two, each named. -->
          <div class="by-move" role="table" :aria-label="t('calc.meta.byMove')" :style="{ '--n': yourMoves.length }">
            <div role="row" class="tr head">
              <div role="columnheader" class="who-col">{{ t('calc.meta.pokemon') }}</div>
              <div v-for="s in moveSummaries" :key="s.mv" role="columnheader" class="move-col">
                <span class="move-head"><TypeIcon :type="MOVES[s.mv].type" />{{ moveName(s.mv) }}</span>
                <span class="share-bar" aria-hidden="true"
                  ><span class="good" :style="{ width: pct(s.one) }"></span
                  ><span class="good-light" :style="{ width: pct(Math.max(0, s.two - s.one)) }"></span
                ></span>
                <span class="share-text">{{
                  t('calc.meta.koShare', { one: percent(s.one), two: percent(s.two) })
                }}</span>
              </div>
            </div>
            <template v-for="m in (rows ?? []).slice(0, all ? undefined : TOP)" :key="m.id">
              <div role="row" class="tr" :class="{ open: unfolded.has(m.id) }" @click="flip(m.id)">
                <div role="rowheader" class="who-col"><Who :m /></div>
                <div v-for="(h, j) in m.hits" :key="j" role="cell" class="cell" :class="koKind(h)">
                  <span v-if="h" class="cell-move" aria-hidden="true"
                    ><TypeIcon :type="MOVES[h.move].type" />{{ moveName(h.move) }}</span
                  >
                  <span class="ko">{{ short(h) }}</span>
                </div>
                <ChevronDown :size="16" class="way" aria-hidden="true" />
              </div>
              <Rest v-if="unfolded.has(m.id)" :m :yours="m.hits" :theirs="m.theirs" />
            </template>
          </div>
          <MoreToggle v-if="rows.length > TOP" v-model:all="all" :n="rows.length" :top="TOP" />
        </template>
      </template>
    </div>
    <p v-else-if="yourId && working" class="muted loads-in">{{ t('calc.meta.working') }}</p>
  </section>
</template>

<style scoped>
.meta {
  /* The type badges at their small size on phones too, as the threats' list has them. */
  --icon-scale: 1;
  margin: 0;
  min-width: 0;
}
.meta > :not(.band) {
  transition: opacity 0.15s;
}
.meta.working > :not(.band) {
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
  background: var(--good);
}
.share-bar .good-light {
  background: color-mix(in srgb, var(--good) 35%, var(--groove));
}
.share-bar .bad {
  background: var(--bad);
}
.share-bar .bad-light {
  background: color-mix(in srgb, var(--bad) 35%, var(--groove));
}
/* A matchup a row, a hairline between them. */
.tr {
  display: grid;
  grid-template-columns: minmax(0, 1.5fr) 124px repeat(2, minmax(0, 1fr)) 16px;
  grid-template-areas: 'who verdict mine theirs way';
  align-items: center;
  column-gap: 8px;
  min-height: 36px;
  padding: 2px 4px;
}
/* A matchup's line, over its row and not what it unfolds to. */
.tr:not(.head) {
  border-top: 1px solid var(--line);
  cursor: pointer;
}
.way {
  grid-area: way;
  color: var(--muted);
  opacity: 0.75;
  transition: transform 0.15s;
}
.open > .way {
  transform: rotate(180deg);
}
.tr:hover > .way {
  color: var(--text);
  opacity: 1;
}
.matchups .who-col {
  grid-area: who;
}
.tr > .verdict-col {
  grid-area: verdict;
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
/* Two to a column, on one line. */
.matchups .head :is(.who-col, .verdict-col) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  column-gap: 8px;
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
  .tr:not(.head):hover {
    background: var(--hover);
  }
}
.who {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-height: 32px;
  padding: 0;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
}
/* No taller than its line. */
.who-icon {
  flex: none;
  margin-block: -6px;
}
/* Its name and its forme, on one line where they fit. */
.who-text {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 0 6px;
  min-width: 0;
  line-height: 1.2;
}
.who-name {
  min-width: 0;
  font-weight: bold;
  overflow-wrap: anywhere;
}
.forme {
  font-size: 0.85em;
  font-weight: normal;
  color: var(--muted);
}
/* Who wins: the row's one strong color, filled when it's certain, a wash when only likely; all as wide, so they line up. */
.verdict {
  display: block;
  padding: 0 4px;
  font-size: 0.85em;
  font-weight: bold;
  line-height: 22px;
  color: var(--muted);
  text-align: center;
  white-space: nowrap;
  background: var(--cell);
}
.verdict.target {
  color: #ffffff;
  background: #23803a;
}
.verdict.threat {
  color: var(--opponent-text);
  background: var(--opponent);
}
.verdict.target.likely {
  color: color-mix(in srgb, var(--good) var(--chip-text), var(--text));
  background: color-mix(in srgb, var(--good) 18%, var(--cell));
}
.verdict.threat.likely {
  color: color-mix(in srgb, var(--bad) var(--chip-text), var(--text));
  background: color-mix(in srgb, var(--bad) 18%, var(--cell));
}
/* What a side's hit knocks out in: its move's type and the knockout, plain, bolder the sooner. */
.cell {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 1px 6px;
  min-width: 0;
  font-size: 0.92em;
  font-variant-numeric: tabular-nums;
}
.ko {
  color: var(--muted);
}
.two .ko {
  color: var(--text);
}
.ohko .ko {
  font-weight: bold;
  color: var(--text);
}
/* Who moves first, on its side. */
.first {
  padding: 0 4px;
  font-size: 0.92em;
  line-height: 17px;
  color: var(--muted);
  background: var(--cell);
}
.tr:hover .first {
  background: var(--panel);
}
/* A row's rest, under it. */
.rest-of {
  display: grid;
  gap: 8px;
  justify-items: start;
  padding: 4px 4px 12px 52px;
  font-size: 0.92em;
}
.hits {
  display: grid;
  grid-template-columns: auto auto auto auto;
  gap: 4px 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.hits li {
  display: grid;
  grid-column: 1 / -1;
  grid-template-columns: subgrid;
  align-items: center;
}
.whose,
.facts {
  color: var(--muted);
}
.hit-move {
  display: flex;
  align-items: center;
  gap: 6px;
}
.hit-range {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.facts {
  margin: 0;
}
.to-calc {
  min-height: 30px;
  padding: 0 12px;
  font: inherit;
  font-weight: bold;
  color: var(--link);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.to-calc:hover {
  background: var(--hover);
}
.to-calc:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* Your moves: a column each, as wide as one another, headed by how much of the meta it knocks out. */
.by-move .tr {
  grid-template-columns: minmax(0, 1.25fr) repeat(var(--n), minmax(0, 1fr)) 16px;
  grid-template-areas: none;
  column-gap: 10px;
}
.by-move .head {
  align-items: end;
  padding-block: 4px 8px;
}
.by-move .move-col {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
/* The heading over it names it. */
.by-move .cell-move {
  display: none;
}
.by-move .way {
  grid-area: 1 / -2;
}
.move-head {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 1.08em;
  font-weight: bold;
  line-height: 1.2;
  color: var(--text);
}
.share-text {
  color: var(--muted);
  font-variant-numeric: tabular-nums;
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
    position: relative;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    grid-template-areas: 'who verdict' 'mine theirs';
    gap: 2px 12px;
    padding-block: 5px 7px;
  }
  .tr.head {
    row-gap: 0;
    padding-block: 0 6px;
  }
  /* Its arrow at its first line's end. */
  .tr:not(.head) {
    padding-right: 26px;
  }
  .tr > .way,
  .by-move .way {
    position: absolute;
    top: 13px;
    right: 4px;
    grid-area: auto;
  }
  .rest-of {
    padding-left: 4px;
  }
  /* A hit on two lines: whose it is and its move, then what it does. */
  .hits {
    grid-template-columns: auto minmax(0, 1fr);
    gap: 6px 10px;
  }
  .hit-ko {
    grid-column: 1;
  }
  .to-calc {
    min-height: 34px;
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
  /* Each Pokémon over its moves, two by two, each named; the headings the same. */
  .by-move .tr {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    column-gap: 12px;
  }
  .by-move .tr > .who-col {
    grid-column: 1 / -1;
  }
  .by-move .head > .who-col {
    display: none;
  }
  .by-move .head {
    row-gap: 10px;
  }
  .by-move .cell-move {
    display: flex;
  }
}
</style>
