<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import ScrollRow from '@/components/ScrollRow.vue'

// A Pokémon's usage over time, a low line chart on one scale from 0, oldest to latest: a column per month of usage data,
// and, for a regulation with none yet, one per week of its unofficial tournaments and per official one. A line per
// series, told apart as the tournaments' chart does (`MonTrend`): the usage data's in the accent, the official
// tournaments' solid, the unofficial ones' dashed and muted; over the months, the tournaments' only when asked for, their
// numbers in the tooltip. Each regulation is a band over its columns, the one the page is of highlighted. The column the
// page is at stands out (`current`), and the month its data is of has its rank (`shown`: the same one, unless it stands
// in for a regulation with none). The columns fill the row while they fit; past that it slides sideways (`ScrollRow`),
// the current one brought into view.
export type UsageSeries = 'usage' | 'official' | 'unofficial'
export interface UsageColumn {
  key: string
  regulation: string
  /** Its short name ("Sep", "Dec 7"). */
  label: string
  tip: string
  /** Its share in each series it's in. */
  values: Partial<Record<UsageSeries, number>>
  rank?: number
  current: boolean
  shown: boolean
}
const props = defineProps<{
  columns: readonly UsageColumn[]
  label: string
  /** The regulation the page is of. */
  regulation?: string
}>()

const SERIES: readonly UsageSeries[] = ['unofficial', 'official', 'usage']
const COL_MIN = 56
const PAD = 26
/** Whether a column has more than one series: taller then, for the lines to be told apart. */
const several = computed(() => props.columns.some((x) => Object.keys(x.values).length > 1))
const plot = computed(() => (several.value ? 104 : 64))
const base = computed(() => PAD + plot.value)
const box = useTemplateRef<HTMLElement>('box')
const { width: room } = useElementSize(box)
/** A column's width: an even part of the row (less `ScrollRow`'s own room at its end), or as narrow as they go. */
const col = computed(() => Math.max(COL_MIN, (room.value - 12) / props.columns.length))
const width = computed(() => col.value * props.columns.length)
const runs = computed(() => {
  const all: { regulation: string; start: number; n: number }[] = []
  props.columns.forEach((x, i) => {
    const last = all.at(-1)
    if (last?.regulation === x.regulation) last.n++
    else all.push({ regulation: x.regulation, start: i, n: 1 })
  })
  return all
})
const top = computed(() => Math.max(...props.columns.flatMap((x) => Object.values(x.values)), 0.0001))
const yOf = (v: number) => base.value - (v / top.value) * plot.value
const cols = computed(() =>
  props.columns.map((x) => {
    const dots = SERIES.flatMap((s) => (x.values[s] === undefined ? [] : [{ series: s, y: yOf(x.values[s]!) }]))
    // Its number is the usage data's, else the tournaments': the last drawn. Over every mark, so none is under it.
    const main = dots.at(-1)
    return { ...x, dots, main, value: main && x.values[main.series], numberY: Math.min(...dots.map((d) => d.y)) }
  }),
)
/** Each series' line: the usage data's broken where a month has none, the tournaments' from each to its next. */
const lines = computed(() =>
  SERIES.flatMap((s) => {
    const parts: string[] = []
    let open = false
    cols.value.forEach((c, i) => {
      const v = c.values[s]
      if (v === undefined) return void (open &&= s !== 'usage')
      parts.push(`${open ? 'L' : 'M'}${((i + 0.5) * col.value).toFixed(1)},${yOf(v).toFixed(1)}`)
      open = true
    })
    return parts.length > 1 ? [{ series: s, d: parts.join(' ') }] : []
  }),
)

const chart = useTemplateRef<HTMLElement>('chart')
const at = computed(() => {
  const i = props.columns.findIndex((x) => x.current)
  return i < 0 ? props.columns.length - 1 : i
})
watch(
  [chart, at, width],
  async () => {
    await nextTick()
    const el = chart.value?.parentElement
    if (el) el.scrollLeft = Math.max(0, (at.value + 1) * col.value - el.clientWidth + 28)
  },
  { immediate: true },
)
</script>

