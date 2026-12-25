<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import { ChevronRight, ArrowUpRight } from '@lucide/vue'
import { useOpenState } from '@/composables/useOpenState'
import type { ItemId, PokemonId } from '@/data/dex'
import { item, pokemon } from '@/data/dex'
import { percent } from '@/data/meta'
import { natureName } from '@/data/natures'
import { POKEMON, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { FitGrids } from '@/lib/damageReverse'
import { MAX_POINTS, TOTAL_POINTS } from '@/lib/stats'
import type { Points } from '@/lib/team'
import { confirmBuild, spreadParts } from '@/components/solverText'
import EffectTag from '@/components/EffectTag'
import ItemIcon from '@/components/ItemIcon.vue'
import PokemonIcon from '@/components/PokemonIcon'
import SpreadText from '@/components/SpreadText.vue'

// The opponent's points worked out from your hits on it, read as what they are: a grid of HP against the defense they
// hit (Def, SpD; both, two grids sharing HP and the points a set has), every pair of points a cell filled green as far
// as the hits' rolls fit there, so the staircase of what fits shows whole: an ink line where it starts fitting, a dashed
// one where it always does, and the spreads players run as dots, as large as they're common. Over it, the item groups
// (those alike in every hit merged) and the natures (by their effect on the defenses), each with how likely it is;
// beside it, the cell read (hovered, or picked: tapped, dragged to, or the arrow keys) in full, and Use.
const props = defineProps<{
  grids: FitGrids
  id: PokemonId
  /** Whether its item is worked out: Use gives the group's most run then. */
  itemsVary: boolean
}>()
const emit = defineEmits<{ use: [build: { nature: string | null; points: Points; item?: ItemId | null }] }>()

const R = MAX_POINTS + 1
/** The legend, folded until opened, then as last left. */
const { open: legendOpen, toggle: toggleLegend } = useOpenState('sproutvgc.calc.gridLegendOpen', false)
const canHover = window.matchMedia('(hover: hover)').matches
const C = 10
const SIZE = R * C
/** Room round the cells, so the dots on the edges show whole. */
const PAD = 6
const BOX = SIZE + 2 * PAD
/** A point's place along the box, in percent, at its cell's middle. */
const along = (n: number) => ((PAD + (n + 0.5) * C) / BOX) * 100
const uid = useId()

const gi = ref(0)
const ni = ref(0)
const group = computed(() => props.grids.groups[gi.value] ?? props.grids.groups[0]!)
const nat = computed(() => group.value.natures[ni.value] ?? group.value.natures[0]!)
/** A group's likeliest nature, or its most run. */
const bestNature = (g: (typeof props.grids.groups)[number]) =>
  g.natures.reduce((b, n, i, all) => ((n.likely ?? n.w) > (all[b]!.likely ?? all[b]!.w) ? i : b), 0)
watch(
  () => props.grids,
  () => {
    gi.value = 0
    ni.value = bestNature(props.grids.groups[0]!)
    pick.value = defaultPick()
  },
)
function pickGroup(i: number) {
  gi.value = i
  ni.value = bestNature(group.value)
  pick.value = defaultPick()
}
function pickNature(i: number) {
  ni.value = i
  pick.value = defaultPick()
}

const stats = computed(() => nat.value.grids.map((g) => g.stat))
const statName = (s: number) => t(`stat.${STATS[s]!}`)
const fitAt = (k: number, hp: number, p: number) => nat.value.grids[k]!.cells[hp * R + p] ?? 0

// A cell read: hovered, else picked. HP is shared by the grids, each defense its own.
type At = { hp: number; pts: number[] }
const hover = ref<{ k: number; hp: number; p: number } | null>(null)
const pick = ref<At | null>(null)
/** The pick at first: the spread players run most that fits, else none. */
function defaultPick(): At | null {
  const n = nat.value
  let best: { at: At; score: number } | null = null
  for (const d of n.dots) {
    const at = { hp: d.points[0]!, pts: n.grids.map((g) => d.points[g.stat]!) }
    const score = d.w * fitOf(at)
    if (score > 0 && (!best || score > best.score)) best = { at, score }
  }
  return best?.at ?? null
}
ni.value = bestNature(group.value)
pick.value = defaultPick()

/** The share of the rolls fitting at a pick: every grid's hits, HP shared (their product). */
function fitOf(at: At) {
  return at.pts.reduce((n, p, k) => n * fitAt(k, at.hp, p), 1)
}
/** Over the points a set has: what the grids set alone. */
const overBudget = (at: At) => at.hp + at.pts.reduce((n, p) => n + p, 0) > TOTAL_POINTS
/** What's read: the hovered cell, with the other grids at the pick (or none). */
const read = computed<At | null>(() => {
  const h = hover.value
  if (!h) return pick.value
  const pts = stats.value.map((_, k) => (k === h.k ? h.p : (pick.value?.pts[k] ?? 0)))
  return { hp: h.hp, pts }
})
const readFit = computed(() => (read.value ? fitOf(read.value) : 0))
/** What's read under every item group (at the same nature), so the items compare side by side, as the table did. */
const readByItem = computed(() => {
  const r = read.value
  if (!r || props.grids.groups.length < 2) return []
  return props.grids.groups.map((g, i) => {
    const n = g.natures[ni.value] ?? g.natures[0]!
    const fit = r.pts.reduce((f, p, k) => f * (n.grids[k]?.cells[r.hp * R + p] ?? 0), 1)
    return { i, item: g.items[0] ?? null, more: g.items.length - 1, fit }
  })
})
/** The players' spread at what's read, if any: its share. */
const readRun = computed(() => {
  const r = read.value
  if (!r) return 0
  return nat.value.dots
    .filter((d) => d.points[0] === r.hp && stats.value.every((s, k) => d.points[s] === r.pts[k]))
    .reduce((n, d) => n + d.w, 0)
})
/** The build at what's read: its most common points but the grids', within the points a set has. */
function buildAt(at: At) {
  const points = [...props.grids.base] as Points
  points[0] = at.hp
  stats.value.forEach((s, k) => (points[s] = at.pts[k]!))
  const fixed = new Set([0, ...stats.value])
  let over = points.reduce((n, p) => n + p, 0) - TOTAL_POINTS
  while (over > 0) {
    let at2 = -1
    points.forEach((p, s) => {
      if (!fixed.has(s) && p > 0 && (at2 < 0 || p > points[at2]!)) at2 = s
    })
    if (at2 < 0) break
    const cut = Math.min(over, points[at2]!)
    points[at2] = points[at2]! - cut
    over -= cut
  }
  return points
}
const readParts = computed(() =>
  read.value ? spreadParts(nat.value.nature, buildAt(read.value), [0, ...stats.value], POKEMON[props.id].stats) : [],
)
async function use() {
  if (!pick.value) return
  const build = {
    nature: nat.value.nature,
    points: buildAt(pick.value),
    ...(props.itemsVary && { item: group.value.item }),
  }
  if (await confirmBuild('theirs', refName(pokemon(props.id)), build)) emit('use', build)
}

// Drawing: each cell with some fit, as bright as how much; the edges where it starts fitting and where it always does.
const cellsOf = (k: number) => {
  const out: { x: number; y: number; o: number }[] = []
  for (let hp = 0; hp < R; hp++)
    for (let p = 0; p < R; p++) {
      const f = fitAt(k, hp, p)
      if (f > 0) out.push({ x: p * C, y: (MAX_POINTS - hp) * C, o: 0.16 + 0.64 * f })
    }
  return out
}
/** The path along the boundary of the cells passing `inside`, between a cell and its neighbours (not the frame). */
function edgeOf(k: number, inside: (f: number) => boolean) {
  const at = (hp: number, p: number) => hp >= 0 && hp < R && p >= 0 && p < R && inside(fitAt(k, hp, p))
  let d = ''
  for (let hp = 0; hp < R; hp++)
    for (let p = 0; p < R; p++) {
      const here = at(hp, p)
      const x = p * C
      const y = (MAX_POINTS - hp) * C
      // Right edge, within the frame.
      if (p < MAX_POINTS && here !== at(hp, p + 1)) d += `M${x + C} ${y}v${C}`
      // Top edge (the next HP up), within the frame.
      if (hp < MAX_POINTS && here !== at(hp + 1, p)) d += `M${x} ${y}h${C}`
    }
  return d
}
const drawn = computed(() =>
  nat.value.grids.map((g, k) => ({
    stat: g.stat,
    effect: g.effect,
    cells: cellsOf(k),
    edge: edgeOf(k, (f) => f > 0),
    sure: edgeOf(k, (f) => f >= 1 - 1e-9),
    any: g.cells.some((f) => f > 0),
  })),
)
const maxDot = computed(() => Math.max(1e-9, ...nat.value.dots.map((d) => d.w)))
const dotsOf = (k: number) =>
  nat.value.dots.map((d) => {
    const hp = d.points[0]!
    const p = d.points[stats.value[k]!]!
    return {
      cx: (p + 0.5) * C,
      cy: (MAX_POINTS - hp + 0.5) * C,
      r: 1.4 + Math.sqrt(d.w / maxDot.value) * 3.4,
      fits: fitAt(k, hp, p) > 0,
    }
  })
/** With two grids, where the other's pick leaves no points: hatched. */
const budgetCells = (k: number) => {
  const pk = pick.value
  if (!pk || stats.value.length < 2) return []
  const others = pk.pts.reduce((n, p, j) => (j === k ? n : n + p), 0)
  const out: { x: number; y: number }[] = []
  for (let hp = 0; hp < R; hp++)
    for (let p = 0; p < R; p++) if (hp + p + others > TOTAL_POINTS) out.push({ x: p * C, y: (MAX_POINTS - hp) * C })
  return out
}

function cellAt(e: PointerEvent): { hp: number; p: number } {
  const r = (e.currentTarget as SVGElement).getBoundingClientRect()
  const cell = (v: number) => Math.min(MAX_POINTS, Math.max(0, Math.floor((v * BOX - PAD) / C)))
  return { p: cell((e.clientX - r.left) / r.width), hp: MAX_POINTS - cell((e.clientY - r.top) / r.height) }
}
/** A square picked in one grid: the others kept where they still fit within the points left, else moved to their
 * cheapest square fitting most at that HP, so what's read is a whole build rather than one grid's half. */
function setPick(k: number, hp: number, p: number) {
  const pts = stats.value.map((_, j) => (j === k ? p : (pick.value?.pts[j] ?? 0)))
  stats.value.forEach((_, j) => {
    if (j === k) return
    const room = TOTAL_POINTS - hp - pts.reduce((n, x, i) => (i === j ? n : n + x), 0)
    if (pts[j]! <= room && fitAt(j, hp, pts[j]!) > 0) return
    let best = 0
    for (let q = 0; q <= Math.min(MAX_POINTS, Math.max(0, room)); q++)
      if (fitAt(j, hp, q) > fitAt(j, hp, best) + 1e-9) best = q
    pts[j] = best
  })
  pick.value = { hp, pts }
}
// A mouse picks the square under it (held down, dragged across them). A finger, where a square is too small to hit,
// picks the one under it and then slides the pick square by square as it moves (`SLIDE_PX` a square, either way), as a
// trackpad would, a cross following it while it's down (`sliding`).
const SLIDE_PX = 14
let slide: { k: number; x: number; y: number; hp: number; p: number } | null = null
const sliding = ref<number | null>(null)
const clampPts = (n: number) => Math.min(MAX_POINTS, Math.max(0, n))
function move(k: number, e: PointerEvent) {
  if (e.pointerType === 'mouse') {
    const c = cellAt(e)
    hover.value = { k, ...c }
    if (e.buttons) setPick(k, c.hp, c.p)
    return
  }
  if (!slide || slide.k !== k) return
  const dp = Math.round((e.clientX - slide.x) / SLIDE_PX)
  const dh = -Math.round((e.clientY - slide.y) / SLIDE_PX)
  setPick(k, clampPts(slide.hp + dh), clampPts(slide.p + dp))
}
function down(k: number, e: PointerEvent) {
  const c = cellAt(e)
  setPick(k, c.hp, c.p)
  if (e.pointerType === 'mouse') return
  slide = { k, x: e.clientX, y: e.clientY, hp: c.hp, p: c.p }
  sliding.value = k
  ;(e.currentTarget as SVGElement).setPointerCapture?.(e.pointerId)
}
function up() {
  slide = null
  sliding.value = null
}
function key(k: number, e: KeyboardEvent) {
  const at = pick.value ?? { hp: 0, pts: stats.value.map(() => 0) }
  const p = at.pts[k] ?? 0
  const step = e.shiftKey ? 4 : 1
  const moves: Record<string, [number, number]> = {
    ArrowRight: [0, step],
    ArrowLeft: [0, -step],
    ArrowUp: [step, 0],
    ArrowDown: [-step, 0],
  }
  const m = moves[e.key]
  if (!m) return
  e.preventDefault()
  const clamp = (n: number) => Math.min(MAX_POINTS, Math.max(0, n))
  setPick(k, clamp(at.hp + m[0]), clamp(p + m[1]))
}
/** The cross: at the square hovered, or, while a finger slides the pick, at the pick. */
const hoverAt = (k: number) =>
  hover.value?.k === k
    ? hover.value
    : sliding.value === k && pick.value
      ? { hp: pick.value.hp, p: pick.value.pts[k]! }
      : null
const pickAt = (k: number) => (pick.value ? { hp: pick.value.hp, p: pick.value.pts[k]! } : null)

const itemName = (id: ItemId | null) => (id ? refName(item(id)) : t('builder.noItem'))
const TICKS = [0, 8, 16, 24, 32]
</script>

<template>
  <section class="fit-grid">
    <!-- Its item groups (alike in every hit, merged), each with how likely it is, the likeliest first. -->
    <div v-if="grids.groups.length > 1" class="chips" role="radiogroup" :aria-label="t('builder.item')">
      <span class="chips-label muted">{{ t('builder.item') }}</span>
      <button
        v-for="(g, i) in grids.groups"
        :key="i"
        v-tip="g.items.length > 1 ? g.items.map(itemName).join(', ') : undefined"
        type="button"
        role="radio"
        class="chip"
        :class="{ on: i === gi }"
        :aria-checked="i === gi"
        @click="pickGroup(i)"
      >
        <span class="chip-icons"
          ><template v-for="it in g.items.slice(0, 3)" :key="it ?? '-'"><ItemIcon v-if="it" :id="it" /></template></span
        >{{ itemName(g.items[0] ?? null) }}<template v-if="g.items.length > 1"> +{{ g.items.length - 1 }}</template
        ><span v-if="g.likely !== null" class="chip-pct">{{ percent(g.likely) }}</span>
      </button>
    </div>
    <!-- Its natures, by their effect on the defenses, each with how likely it is. -->
    <div v-if="group.natures.length > 1" class="chips" role="radiogroup" :aria-label="t('builder.nature')">
      <span class="chips-label muted">{{ t('builder.nature') }}</span>
      <button
        v-for="(n, i) in group.natures"
        :key="i"
        type="button"
        role="radio"
        class="chip"
        :class="{ on: i === ni }"
        :aria-checked="i === ni"
        @click="pickNature(i)"
      >
        <template v-if="n.grids.every((g) => g.effect === 'neutral')">{{ t('calc.grid.neutral') }}</template>
        <template v-for="g in n.grids" v-else :key="g.stat"
          ><EffectTag v-if="g.effect !== 'neutral'" :effect="g.effect" :stat="STATS[g.stat]!"
        /></template>
        <span v-if="n.likely !== null" class="chip-pct">{{ percent(n.likely) }}</span>
      </button>
    </div>

    <div class="body">
      <div class="plots" :class="{ two: drawn.length > 1 }">
        <figure v-for="(g, k) in drawn" :key="g.stat" class="plot">
          <figcaption class="plot-cap">
            <span class="cap-axis">{{ t('stat.hp') }}</span>
            <span class="cap-x" aria-hidden="true">×</span>
            <span class="cap-axis">{{ statName(g.stat) }}</span>
            <span v-if="!g.any" class="muted cap-none">{{ t('calc.grid.never') }}</span>
          </figcaption>
          <div class="frame">
            <!-- HP up its side. -->
            <span class="axis y" aria-hidden="true"
              ><span v-for="n in TICKS" :key="n" :style="{ bottom: `${along(n)}%` }">{{ n }}</span></span
            >
            <svg
              class="svg"
              :viewBox="`${-PAD} ${-PAD} ${BOX} ${BOX}`"
              role="slider"
              tabindex="0"
              :aria-label="t('calc.grid.label', { stat: statName(g.stat) })"
              :aria-valuetext="
                read ? t('calc.grid.at', { hp: read.hp, n: read.pts[k] ?? 0, stat: statName(g.stat) }) : undefined
              "
              @pointermove="move(k, $event)"
              @pointerleave="hover = null"
              @pointerdown="down(k, $event)"
              @pointerup="up"
              @pointercancel="up"
              @keydown="key(k, $event)"
            >
              <defs>
                <pattern
                  :id="`${uid}-hatch`"
                  width="4"
                  height="4"
                  patternUnits="userSpaceOnUse"
                  patternTransform="rotate(45)"
                >
                  <line x1="0" y1="0" x2="0" y2="4" class="hatch" />
                </pattern>
              </defs>
              <rect class="bg" x="0" y="0" :width="SIZE" :height="SIZE" />
              <!-- Quarters of the points, faint. -->
              <path
                class="guides"
                :d="
                  [8, 16, 24].map((n) => `M${(n + 0.5) * C} 0v${SIZE}M0 ${(MAX_POINTS - n + 0.5) * C}h${SIZE}`).join('')
                "
              />
              <rect
                v-for="(c, ci) in g.cells"
                :key="ci"
                class="cell"
                :x="c.x"
                :y="c.y"
                :width="C"
                :height="C"
                :fill-opacity="c.o"
              />
              <rect
                v-for="(c, ci) in budgetCells(k)"
                :key="`b${ci}`"
                :x="c.x"
                :y="c.y"
                :width="C"
                :height="C"
                :fill="`url(#${uid}-hatch)`"
              />
              <!-- The picked HP across, shared by the grids. -->
              <rect
                v-if="pickAt(k)"
                class="row-band"
                x="0"
                :y="(MAX_POINTS - pickAt(k)!.hp) * C"
                :width="SIZE"
                :height="C"
              />
              <path class="edge sure" :d="g.sure" />
              <path class="edge" :d="g.edge" />
              <circle
                v-for="(d, di) in dotsOf(k)"
                :key="`d${di}`"
                class="dot"
                :class="{ out: !d.fits }"
                :cx="d.cx"
                :cy="d.cy"
                :r="d.r"
              />
              <!-- Hovered: a faint cross; picked, the cell outlined. -->
              <g v-if="hoverAt(k)" class="cross">
                <rect x="0" :y="(MAX_POINTS - hoverAt(k)!.hp) * C" :width="SIZE" :height="C" />
                <rect :x="hoverAt(k)!.p * C" y="0" :width="C" :height="SIZE" />
              </g>
              <rect
                v-if="pickAt(k)"
                class="picked"
                :x="pickAt(k)!.p * C"
                :y="(MAX_POINTS - pickAt(k)!.hp) * C"
                :width="C"
                :height="C"
              />
              <rect class="border" x="0" y="0" :width="SIZE" :height="SIZE" />
            </svg>
            <!-- Its defense along the foot. -->
            <span class="axis x" aria-hidden="true"
              ><span v-for="n in TICKS" :key="n" :style="{ left: `${along(n)}%` }">{{ n }}</span></span
            >
          </div>
        </figure>
      </div>

      <!-- The cell read: its spread, how much of the rolls fit, how many players run it, and Use. -->
      <div class="readout" aria-live="polite">
        <template v-if="read">
          <span class="ro-fit" :class="{ none: !readFit }"
            ><b class="ro-pct">{{ readFit ? percent(readFit) : '0%' }}</b
            ><span class="ro-of muted">{{ t('calc.grid.ofRolls') }}</span></span
          >
          <!-- Its spread on a line of its own, its nature and item under it. -->
          <span class="ro-build"><SpreadText :parts="readParts" /></span>
          <span class="ro-with"
            ><PokemonIcon :id="id" :scale="0.75" /><span v-if="nat.nature">{{ natureName(nat.nature) }}</span
            ><template v-if="itemsVary"
              ><span v-if="nat.nature" aria-hidden="true">·</span
              ><span class="ro-item"
                ><ItemIcon v-if="group.item" :id="group.item" />{{ itemName(group.item)
                }}<span v-if="group.items.length > 1" v-tip="group.items.map(itemName).join(', ')" class="ro-more"
                  >+{{ group.items.length - 1 }}</span
                ></span
              ></template
            ></span
          >
          <!-- The same build under each item group, the one shown bold; a tap shows that group's grid at the same build
               (the chips over the grids pick its likeliest instead). -->
          <span v-if="readByItem.length" class="ro-items">
            <button
              v-for="x in readByItem"
              :key="x.i"
              type="button"
              class="ro-itemfit"
              :class="{ on: x.i === gi }"
              @click="gi = x.i"
            >
              <ItemIcon v-if="x.item" :id="x.item" />{{ itemName(x.item)
              }}<template v-if="x.more > 0"> +{{ x.more }}</template>
              <b class="ro-itemfit-pct" :class="{ none: !x.fit }">{{ x.fit ? percent(x.fit) : '0%' }}</b>
            </button>
          </span>
          <span class="ro-run muted">{{
            overBudget(read)
              ? t('calc.grid.over', { n: TOTAL_POINTS })
              : readRun
                ? t('calc.grid.run', { pct: percent(readRun) })
                : t('calc.grid.notRun')
          }}</span>
        </template>
        <span v-else class="muted ro-hint">{{ t(canHover ? 'calc.grid.hint' : 'calc.grid.hintTouch') }}</span>
        <!-- Its foot, one row: Use for the pick (while another square is hovered, how to pick it instead), and the
             legend's toggle at its end, the legend unfolding under them. -->
        <div class="legend-wrap">
          <div class="ro-foot">
            <span v-if="read && hover" class="muted ro-hint">{{ t('calc.grid.tapToPick') }}</span>
            <button
              v-else-if="read && pick"
              v-tip="t('calc.reverse.useTip')"
              type="button"
              class="use-icon"
              :aria-label="t('calc.reverse.use')"
              :disabled="overBudget(pick)"
              @click="use"
            >
              <ArrowUpRight :size="16" aria-hidden="true" />
            </button>
            <button
              type="button"
              class="legend-toggle muted"
              :aria-expanded="legendOpen"
              :aria-controls="`${uid}-legend`"
              @click="toggleLegend"
            >
              <ChevronRight :size="14" class="legend-chev" :class="{ open: legendOpen }" aria-hidden="true" />{{
                t('calc.grid.legend')
              }}
            </button>
          </div>
          <ul v-show="legendOpen" :id="`${uid}-legend`" class="legend muted">
            <li><span class="key k-fit" aria-hidden="true"></span>{{ t('calc.grid.legendFit') }}</li>
            <li><span class="key k-edge" aria-hidden="true"></span>{{ t('calc.grid.legendEdge') }}</li>
            <li><span class="key k-sure" aria-hidden="true"></span>{{ t('calc.grid.legendSure') }}</li>
            <li v-if="nat.dots.length">
              <svg class="key k-dot" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4" /></svg
              >{{ t('calc.grid.legendDots') }}
            </li>
          </ul>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.fit-grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* Its item groups and natures: chips as the question's ticks, each with how likely it is. */
.chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}
.chips-label {
  min-width: 4.5em;
  font-size: 0.8125em;
}
.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  font: inherit;
  font-size: 0.875em;
  color: var(--text);
  min-height: 28px;
  background: var(--cell);
  border: 1px solid var(--line);
  cursor: pointer;
}
.chip:hover {
  background: var(--hover);
}
/* One always picked: the quieter yellow. */
.chip.on {
  color: var(--sel-text);
  background: var(--sel-quiet);
  box-shadow: var(--sunk);
}
.chip:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 1px;
}
.chip-icons {
  display: inline-flex;
}
.chip-icons > * + * {
  margin-left: -10px;
}
.chip-pct {
  font-size: 0.8125em;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}
