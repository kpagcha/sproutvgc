<script setup lang="ts">
import { computed } from 'vue'
import { move, pokemon, type PokemonId } from '@/data/dex'
import { splitForme } from '@/data/pokemon'
import { refName } from '@/i18n/refName'
import type { Lane, Plotted, Side } from '@/lib/teamBalance'
import { balanceLook, HIGH, LOW } from '@/dev/balanceLook'
import CategoryIcon from '@/components/CategoryIcon'
import PokemonIcon from '@/components/PokemonIcon'

// Dev only: the team builder's Bulk and Power as a row a Pokémon, in the team's order: how much of the meta it's bulkier
// than, or hits harder than, on each side, a number each. As bars, a column a side; or on one line, a badge a side,
// joined, for how lopsided it is to show. A line marks the middle of the meta. Its outer quarter's in red (frail).
const props = defineProps<{
  lanes: Record<Side, Lane>
  team: PokemonId[]
  support: PokemonId[]
  unset: PokemonId[]
  defending: boolean
  pending: boolean
  tip: (p: Plotted, side: Side) => string
}>()
const SIDES = ['physical', 'special'] as const
const LABEL = { physical: 'Physical', special: 'Special' }
const pct = (x: number) => `${Math.round(x * 100)}%`
const name = (id: PokemonId) => splitForme(id, refName(pokemon(id))).species
const rows = computed(() =>
  props.team.map((id) => {
    const at = (s: Side) => props.lanes[s].points.find((p) => p.pokemon === id && p.rank !== null) ?? null
    const sides = SIDES.map((side) => ({ side, p: at(side) }))
    const ranks = sides.flatMap(({ p }) => (p ? [p.rank!] : []))
    return {
      id,
      sides,
      from: Math.min(...ranks),
      to: Math.max(...ranks),
      note: ranks.length ? '' : props.unset.includes(id) ? 'No moves yet' : props.support.includes(id) ? 'Support' : '',
    }
  }),
)
const caption = computed(() =>
  props.defending ? 'Bulkier than this share of the meta' : 'Hits harder than this share of the meta',
)
const tone = (r: number) => (props.defending && r <= LOW ? 'low' : r >= HIGH ? 'high' : '')
</script>

<template>
  <div class="rows" :class="[balanceLook, { pending }]">
    <div class="head" aria-hidden="true">
      <span class="caption muted">{{ caption }}</span>
      <template v-if="balanceLook === 'bars'">
        <span v-for="s in SIDES" :key="s" class="side"><CategoryIcon :category="s" :tip="false" />{{ LABEL[s] }}</span>
      </template>
      <template v-else>
        <span></span>
        <span v-for="s in SIDES" :key="s" class="over"><CategoryIcon :category="s" :tip="false" /></span>
      </template>
    </div>
    <div v-for="r in rows" :key="r.id" class="row">
      <span class="mon"
        ><PokemonIcon :id="r.id" /><span class="name">{{ name(r.id) }}</span></span
      >
      <span v-if="r.note" class="note muted">{{ r.note }}</span>
      <template v-else-if="balanceLook === 'bars'">
        <span v-for="{ side, p } in r.sides" :key="side" class="cell">
          <span class="cell-badge"><CategoryIcon :category="side" :tip="false" /></span>
          <template v-if="p">
            <span v-tip="tip(p, side)" class="track"
              ><span class="fill" :class="tone(p.rank!)" :style="{ width: pct(p.rank!) }"></span
            ></span>
            <b class="num" :class="tone(p.rank!)">{{ pct(p.rank!) }}</b>
            <span v-if="p.move" class="move muted">{{ refName(move(p.move)) }}</span>
          </template>
          <span v-else class="none muted" aria-label="No attacks">–</span>
        </span>
      </template>
      <template v-else>
        <span class="track one">
          <span class="join" :style="{ left: pct(r.from), width: pct(r.to - r.from) }"></span>
          <template v-for="{ side, p } in r.sides" :key="side">
            <span v-if="p" v-tip="tip(p, side)" class="mark" :style="{ left: pct(p.rank!) }"
              ><CategoryIcon :category="side" :tip="false"
            /></span>
          </template>
        </span>
        <template v-for="{ side, p } in r.sides" :key="side"
          ><b v-if="p" class="num" :class="tone(p.rank!)">{{ pct(p.rank!) }}</b
          ><span v-else class="num muted">–</span></template
        >
      </template>
    </div>
  </div>
