<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import { wholeShare } from '@/lib/speedVerdict'
import PokemonIcon from '@/components/PokemonIcon'
import EffectTag from '@/components/EffectTag'

// The speed solver's common builds, one's against the other's, as tiles rather than a table: yours down (the fastest
// first, as yours sits above the Speed map), the opponent's across (the slowest first, as the map's axis), each pair a
// square as large as the two meet in the meta (yours' share times the opponent's), green where the order holds, hatched on a
// tie, an empty outline where it can't; an ink line between the tiles where the order
// stops holding, so its edge reads as a staircase. Each build's head its Speed, large, its points and nature after it, and
// its share a thin bar; tapped, it's used. Past each row and under each column, the share of the other's sets (every one the meta runs,
// not only these) it holds against. One side not worked out: a single row or column.
export interface PairBuild {
  /** Its place among its side's candidates. */
  i: number
  effect: NatureEffect
  points: number
  speed: number
  share: number | null
  /** The share of the other side's sets it holds against (a tie counting half); null where the other is one build. */
  odds: number | null
}
type Side = 'a' | 'b'
const props = defineProps<{
  a: { id: PokemonId; name: string }
  b: { id: PokemonId; name: string }
  rows: readonly PairBuild[]
  cols: readonly PairBuild[]
  /** How the pair at their places goes with the order. */
  fit: (i: number, j: number) => Fit
  pinned: Partial<Record<Side, number>>
  hovered: Partial<Record<Side, number>>
  canHover: boolean
}>()
const emit = defineEmits<{
  use: [s: Side, build: PairBuild]
  pin: [at: Partial<Record<Side, number>>]
  lit: [at: Partial<Record<Side, number>>]
}>()

const tip = (s: Side) => (props.canHover ? t(s === 'a' ? 'reverse.useTipYours' : 'reverse.useTip') : undefined)
/** How large a square is, of its cell, by how common it is next to the most common: at least a third. */
const sizeOf = (share: number, top: number) => 0.34 + 0.66 * Math.sqrt(share / top)
/** Each tile: how it goes, its size, and the ink edges where the order stops holding between it and the one beside it. */
const tiles = computed(() => {
  const ok = (r: number, c: number) => props.fit(props.rows[r]!.i, props.cols[c]!.i) !== 'no'
  const meet = (x: PairBuild, y: PairBuild) => (x.share ?? 1) * (y.share ?? 1)
  const top = Math.max(...props.rows.flatMap((x) => props.cols.map((y) => meet(x, y))), 1e-9)
  return props.rows.map((x, r) =>
    props.cols.map((y, c) => {
      const here = ok(r, c)
      const edge = (rr: number, cc: number) =>
        rr >= 0 && cc >= 0 && rr < props.rows.length && cc < props.cols.length && ok(rr, cc) !== here
      return {
        x,
        y,
        fit: props.fit(x.i, y.i),
        size: sizeOf(meet(x, y), top),
        edges: { t: edge(r - 1, c), r: edge(r, c + 1), b: edge(r + 1, c), l: edge(r, c - 1) },
      }
    }),
  )
})
/** One side's builds alone, the other being one build. */
const list = computed(() => {
  const one = (s: Side, builds: readonly PairBuild[], fit: (b: PairBuild) => Fit) => ({
    s,
    builds: builds
      .map((b) => ({ ...b, fit: fit(b), size: sizeOf(b.share ?? 1, topShare(builds)) }))
      .sort((x, y) => (y.share ?? 0) - (x.share ?? 0)),
  })
  if (props.cols.length === 1) return one('a', props.rows, (b) => props.fit(b.i, props.cols[0]!.i))
  if (props.rows.length === 1) return one('b', props.cols, (b) => props.fit(props.rows[0]!.i, b.i))
  return null
})
const topShare = (list: readonly PairBuild[]) => Math.max(...list.map((b) => b.share ?? 0), 1e-9)
const rowsTop = computed(() => topShare(props.rows))
const colsTop = computed(() => topShare(props.cols))
const rowOdds = computed(() => props.rows.some((b) => b.odds !== null))
const colOdds = computed(() => props.cols.some((b) => b.odds !== null))
const FIT_WORDS = { fits: 'reverse.fit.fits', tie: 'reverse.fit.tie', no: 'reverse.fit.no' } as const
const label = (b: PairBuild) => t('reverse.build', { n: b.points, speed: b.speed })
</script>

