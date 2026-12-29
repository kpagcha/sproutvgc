<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { TYPES, isType, type TypeId } from '@/data/types'
import { t, typeName } from '@/i18n'
import { bestAgainst, chartCellText, formatMult, multClass } from '@/lib/typecalc'
import { glide } from '@/lib/glide'
import '@/styles/look.css'
import TypeIcon from '@/components/TypeIcon'
import { Download, Eraser } from '@lucide/vue'

// The chart as a PNG, drawn on demand (its code loads on the first click), in the page's font.
const busy = ref(false)
async function download() {
  if (busy.value) return
  busy.value = true
  try {
    await document.fonts.ready
    const { downloadChart } = await import('@/lib/chartImage')
    const font = table.value ? getComputedStyle(table.value).fontFamily : 'sans-serif'
    await downloadChart({ title: t('title.chart'), atk: t('chart.atk'), def: t('chart.def'), font })
  } catch (e) {
    console.error(e)
  } finally {
    busy.value = false
  }
}

// The types picked on its edges, in the URL (`?atk=ice,rock&def=dragon,ground`), as the matchups have them: up to four
// attacking and two defending. They come first, and the rest sort by them: the attacking types by what they do to the
// defending ones, the defending types by the best the attacking ones do to them. Two defending have a column over
// theirs, Both, as one Pokémon of the two, and several attacking a row, Best.
const route = useRoute()
const router = useRouter()
const MAX = { atk: 4, def: 2 } as const
type Side = keyof typeof MAX
const picksOf = (raw: unknown, side: Side) =>
  typeof raw === 'string' ? [...new Set(raw.split(',').filter(isType))].slice(0, MAX[side]) : []
const picks = computed(() => ({ atk: picksOf(route.query.atk, 'atk'), def: picksOf(route.query.def, 'def') }))
const any = computed(() => picks.value.atk.length + picks.value.def.length > 0)

interface Line {
  key: TypeId | 'best' | 'both'
  types: readonly TypeId[]
  name: string
}
const line = (type: TypeId): Line => ({ key: type, types: [type], name: typeName(type) })
/** Those picked, then the rest, by `score` if given, the highest first. */
const order = (first: readonly TypeId[], score: ((x: TypeId) => number) | null) => {
  const rest = TYPES.filter((x) => !first.includes(x))
  return [...first, ...(score ? rest.sort((a, b) => score(b) - score(a)) : rest)].map(line)
}
const rows = computed<Line[]>(() => {
  const { atk, def } = picks.value
  const lines = order(atk, def.length ? (a) => bestAgainst([a], def) : null)
  return atk.length > 1 ? [{ key: 'best', types: atk, name: t('chart.best') }, ...lines] : lines
})
const cols = computed<Line[]>(() => {
  const { atk, def } = picks.value
  const lines = order(def, atk.length ? (d) => bestAgainst(atk, [d]) : null)
  return def.length > 1 ? [{ key: 'both', types: def, name: def.map(typeName).join('/') }, ...lines] : lines
})
const cells = computed(() =>
  rows.value.map((r) =>
    cols.value.map((c) => {
      const m = bestAgainst(r.types, c.types)
      return { m, cls: multClass(m), text: m === 0.25 ? '¼' : chartCellText(m) }
    }),
  ),
)
const isPicked = (side: Side, key: Line['key']) => isType(key) && picks.value[side].includes(key)

function setQuery(patch: Record<string, string | undefined>) {
  void router.replace({ query: { ...route.query, ...patch } })
}
const box = useTemplateRef<HTMLElement>('box')
function pickType(side: Side, key: Line['key']) {
  if (!isType(key)) return
  const was = picks.value[side]
  const next = was.includes(key) ? was.filter((x) => x !== key) : [...was, key].slice(-MAX[side])
  setQuery({ [side]: next.join(',') || undefined, at: undefined })
  // Where they've gone, on a phone.
  box.value?.scrollTo({ left: 0, top: 0 })
}
const clear = () => setQuery({ atk: undefined, def: undefined, at: undefined })

// What moves glides there.
const parts = () => table.value?.querySelectorAll<HTMLElement>('th, td') ?? []
watch([rows, cols], async () => {
  const start = glide(parts())
  await nextTick()
  start(parts())
})

// The cell picked, by its two lines (`?at=ice.both`), so it stays with them as they move; with one type picked on each
// edge and no cell, theirs.
const sel = computed(() => {
  const { atk, def } = picks.value
  const at = typeof route.query.at === 'string' ? route.query.at : ''
  const [a, d] = at ? at.split('.') : atk.length === 1 && def.length === 1 ? [atk[0], def[0]] : []
  const r = rows.value.findIndex((x) => x.key === a)
  const c = cols.value.findIndex((x) => x.key === d)
  return r < 0 || c < 0 ? null : { r, c }
})

