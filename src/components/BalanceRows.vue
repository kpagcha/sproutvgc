<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { move, pokemon, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import { FRAIL, type Lane, type Plotted, type Side } from '@/lib/teamBalance'
import CategoryIcon from '@/components/CategoryIcon'
import PokemonIcon from '@/components/PokemonIcon'

// The team builder's Bulk or Power chart (`TeamBalance`'s): a row a Pokémon, in the team's order, its two sides on one
// line, a badge each, joined, for how lopsided it is to show: how much of the meta it's bulkier than, or hits harder
// than, from none of it at the left to all at the right, a line down the rows at the meta's middle; then each side's
// number, red among the meta's frailest quarter. Attacking with moves, the move each is measured by is under its name.
// One that doesn't attack says so instead. Narrow, its line goes under its name. Compact (the pinned slot's dock), its
// icon stands for its name. What a mark stands for, its peak included, is its tooltip. With no meta (`none`) it says so.
const props = defineProps<{
  /** The team's Pokémon, by the slot each is in; `out`, left out of those brought to a battle. */
  team: { slot: number; pokemon: PokemonId; out?: boolean }[]
  lanes: Record<Side, Lane>
  defending: boolean
  /** The slots with no moves yet; any other off both lanes only supports. */
  unset?: readonly number[]
  tip: (p: Plotted, side: Side) => string
  /** What a side's badge says over its numbers, if anything. */
  sideTip?: (side: Side) => string | undefined
  state?: 'pending' | 'none'
  compact?: boolean
}>()
const SIDES = ['physical', 'special'] as const
/** Two marks nearer than a badge's width, on a line as long as these are, would cover each other: one goes up a little,
 * the other down. */
const tracks = useTemplateRef<HTMLElement[]>('tracks')
const { width } = useElementSize(() => tracks.value?.[0])
const near = computed(() => (width.value ? 26 / width.value : 0.07))
const pct = (x: number) => `${Math.round(x * 100)}%`
const name = (id: PokemonId) => splitForme(id, refName(pokemon(id))).species

const rows = computed(() =>
  props.team.map(({ slot, pokemon: id, out }) => {
    const sides = SIDES.map((side) => ({ side, p: props.lanes[side].points.find((x) => x.slot === slot) ?? null }))
    const ranks = sides.flatMap(({ p }) => (p && p.rank !== null ? [p.rank] : []))
    const moves = [...new Set(sides.flatMap(({ p }) => (p?.move ? [refName(move(p.move))] : [])))]
    return {
      slot,
      id,
      out,
      sides,
      from: Math.min(...ranks),
      to: Math.max(...ranks),
      near: ranks.length === 2 && Math.abs(ranks[0]! - ranks[1]!) < near.value,
      moves: moves.join(' · '),
      note: sides.some(({ p }) => p)
        ? ''
        : t(props.unset?.includes(slot) ? 'builder.balance.noMoves' : 'builder.balance.supportOnly'),
    }
  }),
)

/** A mark's tooltip: what the page says of it, and, where it hits harder at its peak, how it stands among the meta's
 * at theirs. */
function tipOf(p: Plotted, side: Side): string {
  if (!p.peak || p.peakRank == null) return props.tip(p, side)
  const phys = side === 'physical'
  const at = pct(p.peakRank)
  const peak = p.peakMove
    ? t(phys ? 'builder.balance.peakPhysMove' : 'builder.balance.peakSpecMove', {
        pct: at,
        move: refName(move(p.peakMove)),
      })
    : t(phys ? 'builder.balance.peakPhys' : 'builder.balance.peakSpec', { pct: at })
  return `${props.tip(p, side)} · ${peak}`
}
</script>

<template>
  <p v-if="state === 'none'" class="none muted">{{ t('builder.balance.noMeta') }}</p>
  <div v-else class="rows" :class="{ compact, pending: state === 'pending' }">
    <div class="head">
      <span class="caption muted">{{ t(defending ? 'builder.balance.shareDef' : 'builder.balance.shareAtk') }}</span>
      <span v-for="s in SIDES" :key="s" v-tip="sideTip?.(s)" class="over"
        ><CategoryIcon :category="s" :tip="false"
      /></span>
    </div>
    <ul>
      <li v-for="r in rows" :key="r.slot" class="row" :class="{ 'left-out': r.out }">
        <span class="mon">
          <PokemonIcon :id="r.id" />
          <span class="who"
            ><span class="name">{{ name(r.id) }}</span
            ><span v-if="r.moves" class="moves muted">{{ r.moves }}</span></span
          >
        </span>
        <span v-if="r.note" class="note muted">{{ r.note }}</span>
        <template v-else>
          <span ref="tracks" class="track">
            <span
              v-if="r.to > r.from"
              class="join"
              :style="{ left: pct(r.from), width: pct(r.to - r.from) }"
              aria-hidden="true"
            ></span>
            <template v-for="{ side, p } in r.sides" :key="side">
              <span
                v-if="p && p.rank !== null"
                v-tip:group="tipOf(p, side)"
                class="mark"
                :class="[side, { near: r.near }]"
                :style="{ left: pct(p.rank) }"
                role="img"
                :aria-label="tipOf(p, side)"
                ><CategoryIcon :category="side" :tip="false"
              /></span>
            </template>
          </span>
          <span
            v-for="{ side, p } in r.sides"
            :key="side"
            class="num"
            :class="{ off: !p || p.rank === null, frail: defending && p && p.rank !== null && p.rank <= FRAIL }"
            aria-hidden="true"
            >{{ p && p.rank !== null ? pct(p.rank) : '–' }}</span
          >
        </template>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.rows {
  --icon-scale: 0.85;
  font-size: 0.92em;
}
.rows ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.none {
  margin: 0;
}
.head,
.row {
  display: grid;
  grid-template-columns: 11.2em minmax(0, 1fr) 3.3em 3.3em;
  gap: 0 14px;
  align-items: center;
}
.head {
  padding-bottom: 6px;
}
.caption {
  grid-column: 1 / 3;
  font-size: 0.92em;
  line-height: 1.25;
}
.over {
  display: flex;
  justify-content: flex-end;
}
.row {
  min-height: 36px;
  border-top: 1px solid var(--line);
}
.mon {
  display: flex;
  gap: 6px;
  align-items: center;
  min-width: 0;
}
.who {
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 3px 0;
  line-height: 1.25;
}
.name {
  overflow: hidden;
  font-weight: bold;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.moves {
  font-size: 0.86em;
}
.note {
  grid-column: 2 / -1;
  margin-left: 12px;
}
/* The meta from its least to its most, its middle a line through the rows; room at its ends for a mark's half. */
.track {
  position: relative;
  align-self: stretch;
  margin: 0 12px;
}
.track::before {
  content: '';
  position: absolute;
  inset: calc(50% - 2px) 0 auto;
  height: 4px;
  background: var(--groove);
}
.track::after {
  content: '';
  position: absolute;
  inset: 0 auto 0 50%;
  border-left: 1px solid var(--muted);
}
.join {
  position: absolute;
  top: calc(50% - 2px);
  height: 4px;
  background: color-mix(in srgb, var(--accent) 65%, var(--muted));
}
.mark {
  position: absolute;
  top: 50%;
  z-index: 1;
  line-height: 0;
  transform: translate(-50%, -50%);
}
.mark.near.physical {
  margin-top: -6px;
}
.mark.near.special {
  margin-top: 6px;
}
.num {
  font-weight: bold;
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.num.off {
  font-weight: normal;
  color: var(--muted);
}
.num.frail {
  color: var(--bad);
}
/* The meta's side being worked out: the rows as they'll be, faint. */
.pending {
  opacity: 0.5;
}
/* Narrow, a row's line under its name. */
@media (max-width: 720px) {
  .rows:not(.compact) :is(.head, .row) {
    grid-template-columns: minmax(0, 1fr) 3.3em 3.3em;
  }
  .rows:not(.compact) .caption {
    grid-column: 1;
  }
  .rows:not(.compact) .row {
    padding: 3px 0 6px;
  }
  .rows:not(.compact) .note {
    margin: 0;
    text-align: right;
    white-space: nowrap;
  }
  .rows:not(.compact) .track {
    grid-row: 2;
    grid-column: 1 / -1;
    height: 26px;
  }
}
/* In the pinned slot's dock: a line each, its icon for its name. */
.compact :is(.head, .row) {
  grid-template-columns: auto minmax(0, 1fr) 3.1em 3.1em;
  gap: 0 8px;
}
.compact .row {
  min-height: 29px;
}
.compact .who {
  display: none;
}
</style>
