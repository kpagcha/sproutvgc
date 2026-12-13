<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { ChevronDown } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t, tSlots } from '@/i18n'
import { buildQuery, buildSpeed, moveFirstPlan } from '@/lib/speedBuild'
import { NATURE_EFFECTS } from '@/lib/speed'
import { dialsOf, needOf } from '@/lib/speedDial'
import { movesBefore, odds, type Odds } from '@/lib/speedLineup'
import { POINTS, type Fit } from '@/lib/speedReverse'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedDialChip from '@/components/SpeedDialChip.vue'
import type { VersusMon } from '@/components/SpeedDuel.vue'
import AppLink from '@/components/AppLink'
import SpeedModChips from '@/components/SpeedModChips.vue'

// Past a pair, how yours do against the opponents: yours down, the opponents across, each pair a tile as the solver's
// Head to head draws them, here as large as how likely yours moves first (by its square root, a tie counting half), in
// a faint frame of the whole: green where yours moves first in most of their matchups, hatched on a speed tie, an empty
// frame where it never does; its number on it (at one build each, by how much Speed; at sets, the share). Against two
// opponents or more, a last column, All: how likely each of yours moves before every one of them. A tile tapped, the two
// brought out on the Speed map's lanes (`pair`), which moves first in a line, and the way to them as a pair. Then, against two or more, what each of yours
// needs to outspeed them all: before the one to beat (the fastest at its Speed, its most common at its sets; the
// slowest under Trick Room), at each nature effect, as the Speed map's dial chips.
interface Mon extends VersusMon {
  key: string
  id: PokemonId
  /** At its sets, its Speeds from the slowest to the fastest. */
  range: readonly [number, number] | null
}
const props = defineProps<{
  yours: readonly Mon[]
  opponents: readonly Mon[]
  trickRoom: boolean
  /** The two tapped, by their keys: yours, then the opponent. */
  pair: readonly [string, string] | null
}>()
const emit = defineEmits<{ pair: [pair: [string, string] | null] }>()

const canHover = window.matchMedia('(hover: hover)').matches
/** Either at its sets: the shares of their matchups, else none. */
const shares = (y: Mon, o: Mon) => (y.sets || o.sets ? odds(y.spread, o.spread, props.trickRoom) : null)
/** How likely yours moves first, a tie counting half. */
const chanceOf = (s: Odds) => s.first + s.tie / 2
/** Who moves first: at one build each, by their Speeds; else who does in most of their matchups. */
function outcome(y: Mon, o: Mon): 1 | 0 | -1 {
  const s = shares(y, o)
  if (!s) return movesBefore(y.speed, o.speed, props.trickRoom)
  return s.first > 0.5 ? 1 : s.after > 0.5 ? -1 : 0
}
const KIND = { 1: 'first', 0: 'tie', [-1]: 'after' } as const
/** A share on a tile, short enough to fit it: "100%" and "0%" whole. */
const tilePct = (c: number) => (c >= 0.9995 ? '100%' : c < 0.0005 ? '0%' : percent(c))
/** A pair's tile: how it goes, its size (the chance yours moves first), its number. */
function tileOf(y: Mon, o: Mon) {
  const s = shares(y, o)
  const r = outcome(y, o)
  if (!s) {
    const d = y.speed - o.speed
    return { kind: KIND[r], size: r > 0 ? 1 : r === 0 ? 1 : 0, text: d > 0 ? `+${d}` : d < 0 ? `−${-d}` : '±0' }
  }
  const c = chanceOf(s)
  return { kind: KIND[r], size: Math.sqrt(c), text: tilePct(s.first) }
}
/** The one at one build moving first against the other's sets, or both at theirs, in words. */
function setsText(y: Mon, o: Mon) {
  const s = shares(y, o)!
  if (y.sets && o.sets)
    return t(props.trickRoom ? 'compare.setsVsSetsTr' : 'compare.setsVsSets', {
      name: y.name,
      pct: percent(s.first),
      other: o.name,
    })
  return y.sets
    ? t(props.trickRoom ? 'compare.vsSetsTr' : 'compare.vsSets', { name: o.name, pct: percent(s.after), other: y.name })
    : t(props.trickRoom ? 'compare.vsSetsTr' : 'compare.vsSets', { name: y.name, pct: percent(s.first), other: o.name })
}
const cellTip = (y: Mon, o: Mon) => {
  if (shares(y, o)) return setsText(y, o)
  const r = outcome(y, o)
  return r === 0 ? t('compare.tie') : t('compare.first', { name: r > 0 ? y.name : o.name })
}
/** Its Speed in a header: at its sets, its most common, as the pair's page leads with (the lanes show their range). */
const speedLabel = (m: Mon) => m.speed
const won = computed(() => props.yours.flatMap((y) => props.opponents.filter((o) => outcome(y, o) > 0)).length)

