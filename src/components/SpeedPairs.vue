<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import PokemonIcon from '@/components/PokemonIcon'
import EffectTag from '@/components/EffectTag'

// The speed solver's common builds, one's against the other's, as tiles rather than a table: yours down (the fastest
// first, as yours sits above the Speed map), the opponent's across (the slowest first, as the map's axis), each pair a
// tile, green where the order holds, hatched on a tie, empty where it can't; an ink line between the tiles where the order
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
/** Each tile: how it goes, and the ink edges where the order stops holding between it and the tile beside it. */
const tiles = computed(() => {
  const ok = (r: number, c: number) => props.fit(props.rows[r]!.i, props.cols[c]!.i) !== 'no'
  return props.rows.map((x, r) =>
    props.cols.map((y, c) => {
      const here = ok(r, c)
      const edge = (rr: number, cc: number) =>
        rr >= 0 && cc >= 0 && rr < props.rows.length && cc < props.cols.length && ok(rr, cc) !== here
      return {
        x,
        y,
        fit: props.fit(x.i, y.i),
        edges: { t: edge(r - 1, c), r: edge(r, c + 1), b: edge(r + 1, c), l: edge(r, c - 1) },
      }
    }),
  )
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
  <div class="pairs-wrap">
    <div
      class="pairs"
      :style="{
        '--cols': cols.length,
        gridTemplateColumns: `max-content ${cols.length === 1 ? 'minmax(var(--tile), max-content)' : `repeat(${cols.length}, minmax(var(--least), var(--tile)))`}${rowOdds ? ' max-content' : ''}`,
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
          <span class="tile" />
        </button>
        <span v-if="rowOdds" class="odds">
          <span class="odds-bar"><span class="odds-fill a" :style="{ '--of': rows[r]!.odds ?? 0 }" /></span
          ><span class="odds-pct">{{ percent(rows[r]!.odds ?? 0) }}</span>
        </span>
      </template>

      <!-- Under each of the opponent's, what it holds against. -->
      <template v-if="colOdds">
        <div class="odds-head left" role="presentation">{{ t('reverse.bar.fits') }}</div>
        <span v-for="(y, c) in cols" :key="`o${y.i}`" class="odds col" :style="{ gridColumn: c + 2 }">
          <span class="odds-bar"><span class="odds-fill b" :style="{ '--of': y.odds ?? 0 }" /></span
          ><span class="odds-pct">{{ percent(y.odds ?? 0) }}</span>
        </span>
      </template>
    </div>
  </div>
</template>

<style scoped>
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
  --tile: 72px;
  --least: 46px;
  display: grid;
  grid-auto-rows: auto;
  align-items: stretch;
  width: fit-content;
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
/* A pair's cell: its tile filling it but for a gap. */
.cell {
  position: relative;
  display: grid;
  place-items: center;
  height: 44px;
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
  width: calc(100% - 6px);
  height: calc(100% - 6px);
  background: var(--cell);
}
.cell.fits .tile {
  background: var(--fit-pale);
}
.cell.tie .tile {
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
    --least: 42px;
  }
  .corner,
  .head.row,
  .odds-head.left {
    padding-right: 8px;
  }
  .head.row {
    grid-template-columns: auto;
  }
  .head.row .share {
    grid-row: auto;
    grid-column: 1;
    flex-direction: row;
    gap: 5px;
  }
  .head.col .pts {
    white-space: normal;
    text-align: center;
    justify-content: center;
    flex-wrap: wrap;
  }
  .odds {
    padding-left: 8px;
  }
  .odds:not(.col) {
    flex-direction: column;
    gap: 3px;
    justify-content: center;
  }
  .odds-head {
    padding-left: 8px;
    white-space: normal;
  }
  .cell {
    height: 52px;
  }
}
</style>
