<script setup lang="ts">
import { computed, nextTick, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { percent } from '@/data/meta'
import { locale, t } from '@/i18n'
import ScrollRow from '@/components/ScrollRow.vue'

// A Pokémon's usage over time, a low line chart on one scale from 0, oldest to latest: a column per month of usage data,
// and, for a regulation with none yet, one per week of its unofficial tournaments and per official one. A line per
// series, told apart as the tournaments' chart does (`MonTrend`): the usage data's in the accent, the official
// tournaments' solid, the unofficial ones' dashed and muted; over the months, the tournaments' only when asked for. A
// column's tooltip has each of its series' number by its line's key (`usage-key`, the page's options' too). Each regulation is named where its columns start, by
// its divider, the one the page is of in the accent: in the chart's own top corner where that's clear, else moved over it by
// what it takes (`lift`). The column the
// page is at stands out (`current`), and the month its data is of has its rank (`shown`: the same one, unless it stands
// in for a regulation with none). The columns fill the row while they fit; past that it slides sideways (`ScrollRow`),
// the current one brought into view.
export type UsageSeries = 'usage' | 'official' | 'unofficial'
export interface UsageColumn {
  key: string
  regulation: string
  /** Its short name ("Sep", "Dec 7"). */
  label: string
  /** Its dates in full, or its event: its tooltip's heading. */
  title: string
  /** How many teams its share is of, a week's. */
  teams?: number
  /** Its share in each series it's in. */
  values: Partial<Record<UsageSeries, number>>
  rank?: number
  /** A month of usage data, rather than tournaments alone. */
  month: boolean
  current: boolean
  shown: boolean
  /** A place kept for a regulation with nothing drawn. */
  blank?: boolean
}
const props = defineProps<{
  columns: readonly UsageColumn[]
  label: string
  /** The regulation the page is of. */
  regulation?: string
}>()

const SERIES: readonly UsageSeries[] = ['unofficial', 'official', 'usage']
const COL_MIN = 56
const PAD = 22
const PLOT = 44
const base = PAD + PLOT
/** Whether a column has more than one series. */
const several = computed(() => props.columns.some((x) => Object.keys(x.values).length > 1))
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
const yOf = (v: number) => base - (v / top.value) * PLOT
/** A column's tooltip: its dates, then a line per series, its key, name and share, and the usage data's rank. */
function tipOf(x: UsageColumn) {
  const el = document.createElement('div')
  el.className = 'usage-tip'
  const add = (to: HTMLElement, className: string, text = '') => {
    const part = to.appendChild(document.createElement('span'))
    part.className = className
    part.textContent = text
    return part
  }
  add(el, 'usage-tip-title', x.title)
  for (const [s, v] of rowsOf(x)) {
    const row = add(el, 'usage-tip-row')
    add(row, `usage-key ${s}`)
    add(row, '', t(`usageMon.series.${s}`))
    add(row, 'usage-tip-value', v)
  }
  if (x.teams) add(el, 'usage-tip-teams', t('usageMon.ofTeams', { n: x.teams.toLocaleString(locale.value) }))
  return el
}
/** Its series and what each says, as text: the usage data's first, "Not used" where a month of it has none. */
const rowsOf = (x: UsageColumn) =>
  [...SERIES].reverse().flatMap((s): [UsageSeries, string][] => {
    const v = x.values[s]
    if (v === undefined) return s === 'usage' && x.month ? [[s, t('news.unused')]] : []
    return [[s, percent(v) + (s === 'usage' && x.rank ? ` #${x.rank}` : '')]]
  })
/** The same in a line, for a screen reader. */
const says = (x: UsageColumn) =>
  `${x.title}: ${rowsOf(x)
    .map(([s, v]) => `${t(`usageMon.series.${s}`)} ${v}`)
    .join(', ')}`
const cols = computed(() =>
  props.columns.map((x) => {
    const dots = SERIES.flatMap((s) => (x.values[s] === undefined ? [] : [{ series: s, y: yOf(x.values[s]!) }]))
    // Its number is the usage data's, else the tournaments': the last drawn. Over every mark, so none is under it.
    const main = dots.at(-1)
    return {
      ...x,
      tip: tipOf(x),
      says: says(x),
      dots,
      main,
      value: main && x.values[main.series],
      numberY: Math.min(...dots.map((d) => d.y)),
    }
  }),
)
/** The room over the chart for the regulations' names (theirs and the numbers' sizes, in pixels). They go in its top
 * corners, taking none, but for what keeps each clear of its first column's number, the lines never getting as high; all
 * of theirs on phones, and where it slides sideways, the names then staying in sight over whatever column is there. */
const WIDE = 640
const NAME = { width: 28, height: 16 }
const NUMBER = { half: 24, height: 24 }
const lift = computed(() => {
  if (room.value < WIDE || width.value > room.value) return NAME.height
  if (col.value / 2 - NUMBER.half >= NAME.width) return 0
  const highest = Math.min(...runs.value.map((r) => cols.value[r.start]!.numberY)) - NUMBER.height
  return Math.min(NAME.height, Math.max(0, NAME.height - highest))
})
/** A regulation with nothing drawn, said over its place. */
const blank = computed(() => runs.value.find((r) => props.columns[r.start]!.blank))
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
  if (props.columns.at(-1)?.blank) return props.columns.length - 1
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
            class="reg"
            :class="{ now: r.regulation === regulation }"
            :style="{ width: `${r.n * col}px` }"
            ><span v-tip="t('meta.regulation', { reg: r.regulation })" class="reg-name">{{ r.regulation }}</span></span
          >
        </div>
        <div class="plot" :style="{ marginTop: `${lift}px`, minHeight: `${base + 20}px` }">
          <svg class="svg" :width :height="base + 6" :viewBox="`0 0 ${width} ${base + 6}`" aria-hidden="true">
            <line
              v-for="r in runs.slice(1)"
              :key="r.start"
              class="divider"
              :x1="r.start * col"
              :x2="r.start * col"
              :y1="-lift"
              :y2="base"
            />
            <line class="base" x1="0" :x2="width" :y1="base" :y2="base" />
            <path v-for="l in lines" :key="l.series" class="line" :class="l.series" :d="l.d" />
          </svg>
          <ol class="cols" :aria-label="label">
            <li
              v-for="c in cols.filter((x) => !x.blank)"
              :key="c.key"
              v-tip:usage-chart.at.slow.drag="c.tip"
              :class="[c.main?.series, { current: c.current, shown: c.shown, now: c.regulation === regulation }]"
              :style="{ width: `${col}px` }"
              tabindex="0"
              :aria-label="c.says"
            >
              <span class="cell" :style="{ height: `${base + 6}px` }">
                <!-- Its tooltip over the chart, not its number: there it'd open under a pointer higher up, and close. -->
                <span class="tip-at" data-tip-at></span>
                <span v-if="c.main" class="value" :style="{ top: `${c.numberY - 7}px` }">{{ percent(c.value!) }}</span>
                <span v-else class="dot none" :style="{ top: `${base}px` }"></span>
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
          <p
            v-if="blank"
            class="blank muted"
            :style="{ left: `${blank.start * col}px`, width: `${blank.n * col}px`, height: `${base}px` }"
          >
            {{ t('usageMon.noDataYet') }}
          </p>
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
  position: relative;
  /* Room for the latest column's name and rank past it. */
  box-sizing: content-box;
  padding-right: 8px;
}
/* Over the columns, which still get the pointer but on the names. */
.regs {
  display: flex;
  position: absolute;
  top: 0;
  left: 0;
  z-index: 1;
  pointer-events: none;
}
.reg {
  flex: none;
  box-sizing: border-box;
  overflow: clip;
  padding-left: 5px;
  font-size: 0.75em;
  line-height: 16px;
  white-space: nowrap;
  color: var(--muted);
}
.reg:first-child {
  padding-left: 0;
}
.reg.now {
  font-weight: bold;
  color: var(--accent);
}
/* In sight while any of its columns is, slid sideways. */
.reg-name {
  position: sticky;
  left: 28px;
  pointer-events: auto;
}
.reg:first-child .reg-name {
  left: 0;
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
/* Quiet, for the page's other panels to be read first: the usage data's dimmed, unless among others. */
.line {
  fill: none;
  stroke: var(--c);
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.line.usage,
.dot.usage {
  --c: color-mix(in srgb, var(--accent) 65%, var(--panel));
}
.several :is(.line, .dot).usage,
li:is(.current, .shown, :focus-visible, [data-tip-on]) .dot.usage {
  --c: var(--accent);
}
.line.unofficial {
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
.blank {
  position: absolute;
  top: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  margin: 0;
  padding: 0 6px;
  box-sizing: border-box;
  font-size: 0.8em;
  text-align: center;
}
.tip-at {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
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
li:not(.current, .shown) .value {
  color: var(--muted);
}
li:is(.current, .shown) .value {
  font-weight: bold;
}
li[data-tip-on] .value {
  color: var(--text);
}
/* Of several lines, the one it's of, clear of those passing behind it. */
.several li .value {
  padding: 0 2px;
  line-height: 1.1;
  background: var(--panel);
}
.several li:not(.current, .shown) .value {
  color: var(--c);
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
.dot.none {
  border-color: var(--border);
}
li:is(.current, .shown) .dot.main,
li:is(:focus-visible, [data-tip-on]) .dot:not(.none) {
  background: var(--c);
}
:is(.current, .shown) .dot.main {
  width: 8px;
  height: 8px;
}
.label {
  font-size: 0.8em;
  line-height: 1.3;
  white-space: nowrap;
  color: var(--muted);
}
li:is(.now, .shown, [data-tip-on]) .label {
  color: var(--text);
}
li:is(.current, .shown) .label {
  font-weight: bold;
}
</style>

<!-- Out of its scope: in the tooltip and in the page's options. -->
<style>
.usage-key {
  flex: none;
  display: inline-block;
  width: 18px;
  border-top: 2px solid var(--accent);
}
.usage-key.official {
  border-color: var(--text);
}
.usage-key.unofficial {
  border-top: 2px dashed var(--muted);
}
.usage-tip {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 2px;
}
.usage-tip-title {
  font-weight: bold;
}
.usage-tip-row {
  display: flex;
  align-items: center;
  gap: 6px;
  white-space: nowrap;
}
.usage-tip-value {
  margin-left: auto;
  padding-left: 12px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.usage-tip-teams {
  text-align: right;
  color: var(--muted);
}
</style>
