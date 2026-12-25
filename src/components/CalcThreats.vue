<script setup lang="ts">
import { computed, onUnmounted, shallowRef, useTemplateRef, watch } from 'vue'
import { useIntersectionObserver, useMediaQuery, watchDebounced } from '@vueuse/core'
import { ability as abilityRef, condition, move, pokemon, type MoveId, type PokemonId } from '@/data/dex'
import { percent, type MetaData } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { loadLearnsets, movesOf } from '@/data/pokemon'
import { locale, t, tSlots } from '@/i18n'
import { refName } from '@/i18n/refName'
import { abilityOf, BOOSTED, battlerOf, hpShown, type Battlefield, type Fighter } from '@/lib/damage'
import { conditionName, fieldOf, sideOf, terrainOf, weatherOf } from '@/components/calcConditions'
import { chancePct, wholePct } from '@/components/calcKo'
import { setsAs } from '@/lib/team'
import { runThreats, threatMoves, threatSteps, type Threat } from '@/lib/threats'
import { useOpenState } from '@/composables/useOpenState'
import { useSort } from '@/composables/useSort'
import MoreToggle from '@/components/MoreToggle.vue'
import PokemonIcon from '@/components/PokemonIcon'
import FolderTabs from '@/components/FolderTabs.vue'
import SortHeader from '@/components/SortHeader.vue'
import CalcLadder from '@/components/CalcLadder.vue'
import DexRef from '@/components/DexRef'
import TypeIcon from '@/components/TypeIcon'

// The threats: every damaging move the opponent learns against yours, at its sets in the meta shown (`threats.ts`),
// each with its damage, the chance it knocks yours out in one hit and in two, and how often its sets run it; sorted by
// its columns' headings, the likeliest knockout first until another's picked. Or at its team sheet (`sheet`, the page's URL's): its item, ability,
// nature and moves as its set on the calc has them, as an open team sheet shows them, its stat points what varies.
// Everything the calc has set counts (both sides' stages, status, HP, allies fainted, times hit and what's on their side,
// the field, and the options set on its moves' rows, the side's `hitOpts`), named over the table. Worked out a slice at a time,
// once the section is near the screen and the sides have settled (a slider dragged doesn't start it over at every
// step), what it showed kept, faded, until the new one's in. Its first 10 until unfolded.
const props = defineProps<{
  yours: Fighter
  theirs: Fighter
  field: Battlefield
  data: MetaData | null
  /** The regulation whose tournaments its items are from, where they are (`useGapItems`). */
  itemsFrom?: string
}>()

// Sorted by a column, as last left (`usage` as it was kept before).
const SORTS = ['name', 'damage', 'ohko', 'two', 'run'] as const
type Sort = (typeof SORTS)[number]
const SORT_KEY = 'sproutvgc.calc.threatSort'
let initial: Sort = 'ohko'
try {
  const saved = localStorage.getItem(SORT_KEY)
  initial = saved === 'usage' ? 'run' : (SORTS.find((x) => x === saved) ?? initial)
} catch {
  // Storage unavailable: as it is.
}
/** At its team sheet: the page's, in its URL (`?sheet=1`). */
const sheet = defineModel<boolean>('sheet', { default: false })
/** Shown on the danger ladder (`CalcLadder`), or as a list, as last left. */
type View = 'ladder' | 'list'
const VIEW_KEY = 'sproutvgc.calc.threatView'
const view = shallowRef<View>('ladder')
try {
  if (localStorage.getItem(VIEW_KEY) === 'list') view.value = 'list'
} catch {
  // Storage unavailable: the ladder.
}
watch(view, (v) => {
  try {
    localStorage.setItem(VIEW_KEY, v)
  } catch {
    // Storage unavailable: for this visit.
  }
})
const viewOptions = computed(() => [
  { value: 'ladder' as const, label: t('calc.threats.viewLadder') },
  { value: 'list' as const, label: t('calc.threats.viewList') },
])
/** Its likely builds, or this build (its team sheet), as Spreads' choice reads. */
const buildOptions = computed(() => [
  { value: 'likely' as const, label: t('calc.builds.likely'), tip: t('calc.threats.likelyTip') },
  { value: 'this' as const, label: t('calc.builds.this'), tip: t('calc.threats.thisTip') },
])
const buildChoice = computed({
  get: () => (sheet.value ? 'this' : 'likely'),
  set: (v: 'likely' | 'this') => (sheet.value = v === 'this'),
})
const theirId = computed(() => battlerOf(props.theirs))
const yourId = computed(() => battlerOf(props.yours))
const name = (id: PokemonId) => refName(pokemon(id))