</template>

<style scoped>
.rows {
  --icon-scale: 0.85;
  font-size: 0.92em;
}
.pending {
  opacity: 0.5;
}
.head,
.row {
  display: grid;
  grid-template-columns: 11.2em minmax(0, 1fr) minmax(0, 1fr);
  gap: 0 22px;
  align-items: center;
}
.rows.line :is(.head, .row) {
  grid-template-columns: 11.2em minmax(0, 1fr) 3.3em 3.3em;
}
.head {
  align-items: end;
  padding-bottom: 6px;
}
.caption {
  font-size: 0.88em;
  line-height: 1.25;
}
.side {
  display: inline-flex;
  gap: 7px;
  align-items: center;
  font-weight: bold;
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
.name {
  overflow: hidden;
  font-weight: bold;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.note {
  grid-column: 2 / -1;
}
.cell {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 3.3em;
  gap: 0 9px;
  align-items: center;
}
.cell-badge {
  display: none;
}
/* The meta from its least to its most, its middle a line through it. */
.track {
  position: relative;
  display: block;
  height: 8px;
  background: var(--groove);
}
.track::after {
  content: '';
  position: absolute;
  inset: -4px auto -4px 50%;
  border-left: 1px solid var(--muted);
}
.fill {
  position: absolute;
  inset: 0 auto 0 0;
  background: color-mix(in srgb, var(--accent) 65%, var(--muted));
}
.fill.low {
  background: var(--bad);
}
.num {
  text-align: right;
  font-variant-numeric: tabular-nums;
}
.num.low {
  color: var(--bad);
}
.move {
  grid-column: 1 / -1;
  font-size: 0.86em;
}
.row:has(.move) {
  padding: 6px 0;
}
.none {
  grid-column: 2;
  text-align: right;
}
.track.one {
  height: 4px;
  margin: 0 12px;
}
.track.one::after {
  inset: -14px auto -14px 50%;
}
.join {
  position: absolute;
  inset: 0 auto 0 auto;
  background: color-mix(in srgb, var(--accent) 65%, var(--muted));
}
.mark {
  position: absolute;
  top: 50%;
  z-index: 1;
  line-height: 0;
  transform: translate(-50%, -50%);
}
.rows.line :is(.head, .row) {
  column-gap: 14px;
}
/* On phones: its bars one over the other, each after its side's badge; on one line, the line under its name. */
@media (max-width: 720px) {
  .rows.bars .head {
    grid-template-columns: minmax(0, 1fr);
  }
  .rows.bars .head .side {
    display: none;
  }
  .rows.bars .row {
    grid-template-columns: 9.6em minmax(0, 1fr);
    gap: 0 10px;
    padding: 5px 0;
  }
  .rows.bars .row .mon {
    grid-row: 1 / 3;
  }
  .rows.bars .row .cell {
    grid-column: 2;
    grid-template-columns: auto minmax(0, 1fr) 3.3em;
    min-height: 25px;
  }
  .cell-badge {
    display: inline-flex;
  }
  .rows.bars .move {
    grid-column: 2 / -1;
  }
  .rows.bars .none {
    grid-column: 3;
  }
  .name {
    font-size: 0.9em;
  }
  .rows.line :is(.head, .row) {
    grid-template-columns: minmax(0, 1fr) 3.3em 3.3em;
  }
  .rows.line .head > :nth-child(2) {
    display: none;
  }
  .rows.line .row {
    padding: 4px 0 13px;
  }
  .rows.line .track.one {
    grid-row: 2;
    grid-column: 1 / -1;
    margin-top: 10px;
  }
  .rows.line .track.one::after {
    inset-block: -9px;
  }
}
</style>