/** Against two or more, how likely each of yours moves before every opponent (each a tie counting half). */
const many = computed(() => props.opponents.length > 1)
/** How likely one moves first against another, a tie counting half: at sets by their matchups, else 1, ½ or 0. */
function chanceAgainst(m: Mon, o: Mon) {
  if (m.sets || o.sets) return chanceOf(odds(m.spread, o.spread, props.trickRoom))
  return [0, 0.5, 1][movesBefore(m.speed, o.speed, props.trickRoom) + 1]!
}
/** How likely one moves before every one of the others. */
function allOf(m: Mon, others: readonly Mon[] = props.opponents) {
  const c = others.reduce((n, o) => n * chanceAgainst(m, o), 1)
  return { size: Math.sqrt(c), text: tilePct(c), kind: c > 0.5 ? 'first' : c === 0.5 ? 'tie' : 'after', chance: c }
}

const picked = computed(() => {
  if (!props.pair) return null
  const y = props.yours.find((m) => m.key === props.pair![0])
  const o = props.opponents.find((m) => m.key === props.pair![1])
  return y && o ? { y, o, r: outcome(y, o), shares: shares(y, o) } : null
})
/** The two tapped as a pair of their own: the comparison with them alone, at their builds or sets, the rest as it is. */
const route = useRoute()
const pairLink = computed(() => {
  const p = picked.value
  if (!p) return null
  return {
    name: 'speedCompare',
    query: {
      meta: route.query.meta,
      trickroom: props.trickRoom ? '1' : undefined,
      a: p.y.id,
      ...buildQuery(p.y.build, 'a'),
      asets: p.y.sets ? '1' : undefined,
      b: p.o.id,
      ...buildQuery(p.o.build, 'b'),
      bsets: p.o.sets ? '1' : undefined,
    },
  }
})
const isPicked = (y: Mon, o: Mon) => picked.value?.y === y && picked.value.o === o
const tap = (y: Mon, o: Mon) => emit('pair', isPicked(y, o) ? null : [y.key, o.key])

// Outspeeding the other side: for each one, the one to beat there (at its Speed, or its most common at its sets), the
// fastest of them (the slowest under Trick Room); yours against two opponents or more, and each opponent at one build
// against two of yours. At one build, as the pair's lines: a sentence against it ("needs ≥ 137 to outspeed every
// opponent ([icon] 136)"), then every build it could have as chips, and, when no nature can, the modifiers that would;
// at its sets, how likely it moves before them all.
const fastest = (ms: readonly Mon[]) =>
  ms.reduce((a, b) => (movesBefore(b.speed, a.speed, props.trickRoom) > 0 ? b : a))