// Open at first, then as last left: folded, nothing worked out.
const { open, onToggle } = useOpenState('sproutvgc.calc.threatsOpen', true)
// Worked out only once the section is near the screen: nothing spent on it while reading the sides.
const root = useTemplateRef<HTMLElement>('root')
const near = shallowRef(false)
useIntersectionObserver(root, ([e]) => e?.isIntersecting && (near.value = true), { rootMargin: '600px 0px' })

const learnsets = shallowRef<Awaited<ReturnType<typeof loadLearnsets>> | null>(null)
watch(near, (n) => n && void loadLearnsets().then((l) => (learnsets.value = l)), { immediate: true })

const rows = shallowRef<Threat[] | null>(null)
/** Whether the rows shown are at its team sheet: the switch as it was when they were worked out, so what's said of them
 * changes with them, not before. */
const shownSheet = shallowRef(sheet.value)
/** How far the work in hand has got, 0 to 1; null when none is. */
const progress = shallowRef<number | null>(null)
/** The work in hand has run past `SLOW_MS`: only then its progress shown and what's there faded, so a quick one (most
 * are) swaps the rows in one step. */
const slow = shallowRef(false)
const SLOW_MS = 300
let slowTimer = 0
let stop: (() => void) | null = null
onUnmounted(() => {
  stop?.()
  clearTimeout(slowTimer)
})

function start() {
  stop?.()
  stop = null
  const id = theirId.value
  if (!open.value || !near.value || !learnsets.value || !id || !yourId.value) return
  const at = sheet.value
  const moves = threatMoves(movesOf(learnsets.value, id), props.theirs, at)
  const entry = props.data?.[setsAs(props.theirs.member) ?? id] ?? undefined
  progress.value = 0
  clearTimeout(slowTimer)
  slowTimer = window.setTimeout(() => (slow.value = true), SLOW_MS)
  stop = runThreats(
    threatSteps(props.theirs, props.yours, props.field, entry, moves, { sheet: at, moveOpts: props.theirs.hitOpts }),
    moves.length,
    (p) => (progress.value = p),
    (r) => {
      rows.value = r
      shownSheet.value = at
      progress.value = null
      clearTimeout(slowTimer)
      slow.value = false
      stop = null
    },
  )
}
// Its inputs changed: worked out again, at once for what's tapped (the switch, opening it, the data coming in), once
// they've settled for the sides and the field (a slider dragged doesn't start it over at every step); another
// Pokémon, what it showed for the last one goes.
watch(theirId, () => (rows.value = null))
watch(() => [sheet.value, open.value, near.value, learnsets.value, props.data] as const, start, { immediate: true })
watchDebounced(() => [props.yours, props.theirs, props.field] as const, start, { debounce: 150 })

/** The likeliest knockout first: in one hit, then in two, then the most damage. */
const byThreat = (x: Threat, y: Threat) => y.ohko - x.ohko || y.two - x.two || y.maxPct - x.maxPct
const ranked = computed(() => [...(rows.value ?? [])].sort(byThreat))
const { key, desc, toggle, sorted } = useSort<Threat, Sort>({
  rows: ranked,
  value: (r, k) =>
    k === 'name'
      ? moveName(r.move)
      : k === 'damage'
        ? r.maxPct
        : k === 'run'
          ? (r.run ?? -1)
          : k === 'two'
            ? r.two
            : r.ohko,
  initial,
  startsDesc: (k) => k !== 'name',
  locale,
})
watch(key, (k) => {
  try {
    localStorage.setItem(SORT_KEY, k)
  } catch {
    // Storage unavailable: for this visit.
  }
})
const ohkoCount = computed(() => (rows.value ?? []).filter((r) => r.ohko > 0))
const ohkoRun = computed(() => ohkoCount.value.filter((r) => r.run !== null))
/** The verdict over the table, split around the two Pokémon (and its numbers), to draw their icons in it. */
const summaryParts = computed(() =>
  tSlots(
    !ohkoCount.value.length
      ? shownSheet.value
        ? 'calc.threats.noneSheet'
        : 'calc.threats.none'
      : shownSheet.value
        ? 'calc.threats.summarySheet'
        : 'calc.threats.summary',
  ),
)
/** Whether the data shown has its sets' moves: a move missing from them is run on under 1% of its sets. */
const hasMoves = computed(() => {
  const id = theirId.value
  return !!id && !!props.data?.[setsAs(props.theirs.member) ?? id]?.moves?.length
})

