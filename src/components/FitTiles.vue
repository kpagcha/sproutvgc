<script setup lang="ts">
import { computed } from 'vue'
import { ArrowUpRight, ChevronsDown, ChevronsUp } from '@lucide/vue'
import { item, type ItemId, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { ReverseColumn, ReverseRow, SpreadSource } from '@/lib/damageReverse'
import { STATS } from '@/data/pokemon'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import { spreadParts } from '@/components/solverText'

// The damage solver's answer for the opponent as tiles, in the speed solver's style (`SpeedPairs`): its common spreads
// down, its items across (merged where alike; one column, Fits, where its items don't vary), each pair as the speed
// comparison's matchups are (`SpeedMatchups`): a faint frame of the whole, its tile inside as large as the share of the
// damage rolls fitting (by its square root), green, paler under half, its number on it; ruled out, the frame alone.
// Each spread's head its points in the stats in play, a column per stat named once over them (no slashes: the numbers line
// up down the rows), its nature's effect a double chevron after the points; its share a short bar in the opponent's color; tapped, the opponent is set to it (`use`). Each item's head its icons,
// what they are and their share on hover, its share a bar too.
const props = defineProps<{
  id: PokemonId
  name: string
  stats: readonly number[]
  rows: readonly ReverseRow[]
  columns: readonly ReverseColumn[]
  itemsVary: boolean
  /** A fitting tile's tooltip, by its share of the rolls. */
  fitTip: (f: number) => string
  canHover: boolean
  /** A tile can be pinned (`pin`), your side read against its builds alone; the one pinned, if any. */
  pinnable?: boolean
  pinned?: { r: number; c: number } | null
  /** Where its spreads came from: at its extremes, its rows have no share, said once over the table. */
  source?: SpreadSource
  /** The stone holder's name, its spreads standing in for its Mega's (`source` 'base'): the shares are its. */
  baseName?: string
}>()
const emit = defineEmits<{ use: [row: ReverseRow]; pin: [at: { r: number; c: number } | null] }>()
const isPinned = (r: number, c: number) => props.pinned?.r === r && props.pinned.c === c
const tap = (r: number, c: number) => props.pinnable && emit('pin', isPinned(r, c) ? null : { r, c })

const oneCol = computed(() => !props.itemsVary || props.columns.length === 1)
/** Whether any row has a share: with none (its extremes, or its points as set with no spreads), no column of them. */
const hasShares = computed(() => props.rows.some((r) => r.share !== null))
/** Its column: the shares, or, with none, only for the nearest fit's label, unheaded. */
const shareCol = computed(() => hasShares.value || props.rows.some((r) => r.nearest))
/** The heads' columns: a stat's each, then its share's; the tiles' after them. */
const headSpan = computed(() => props.stats.length + (shareCol.value ? 1 : 0))
/** The shares' heading: another Pokémon's sets' where its spreads stand in, named. */
const shareHead = computed(() =>
  !hasShares.value
    ? ''
    : props.source === 'base'
      ? t('calc.reverse.basePct', { base: props.baseName ?? '' })
      : t('calc.reverse.setsPct'),
)
const shareHeadTip = computed(() =>
  props.source === 'base' && hasShares.value
    ? t('calc.reverse.basePctTip', { base: props.baseName ?? '', mon: props.name })
    : undefined,
)
const tiles = computed(() =>
  props.rows.map((x) =>
    props.columns.map((_, c) => {
      const fit = x.fits[c]!
      return { c, fit, kind: fit >= 0.5 ? 'fits' : fit > 0 ? 'some' : 'no', size: Math.sqrt(fit) }
    }),
  ),
)
const topShare = (list: readonly { share: number | null }[]) => Math.max(...list.map((b) => b.share ?? 0), 1e-9)
const rowsTop = computed(() => topShare(props.rows))
const colsTop = computed(() => topShare(props.columns))
/** A tile's number, cut to fit: "100%", "14.2%", "<1%". */
const tilePct = (f: number) => (f >= 1 ? '100%' : f <= 0 ? '0%' : f < 0.01 ? '<1%' : percent(f))
const itemName = (id: ItemId | null) => (id ? refName(item(id)) : t('builder.noItem'))
const columnTip = (c: ReverseColumn) =>
  [c.items.map(itemName).join(', '), c.share ? t('calc.reverse.itemTip', { pct: percent(c.share) }) : '']
    .filter(Boolean)
    .join(' · ')
/** A row's head's tooltip: why it has no share, where it hasn't one, then what tapping it does. */
const rowTip = (r: ReverseRow) =>
  [
    r.share === 0
      ? t('calc.reverse.notRunTip')
      : r.share === null && !r.nearest
        ? t(props.source === 'extremes' ? 'calc.reverse.extremeTip' : 'calc.reverse.noShareTip')
        : '',
    t('calc.reverse.useTip'),
  ]
    .filter(Boolean)
    .join(' ')
const spreadOf = (r: ReverseRow) => spreadParts(r.nature, r.points, props.stats)
const statName = (s: number) => t(`stat.${STATS[s]!}`)
/** A spread read out: "32 HP, 25 Atk (raised by its nature), 9 Def". */
const spreadLabel = (r: ReverseRow) =>
  spreadOf(r)
    .map(
      (p) => `${p.n} ${statName(p.stat)}${p.effect !== 'neutral' ? ` (${t(`calc.reverse.nature.${p.effect}`)})` : ''}`,
    )
    .join(', ')
</script>

<template>
  <div class="tiles-wrap">
    <div
      class="tiles"
      :style="{
        '--cols': columns.length,
        gridTemplateColumns: `repeat(${headSpan}, max-content) ${oneCol ? 'minmax(var(--tile-w), max-content)' : `repeat(${columns.length}, var(--tile-w))`}`,
      }"
      role="grid"
      :aria-label="t('reverse.builds', { mon: name })"
    >
      <!-- The corner: its spreads down; over the columns, its items across. -->
      <div class="corner" role="presentation" :style="{ gridColumn: `1 / span ${headSpan}` }">
        <span class="corner-name"
          ><PokemonIcon :id /><span class="axis-name">{{ t('calc.reverse.spread') }}</span></span
        >
        <!-- The stats in play, named once, over the heads' columns under them; then what the shares are. -->
        <span v-for="st in stats" :key="st" class="stat-name" :class="{ nat: st !== 0 }">{{ statName(st) }}</span>
        <span v-if="shareCol" v-tip="shareHeadTip" class="stat-name share-name">{{ shareHead }}</span>
      </div>
      <div class="axis-b" role="presentation" :style="{ gridColumn: `${headSpan + 1} / span ${columns.length}` }">
        <span class="axis-name">{{ oneCol ? t('calc.reverse.fits') : t('builder.item') }}</span>
      </div>

      <!-- Its items, the most run first. -->
      <template v-if="!oneCol">
        <span
          v-for="(c, ci) in columns"
          :key="`c${ci}`"
          v-tip="columnTip(c)"
          class="head col"
          :class="{ lit: pinned?.c === ci }"
          :style="{ gridColumn: ci + headSpan + 1, gridRow: 2 }"
          role="img"
          tabindex="0"
          :aria-label="columnTip(c)"
        >
          <span class="items">
            <template v-for="it in c.items.length > 2 ? c.items.slice(0, 1) : c.items" :key="it ?? '-'">
              <ItemIcon v-if="it" :id="it" />
              <span v-else class="muted no-item">{{ itemName(null) }}</span>
            </template>
            <span v-if="c.items.length > 2" class="more-items">+{{ c.items.length - 1 }}</span>
          </span>
          <span v-if="c.share" class="share"
            ><span class="share-bar" :style="{ '--of': c.share / colsTop }" /><span class="share-pct">{{
              percent(c.share)
            }}</span></span
          >
        </span>
      </template>
      <span v-else class="head col" :style="{ gridColumn: headSpan + 1, gridRow: 2 }" aria-hidden="true" />

      <!-- Its spreads: the head, a tile per item. -->
      <template v-for="(row, ri) in tiles" :key="`r${ri}`">
        <button
          v-tip="canHover ? rowTip(rows[ri]!) : undefined"
          type="button"
          class="head row"
          :class="{ lit: pinned?.r === ri }"
          :style="{ gridColumn: `1 / span ${headSpan}` }"
          :aria-label="spreadLabel(rows[ri]!)"
          @click="emit('use', rows[ri]!)"
        >
          <span v-for="p in spreadOf(rows[ri]!)" :key="p.stat" class="stat-num" aria-hidden="true"
            >{{ p.n
            }}<span v-if="p.stat !== 0" class="eff-slot"
              ><component
                :is="p.effect === 'up' ? ChevronsUp : ChevronsDown"
                v-if="p.effect !== 'neutral'"
                :size="12"
                :stroke-width="2.5" /></span
          ></span>
          <span v-if="rows[ri]!.share" class="share"
            ><span class="share-bar" :style="{ '--of': rows[ri]!.share! / rowsTop }" /><span class="share-pct">{{
              percent(rows[ri]!.share!)
            }}</span></span
          >
          <span v-else-if="rows[ri]!.nearest" class="muted note">{{
            t(source === 'extremes' ? 'calc.reverse.fewest' : 'calc.reverse.nearest')
          }}</span>
          <span v-else-if="hasShares" class="muted note">—</span>
          <span v-else-if="shareCol" class="note" />
          <ArrowUpRight class="use-hint" :size="12" aria-hidden="true" />
        </button>
        <!-- One to read your strips against, a button; else its number alone. -->
        <component
          :is="pinnable ? 'button' : 'span'"
          v-for="tile in row"
          :key="`t${tile.c}`"
          class="cell"
          :class="[tile.kind, { picked: isPinned(ri, tile.c), pinnable }]"
          :aria-pressed="pinnable ? isPinned(ri, tile.c) : undefined"
          @click="tap(ri, tile.c)"
          :style="{ '--size': tile.size }"
          :type="pinnable ? 'button' : undefined"
          :role="pinnable ? undefined : 'img'"
          :aria-label="tile.fit > 0 ? fitTip(tile.fit) : t('reverse.fit.no')"
        >
          <span class="frame" aria-hidden="true"><span class="tile" /></span>
          <span class="cell-text">{{ tilePct(tile.fit) }}</span>
        </component>
      </template>
    </div>
  </div>