.chip.on .chip-pct {
  color: inherit;
}
/* The grids, and beside them (under them on phones) what's read. */
.body {
  display: grid;
  grid-template-columns: max-content minmax(16em, 24em);
  justify-content: start;
  gap: 16px 22px;
  align-items: start;
}
.plots {
  display: flex;
  gap: 18px;
}
.plot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0;
}
.plot-cap {
  display: flex;
  align-items: baseline;
  gap: 5px;
  padding-left: 22px;
  font-size: 0.8125em;
  font-weight: bold;
}
.cap-x {
  color: var(--muted);
  font-weight: normal;
}
.cap-none {
  margin-left: 6px;
  font-weight: normal;
}
/* The plot with its axes: HP up the left, the defense along the foot, ticks at the quarters. */
.frame {
  /* The plot's width, which its axes share. */
  --w: 330px;
  display: grid;
  grid-template-columns: 18px var(--w);
  grid-template-rows: auto 16px;
  column-gap: 4px;
}
.svg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  /* A finger on it slides the pick, never the page: its squares are too small to tap one by one. */
  touch-action: none;
  cursor: crosshair;
  user-select: none;
}
.svg:focus {
  outline: none;
}
.svg:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: 2px;
}
.plots.two .frame {
  --w: 280px;
}
.axis {
  position: relative;
  font-size: 0.81em;
  line-height: 1;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}