/** A side's stages in short: "+1 Atk", "−2 SpD". */
const stagesOf = (f: Fighter) =>
  BOOSTED.flatMap((stat, i) => {
    const n = f.boosts[i]!
    return n ? [`${n > 0 ? '+' : '−'}${Math.abs(n)} ${t(`stat.${stat}`)}`] : []
  })
/**
 * What the calc has set that counts, by whose it is: each side's stages, status, HP left, allies fainted, times hit,
 * its ability's condition met and what's on its side; the field's weather, terrain and the rest; and its moves set on
 * their rows (a critical hit and the like). Only what's set.
 */
const counted = computed(() => {
  const side = (f: Fighter, attacking: boolean) => {
    const list = stagesOf(f)
    if (f.status) list.push(refName(condition(f.status)))
    if (f.hp < 100) list.push(t('calc.threats.hp', { n: hpShown(f.hp) }))
    if (attacking && f.fainted) list.push(t('calc.threats.fainted', { n: f.fainted }))
    if (attacking && f.attacked) list.push(t('calc.threats.attacked', { n: f.attacked }))
    const a = abilityOf(f)
    if (f.abilityOn && a) list.push(t('calc.abilityOn', { ability: refName(abilityRef(a)) }))
    for (const e of f.side) {
      const c = sideOf(e)
      if (c) list.push(conditionName(c))
    }
    if (f.spikes) list.push(`${refName(condition('spikes'))} ×${f.spikes}`)
    return list
  }
  const field: string[] = []
  const w = props.field.weather && weatherOf(props.field.weather)
  if (w) field.push(conditionName(w))
  const tr = props.field.terrain && terrainOf(props.field.terrain)
  if (tr) field.push(conditionName(tr))
  for (const e of props.field.effects) {
    const c = fieldOf(e)
    if (c) field.push(conditionName(c))
  }
  const moves = Object.entries(props.theirs.hitOpts ?? {})
    .filter(([, o]) => o && (o.crit || o.doubled || o.single || o.hits || o.stockpile))
    .map(([mv]) => moveName(mv as MoveId))
  // The same Pokémon on both sides: whose it is, its name telling nothing.
  const same = theirId.value === yourId.value
  const who = (id: PokemonId | null, whose: string) => (same ? whose : id ? name(id) : '')
  return [
    { key: 'theirs', who: who(theirId.value, t('calc.theirs')), tone: 'opponent', list: side(props.theirs, true) },
    { key: 'yours', who: who(yourId.value, t('calc.yours')), tone: 'yours', list: side(props.yours, false) },
    { key: 'field', who: t('calc.section.field'), tone: '', list: field },
    { key: 'moves', who: t('calc.threats.moveOpts'), tone: 'opponent', list: moves },
  ].filter((g) => g.list.length)
})

/** A chance in short: none, else to the percent. */
const chance = (x: number) => (x <= 0 ? '—' : chancePct(x))
const kind = (r: Threat) => (r.ohko >= 0.5 ? 'ohko' : r.ohko > 0 ? 'maybe' : r.two >= 0.5 ? 'two' : '')
/** Its damage as a bar of yours' whole HP, as the moves' own (`DamageRow`): lost before, dealt at the least, and up to the
 * most, never past what it has left. */
const barOf = (r: Threat) => {
  const hp = props.yours.hp
  const sure = Math.min(r.minPct, hp)
  return { lost: 100 - hp, sure, maybe: Math.min(r.maxPct, hp) - sure }
}
const moveName = (id: MoveId) => refName(move(id))

/** Phones: the panel's notes out of the way, where the items are from at its foot. */
const narrow = useMediaQuery('(max-width: 720px)')
const TOP = 10
const all = shallowRef(false)
/** The rows shown: as the list's sorted, or, on the ladder, which has no order of its own, the likeliest knockouts. */
const shown = computed(() =>
  (view.value === 'list' ? sorted.value : ranked.value).slice(0, all.value ? undefined : TOP),
)
</script>

