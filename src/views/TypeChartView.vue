<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useTemplateRef } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { TYPES, chart, isType } from '@/data/types'
import { t, typeName } from '@/i18n'
import { chartCellText, formatMult, multClass } from '@/lib/typecalc'
import '@/styles/look.css'
import TypeIcon from '@/components/TypeIcon'
import { Download } from '@lucide/vue'

const rows = TYPES.map((atk) =>
  TYPES.map((def) => {
    const m = chart(atk, def)
    return { m, cls: multClass(m), text: chartCellText(m) }
  }),
)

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

// Selected cell lives in the URL (?atk=fire&def=water) so it can be shared.
const route = useRoute()
const router = useRouter()
const sel = computed(() => {
  const { atk, def } = route.query
  if (typeof atk !== 'string' || typeof def !== 'string' || !isType(atk) || !isType(def)) return null
  return { r: TYPES.indexOf(atk), c: TYPES.indexOf(def) }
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
  const same = sel.value?.r === cell.r && sel.value?.c === cell.c
  router.replace({ query: same ? {} : { atk: TYPES[cell.r], def: TYPES[cell.c] } })
}

// The picked one, in words, in the sentence's place.
const picked = computed(() => {
  if (!sel.value) return null
  const { r, c } = sel.value
  return { atk: TYPES[r]!, def: TYPES[c]!, ...rows[r]![c]! }
})
const cellName = (r: number, c: number) =>
  `${typeName(TYPES[r]!)} → ${typeName(TYPES[c]!)}: ${formatMult(rows[r]![c]!.m)}`

// By keyboard, the cells are one stop: the arrows go from one to the next, Enter or the space bar picks.
const table = useTemplateRef<HTMLTableElement>('table')
const active = ref(sel.value ?? { r: 0, c: 0 })
const LAST = TYPES.length - 1
const MOVES: Record<string, (at: { r: number; c: number }) => { r: number; c: number }> = {
  ArrowUp: ({ r, c }) => ({ r: Math.max(r - 1, 0), c }),
  ArrowDown: ({ r, c }) => ({ r: Math.min(r + 1, LAST), c }),
  ArrowLeft: ({ r, c }) => ({ r, c: Math.max(c - 1, 0) }),
  ArrowRight: ({ r, c }) => ({ r, c: Math.min(c + 1, LAST) }),
  Home: ({ r }) => ({ r, c: 0 }),
  End: ({ r }) => ({ r, c: LAST }),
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

/** The types' names on hover, where there's any: a tap follows the link. */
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
    <!-- How it's read, or the matchup picked, in the same room. -->
    <p class="intro" role="status">
      <span class="muted" :class="{ gone: picked }">{{ t('chart.intro') }}</span>
      <span v-if="picked" class="said">
        <b>{{ typeName(picked.atk) }} → {{ typeName(picked.def) }}</b>
        <b class="said-mult" :class="picked.cls">{{ formatMult(picked.m) }}</b>
      </span>
    </p>
    <button type="button" class="btn download" :disabled="busy" @click="download">
      <Download :size="14" :stroke-width="3" />{{ t('chart.download') }}
    </button>
    <div class="chart-box">
      <table
        ref="table"
        class="chart"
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
            <th v-for="(def, j) in TYPES" :key="def" :class="{ hl: hc === j, picked: sel?.c === j }">
              <RouterLink v-tip:edges="canHover && typeName(def)" :to="{ name: 'matchups', query: { def } }">
                <TypeIcon :type="def" />
              </RouterLink>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(atk, i) in TYPES" :key="atk" :class="{ hl: hr === i }">
            <th class="rowh" :class="{ picked: sel?.r === i }">
              <RouterLink
                v-tip:edges="canHover && typeName(atk)"
                :to="{ name: 'matchups', query: { mode: 'atk', atk } }"
              >
                <TypeIcon :type="atk" />
              </RouterLink>
            </th>
            <td
              class="num"
              v-for="(cell, j) in rows[i]"
              :key="j"
              :data-r="i"
              :data-c="j"
              :class="[cell.cls, { hc: hc === j, cur: hr === i && hc === j, selected: sel?.r === i && sel?.c === j }]"
              v-tip:chart="cellName(i, j)"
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
.intro {
  display: grid;
  align-items: center;
  margin: 0;
}
.intro > * {
  grid-area: 1 / 1;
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
  padding: 5px 0;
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

.chart th a {
  display: inline-block;
  line-height: 0;
  vertical-align: middle;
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
.chart thead th.picked,
.chart tr .rowh.picked {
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
    /* As tall as lets the 18 rows end with the first screen: 265px is what's over them. */
    --row: clamp(24px, calc((100svh - 265px) / 18), 36px);
    max-height: max(300px, calc(100svh - 190px));
    overflow: auto;
    overscroll-behavior-x: contain;
  }
  .chart {
    min-width: calc(40px + 18 * (var(--row) + 8px));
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
  .corner {
    left: 0;
    width: 40px;
    font-size: 0.7em;
  }
  .chart thead th {
    padding: 3px 0;
  }
}
</style>
