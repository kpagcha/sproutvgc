<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { createReusableTemplate } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { locale, t } from '@/i18n'
import { eventDate, type TrendPoint } from '@/lib/monEvents'
import AppLink from '@/components/AppLink'
import CountryFlag from '@/components/CountryFlag'
import ScrollRow from '@/components/ScrollRow.vue'

// A Pokémon's usage over the tournaments (`trendOf`), whatever events are picked: a line chart as its meta page's usage
// by month, oldest to latest on one scale from 0, each regulation named over its own. The official events a point each,
// leading to its standings there filtered to it; the online ones, when they count, a point per week on a fainter line
// of their own. The picked events' points in full, the rest faded. Sliding sideways where it doesn't fit (`ScrollRow`), the latest of
// those picked brought into view.
const props = defineProps<{ id: PokemonId; points: readonly TrendPoint[] }>()

const COL = 56
const PAD = 18
const PLOT = 96
const base = PAD + PLOT
const top = computed(() => Math.max(...props.points.map((p) => p.usage), 0.0001))
const cols = computed(() => props.points.map((p) => ({ ...p, y: base - (p.usage / top.value) * PLOT })))
const width = computed(() => cols.value.length * COL)
/** Each regulation's columns. */
const runs = computed(() => {
  const all: { regulation: string; start: number; cols: typeof cols.value }[] = []
  cols.value.forEach((c, i) => {
    const last = all.at(-1)
    if (last?.regulation === c.regulation) last.cols.push(c)
    else all.push({ regulation: c.regulation, start: i, cols: [c] })
  })
  return all
})
/** A line's stretches, from each of its points to the next, in full between two picked. */
const lines = computed(() =>
  [true, false].flatMap((official) => {
    const pts = cols.value.map((c, i) => ({ ...c, x: i * COL + COL / 2 })).filter((c) => !!c.event === official)
    return pts.slice(1).map((b, i) => {
      const a = pts[i]!
      return { key: b.key, d: `M${a.x},${a.y} L${b.x},${b.y}`, week: !official, on: a.on && b.on }
    })
  }),
)
const both = computed(() => cols.value.some((c) => c.event) && cols.value.some((c) => !c.event))
const tip = (c: TrendPoint) =>
  c.event
    ? t('tournamentMon.point', { event: c.event.name, date: eventDate(c.date), usage: percent(c.usage) })
    : t('tournamentMon.week', {
        date: eventDate(c.date),
        usage: percent(c.usage),
        n: c.teams.toLocaleString(locale.value),
      })

const [DefinePoint, ReusePoint] = createReusableTemplate<{ c: TrendPoint & { y: number } }>()
const chart = useTemplateRef<HTMLElement>('chart')
const lastOn = computed(() => cols.value.map((c) => c.on).lastIndexOf(true))
watch(
  [chart, lastOn, width],
  async () => {
    await nextTick()
    const el = chart.value?.parentElement
    if (!el) return
    const i = lastOn.value < 0 ? cols.value.length - 1 : lastOn.value
    el.scrollLeft = Math.max(0, (i + 1) * COL - el.clientWidth + 24)
  },
  { immediate: true },
)
</script>