// Hover wins while the pointer is over a cell; otherwise the selection shows.
const hover = ref<{ r: number; c: number } | null>(null)
const hr = computed(() => hover.value?.r ?? sel.value?.r ?? -1)
const hc = computed(() => hover.value?.c ?? sel.value?.c ?? -1)

function cellAt(e: Event) {
  const td = (e.target as HTMLElement).closest<HTMLElement>('[data-r]')
  return td ? { r: Number(td.dataset.r), c: Number(td.dataset.c) } : null
}
function onOver(e: MouseEvent) {
  hover.value = cellAt(e)
}
function onLeave() {
  hover.value = null
}
function onClick(e: MouseEvent) {
  const cell = cellAt(e)
  if (cell) pick(cell)
}
function pick(cell: { r: number; c: number }) {
  active.value = cell
  const at = `${rows.value[cell.r]!.key}.${cols.value[cell.c]!.key}`
  setQuery({ at: route.query.at === at ? undefined : at })
}

// The one picked, in words, in the sentence's place.
const picked = computed(() => {
  if (!sel.value) return null
  const { r, c } = sel.value
  return { atk: rows.value[r]!.name, def: cols.value[c]!.name, ...cells.value[r]![c]! }
})
const cellName = (r: number, c: number) =>
  `${rows.value[r]!.name} → ${cols.value[c]!.name}: ${formatMult(cells.value[r]![c]!.m)}`