const firstFit = (mine: number, theirs: number): Fit => {
  const r = movesBefore(mine, theirs, props.trickRoom)
  return r > 0 ? 'fits' : r === 0 ? 'tie' : 'no'
}
function lineOf(m: Mon, others: readonly Mon[], side: 'yours' | 'opp') {
  const target = fastest(others)
  const tr = props.trickRoom ? 'Tr' : ''
  // Every one on the other side, the one to beat first, the rest in the order they move.
  const ranked = [...others].sort((a, b) => movesBefore(a.speed, b.speed, props.trickRoom) * -1 || 0)
  const base = { m, side, target, others: ranked }
  if (m.sets) return { ...base, sets: allOf(m, others), need: null, dials: [], parts: [], mods: null }
  const candidates = NATURE_EFFECTS.flatMap((effect) =>
    POINTS.map((points) => {
      const speed = buildSpeed(m.id, { ...m.build, effect, points })
      return { effect, points, speed, fit: firstFit(speed, target.speed) }
    }),
  )
  const need = needOf(candidates)
  const kind = !need ? 'any' : need.short === '✕' ? 'cant' : 'needs'
  return {
    ...base,
    sets: null,
    need,
    dials: dialsOf(candidates),
    parts: tSlots(`compare.all.${kind}.${side}${tr}` as const),
    mods: kind === 'cant' ? moveFirstPlan(m.id, m.build, target.speed, props.trickRoom).mods : null,
  }
}
const lines = computed(() => [
  ...(many.value ? props.yours.map((y) => lineOf(y, props.opponents, 'yours')) : []),
  ...(props.yours.length > 1 ? props.opponents.filter((o) => !o.sets).map((o) => lineOf(o, props.yours, 'opp')) : []),
])
</script>