<template>
  <!-- The other one build: this one's in a row across the panel, each saying how it goes. A tap reads it on the map. -->
  <div v-if="list" class="singles">
    <button
      v-for="b in list.builds"
      :key="b.i"
      type="button"
      class="item"
      :class="[b.fit, { picked: pinned[list.s] === b.speed, hovered: hovered[list.s] === b.speed }]"
      :aria-pressed="pinned[list.s] === b.speed"
      @pointerenter="emit('lit', { [list.s]: b.speed })"
      @pointerleave="emit('lit', {})"
      @click="emit('pin', { [list.s]: b.speed })"
    >
      <span class="square"><span class="tile" :style="{ '--size': b.size }" /></span>
      <span class="speed">{{ b.speed }}</span>
      <span class="verdict">{{ t(FIT_WORDS[b.fit]) }}</span>
      <span class="pts"><EffectTag :effect="b.effect" /> {{ t('speed.points', { n: b.points }) }}</span>
      <span v-if="b.share !== null" class="item-share">{{ percent(b.share) }}</span>
    </button>
  </div>
  <div v-else class="pairs-wrap">
    <div
      class="pairs"
      :style="{
        '--cols': cols.length,
        gridTemplateColumns: `max-content repeat(${cols.length}, minmax(var(--least), 84px))${rowOdds ? ' max-content' : ''}`,
      }"
      role="grid"
      :aria-label="`${t('reverse.builds', { mon: b.name })} · ${t('reverse.buildsYours', { mon: a.name })}`"
    >
      <!-- The corner: yours, its builds down; over the columns, the opponent, its builds across. -->
      <div class="corner" role="presentation">
        <PokemonIcon :id="a.id" /><span class="axis-name">{{ a.name }}</span>
      </div>
      <!-- One column has no room for the name past the icon: the column grows to fit both on one line. -->
      <div class="axis-b" role="presentation">
        <PokemonIcon :id="b.id" /><span class="axis-name">{{ b.name }}</span>
      </div>
      <div v-if="rowOdds" class="odds-head" role="presentation">{{ t('reverse.bar.fits') }}</div>

      <!-- The opponent's builds, the slowest first. -->
      <button
        v-for="(y, c) in cols"
        :key="`c${y.i}`"
        v-tip="tip('b')"
        type="button"
        class="head col b"
        :class="{ picked: pinned.b === y.speed, hovered: hovered.b === y.speed }"
        :style="{ gridColumn: c + 2, gridRow: 2 }"
        :aria-label="label(y)"
        @click="emit('use', 'b', y)"
        @pointerenter="emit('lit', { b: y.speed })"
        @pointerleave="emit('lit', {})"
      >
        <span class="speed">{{ y.speed }}</span>
        <span class="pts"><EffectTag :effect="y.effect" /> {{ y.points }}</span>
        <span v-if="y.share !== null" class="share"
          ><span class="share-bar" :style="{ '--of': y.share / colsTop }" /><span class="share-pct">{{
            percent(y.share)
          }}</span></span
        >
        <ArrowUpRight class="use-hint" :size="12" aria-hidden="true" />
      </button>

      <!-- Yours, the fastest first: its head, its tiles against each of the opponent's, what it holds against. -->
      <template v-for="(row, r) in tiles" :key="`r${rows[r]!.i}`">
        <button
          v-tip="tip('a')"
          type="button"
          class="head row a"
          :class="{ picked: pinned.a === rows[r]!.speed, hovered: hovered.a === rows[r]!.speed }"
          :aria-label="label(rows[r]!)"
          @click="emit('use', 'a', rows[r]!)"
          @pointerenter="emit('lit', { a: rows[r]!.speed })"
          @pointerleave="emit('lit', {})"
        >
          <span class="speed">{{ rows[r]!.speed }}</span>
          <span class="pts"><EffectTag :effect="rows[r]!.effect" /> {{ rows[r]!.points }}</span>
          <span v-if="rows[r]!.share !== null" class="share"
            ><span class="share-bar" :style="{ '--of': rows[r]!.share! / rowsTop }" /><span class="share-pct">{{
              percent(rows[r]!.share!)
            }}</span></span
          >
          <ArrowUpRight class="use-hint" :size="12" aria-hidden="true" />
        </button>
        <button
          v-for="tile in row"
          :key="`t${tile.y.i}`"
          type="button"
          class="cell"
          :class="[
            tile.fit,
            {
              picked: pinned.a === tile.x.speed || pinned.b === tile.y.speed,
              hovered: hovered.a === tile.x.speed || hovered.b === tile.y.speed,
              'e-t': tile.edges.t,
              'e-r': tile.edges.r,
              'e-b': tile.edges.b,
              'e-l': tile.edges.l,
            },
          ]"
          :aria-label="`${label(tile.x)} · ${label(tile.y)}: ${t(FIT_WORDS[tile.fit])}`"
          @pointerenter="emit('lit', { a: tile.x.speed, b: tile.y.speed })"
          @pointerleave="emit('lit', {})"
          @click="emit('pin', { a: tile.x.speed, b: tile.y.speed })"
        >
          <span class="tile" :style="{ '--size': tile.size }" />
        </button>
        <span v-if="rowOdds" class="odds">
          <span class="odds-bar"><span class="odds-fill a" :style="{ '--of': rows[r]!.odds ?? 0 }" /></span
          ><span class="odds-pct">{{ wholeShare(rows[r]!.odds ?? 0) }}</span>
        </span>
      </template>

      <!-- Under each of the opponent's, what it holds against. -->
      <template v-if="colOdds">
        <div class="odds-head left" role="presentation">{{ t('reverse.bar.fits') }}</div>
        <span v-for="(y, c) in cols" :key="`o${y.i}`" class="odds col" :style="{ gridColumn: c + 2 }">
          <span class="odds-bar"><span class="odds-fill b" :style="{ '--of': y.odds ?? 0 }" /></span
          ><span class="odds-pct">{{ wholeShare(y.odds ?? 0) }}</span>
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* A build each, a cell: its Speed, what gives it, how common it is, and how it goes. */
.singles {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 6px;
  font-variant-numeric: tabular-nums;
}
.item {
  display: grid;
  --tile: 40px;
  grid-template-columns: var(--tile) auto minmax(0, 1fr);
  align-items: baseline;
  gap: 2px 8px;
  padding: 6px 9px;
  font: inherit;
  text-align: left;
  color: var(--text);
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.item:hover {
  background: var(--hover);
}
.item.picked {
  box-shadow: inset 0 0 0 2px var(--text);
}
.item:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.item > .speed {
  font-size: 1.15em;
  font-weight: bold;
}
.item > :is(.verdict, .item-share) {
  justify-self: end;
}
.square {
  display: grid;
  grid-row: span 2;
  place-items: center;
  align-self: center;
  width: var(--tile);
  height: var(--tile);
}
.item > .pts,
.item-share {
  font-size: 0.85em;
  white-space: nowrap;
}
.item-share {
  color: var(--muted);
}
.verdict {
  font-size: 0.9em;
  font-weight: bold;
}
.fits > .verdict {
  color: var(--good);
}
.no > .verdict {
  color: var(--bad);
}
/* Scrolling sideways where it doesn't fit, rather than the page; never up and down. Room round it for what spills a
   pixel or two (the edges between tiles, half outside their cells; a tile grown on hover), so that alone doesn't show
   a scroll bar. */
.pairs-wrap {
  max-width: calc(100% + 8px);
  margin: -4px;
  padding: 4px;
  overflow-x: auto;
  overflow-y: hidden;
}
/* Yours' heads, a tile per opponent's build, then what yours holds against; its rows a head, the tiles, the totals. */
.pairs {
  --least: 46px;
  --tile: 46px;
  display: grid;
  justify-content: center;
  grid-auto-rows: auto;
  align-items: stretch;
  font-variant-numeric: tabular-nums;
}
/* Whose builds go where: yours down the left (its color down the heads), the opponent's across (its color under its
   name). */
.corner,
.axis-b {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
.corner {
  grid-row: 1 / span 2;
  align-self: end;
  padding: 0 16px 12px 0;
}
.axis-b {
  grid-column: 2 / span var(--cols);
  justify-content: center;
  min-width: 0;
  padding-bottom: 4px;
}
.axis-name {
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.odds-head {
  grid-row: 1 / span 2;
  align-self: end;
  padding: 0 0 12px 20px;
  font-size: 0.8125em;
  color: var(--muted);
  white-space: nowrap;
}
.odds-head.left {
  grid-column: 1;
  grid-row: auto;
  align-self: start;
  padding: 10px 16px 0 0;
  text-align: right;
}
/* A build's head: its Speed, its points and nature, its share a short bar in its side's color over its number; a tap
   uses it, a faint arrow saying so on hover. */
.head {
  --side: var(--accent);
  position: relative;
  display: grid;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: none;
  cursor: pointer;
}
.head.b {
  --side: var(--opponent);
}
.head.col {
  grid-row: 2;
  justify-items: center;
  align-content: end;
  gap: 2px;
  padding: 4px 2px 10px;
}
.head.row {
  grid-template-columns: auto auto;
  grid-template-rows: auto auto;
  align-content: center;
  column-gap: 14px;
  padding: 4px 16px 4px 0;
}
.head .speed {
  font-size: 1.0625em;
  font-weight: bold;
  line-height: 1.15;
}
.head .pts {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-size: 0.8125em;
  color: var(--muted);
  white-space: nowrap;
}
.head.row .speed,
.head.row .pts {
  grid-column: 1;
}
.share {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  font-size: 0.8125em;
  color: var(--muted);
}
.head.row .share {
  grid-column: 2;
  grid-row: 1 / span 2;
  align-self: center;
  align-items: flex-end;
}
.head.col .share {
  margin-top: 4px;
}
.share-bar {
  position: relative;
  width: 36px;
  height: 4px;
  background: color-mix(in srgb, var(--side) 18%, transparent);
}
.share-bar::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--of) * 100%);
  background: var(--side);
}
.use-hint {
  position: absolute;
  top: 3px;
  right: 3px;
  color: var(--muted);
  opacity: 0;
}
.head:hover .use-hint,
.head:focus-visible .use-hint {
  opacity: 1;
}
.head:hover,
.head:focus-visible {
  outline: none;
  background: var(--hover);
}
.head:focus-visible,
.cell:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.head.picked {
  box-shadow: inset 0 0 0 2px var(--text);
}
.head.hovered:not(.picked) {
  background: color-mix(in srgb, var(--text) 6%, transparent);
}
/* A pair's cell: its square in the middle. */
.cell {
  position: relative;
  display: grid;
  place-items: center;
  height: 56px;
  padding: 0;
  font: inherit;
  background: none;
  border: none;
  cursor: pointer;
}
/* The order's edge, where it stops holding: an ink line on the boundary between two cells, half in each, so lines from
   neighbouring cells overlap at a turn rather than leaving a notch. */