// By keyboard, the cells are one stop: the arrows go from one to the next, Enter or the space bar picks.
const table = useTemplateRef<HTMLTableElement>('table')
const active = ref(sel.value ?? { r: 0, c: 0 })
watch([rows, cols], () => (active.value = sel.value ?? { r: 0, c: 0 }))
const lastRow = () => rows.value.length - 1
const lastCol = () => cols.value.length - 1
const MOVES: Record<string, (at: { r: number; c: number }) => { r: number; c: number }> = {
  ArrowUp: ({ r, c }) => ({ r: Math.max(r - 1, 0), c }),
  ArrowDown: ({ r, c }) => ({ r: Math.min(r + 1, lastRow()), c }),
  ArrowLeft: ({ r, c }) => ({ r, c: Math.max(c - 1, 0) }),
  ArrowRight: ({ r, c }) => ({ r, c: Math.min(c + 1, lastCol()) }),
  Home: ({ r }) => ({ r, c: 0 }),
  End: ({ r }) => ({ r, c: lastCol() }),
}
const cellEl = ({ r, c }: { r: number; c: number }) =>
  table.value?.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`)
function onKey(e: KeyboardEvent) {
  const cell = cellAt(e)
  if (!cell || e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    pick(cell)
  } else if (MOVES[e.key]) {
    e.preventDefault()
    active.value = MOVES[e.key]!(cell)
    cellEl(active.value)?.focus()
  }
}
// The one the keyboard's on has its row and column shown, as one pointed at.
function onFocus(e: FocusEvent) {
  if ((e.target as HTMLElement).matches(':focus-visible')) hover.value = cellAt(e)
}

/** The types' names on hover, where there's any: a tap picks them. */
const canHover = window.matchMedia('(hover: hover)').matches

// On a shared link, bring the selected cell into view.
onMounted(async () => {
  if (!sel.value) return
  await nextTick()
  cellEl(sel.value)?.scrollIntoView({ block: 'nearest', inline: 'center' })
})
</script>

<template>
  <!-- Titled by its tabs' page (`TypeToolsView`). -->
  <div class="panel chart-panel">
    <!-- How it's read, or the matchup picked, or the types, in the same room. -->
    <div class="top">
      <p class="intro muted" :class="{ gone: any || picked }">{{ t('chart.intro') }}</p>
      <div v-if="any || picked" class="now">
        <p role="status">
          <span v-if="picked" class="said">
            <b>{{ picked.atk }} → {{ picked.def }}</b>
            <b class="said-mult" :class="picked.cls">{{ formatMult(picked.m) }}</b>
          </span>
          <template v-else>
            <span v-if="picks.atk.length" class="types"
              ><span class="long">{{ t('chart.attacking') }}</span
              ><span class="short">{{ t('chart.atk') }}</span> <TypeIcon v-for="type in picks.atk" :key="type" :type
            /></span>
            <span v-if="picks.def.length" class="types"
              ><span class="long">{{ t('chart.defending') }}</span
              ><span class="short">{{ t('chart.def') }}</span> <TypeIcon v-for="type in picks.def" :key="type" :type
            /></span>
          </template>
        </p>
        <button v-if="any" type="button" class="flat clear" @click="clear">
          <Eraser :size="14" aria-hidden="true" />{{ t('chart.clear') }}
        </button>
      </div>
    </div>
    <button type="button" class="flat download" :disabled="busy" @click="download">
      <Download :size="14" />{{ t('chart.download') }}
    </button>
    <div ref="box" class="chart-box">
      <table
        ref="table"
        class="chart"
        :class="{ 'by-def': picks.def.length, 'by-atk': picks.atk.length }"
        :style="{ '--rows': rows.length, '--cols': cols.length }"
        role="grid"
        :aria-label="t('title.chart')"
        @mouseover="onOver"
        @mouseleave="onLeave"
        @click="onClick"
        @keydown="onKey"
        @focusin="onFocus"
        @focusout="onLeave"
      >
        <thead>
          <tr>
            <th class="corner">
              <span>{{ t('chart.atk') }} ↓</span><span>{{ t('chart.def') }} →</span>
            </th>
            <th
              v-for="(col, j) in cols"
              :key="col.key"
              :class="{ hl: hc === j, picked: isPicked('def', col.key), at: sel?.c === j }"
            >
              <span v-if="col.key === 'both'" v-tip:edges.slow="col.name" class="word">{{ t('chart.both') }}</span>
              <button
                v-else
                v-tip:edges.slow="canHover && col.name"
                type="button"
                :aria-pressed="isPicked('def', col.key)"
                :aria-label="`${t('chart.defending')}: ${col.name}`"
                @click="pickType('def', col.key)"
              >
                <TypeIcon :type="col.types[0]!" />
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, i) in rows" :key="row.key" :class="{ hl: hr === i }">
            <th class="rowh" :class="{ picked: isPicked('atk', row.key), at: sel?.r === i }">
              <span v-if="row.key === 'best'" v-tip:edges.slow="t('chart.bestTip')" class="word">{{ row.name }}</span>
              <button
                v-else
                v-tip:edges.slow="canHover && row.name"
                type="button"
                :aria-pressed="isPicked('atk', row.key)"
                :aria-label="`${t('chart.attacking')}: ${row.name}`"
                @click="pickType('atk', row.key)"
              >
                <TypeIcon :type="row.types[0]!" />
              </button>
            </th>
            <td
              v-for="(cell, j) in cells[i]"
              :key="cols[j]!.key"
              v-tip:chart="cellName(i, j)"
              class="num"
              :data-r="i"
              :data-c="j"
              :class="[cell.cls, { hc: hc === j, cur: hr === i && hc === j, selected: sel?.r === i && sel?.c === j }]"
              role="gridcell"
              :tabindex="active.r === i && active.c === j ? 0 : -1"
              :aria-label="cellName(i, j)"
              :aria-selected="sel?.r === i && sel?.c === j"
            >
              {{ cell.text }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.chart-panel {
  container-type: inline-size;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
}
.top {
  display: grid;
  align-items: center;
}
.top > * {
  grid-area: 1 / 1;
  margin: 0;
}
.now {
  display: flex;
  align-items: center;
  gap: 14px;
}
/* At the end of the row, whatever's picked. */
.clear {
  display: inline-flex;
  flex: none;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.now p {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  margin: 0;
}
.short {
  display: none;
}
.types {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}
/* What can be pressed in a panel: flat, so the chart stays what's looked at. */
.flat {
  position: relative;
  padding: 4px 10px;
  font: inherit;
  font-size: 0.92em;
  color: var(--text);
  white-space: nowrap;
  background: var(--cell);
  border: 0;
  cursor: pointer;
}
.flat:hover:not(:disabled) {
  background: var(--hover);
}
.flat:active:not(:disabled) {
  box-shadow: var(--sunk);
}
.flat:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
/* As tall to a finger as it should be. */
.flat::after {
  content: '';
  position: absolute;
  inset: -4px 0;
}
.gone {
  visibility: hidden;
}
.said {
  font-size: 1.1em;
}
.said-mult {
  display: inline-block;
  margin-left: 6px;
  padding: 0 0.45em;
}
.said-mult.m-1 {
  background: var(--cell);
}
.download {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

/* Its margins on phones are this box's, not the table's: with its own, Firefox makes it wider than the panel. */
.chart-box {
  grid-column: 1 / -1;
  min-width: 0;
}
/* As wide as its panel, its columns alike. */
.chart {
  /* Keep the dense chart compact: icons stay 1× on phones. */
  --icon-scale: 1;
  /* Each cell draws its right and bottom edges, the first row and column the rest. */
  border-collapse: separate;
  border-spacing: 0;
  table-layout: fixed;
  width: 100%;
  font-weight: bold;
}

.chart th,
.chart td {
  border: 0 solid var(--line);
  border-width: 0 1px 1px 0;
  padding: 0;
  text-align: center;
}
.chart thead th {
  border-top-width: 1px;
}
.chart .corner,
.chart .rowh {
  border-left-width: 1px;
}

/* The defending types stay as the chart scrolls. */
.chart thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  padding: 1px 0;
}
.chart thead .corner {
  z-index: 3;
}
.chart th {
  background: var(--panel-alt);
}

.chart td {
  height: 28px;
  cursor: pointer;
}

.corner {
  width: 52px;
  font-size: 0.81em;
  font-weight: normal;
  color: var(--muted);
  line-height: 1.2;
}
.corner span {
  display: block;
  white-space: nowrap;
}

.chart th button {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  min-height: 28px;
  padding: 0;
  background: none;
  border: 0;
  cursor: pointer;
}
.chart th button:hover {
  background: var(--hover);
}
.chart th button:focus-visible {
  outline: 3px solid var(--text);
  outline-offset: -3px;
}
.word {
  font-size: 0.85em;
}
.at .word {
  color: var(--sel-text);
}
/* What it's sorted by, ruled off: the first column with a defending type picked, the first row with an attacking one.
   Drawn over the cells' own edges rather than as one, whose corners would cut into it at every row; each a pixel over
   the one before, for no seam between them. */
.by-def td:nth-child(2),
.by-atk tbody tr:first-child > * {
  position: relative;
}
.by-def tr > :nth-child(2)::after,
.by-atk tbody tr:first-child > *::before {
  content: '';
  position: absolute;
  right: -1px;
  bottom: -1px;
  background: var(--text);
  pointer-events: none;
}
.by-def tr > :nth-child(2)::after {
  top: -1px;
  width: 2px;
}
.by-atk tbody tr:first-child > *::before {
  left: -1px;
  height: 2px;
}

/* The row and the column of the cell under the pointer or the keyboard, or else of the one picked. */
.chart thead th.hl,
.chart tr.hl .rowh {
  background: var(--hover);
}
.chart tr.hl td,
.chart td.hc {
  box-shadow: inset 0 0 0 999px color-mix(in srgb, var(--text) 8%, transparent);
}
.chart td.cur {
  outline: 1px solid var(--text);
  outline-offset: -1px;
}
/* The one picked: its two types on the selection's yellow, its own color kept, as it's the answer. */
.chart thead th:is(.picked, .at),
.chart tr .rowh:is(.picked, .at) {
  background: var(--sel);
}
.chart td.selected {
  outline: 2px solid var(--text);
  outline-offset: -2px;
}
.chart td:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}

/* Phones: the button under the chart, which goes to the panel's edges. */
@media (max-width: 720px) {
  .chart-panel {
    grid-template-columns: minmax(0, 1fr);
  }
  .chart-box {
    margin-inline: calc(-1 * var(--panel-pad));
  }
  .download {
    order: 1;
    justify-self: start;
  }
}
/* Too narrow for every column: the chart scrolls sideways, its rows low enough for all of it to fit
   a phone's height, and up and down too on a shorter screen, in a box of its own, so both its
   headers stay. The box leaves room for what's under it, so its top is still on screen at the page's end. */
@container (max-width: 600px) {
  .chart-box {
    /* As tall as lets every row end with the first screen: 254px is what's over them. */
    --row: clamp(24px, calc((100svh - 254px) / 19), 36px);
    max-height: max(300px, calc(100svh - 190px));
    overflow: auto;
    overscroll-behavior-x: contain;
  }
  .chart {
    min-width: calc(40px + var(--cols) * (var(--row) + 8px));
  }
  .chart td {
    height: var(--row);
    scroll-margin: 36px 0 0 44px;
  }
  .chart .rowh {
    position: sticky;
    left: 0;
    z-index: 1;
  }
  /* What it's sorted by stays too. */
  .by-def tr > :nth-child(2) {
    position: sticky;
    left: 40px;
    z-index: 1;
  }
  .by-def thead tr > :nth-child(2) {
    z-index: 3;
  }
  .by-atk tbody tr:first-child > * {
    position: sticky;
    top: 31px;
    z-index: 2;
  }
  .by-atk tbody tr:first-child > .rowh,
  .by-atk.by-def tbody tr:first-child > :nth-child(2) {
    z-index: 3;
  }
  .chart thead .corner {
    z-index: 4;
  }
  .chart td.m-1 {
    background: var(--panel);
  }
  .chart th button {
    min-height: var(--row);
  }
  .word {
    font-size: 0.72em;
  }
  /* Both sides' types on a line beside Clear, however many: the corner's short words. */
  .long {
    display: none;
  }
  .short {
    display: inline;
  }
  .intro,
  .said {
    font-size: 0.92em;
  }
  .types {
    --icon-scale: 0.85;
    gap: 3px;
    font-size: 0.85em;
  }
  .now p {
    gap: 4px 10px;
    min-height: 24px;
  }
  .top {
    min-height: 28px;
  }
  .corner {
    left: 0;
    width: 40px;
    font-size: 0.7em;
  }
  .chart thead th {
    height: 31px;
    padding: 0;
  }
}
</style>