<template>
  <section class="panel matchups">
    <h2 class="heading">
      {{ t('compare.matchups') }}
      <span class="muted won">{{ t('compare.won', { n: won, total: yours.length * opponents.length }) }}</span>
    </h2>
    <div class="grid-wrap">
      <div class="grid" :class="{ many }" :style="{ '--cols': opponents.length }" role="grid">
        <span class="corner" aria-hidden="true" />
        <span v-for="o in opponents" :key="o.key" class="head col" role="columnheader"
          ><PokemonIcon :id="o.id" /><span class="visually-hidden">{{ o.name }}</span
          ><span class="head-speed">{{ speedLabel(o) }}</span></span
        >
        <span v-if="many" class="head col all" role="columnheader">{{ t('compare.grid.all') }}</span>
        <template v-for="y in yours" :key="y.key">
          <span class="head row" role="rowheader"
            ><PokemonIcon :id="y.id" /><span class="visually-hidden">{{ y.name }}</span
            ><span class="head-speed">{{ speedLabel(y) }}</span></span
          >
          <button
            v-for="o in opponents"
            :key="o.key"
            v-tip:matchups="canHover && cellTip(y, o)"
            type="button"
            class="cell"
            :class="[tileOf(y, o).kind, { on: isPicked(y, o), lane: picked && (picked.y === y || picked.o === o) }]"
            :style="{ '--size': tileOf(y, o).size }"
            :aria-pressed="isPicked(y, o)"
            :aria-label="`${y.name} vs ${o.name}: ${cellTip(y, o)}`"
            @click="tap(y, o)"
          >
            <span class="frame" aria-hidden="true"><span class="tile" /></span>
            <span class="cell-text">{{ tileOf(y, o).text }}</span>
          </button>
          <!-- How likely it moves before them all. -->
          <span
            v-if="many"
            class="cell all"
            :class="allOf(y).kind"
            :style="{ '--size': allOf(y).size }"
            role="gridcell"
            :aria-label="
              t(trickRoom ? 'compare.grid.allTipTr' : 'compare.grid.allTip', { name: y.name, pct: allOf(y).text })
            "
          >
            <span class="frame" aria-hidden="true"><span class="tile" /></span>
            <span class="cell-text">{{ allOf(y).text }}</span>
          </span>
        </template>
      </div>
    </div>

    <!-- The two tapped: which moves first, in a line, and the way to them as a pair (the lanes bring them out). -->
    <div v-if="picked" class="pair">
      <div class="verdict" :class="KIND[picked.r]">
        <PokemonIcon v-if="picked.r" :id="picked.r > 0 ? picked.y.id : picked.o.id" />
        <span class="verdict-text">{{
          picked.shares
            ? setsText(picked.y, picked.o)
            : picked.r === 0
              ? t('compare.tie')
              : t('compare.first', { name: picked.r > 0 ? picked.y.name : picked.o.name })
        }}</span>
        <span class="verdict-speeds"
          >{{ speedLabel(picked.y) }} <span class="muted">vs</span> {{ speedLabel(picked.o) }}</span
        >
      </div>
      <!-- The two alone, on a page of their own: the pair's head on. -->
      <AppLink v-if="pairLink" :to="pairLink" class="to-pair">{{ t('compare.openPair') }} ›</AppLink>
    </div>
    <p v-else class="muted small hint">{{ t('compare.pairHint') }}</p>
  </section>

  <!-- Against two or more on the other side, outspeeding them all, a line each. -->
  <section v-if="lines.length" class="panel all-panel">
    <h2 class="heading">{{ t('compare.all.title') }}</h2>
    <p class="muted small lede">{{ t(trickRoom ? 'compare.all.ledeTr' : 'compare.all.lede') }}</p>
    <div class="lines">
      <div v-for="l in lines" :key="l.m.key" class="line" :class="l.side">
        <!-- Its side's color down its first row alone: the Pokémon and what it needs. -->
        <span class="edge" aria-hidden="true" />
        <PokemonIcon :id="l.m.id" class="line-icon" />
        <template v-if="l.sets">
          <span class="need-speed sets"
            >{{ t(l.side === 'yours' ? 'compare.all.atSets' : 'compare.all.atSetsOpp', { name: l.m.name })
            }}<span class="line-end"
              ><span class="odds-bar" :style="{ '--of': l.sets.chance }" aria-hidden="true" /><b>{{
                l.sets.text
              }}</b></span
            ></span
          >
        </template>
        <template v-else>
          <!-- A sentence: "needs ≥ 137 to outspeed every opponent"; under it, every one on the other side at its Speed,
               the one to beat first; then its chips. -->
          <span class="need-speed sentence"
            ><template v-for="(p, i) in l.parts" :key="i"
              ><template v-if="typeof p === 'string'">{{ p }}</template
              ><b v-else-if="p.slot === 'need'"
                >{{ l.need!.short
                }}<span v-if="l.need!.shortNote" class="muted note-small">{{ l.need!.shortNote }}</span></b
              ><span v-else class="other"
                ><PokemonIcon :id="l.target.id" :scale="0.75" class="other-icon" /><b>{{ l.target.speed }}</b
                ><template v-if="l.target.sets">{{ t('compare.all.common') }}</template></span
              ></template
            ></span
          >
          <span class="others"
            ><span v-for="o in l.others" :key="o.key" class="other" :class="{ beat: o === l.target }"
              ><PokemonIcon :id="o.id" :scale="0.75" class="other-icon" /><b>{{ o.speed }}</b
              ><span v-if="o.sets" class="muted">{{ t('compare.all.common') }}</span></span
            ></span
          >
          <SpeedDialChip v-for="d in l.dials" :key="d.effect" :d="d" />
          <details v-if="l.mods" class="would">
            <summary class="muted">
              {{ t('speed.wouldDo') }}<template v-if="l.mods.length"> ({{ l.mods.length }})</template
              ><ChevronDown :size="14" class="chevron" aria-hidden="true" />
            </summary>
            <SpeedModChips :mods="l.mods" :effect="l.m.build.effect" />
          </details>
        </template>
      </div>
    </div>
  </section>
</template>

<style scoped>
.panel {
  margin-bottom: 12px;
}
.heading {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 4px 10px;
  margin: 0 0 10px;
  font-size: 1.1em;
}
.won {
  font-size: 0.8em;
  font-weight: normal;
}
.small {
  font-size: 0.875em;
}
/* Scrolling sideways where it doesn't fit, rather than the page; never up and down. Room round it for what spills a
   pixel or two (a tile grown on hover, the one tapped outlined), so that alone doesn't show a scroll bar. */