<template>
  <details ref="root" class="panel banded threats soft-badges" :open @toggle="onToggle">
    <summary>
      <template v-if="!yourId">{{ t('calc.threats.title') }}</template>
      <template v-for="(part, i) in tSlots('calc.threats.titleTo')" v-else :key="i">
        <template v-if="typeof part === 'string'">{{ part }}</template>
        <span v-else class="title-mon"><PokemonIcon :id="yourId" class="title-icon" />{{ name(yourId) }}</span>
      </template>
    </summary>
    <template v-if="open">
      <!-- Its likely builds, or this build (its item, ability, nature and moves as set on the calc): tabs, as both the
           verdict and the moves under them are the one's picked. -->
      <FolderTabs v-model="buildChoice" class="builds" :label="t('calc.builds.label')" :options="buildOptions" />
      <!-- The verdict first, across the panel, in the color of the side it's good for, with what the calc has set that
           counts. -->
      <div class="scene" :class="{ safe: rows?.length && !ohkoCount.length, stale: slow }">
        <!-- Working it out, past a moment: how far it's got, a line over it, moving nothing. -->
        <div
          v-if="slow && progress !== null"
          class="progress"
          role="progressbar"
          :aria-valuenow="Math.round(progress * 100)"
        >
          <span :style="{ width: `${progress * 100}%` }"></span>
        </div>
        <p v-if="!theirId || !yourId" class="intro">{{ t('calc.threats.pickBoth') }}</p>
        <!-- Until the first rows are in: working them out, rather than nothing. -->
        <p v-else-if="!rows" class="intro">{{ t('calc.threats.working') }}</p>
        <p v-else-if="!rows.length" class="intro">
          {{ t(shownSheet ? 'calc.threats.noSheetMoves' : 'calc.threats.noMoves') }}
        </p>
        <!-- The two as their icons in it (who attacks, and yours), their names on hover. -->
        <p v-else class="summary">
          <template v-for="(part, i) in summaryParts" :key="i">
            <template v-if="typeof part === 'string'">{{ part }}</template>
            <span
              v-else-if="part.slot === 'them' || part.slot === 'yours'"
              v-tip="name(part.slot === 'them' ? theirId : yourId)"
              class="in-text"
              role="img"
              :aria-label="name(part.slot === 'them' ? theirId : yourId)"
              ><PokemonIcon :id="part.slot === 'them' ? theirId : yourId" :scale="1.25"
            /></span>
            <b v-else-if="part.slot === 'n'" class="count">{{ ohkoCount.length }}</b>
            <template v-else-if="part.slot === 'run'">{{ ohkoRun.length }}</template>
          </template>
          <span v-if="itemsFrom && !shownSheet && !narrow" class="items-from">{{
            t('calc.itemsFrom', { reg: itemsFrom })
          }}</span>
        </p>
        <ul v-if="theirId && yourId && counted.length" class="counted">
          <li v-for="g in counted" :key="g.key" :class="g.tone">
            <span class="counted-who">{{ g.who }}</span>
            <span v-for="x in g.list" :key="x" class="chip">{{ x }}</span>
          </li>
        </ul>
      </div>
      <template v-if="theirId && yourId && rows?.length">
        <div class="view-row">
          <p v-if="view === 'ladder' && !narrow" class="caption">{{ t('calc.threats.ladder') }}</p>
          <FolderTabs v-model="view" class="view" :label="t('calc.threats.view')" :options="viewOptions" />
        </div>
        <CalcLadder
          v-if="view === 'ladder'"
          :target="battlerOf(yours)!"
          :rows="shown"
          :hp="yours.hp"
          :has-moves
          :class="{ faded: slow }"
        />
        <div v-else class="grid" :class="{ stale: slow }" role="table" :aria-label="t('calc.threats.title')">
          <div role="row" class="tr head">
            <SortHeader
              class="cell move"
              :label="t('calc.threats.move')"
              :active="key === 'name'"
              :desc
              @sort="toggle('name')"
            />
            <SortHeader
              class="cell dealt"
              :label="t('calc.threats.damage')"
              :active="key === 'damage'"
              :desc
              @sort="toggle('damage')"
            />
            <SortHeader
              class="cell ohko-cell"
              label="OHKO"
              :tip="t('calc.threats.ohkoTip')"
              right
              :active="key === 'ohko'"
              :desc
              @sort="toggle('ohko')"
            />
            <SortHeader
              class="cell two-cell"
              label="2HKO"
              :tip="t('calc.threats.twoTip')"
              right
              :active="key === 'two'"
              :desc
              @sort="toggle('two')"
            />
            <SortHeader
              class="cell run-cell"
              :label="t('calc.threats.run')"
              :tip="t('calc.threats.runTip')"
              right
              :active="key === 'run'"
              :desc
              @sort="toggle('run')"
            />
          </div>
          <div v-for="r in shown" :key="r.move" role="row" class="tr" :class="kind(r)">
            <div role="rowheader" class="cell move">
              <TypeIcon :type="MOVES[r.move].type" /><DexRef :to="move(r.move)" meta />
            </div>
            <div role="cell" class="cell dealt">
              <span class="bar" aria-hidden="true">
                <span class="lost" :style="{ width: `${barOf(r).lost}%` }"></span>
                <span class="sure" :style="{ width: `${barOf(r).sure}%` }"></span>
                <span class="maybe" :style="{ width: `${barOf(r).maybe}%` }"></span>
              </span>
              <span class="range">{{ wholePct(r.minPct) }}–{{ wholePct(r.maxPct) }}%</span>
            </div>
            <div role="cell" class="cell ohko-cell">
              <span :class="r.ohko > 0 ? 'ko' : 'nil'">{{ chance(r.ohko) }}</span>
            </div>
            <div role="cell" class="cell two-cell">
              <span :class="{ ko: r.two >= 0.5, nil: r.two <= 0 }">{{ chance(r.two) }}</span>
            </div>
            <div role="cell" class="cell run-cell">
              <b v-if="r.run !== null">{{ percent(r.run) }}</b>
              <span v-else class="nil">{{ hasMoves ? '<1%' : '—' }}</span>
            </div>
          </div>
        </div>
        <MoreToggle v-if="sorted.length > TOP" v-model:all="all" :n="sorted.length" :top="TOP" />
        <p v-if="narrow && itemsFrom && !shownSheet" class="items-from foot">
          {{ t('calc.itemsFrom', { reg: itemsFrom }) }}
        </p>
      </template>
    </template>
  </details>