.axis.y > span {
  position: absolute;
  right: 0;
  translate: 0 50%;
}
.axis.x {
  grid-column: 2;
}
.axis.x > span {
  position: absolute;
  top: 4px;
  translate: -50% 0;
}
.bg {
  fill: var(--panel-alt);
}
.guides {
  stroke: color-mix(in srgb, var(--text) 10%, transparent);
  stroke-width: 1;
}
.cell {
  fill: var(--good);
  /* Edge to edge, no seams between neighbours. */
  shape-rendering: crispEdges;
}
.hatch {
  stroke: color-mix(in srgb, var(--text) 30%, transparent);
  stroke-width: 1.5;
}
.row-band {
  fill: color-mix(in srgb, var(--text) 8%, transparent);
}
/* Where it starts fitting: a line in the text's color (ink is black in the dark theme); where it always does, dashed. */
.edge {
  fill: none;
  stroke: var(--text);
  stroke-width: 1.6;
  stroke-linecap: square;
}
.edge.sure {
  stroke-width: 1.2;
  stroke-dasharray: 3 2.5;
  opacity: 0.75;
}
/* Players' spreads: filled where they fit, hollow where they don't, ringed in the panel so they read on the green. */
.dot {
  fill: var(--text);
  stroke: var(--panel);
  stroke-width: 1;
}
.dot.out {
  fill: var(--panel);
  stroke: var(--muted);
  stroke-width: 1.2;
}
.cross rect {
  fill: color-mix(in srgb, var(--text) 14%, transparent);
  pointer-events: none;
}
.picked {
  fill: none;
  stroke: var(--accent);
  stroke-width: 2.4;
}
.border {
  fill: none;
  stroke: var(--border);
  stroke-width: 2;
}
.svg * {
  pointer-events: none;
}
.svg .bg {
  pointer-events: all;
}
/* What's read: the share fitting large, its build, how many run it, and Use; then how to read the grid. */
.readout {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  min-height: 9em;
  padding: 10px 12px;
  background: var(--cell);
}
.ro-fit {
  display: flex;
  align-items: baseline;
  gap: 6px;
}
.ro-pct {
  font-size: 1.75em;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--good);
}
.ro-fit.none .ro-pct {
  color: var(--muted);
}
.ro-of {
  font-size: 0.8125em;
}
.ro-build {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 5px;
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
.ro-with {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 6px;
  font-size: 0.875em;
}
.ro-item {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
/* The build under each item group: a quiet line, the group shown bold, each a way to its grid. */
.ro-items {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 10px;
  font-size: 0.8125em;
}
.ro-itemfit {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 0;
  font: inherit;
  color: var(--muted);
  background: none;
  border: 0;
  cursor: pointer;
}
.ro-itemfit:hover,
.ro-itemfit.on {
  color: var(--text);
}
.ro-itemfit.on {
  font-weight: bold;
}
.ro-itemfit-pct {
  font-variant-numeric: tabular-nums;
  color: var(--good);
}
.ro-itemfit-pct.none {
  color: var(--muted);
}
.ro-run,
.ro-hint {
  font-size: 0.8125em;
}
/* The legend at the card's foot, folded under its toggle until opened. */
.legend-wrap {
  align-self: stretch;
  margin: auto 0 0;
  padding-top: 6px;
  border-top: 1px solid var(--line);
}
.ro-foot {
  display: flex;
  align-items: center;
  gap: 10px;
  min-height: 26px;
}
.legend-toggle {
  margin-left: auto;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 0;
  font: inherit;
  font-size: 0.81em;
  background: none;
  border: 0;
  cursor: pointer;
}
.legend-toggle:hover {
  color: var(--text);
}
.legend-chev {
  transition: rotate 0.15s ease-out;
}
.legend-chev.open {
  rotate: 90deg;
}
.legend {
  display: flex;
  flex-direction: column;
  gap: 3px;
  margin: 6px 0 0;
  padding: 0;
  font-size: 0.81em;
  list-style: none;
}
.legend li {
  display: flex;
  align-items: center;
  gap: 6px;
}
.key {
  flex: none;
  width: 14px;
  height: 10px;
}
.k-fit {
  background: linear-gradient(to right, color-mix(in srgb, var(--good) 20%, var(--panel-alt)), var(--good));
}
.k-edge {
  height: 0;
  border-top: 2px solid var(--text);
}
.k-sure {
  height: 0;
  border-top: 2px dashed var(--text);
}
.k-dot {
  width: 10px;
  height: 10px;
  margin: 0 2px;
}
.k-dot circle {
  fill: var(--text);
}
.ro-more {
  font-weight: normal;
  color: var(--muted);
}
@media (max-width: 899px) {
  .chip,
  .ro-itemfit,
  .legend-toggle {
    min-height: 34px;
  }
  .body {
    grid-template-columns: minmax(0, 1fr);
  }
  .readout {
    min-height: 0;
  }
}
/* On phones the grid the screen's width; two side by side, so the cell read is never far from the readout. */
@media (max-width: 640px) {
  .plots {
    gap: 8px;
  }
  .plot {
    flex: 1;
    min-width: 0;
  }
  .frame,
  .plots.two .frame {
    grid-template-columns: 18px minmax(0, 1fr);
  }
  .plots.two .frame {
    grid-template-columns: 14px minmax(0, 1fr);
  }
  .plots.two .plot-cap {
    padding-left: 16px;
  }
  .plots.two .axis {
    font-size: 0.72em;
  }
}
</style>
