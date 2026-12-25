<script setup lang="ts">
import { computed, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { move } from '@/data/dex'
import { MOVES } from '@/data/moves'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Threat } from '@/lib/threats'
import TypeIcon from '@/components/TypeIcon'

// The danger ladder over the threats' table: a line of yours' whole HP, what it has lost first, as the table's bars, and
// each of the table's moves on it as its type's badge where the most it deals ends; at its end the KO, those with any
// chance of an OHKO over it, however far past, the least damage first. Badges landing on the same spot pile up, each still
// over its own. Drawn from the table's rows alone, nothing worked out again, and read out by the table, not here. What
// deals nothing is left out.
const props = defineProps<{
  /** The table's rows, those it shows. */
  rows: readonly Threat[]
  /** The HP yours has left, in percent. */
  hp: number
}>()

/** A badge's room, its gap included, and the most rows over the KO before it widens, up to `KO_SHARE` of the whole. */
const BADGE_W = 28
const LANE_H = 24
const KO_ROWS = 3
const KO_SHARE = 0.45
/** Half a badge at each end of the line, so none hangs past it: the scale runs between. */
const INSET = BADGE_W / 2

const root = useTemplateRef<HTMLElement>('root')
const { width } = useElementSize(root)

const byDamage = computed(() => props.rows.filter((r) => r.maxPct > 0).sort((a, b) => a.maxPct - b.maxPct))
const out = computed(() => byDamage.value.filter((r) => r.ohko > 0))
const koCols = computed(() => {
  const most = Math.max(1, Math.floor((width.value * KO_SHARE) / BADGE_W))
  return Math.min(most, Math.max(1, Math.ceil(out.value.length / KO_ROWS)))
})
const koWidth = computed(() => Math.max(40, koCols.value * BADGE_W + 6))
const lineWidth = computed(() => Math.max(0, width.value - koWidth.value))

const lost = computed(() => 100 - props.hp)
/** Where a share of yours' whole HP is along the line, in px. */
const at = (pct: number) => INSET + (Math.min(100, pct) / 100) * Math.max(0, lineWidth.value - 2 * INSET)

/** Each move that doesn't reach the KO, at its spot, in the lowest row with room there. */
const placed = computed(() => {
  const ends: number[] = []
  return byDamage.value
    .filter((r) => r.ohko <= 0)
    .map((r) => {
      const x = at(lost.value + r.maxPct)
      let lane = ends.findIndex((end) => end <= x - INSET)
      if (lane < 0) lane = ends.length
      ends[lane] = x + INSET
      return { r, x, lane }
    })
})
const height = computed(() => {
  const lanes = Math.max(1, Math.ceil(out.value.length / koCols.value), ...placed.value.map((p) => p.lane + 1))
  return lanes * LANE_H
})
/** The scale's marks: a quarter of its HP each, from what's left of it. */
const ticks = computed(() => [0, 25, 50, 75].filter((n) => n < props.hp))
const tip = (r: Threat) => `${refName(move(r.move))}: ${r.minPct.toFixed(0)}–${r.maxPct.toFixed(0)}%`
</script>

<template>
  <div class="ladder" aria-hidden="true">
    <p class="caption">{{ t('calc.threats.ladder') }}</p>
    <div ref="root" class="field">
      <template v-if="width">
        <div class="on-line" :style="{ width: `${lineWidth}px`, height: `${height}px` }">
          <span
            v-for="p in placed"
            :key="p.r.move"
            v-tip:threat-ladder="tip(p.r)"
            class="spot"
            :style="{ left: `${p.x}px`, bottom: `${p.lane * LANE_H}px` }"
            ><TypeIcon :type="MOVES[p.r.move].type"
          /></span>
        </div>
        <div class="over" :style="{ width: `${koWidth}px` }">
          <span v-for="r in out" :key="r.move" v-tip:threat-ladder="tip(r)" class="spot"
            ><TypeIcon :type="MOVES[r.move].type"
          /></span>
        </div>
        <div class="line" :style="{ width: `${lineWidth}px` }">
          <span v-if="lost > 0" class="lost" :style="{ width: `${at(lost)}px` }"></span>
          <span v-for="n in ticks" :key="n" class="tick" :style="{ left: `${at(lost + n)}px` }"></span>
        </div>
        <div class="ko-end" :class="{ some: out.length }" :style="{ width: `${koWidth}px` }"></div>
        <div class="scale">
          <template v-for="n in ticks" :key="n">
            <span v-if="n % 50 === 0" :style="{ left: `${at(lost + n)}px` }">{{ n }}%</span>
          </template>
          <b :class="{ some: out.length }" :style="{ left: `${lineWidth + koWidth / 2}px` }">{{
            t('calc.threats.ladderKo')
          }}</b>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.ladder {
  --icon-scale: 1;
  margin: 0 0 14px;
}
.caption {
  margin: 0 0 6px;
  font-size: 0.85em;
  color: var(--muted);
}
.field {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  min-height: 60px;
}
.on-line {
  position: relative;
  flex: none;
}
.spot {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
}
.on-line .spot {
  position: absolute;
  margin-left: -14px;
}
/* Over the KO, from the line up. */
.over {
  display: flex;
  flex: none;
  flex-wrap: wrap-reverse;
  align-content: flex-start;
  justify-content: center;
}
.line {
  position: relative;
  flex: none;
  height: 10px;
  background: var(--groove);
}
.line .lost {
  position: absolute;
  inset: 0 auto 0 0;
  background: repeating-linear-gradient(-45deg, var(--lost) 0 3px, var(--lost-alt) 3px 6px);
}
.tick {
  position: absolute;
  inset-block: 0;
  width: 2px;
  margin-left: -1px;
  background: var(--muted);
}
/* The line's end, a mark across it: in the opponent's color once a move gets there. */
.ko-end {
  position: relative;
  flex: none;
  height: 10px;
  background: var(--groove);
}
.ko-end::before {
  content: '';
  position: absolute;
  inset: -4px auto -4px 0;
  width: 2px;
  background: var(--text);
}
.ko-end.some {
  background: var(--opponent);
}
.scale {
  position: relative;
  flex: 0 0 100%;
  height: 16px;
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
  line-height: 18px;
  color: var(--muted);
}
.scale > * {
  position: absolute;
  transform: translateX(-50%);
}
.scale .some {
  color: var(--bad);
}
</style>