.grid-wrap {
  max-width: calc(100% + 8px);
  margin: -4px;
  padding: 4px;
  overflow-x: auto;
  overflow-y: hidden;
}
/* Yours down the left (its color down the heads), the opponents across (its color under their heads), each pair a
   cell with its tile; All apart, past a gap. */
.grid {
  --cell: 60px;
  display: grid;
  grid-template-columns: max-content repeat(var(--cols), var(--cell));
  width: max-content;
  font-variant-numeric: tabular-nums;
}
/* All's column, only where it's shown: an empty one would push every row along a cell. */
.grid.many {
  grid-template-columns: max-content repeat(var(--cols), var(--cell)) auto;
}
.head {
  display: flex;
  align-items: center;
  font-weight: bold;
  font-size: 0.875em;
}
.head.col {
  flex-direction: column;
  justify-content: flex-end;
  gap: 0;
  padding: 0 2px 6px;
  margin-bottom: 6px;
  border-bottom: 3px solid var(--opponent);
}
.head.col.all {
  margin-left: 14px;
  padding-inline: 8px;
  color: var(--muted);
  border-bottom-color: color-mix(in srgb, var(--text) 25%, transparent);
}
.head.row {
  gap: 2px;
  padding: 0 14px 0 8px;
  border-left: 3px solid var(--accent);
}
.head-speed {
  white-space: nowrap;
}
.corner {
  grid-column: 1;
}
/* A pair's cell: a faint frame of the whole, its tile inside as large as how likely yours moves first, its number on
   it. */