.cell::after {
  content: '';
  position: absolute;
  inset: -1px;
  z-index: 1;
  pointer-events: none;
  border: 0 solid var(--ink);
}
.cell.e-t::after {
  border-top-width: 2px;
}
.cell.e-r::after {
  border-right-width: 2px;
}
.cell.e-b::after {
  border-bottom-width: 2px;
}
.cell.e-l::after {
  border-left-width: 2px;
}
/* Its tile: a real border, its fill kept inside it (a tie's stripes too). */
.tile {
  box-sizing: border-box;
  width: calc(var(--size) * var(--tile));
  aspect-ratio: 1;
  border: 1px solid color-mix(in srgb, var(--text) 40%, transparent);
}
.fits .tile {
  background: var(--fit-pale);
  border-color: var(--fit);
}
.tie .tile {
  background-image: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--text) 50%, transparent) 0 1.5px,
    transparent 1.5px 5px
  );
}
.cell:hover .tile {
  box-shadow: inset 0 0 0 2px var(--text);
}
/* A build pinned or hovered on the map: its row and column washed, as the heads are. */
.cell.hovered {
  background: color-mix(in srgb, var(--text) 6%, transparent);
}
.cell.picked {
  background: color-mix(in srgb, var(--text) 14%, transparent);
}
/* What a build holds against: a thin bar and its share; past each row, under each column. */
.odds {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding-left: 20px;
  font-size: 0.8125em;
}
.odds.col {
  flex-direction: column;
  gap: 3px;
  padding: 10px 0 0;
}
.odds-bar {
  position: relative;
  width: 44px;
  height: 4px;
  background: color-mix(in srgb, var(--text) 10%, transparent);
}
.odds.col .odds-bar {
  width: 36px;
}
.odds-fill {
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--of) * 100%);
  background: var(--good);
}
.odds-pct {
  color: var(--muted);
}
@media (max-width: 720px) {
  .pairs {
    --least: 36px;
    --tile: 34px;
  }
  /* One a line, all of it on it. */
  .singles {
    grid-template-columns: minmax(0, 1fr);
    gap: 4px;
  }
  .item {
    --tile: 24px;
    grid-template-columns: var(--tile) 2.3em minmax(0, 1fr) auto auto;
    column-gap: 6px;
    align-items: center;
    padding-block: 5px;
  }
  .square {
    grid-row: auto;
  }
  .item > .verdict {
    order: 1;
    min-width: 5.2em;
    font-size: 0.82em;
    text-align: right;
  }
  /* Its icon alone: its name is in the sentence over it. */
  .axis-name {
    display: none;
  }
  .corner,
  .head.row,
  .odds-head.left {
    padding-right: 8px;
  }
  .share-bar,
  .odds-bar {
    display: none;
  }
  .head.row {
    grid-template-columns: auto;
  }
  .head.row .share {
    grid-row: auto;
    grid-column: 1;
    align-items: flex-start;
  }
  /* Points alone at a neutral nature: its word has no room. */
  .head.col .pts > :deep(.nature-effect:not([role])) {
    display: none;
  }
  .head.col .pts {
    flex-wrap: wrap;
    justify-content: center;
    gap: 0;
    white-space: normal;
  }
  .odds {
    padding-left: 8px;
  }
  .odds-head {
    width: min-content;
    padding-left: 8px;
    white-space: normal;
  }
  .cell {
    height: 52px;
  }
}
</style>