<template>
  <div>
    <!-- A point: its usage over its mark (its tooltip over it), its day, and where an event was. -->
    <DefinePoint v-slot="{ c }">
      <span class="cell" :style="{ height: `${base + 4}px` }">
        <span class="value" data-tip-at :style="{ top: `${c.y - 18}px` }">{{ percent(c.usage) }}</span>
        <span class="dot" :style="{ top: `${c.y}px` }"></span>
      </span>
      <span class="label">{{ eventDate(c.date, false) }}</span>
      <span class="flag"><CountryFlag v-if="c.event?.category === 'official'" :code="c.event.country" /></span>
    </DefinePoint>
    <p v-if="both" class="legend muted">
      <span><span class="key" aria-hidden="true"></span>{{ t('tournamentMon.official') }}</span>
      <span><span class="key week" aria-hidden="true"></span>{{ t('tournamentMon.unofficial') }}</span>
    </p>
    <ScrollRow step-by=".cols > li" by-page no-wheel>
      <div ref="chart" class="chart" :style="{ width: `${width}px` }">
        <div class="regs">
          <span
            v-for="r in runs"
            :key="r.regulation"
            v-tip="t('meta.regulation', { reg: r.regulation })"
            class="reg"
            :style="{ width: `${r.cols.length * COL}px` }"
            >{{ r.cols.length > 1 ? t('meta.regulation', { reg: r.regulation }) : r.regulation }}</span
          >
        </div>
        <div class="plot">
          <svg class="svg" :width :height="base + 4" :viewBox="`0 0 ${width} ${base + 4}`" aria-hidden="true">
            <line
              v-for="r in runs.slice(1)"
              :key="r.regulation"
              class="divider"
              :x1="r.start * COL"
              :x2="r.start * COL"
              y1="0"
              :y2="base"
            />
            <line class="base" x1="0" :x2="width" :y1="base" :y2="base" />
            <path v-for="l in lines" :key="l.key" class="line" :class="{ week: l.week, on: l.on }" :d="l.d" />
          </svg>
          <ol class="cols" :aria-label="t('tournamentMon.events')">
            <li v-for="c in cols" :key="c.key" :class="{ on: c.on, week: !c.event }">
              <AppLink
                v-if="c.event"
                v-tip:mon-trend.at.slow="tip(c)"
                :to="{ name: 'tournament', params: { id: c.event.id }, query: { f: `pokemon:${id}` } }"
                class="col"
                :aria-label="tip(c)"
                ><ReusePoint :c
              /></AppLink>
              <span v-else v-tip:mon-trend.at.slow="tip(c)" class="col" role="img" :aria-label="tip(c)"
                ><ReusePoint :c
              /></span>
            </li>
          </ol>
        </div>
      </div>
    </ScrollRow>
  </div>
</template>

<style scoped>
.legend {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 16px;
  margin: 0 0 8px;
  font-size: 0.875em;
}
.key {
  display: inline-block;
  width: 18px;
  margin-right: 6px;
  vertical-align: middle;
  border-top: 2px solid var(--accent);
}
.key.week {
  border-top: 2px dashed var(--muted);
}
.chart {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.regs {
  display: flex;
}
/* The bands apart by a transparent border, so each spans exactly its events. */
.reg {
  flex: none;
  box-sizing: border-box;
  overflow: hidden;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--text) 4%, transparent);
  background-clip: padding-box;
  font-size: 0.85em;
  font-weight: bold;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.reg:not(:first-child) {
  border-left: 3px solid transparent;
}
.reg:not(:last-child) {
  border-right: 3px solid transparent;
}
.plot {
  position: relative;
}
.svg {
  position: absolute;
  top: 0;
  left: 0;
  overflow: visible;
  pointer-events: none;
}
.divider {
  stroke: var(--border);
  stroke-dasharray: 3 3;
}
.base {
  stroke: var(--border);
}
/* Faded but between two picked events. */
.line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2;
  opacity: 0.3;
}
.line.week {
  stroke: var(--muted);
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
}
.line.on {
  opacity: 1;
}
.cols {
  position: relative;
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}
.cols li {
  flex: none;
  width: 56px;
}
.col {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  color: inherit;
  text-decoration: none;
}
.cell {
  position: relative;
  align-self: stretch;
}
.value {
  position: absolute;
  left: 0;
  right: 0;
  font-size: 0.8em;
  line-height: 14px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}
.dot {
  position: absolute;
  left: 50%;
  width: 8px;
  height: 8px;
  border: 2px solid var(--accent);
  background: var(--panel);
  transform: translate(-50%, -50%);
}
.on .dot {
  background: var(--accent);
}
.week .dot {
  width: 6px;
  height: 6px;
  border-color: var(--muted);
}
.week.on .dot {
  background: var(--muted);
}
.label {
  font-size: 0.85em;
  white-space: nowrap;
}
.flag {
  min-height: 1em;
  line-height: 1;
}
/* The events not picked, for context: their text faded, their marks hollow. */
.cols li:not(.on) :is(.value, .label, .flag) {
  opacity: 0.55;
}
a.col:hover .label {
  color: var(--accent);
  text-decoration: underline;
}
</style>