.cell {
  position: relative;
  display: grid;
  place-items: center;
  height: var(--cell);
  padding: 0;
  font: inherit;
  color: var(--text);
  background: none;
  border: none;
  cursor: pointer;
  touch-action: manipulation;
}
.cell.all {
  margin-left: 14px;
  width: var(--cell);
  cursor: default;
}
.frame {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: calc(var(--cell) - 12px);
  aspect-ratio: 1;
  border: 1px solid color-mix(in srgb, var(--text) 14%, transparent);
}
/* Its tile: a real border, its fill inside it (a tie's stripes too). */
.tile {
  box-sizing: border-box;
  width: calc(var(--size) * (var(--cell) - 14px));
  aspect-ratio: 1;
  background-clip: padding-box;
  border: 1px solid transparent;
  transition:
    transform 0.12s ease-out,
    width 0.2s ease-out;
}
.cell.first .tile,
.cell.after .tile {
  background-color: var(--m2-bg);
  border-color: color-mix(in srgb, var(--m2-fg) 40%, transparent);
}
/* Yours moving first in under half: a paler green, the size saying how much. */
.cell.after .tile {
  background-color: color-mix(in srgb, var(--m2-bg) 55%, var(--panel));
}
.cell.tie .tile {
  background-image: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--text) 50%, transparent) 0 1.5px,
    transparent 1.5px 5px
  );
  border-color: color-mix(in srgb, var(--text) 50%, transparent);
}
.cell-text {
  position: absolute;
  font-size: 0.8125em;
  font-weight: bold;
}
.cell.first .cell-text {
  color: var(--m2-fg);
}
.cell.after .cell-text {
  color: var(--muted);
}
.cell.tie .cell-text {
  padding: 0 3px;
  background: var(--panel);
}
button.cell:hover .tile,
button.cell:focus-visible .tile {
  transform: scale(1.08);
}
button.cell:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
/* The pair tapped: ink round it; its row and column washed. */
.cell.lane {
  background: color-mix(in srgb, var(--accent) 6%, transparent);
}
.cell.on {
  background: color-mix(in srgb, var(--accent) 14%, transparent);
  box-shadow: inset 0 0 0 2px var(--ink);
}
.pair {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 16px;
}
.verdict {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  max-width: 720px;
  padding: 6px 10px;
  font-weight: bold;
  border-left: 4px solid var(--muted);
  background: color-mix(in srgb, var(--text) 5%, transparent);
}
.verdict.first {
  border-left-color: var(--accent);
}
.verdict.after {
  border-left-color: var(--opponent);
}
.verdict-text {
  flex: 1;
  min-width: 0;
}
.verdict-speeds {
  flex: none;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.hint {
  margin: 10px 0 0;
}
.to-pair {
  align-self: flex-start;
  font-weight: bold;
}
/* Outspeeding them all: the one to beat in its lede, then a line each of yours, on one grid so their parts line up:
   the icon, the Speed it needs, a chip per nature effect, how its own does. */
.lede {
  margin: -4px 0 12px;
}
.lines {
  display: grid;
  grid-template-columns: auto auto repeat(3, max-content) minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 8px;
}
.line {
  --side: var(--accent);
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  padding-left: 12px;
  font-size: 0.875em;
}
.line > * {
  grid-row: 1;
}
.edge {
  grid-column: 1 / -1;
  align-self: stretch;
  margin-left: -12px;
  border-left: 4px solid var(--side);
  pointer-events: none;
}
/* Every one on the other side under the sentence, the one to beat first and bold, the rest muted. */
.line > .others {
  grid-row: 2;
  grid-column: 2 / -1;
  display: flex;
  flex-wrap: wrap;
  gap: 2px 14px;
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
}
.others .other {
  gap: 4px;
  color: var(--muted);
}
.others .other b {
  font-weight: normal;
}
.others .other.beat {
  color: var(--text);
}
.others .other.beat b {
  font-weight: bold;
}
/* The sentence across the line; the chips on a row of their own under it, after the icon. */
.line > .need-speed {
  grid-column: 2 / -1;
}
.line > .dial {
  grid-row: 3;
  margin-top: 6px;
}
.line-icon {
  grid-column: 1;
  margin: -4px;
}
.need-speed {
  grid-column: 2;
  display: inline-flex;
  align-items: baseline;
  min-width: 4.5em;
  margin-right: 8px;
  font-size: 1.125em;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.need-speed.sets {
  font-size: 1em;
  white-space: normal;
}
.note-small {
  margin-left: 6px;
  font-size: 0.75em;
}
.line-end {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  margin-left: 4px;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
/* A line as a sentence, as the pair's: the words at the text's size, its need and the other's Speed bold. */
.need-speed.sentence {
  align-items: center;
  font-size: 1.0714em;
  white-space: pre;
}
.other {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.other-icon {
  margin: -6px -2px;
}
.line.opp {
  --side: var(--opponent);
}
/* At its sets: how likely, a thin green bar, as the solver's margins. */
.odds-bar {
  position: relative;
  width: 44px;
  height: 4px;
  background: color-mix(in srgb, var(--text) 10%, transparent);
}
.odds-bar::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--of) * 100%);
  background: var(--good);
}
.would {
  grid-column: 2 / -1;
  grid-row: 4;
  margin-top: 6px;
}
.would summary {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  width: fit-content;
  font-weight: bold;
  list-style: none;
  cursor: pointer;
}
.would summary::-webkit-details-marker {
  display: none;
}
.would[open] summary {
  margin-bottom: 6px;
}
.would[open] .chevron {
  transform: rotate(180deg);
}
.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}
/* On phones the chips on a row of their own under the Speed, sharing its width, as the Speed map's lines. */
@media (max-width: 720px) {
  .grid {
    --cell: 52px;
  }
  .lines {
    grid-template-columns: auto repeat(3, minmax(0, 1fr));
  }
  .line > .dial {
    grid-row: 3;
    grid-column: var(--col-phone);
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 6px;
    padding-inline: 4px;
  }
  .line-icon {
    grid-row: 1;
  }
  .need-speed.sentence {
    white-space: normal;
  }
}
@media (prefers-reduced-motion: reduce) {
  .tile {
    transition: none;
  }
}
</style>