</template>

<style scoped>
.threats {
  --dmg: var(--opponent);
  margin: 0;
}
/* Its icon and name in the heading, kept together, the icon no taller than the line. */
.title-mon {
  white-space: nowrap;
}
.title-icon {
  margin: -8px 2px -8px -2px;
  vertical-align: middle;
}
/* The verdict, plain under the builds' tabs. */
.scene {
  --side: var(--opponent);
  position: relative;
  margin: 0 0 12px;
  padding-top: 12px;
}
.scene.safe {
  --side: var(--accent);
}
/* The one picked standing on the verdict, which is its own. */
.builds {
  margin: -4px calc(-1 * var(--panel-pad)) 0;
  padding-inline: var(--panel-pad);
}
.scene p {
  margin: 0;
}
.summary {
  font-size: 1.1em;
  font-weight: bold;
  line-height: 1.5;
}
.in-text {
  display: inline-flex;
  margin: -8px 1px;
  vertical-align: middle;
}
.in-text:first-child {
  margin-left: -4px;
}
/* How many can: the number that matters, as a sure knockout's tag is. */
.count {
  padding: 0 7px;
  color: var(--opponent-text);
  background: var(--opponent);
}
.items-from {
  display: block;
  margin-top: 6px;
  font-size: 0.75em;
  font-weight: normal;
  color: var(--muted);
}
.items-from.foot {
  margin: 12px 0 0;
}
.counted {
  display: flex;
  flex-wrap: wrap;
  gap: 6px 16px;
  margin: 10px 0 0;
  padding: 0;
  font-size: 0.85em;
  list-style: none;
}
.counted li {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
}
.counted-who {
  color: var(--muted);
}
/* Phones: whose they are in a column, so each one's wrap beside it. */
@media (max-width: 899px) {
  .counted {
    flex-direction: column;
  }
  .counted li {
    position: relative;
    padding-left: 7.6em;
  }
  .counted-who {
    position: absolute;
    top: 0;
    left: 0;
    width: 7.2em;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
}
.chip {
  padding: 0 6px;
  background: var(--cell);
}
/* What the ladder shows, and the way to the list, at the end of the row in either. */
.view-row {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 0 0 10px;
}
.caption {
  margin: 0;
  font-size: 0.85em;
  color: var(--muted);
}
.view {
  flex: none;
  margin-left: auto;
  padding: 0;
  font-size: 0.85em;
}
/* What it showed, while the new one's worked out. */
.faded,
.stale > :not(.progress) {
  opacity: 0.5;
  transition: opacity 0.15s;
}
.progress {
  position: absolute;
  inset: 0 0 auto;
  height: 4px;
}
.progress > span {
  display: block;
  height: 100%;
  background: var(--side);
}
/* Each move a row, a hairline between them: its name; its damage, a bar of yours' HP;
   its chances and how often it's run, in columns. */
/* The type badges at their small size on phones too, as the calc's damage rows and Against the meta have them. */
.grid {
  --icon-scale: 1;
  display: block;
}
.tr {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 74px repeat(2, 62px);
  grid-template-areas: 'move dealt ohko two run';
  align-items: stretch;
  padding-right: 6px;
}
.tr + .tr {
  border-top: 1px solid var(--line);
}
.tr:not(.head):hover {
  background: var(--hover);
}
.tr.head {
  font-size: 0.85em;
  border-bottom: 1px solid var(--border);
}
.cell {
  display: flex;
  align-items: center;
  padding: 7px 10px;
  text-align: left;
  font-variant-numeric: tabular-nums;
}
.grid .move {
  grid-area: move;
  gap: 8px;
  padding-left: 4px;
}
.dealt {
  grid-area: dealt;
  gap: 12px;
}
.dealt .bar {
  display: flex;
  flex: 1;
  min-width: 0;
}
.range {
  flex: none;
  width: 6.4em;
  font-size: 1.1em;
  font-weight: bold;
  text-align: right;
  white-space: nowrap;
}
.grid :is(.ohko-cell, .two-cell, .run-cell) {
  justify-content: flex-end;
  padding-inline: 4px;
}
.ohko-cell {
  grid-area: ohko;
}
.two-cell {
  grid-area: two;
}
.run-cell {
  grid-area: run;
}
/* Its headings, each a button the whole of its cell sorting by it, the one sorted by in the selection's color. */
.head .cell:first-child :deep(.sort) {
  padding-left: 4px;
}
.tr.head {
  grid-template-columns: 200px minmax(0, 1fr) 74px 62px 68px;
  padding-right: 0;
}
.head .cell.cell {
  padding: 0;
}
.head :deep(.sort) {
  width: 100%;
  min-height: 32px;
  padding: 0 10px;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.head :deep(.sort.right) {
  justify-content: flex-end;
  padding: 0 4px;
}
.head .run-cell :deep(.sort) {
  padding-right: 10px;
}
.head :deep(.sort.right .arrow) {
  position: static;
  order: -1;
  margin: 0;
}
.head :deep(.sort:hover) {
  background: var(--hover);
}
.head :deep(.sort.active) {
  font-weight: bold;
  color: var(--text);
}
.head :deep(.sort:focus-visible) {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
/* A knockout, as the moves' own: in one hit a filled tag, in color while it's the less likely, as in two. */
.ko {
  font-weight: bold;
  color: var(--bad);
}
.ohko .ohko-cell .ko {
  padding: 0 6px;
  line-height: 20px;
  color: var(--opponent-text);
  background: var(--opponent);
}
.nil {
  color: var(--muted);
}
/* Phones: its damage on a line of its own under its name and its chances, so nothing scrolls sideways. */
@media (max-width: 720px) {
  .tr {
    grid-template-columns: minmax(0, 1fr) 50px 50px 46px;
    grid-template-areas: 'move ohko two run' 'dealt dealt dealt dealt';
    padding-right: 0;
  }
  .tr.head {
    grid-template-columns: auto minmax(0, 1fr) 50px 50px 46px;
    grid-template-areas: 'move dealt ohko two run';
  }
  .cell {
    padding: 4px 8px;
  }
  .grid .dealt {
    padding: 7px 5px 8px 4px;
  }
  /* Its lines as far apart as its icons are tall, for one on each. */
  .summary {
    font-size: 1.1em;
    line-height: 1.8;
    text-wrap: balance;
  }
  .grid :is(.ohko-cell, .two-cell, .run-cell) {
    padding-inline: 0 5px;
    font-size: 0.8em;
  }
  .tr:not(.head) .move {
    padding-right: 0;
    font-size: 0.95em;
  }
  .head :deep(.sort),
  .head .run-cell :deep(.sort) {
    padding-inline: 8px 5px;
  }
  .head :deep(.sort.right) {
    padding-left: 0;
  }
  .ohko .ohko-cell .ko {
    padding-inline: 3px;
  }
  .range {
    font-size: 1em;
  }
}
</style>
