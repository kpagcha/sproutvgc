<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import ScrollRow from '@/components/ScrollRow.vue'

// A Pokémon's usage by month, a low line chart: a column per month, oldest to latest on one scale from 0, one line
// across the regulations, broken only where a month has none, each regulation named under its months, as a second
// row of the axis, the area under the line cut where it ends, each month's usage over its point; the month shown (`current`, else the latest) standing out, with its
// rank after its name. A month's dates, usage and rank are its tooltip. The
// columns fill the row while they fit; past that it slides sideways (`ScrollRow`), the month shown (else the latest)
// brought into view.
export interface UsageMonth {
  id: string
  regulation: string
  /** Its short name ("Sep"), and its dates in full. */
  label: string
  dates: string
  rank?: number
  usage?: number
  current: boolean
}
const props = defineProps<{ months: readonly UsageMonth[]; label: string }>()

const COL_MIN = 54
const PAD = 24
const PLOT = 44
const BASE = PAD + PLOT
const box = useTemplateRef<HTMLElement>('box')
const { width: room } = useElementSize(box)
/** A column's width: an even part of the row (less `ScrollRow`'s own room at its end), or as narrow as they go. */
const col = computed(() => Math.max(COL_MIN, (room.value - 12) / props.months.length))
const width = computed(() => col.value * props.months.length)
const runs = computed(() => {
  const all: { regulation: string; start: number; n: number }[] = []
  props.months.forEach((x, i) => {
    const last = all.at(-1)
    if (last?.regulation === x.regulation) last.n++
    else all.push({ regulation: x.regulation, start: i, n: 1 })
  })
  return all
})
/** The month that stands out: the one shown, else the latest. */
const main = computed(() => {
  const at = props.months.findIndex((x) => x.current)
  return at < 0 ? props.months.length - 1 : at
})
const top = computed(() => Math.max(...props.months.map((x) => x.usage ?? 0), 0.0001))
const ys = computed(() => props.months.map((x) => (x.usage === undefined ? null : BASE - (x.usage / top.value) * PLOT)))
const paths = computed(() => {
  const lines: string[] = []
  const areas: string[] = []
  let seg: { x: number; y: number }[] = []
  const flush = () => {
    if (seg.length > 1) {
      const d = seg.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ')
      lines.push(d)
      areas.push(`${d} L${seg.at(-1)!.x},${BASE} L${seg[0]!.x},${BASE} Z`)
    }
    seg = []
  }
  ys.value.forEach((y, i) => {
    if (y === null) flush()
    else seg.push({ x: (i + 0.5) * col.value, y })
  })
  flush()
  return { lines, areas }
})
const tip = (x: UsageMonth) =>
  x.usage === undefined
    ? t('usageMon.monthNone', { dates: x.dates })
    : t('usageMon.month', { dates: x.dates, usage: percent(x.usage), rank: x.rank ?? '' })

const chart = useTemplateRef<HTMLElement>('chart')
watch(
  [chart, () => props.months, width],
  async () => {
    await nextTick()
    const el = chart.value?.parentElement
    if (!el) return
    el.scrollLeft = Math.max(0, (main.value + 1) * col.value - el.clientWidth + 28)
  },
  { immediate: true },
)
</script>

<template>
  <div ref="box" class="usage-months">
    <ScrollRow step-by=".cols > li" by-page no-wheel>
      <div ref="chart" class="chart" :style="{ width: `${width}px` }">
        <div class="plot">
          <svg class="svg" :width :height="BASE + 6" :viewBox="`0 0 ${width} ${BASE + 6}`" aria-hidden="true">
            <line class="base" x1="0" :x2="width" :y1="BASE" :y2="BASE" />
            <path v-for="(d, i) in paths.areas" :key="`a${i}`" class="area" :d="d" />
            <!-- A regulation's end: the filled area and the axis cut there, the line going on over it. -->
            <line
              v-for="r in runs.slice(1)"
              :key="r.start"
              class="cut"
              :x1="r.start * col"
              :x2="r.start * col"
              y1="0"
              :y2="BASE + 2"
            />
            <path v-for="(d, i) in paths.lines" :key="`l${i}`" class="line" :d="d" />
          </svg>
          <ol class="cols" :aria-label="label">
            <li
              v-for="(x, i) in months"
              :key="x.id"
              v-tip:usage-months.at.slow="tip(x)"
              :class="{ current: i === main }"
              :style="{ width: `${col}px` }"
              tabindex="0"
              :aria-label="tip(x)"
            >
              <span class="cell" :style="{ height: `${BASE + 6}px` }">
                <span v-if="x.usage !== undefined" class="value" :style="{ top: `${ys[i]! - 7}px` }">{{
                  percent(x.usage)
                }}</span>
                <span class="dot" :class="{ none: ys[i] === null }" data-tip-at :style="{ top: `${ys[i] ?? BASE}px` }">
                </span>
              </span>
              <span class="month"
                >{{ x.label }}<template v-if="i === main && x.rank"> #{{ x.rank }}</template></span
              >
            </li>
          </ol>
        </div>
        <!-- The regulations, a second row of the axis: each named under its months. -->
        <div class="regs" aria-hidden="true">
          <span
            v-for="r in runs"
            :key="r.start"
            class="reg"
            :class="{ now: main >= r.start && main < r.start + r.n }"
            :style="{ width: `${r.n * col}px` }"
            ><span class="reg-name">{{
              r.n * col > 110 ? t('meta.regulation', { reg: r.regulation }) : r.regulation
            }}</span></span
          >
        </div>
      </div>
    </ScrollRow>
  </div>
</template>

<style scoped>
.usage-months {
  min-width: 0;
}
.chart {
  /* Room for the latest month's name and rank past its column. */
  box-sizing: content-box;
  padding-right: 8px;
}
.regs {
  display: flex;
  margin-top: 2px;
}
.reg {
  flex: none;
  font-size: 0.75em;
  line-height: 1.4;
  text-align: center;
  color: var(--muted);
}
/* In sight while any of its months is, slid sideways. */
.reg-name {
  position: sticky;
  left: 24px;
  right: 24px;
  display: inline-block;
  white-space: nowrap;
}
.reg.now {
  font-weight: bold;
  color: var(--text);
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
.cut {
  stroke: var(--panel);
  stroke-width: 8;
}
.base {
  stroke: var(--border);
}
.area {
  fill: color-mix(in srgb, var(--accent) 12%, transparent);
}
.line {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2;
  stroke-linejoin: round;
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
  display: flex;
  flex-direction: column;
  align-items: center;
}
.cell {
  position: relative;
  align-self: stretch;
}
/* Its usage, its foot just over its point. */
.value {
  position: absolute;
  left: 50%;
  translate: -50% -100%;
  font-size: 0.75em;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.current .value {
  padding: 0 5px;
  font-size: 0.95em;
  font-weight: bold;
  color: var(--accent-text);
  background: var(--accent);
}
.dot {
  position: absolute;
  left: 50%;
  width: 7px;
  height: 7px;
  border: 2px solid var(--accent);
  background: var(--panel);
  translate: -50% -50%;
}
.dot.none {
  border-color: var(--border);
}
li:is(:hover, .current) .dot:not(.none) {
  background: var(--accent);
}
.current .dot {
  width: 10px;
  height: 10px;
}
.month {
  font-size: 0.8em;
  line-height: 1.3;
  white-space: nowrap;
  color: var(--muted);
}
li:is(:hover, .current) .month {
  color: var(--text);
}
.current .month {
  font-weight: bold;
}
</style>
