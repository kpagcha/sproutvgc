<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import type { ItemId, PokemonId } from '@/data/dex'
import { item, pokemon } from '@/data/dex'
import { percent } from '@/data/meta'
import { POKEMON, STATS } from '@/data/pokemon'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { FitGrids } from '@/lib/damageReverse'
import { MAX_POINTS, TOTAL_POINTS } from '@/lib/stats'
import type { Points } from '@/lib/team'
import { confirmBuild, spreadParts } from '@/components/solverText'
import EffectTag from '@/components/EffectTag'
import ItemIcon from '@/components/ItemIcon.vue'
import GridCard from '@/components/GridCard.vue'
import HeatPlane from '@/components/HeatPlane.vue'
import { CELL as C, edgePath, PLANE_N as R, PLANE_SIZE as SIZE } from '@/lib/heatPlane'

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
/** The nature at a square: the likeliest of the players' spreads there, else the group's. */
function natureAt(at: At | null) {
  const there = at
    ? nat.value.dots.filter((d) => d.points[0] === at.hp && stats.value.every((s, k) => d.points[s] === at.pts[k]))
    : []
  const best = there.reduce<(typeof there)[number] | null>((x, d) => (!x || d.likely > x.likely ? d : x), null)
  return best?.likely && best.nature ? best.nature : nat.value.nature
}
const readParts = computed(() =>
  read.value
    ? spreadParts(natureAt(read.value), buildAt(read.value), [0, ...stats.value], POKEMON[props.id].stats)
    : [],
)
async function use() {
  if (!pick.value) return
  const build = {
    nature: natureAt(pick.value),
    points: buildAt(pick.value),
    ...(props.itemsVary && { item: group.value.item }),
  }
  if (await confirmBuild('theirs', refName(pokemon(props.id)), build)) emit('use', build)
}

const drawn = computed(() =>
  nat.value.grids.map((g, k) => ({
    stat: g.stat,
    effect: g.effect,
    lines: [
      // Where it always fits, dashed; where it starts to.
      {
        d: edgePath(
          (hp, p) => fitAt(k, hp, p),
          (f) => f >= 1 - 1e-9,
        ),
        sure: true,
      },
      {
        d: edgePath(
          (hp, p) => fitAt(k, hp, p),
          (f) => f > 0,
        ),
      },
    ].filter((l) => l.d),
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
const pickAt = (k: number) => (pick.value ? { p: pick.value.hp, q: pick.value.pts[k]! } : null)

const itemName = (id: ItemId | null) => (id ? refName(item(id)) : t('builder.noItem'))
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
          <HeatPlane
            :value="(hp: number, p: number) => fitAt(k, hp, p)"
            :picked="pickAt(k)"
            :lines="g.lines"
            :label="t('calc.grid.label', { stat: statName(g.stat) })"
            :value-text="
              read ? t('calc.grid.at', { hp: read.hp, n: read.pts[k] ?? 0, stat: statName(g.stat) }) : undefined
            "
            @tap="setPick(k, $event.p, $event.q)"
            @pick="setPick(k, $event.p, $event.q)"
            @hover="hover = $event && { k, hp: $event.p, p: $event.q }"
          >
            <template #under>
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
              <rect v-if="pick" class="row-band" x="0" :y="(MAX_POINTS - pick.hp) * C" :width="SIZE" :height="C" />
            </template>
            <template #over>
              <circle
                v-for="(d, di) in dotsOf(k)"
                :key="`d${di}`"
                class="dot"
                :class="{ out: !d.fits }"
                :cx="d.cx"
                :cy="d.cy"
                :r="d.r"
              />
            </template>
          </HeatPlane>
        </figure>
      </div>

      <!-- The cell read: its spread, how much of the rolls fit, how many players run it, and Use. -->
      <GridCard
        class="card"
        :chance="read ? readFit : null"
        :of="t('calc.grid.ofRolls')"
        :id
        :parts="readParts"
        :nature="natureAt(read)"
        :items="itemsVary ? [group.item, ...group.items.filter((x) => x !== group.item)] : undefined"
        :hovering="!!read && !!hover"
        :usable="pick && !overBudget(pick)"
        :use-tip="t('calc.reverse.useTip')"
        @use="use"
      >
        <template v-if="read">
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
        <template #legend>
          <li><span class="key k-edge" aria-hidden="true"></span>{{ t('calc.grid.legendEdge') }}</li>
          <li><span class="key k-sure" aria-hidden="true"></span>{{ t('calc.grid.legendSure') }}</li>
          <li v-if="nat.dots.length">
            <svg class="key k-dot" viewBox="0 0 10 10" aria-hidden="true"><circle cx="5" cy="5" r="4" /></svg
            >{{ t('calc.grid.legendDots') }}
          </li>
        </template>
      </GridCard>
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
  /* Level with the plane's edge: past its numbers, and 5px into its box. */
  padding-left: 27px;
  font-size: 0.8125em;
  font-weight: bold;
}
/* Side by side, the captions a row over all, so the card's top is level with the planes' (their edge 5px into their
   box). */
@media (min-width: 900px) {
  .body {
    grid-template-rows: auto auto;
    row-gap: 6px;
  }
  .plots {
    display: grid;
    row-gap: 6px;
    grid-template-rows: subgrid;
    grid-row: 1 / 3;
    grid-auto-flow: column;
  }
  .plot {
    display: grid;
    grid-template-rows: subgrid;
    grid-row: 1 / 3;
  }
  .body > .card {
    grid-row: 2;
    grid-column: 2;
    margin-top: 5px;
  }
}
.cap-x {
  color: var(--muted);
  font-weight: normal;
}
.cap-none {
  margin-left: 6px;
  font-weight: normal;
}
.plots.two {
  --w: 280px;
}
.hatch {
  stroke: color-mix(in srgb, var(--text) 30%, transparent);
  stroke-width: 1.5;
}
.row-band {
  fill: color-mix(in srgb, var(--text) 8%, transparent);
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
.ro-run {
  font-size: 0.8125em;
}
.k-edge {
  height: 0 !important;
  border-top: 2px solid var(--text);
}
.k-sure {
  height: 0 !important;
  border-top: 2px dashed var(--text);
}
.k-dot {
  width: 10px !important;
  height: 10px;
  margin: 0 2px;
}
.k-dot circle {
  fill: var(--text);
}
@media (max-width: 899px) {
  .chip,
  .ro-itemfit {
    min-height: 34px;
  }
  .body {
    grid-template-columns: minmax(0, 1fr);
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
  .plots.two {
    --axis-w: 16px;
  }
  .plots.two .plot-cap {
    padding-left: 22px;
  }
}
</style>