</template>

<style scoped>
/* Scrolling sideways where it doesn't fit, rather than the page. */
.tiles-wrap {
  max-width: calc(100% + 8px);
  margin: -4px;
  padding: 4px;
  overflow-x: auto;
  overflow-y: hidden;
}
.tiles {
  --tile-w: 64px;
  /* The space between a spread head's columns: every one alike, each column as wide as its widest. */
  --col-gap: 12px;
  display: grid;
  align-items: stretch;
  width: max-content;
  font-variant-numeric: tabular-nums;
}
/* What goes where: its spreads down the left, its items across, a hairline under them. */
.corner,
.axis-b {
  display: flex;
  align-items: center;
  gap: 6px;
  font-weight: bold;
}
/* The corner and every spread's head share the columns (`subgrid`): a stat's each, then its share's, each as wide as
   its widest, the same space before each but the first; so the numbers line up down the rows, evenly spaced. */
.corner {
  display: grid;
  grid-row: 1 / span 2;
  grid-template-columns: subgrid;
  align-content: end;
  row-gap: 8px;
  padding: 0 22px 8px 10px;
}
.corner-name {
  display: flex;
  grid-column: 1 / -1;
  align-items: center;
  gap: 6px;
}
.stat-name {
  font-size: 0.8125em;
  font-weight: normal;
  color: var(--muted);
  text-align: center;
  white-space: nowrap;
}
.stat-name + .stat-name,
.stat-num + .stat-num,
.stat-num + .share,
.stat-num + .note {
  margin-left: var(--col-gap);
}
.stat-num {
  display: flex;
  align-items: center;
  justify-content: center;
  font-weight: bold;
}
/* After a stat a nature can change, the chevron's slot, kept whether there's one or not, so the numbers line up. */
.eff-slot {
  display: inline-flex;
  flex: none;
  width: 12px;
  margin-left: 1px;
}
.axis-b {
  justify-content: center;
  margin: 0 6px 8px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--line);
}
.axis-name {
  white-space: nowrap;
}
.head {
  position: relative;
  display: grid;
  font: inherit;
  color: var(--text);
  text-align: left;
  background: none;
  border: none;
}
.head.col {
  justify-items: center;
  align-content: end;
  gap: 4px;
  padding: 4px 2px 10px;
}
.head.row {
  grid-template-columns: subgrid;
  align-items: center;
  padding: 4px 22px 4px 10px;
  cursor: pointer;
}
.items {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.no-item {
  font-size: 0.8125em;
  white-space: nowrap;
}
.more-items {
  font-size: 0.8125em;
  color: var(--muted);
}
/* Its share, a short quiet bar over its number. */
.share {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 3px;
  font-size: 0.8125em;
  color: var(--muted);
}
.head.row .share {
  align-items: center;
}
.note {
  justify-self: center;
  font-size: 0.8125em;
  line-height: 1.2;
  text-align: center;
}
.share-bar {
  position: relative;
  width: 36px;
  height: 4px;
  background: var(--groove);
}
.share-bar::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 0;
  width: calc(var(--of) * 100%);
  background: var(--muted);
}
.use-hint {
  position: absolute;
  top: 3px;
  right: 3px;
  color: var(--muted);
  opacity: 0;
}
.head.row:hover .use-hint,
.head.row:focus-visible .use-hint {
  opacity: 1;
}
.head.row:hover,
.head.row:focus-visible {
  outline: none;
  background: var(--hover);
}
.head.row:focus-visible {
  box-shadow: inset 0 0 0 3px var(--focus);
}
/* Pinned, as the speed solver's: its row's and column's heads washed, the tile's frame in ink. */
.head.lit {
  background: color-mix(in srgb, var(--sel-quiet) 30%, transparent);
}
.cell.pinnable {
  cursor: pointer;
}
.cell.pinnable:hover .frame {
  border-color: color-mix(in srgb, var(--text) 40%, transparent);
}
.cell.picked .frame {
  border: 2px solid var(--text);
}
/* A pair's cell, as the speed comparison's matchups: a faint frame of the whole, its tile inside as large as the share
   of the rolls fitting, its number on it. */
.cell {
  position: relative;
  display: grid;
  place-items: center;
  height: var(--tile-w);
  padding: 0;
  font: inherit;
  color: inherit;
  background: none;
  border: 0;
}
.cell:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.frame {
  display: grid;
  place-items: center;
  box-sizing: border-box;
  width: calc(var(--tile-w) - 12px);
  aspect-ratio: 1;
  border: 1px solid color-mix(in srgb, var(--text) 14%, transparent);
}
.tile {
  box-sizing: border-box;
  width: calc(var(--size) * (var(--tile-w) - 14px));
  aspect-ratio: 1;
  background-clip: padding-box;
  border: 1px solid transparent;
}
.cell.fits .tile,
.cell.some .tile {
  background-color: var(--m2-bg);
  border-color: color-mix(in srgb, var(--m2-fg) 40%, transparent);
}
/* Under half the rolls: a paler green, the size saying how much. */
.cell.some .tile {
  background-color: color-mix(in srgb, var(--m2-bg) 55%, var(--panel));
}
.cell-text {
  position: absolute;
  font-size: 0.8125em;
  font-weight: bold;
  color: var(--muted);
}
.cell.fits .cell-text {
  color: var(--m2-fg);
}
</style>