<template>
  <div ref="box" class="usage-chart" :class="{ several }">
    <ScrollRow step-by=".cols > li" by-page no-wheel>
      <div ref="chart" class="chart" :style="{ width: `${width}px` }">
        <div class="regs" aria-hidden="true">
          <span
            v-for="r in runs"
            :key="r.start"
            v-tip="t('meta.regulation', { reg: r.regulation })"
            class="reg"
            :class="{ now: r.regulation === regulation }"
            :style="{ width: `${r.n * col}px` }"
            ><span class="reg-name">{{
              r.n * col > 120 ? t('meta.regulation', { reg: r.regulation }) : r.regulation
            }}</span></span
          >
        </div>
        <div class="plot">
          <svg class="svg" :width :height="base + 6" :viewBox="`0 0 ${width} ${base + 6}`" aria-hidden="true">
            <line
              v-for="r in runs.slice(1)"
              :key="r.start"
              class="divider"
              :x1="r.start * col"
              :x2="r.start * col"
              y1="0"
              :y2="base"
            />
            <line class="base" x1="0" :x2="width" :y1="base" :y2="base" />
            <path v-for="l in lines" :key="l.series" class="line" :class="l.series" :d="l.d" />
          </svg>
          <ol class="cols" :aria-label="label">
            <li
              v-for="c in cols"
              :key="c.key"
              v-tip:usage-chart.at.slow="c.tip"
              :class="[c.main?.series, { current: c.current, shown: c.shown, now: c.regulation === regulation }]"
              :style="{ width: `${col}px` }"
              tabindex="0"
              :aria-label="c.tip"
            >
              <span class="cell" :style="{ height: `${base + 6}px` }">
                <span v-if="c.main" class="value" data-tip-at :style="{ top: `${c.numberY - 7}px` }">{{
                  percent(c.value!)
                }}</span>
                <span v-else class="dot none" data-tip-at :style="{ top: `${base}px` }"></span>
                <span
                  v-for="d in c.dots"
                  :key="d.series"
                  class="dot"
                  :class="[d.series, { main: d === c.main }]"
                  :style="{ top: `${d.y}px` }"
                ></span>
              </span>
              <span class="label"
                >{{ c.label }}<template v-if="c.shown && c.rank"> #{{ c.rank }}</template></span
              >
            </li>
          </ol>
        </div>
      </div>
    </ScrollRow>
  </div>
</template>

<style scoped>
.usage-chart {
  min-width: 0;
}
.chart {
  /* Room for the latest column's name and rank past it. */
  box-sizing: content-box;
  padding-right: 8px;
}
.regs {
  display: flex;
  margin-bottom: 6px;
}
/* The bands as the tournaments' chart's, apart by a transparent border, so each spans exactly its columns. */
.reg {
  flex: none;
  box-sizing: border-box;
  overflow: clip;
  padding: 3px 8px;
  background: color-mix(in srgb, var(--text) 4%, transparent);
  background-clip: padding-box;
  font-size: 0.85em;
  font-weight: bold;
  white-space: nowrap;
  color: var(--muted);
}
.reg:not(:first-child) {
  border-left: 3px solid transparent;
}
.reg:not(:last-child) {
  border-right: 3px solid transparent;
}
.reg.now {
  color: var(--text);
  background-color: color-mix(in srgb, var(--accent) 20%, transparent);
}
/* In sight while any of its columns is, slid sideways. */
.reg-name {
  position: sticky;
  left: 28px;
}
.reg:first-child .reg-name {
  left: 8px;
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
/* Each series: the usage data's, the official tournaments', the unofficial ones'. */
.usage {
  --c: var(--accent);
}
.official {
  --c: var(--text);
}
.unofficial {
  --c: var(--muted);
}
.line {
  fill: none;
  stroke: var(--c);
  stroke-width: 2;
  stroke-linejoin: round;
}
.line.official {
  stroke-width: 1.5;
}
.line.unofficial {
  stroke-width: 1.5;
  stroke-dasharray: 4 3;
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
/* Its usage, its foot just over its marks. */
.value {
  position: absolute;
  left: 50%;
  translate: -50% -100%;
  font-size: 0.8em;
  line-height: 1.25;
  font-variant-numeric: tabular-nums;
}
.shown .value {
  font-weight: bold;
}
/* Of several lines, the one it's of, clear of those passing behind it. */
.several li .value {
  padding: 0 2px;
  line-height: 1.1;
  color: var(--c);
  background: var(--panel);
}
.several li.current .value {
  padding: 0 5px;
  line-height: 1.25;
  color: var(--panel);
  background: var(--c);
}
.several li.current.usage .value {
  color: var(--accent-text);
}
.current .value {
  z-index: 1;
  padding: 0 5px;
  font-size: 0.95em;
  font-weight: bold;
  color: var(--panel);
  background: var(--c);
}
.current.usage .value {
  color: var(--accent-text);
}
.dot {
  position: absolute;
  left: 50%;
  width: 6px;
  height: 6px;
  border: 2px solid var(--c);
  background: var(--panel);
  translate: -50% -50%;
}
.dot.usage {
  width: 8px;
  height: 8px;
}
.dot.none {
  border-color: var(--border);
}
li:is(:hover, .current, .shown) .dot.main {
  background: var(--c);
}
.current .dot.main {
  width: 10px;
  height: 10px;
}
.label {
  font-size: 0.8em;
  line-height: 1.3;
  white-space: nowrap;
  color: var(--muted);
}
li:is(:hover, .now, .shown) .label {
  color: var(--text);
}
li:is(.current, .shown) .label {
  font-weight: bold;
}
</style>
