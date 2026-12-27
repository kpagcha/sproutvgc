<script setup lang="ts">
import {
  computed,
  onBeforeUnmount,
  onDeactivated,
  onMounted,
  shallowReactive,
  useTemplateRef,
  watch,
  type ComponentPublicInstance,
} from 'vue'
import { useElementSize, useMediaQuery } from '@vueuse/core'
import tippy, { type Instance } from 'tippy.js'
import type { MoveId, PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import type { StatId } from '@/data/pokemon'
import { t } from '@/i18n'
import { settledTier } from '@/lib/balanceTiers'
import type { NatureEffect } from '@/lib/stats'
import AppLink from '@/components/AppLink'
import LadderDivide, { type Standing } from '@/components/LadderDivide.vue'
import LadderShelf from '@/components/LadderShelf.vue'
import PokemonIcon from '@/components/PokemonIcon'
import TierMarkTip, { type TierPointed } from '@/components/TierMarkTip.vue'

// The bulk and power tiers' ladder (`BalanceTiersView`), after the speed tiers' (`SpeedOdds`, `SpeedOddsRow`): a row
// per Pokémon (or per build of it, or per item or ability that multiplies the stat), placed by the value in the column
// at its left, the rows at one value under one number. On an axis shared by every row, a mark at each value its sets
// run (taller the more of its sets run it), a thin line from its lowest to its highest, over a fainter stretch of what
// it could reach; the mark at the value it's placed at solid, the rest faint. A Pokémon with no sets has that stretch
// with its four benchmarks on it, hollow and alike. With yours, its value is a line down the rows, each mark colored by
// whether yours is above it (the accent) or not (the opponents' red), and at the row's end the share of its sets yours
// is above; yours is a band across them, at its value (`LadderDivide`). Folded (`fold`), those above or under yours all but
// always (`settledTier`) stand on a shelf at each end (`LadderShelf`), a tap measuring yours against one, which then has
// its row. Tapping a row's Pokémon with yours picked measures yours against it (`chip`), the link still opening in a
// new tab. Pointing along a row's bar names the mark nearest the pointer in one tooltip for the whole ladder, as the
// speed tiers' does (`TierMarkTip`): its value and share and the builds reaching it, or the benchmark it is.
/** A build reaching a mark: its nature's effect on the stat, its points, its HP points (bulk), its share of the mark. */
export interface TierSet {
  effect: NatureEffect
  points: number
  hp: number
  share: number
}
export interface TierRow {
  key: string
  id: PokemonId
  species: string
  forme?: string
  /** The value it's placed at, and as the column writes it. */
  value: number
  label: string
  /** Its sets' values, each with its share of them and the builds reaching it, the most common first. */
  marks: { value: number; share: number; sets: TierSet[] }[]
  reach: { min: number; max: number }
  /** With moves, the move its power is measured by and that power (yours with none, a nominal one's, no move). */
  move?: { id?: MoveId; power: number }
  /** No sets: its benchmarks alone. */
  bench?: number[]
  /** The value of its marks it's placed at: solid, the rest faint. */
  own?: number
  noSets: boolean
  /** Shown though the view leaves it out (found), or a boost: a dotted rule over it. */
  extra: boolean
  boost?: boolean
  hit: boolean
  mine: boolean
  versus: boolean
  /** Yours against it: the share of its sets yours is above. */
  above?: number
  /** Measured against yours: how it does, in words, and whether that's good for the reader (level, neither). */
  verdict?: { text: string; good?: boolean }
}
const props = defineProps<{
  rows: TierRow[]
  /** Yours' value, a line down the rows. */
  mine: number | null
  /** Pokémon are being found: the rest fade. */
  finding: boolean
  /** The value column's heading and what it is. */
  head: string
  headTip: string
  /** What the axis' ends say. */
  ends: [string, string]
  /** How a value is written, for the marks' tooltip. */
  format: (v: number) => string
  /** The stat the measure is of, and whether HP counts (bulk): what the tooltip's builds say. */
  stat: StatId
  hp: boolean
  /** The median of those shown, a dashed line down the rows. */
  median: number | null
  /** Its rows say their build, so their names take more room. */
  builds?: boolean
  /** Whether those settled fold onto the shelves, and the shelves' headings: those above yours, those under it. */
  fold: boolean
  shelves: { above: string; under: string }
  /** How yours does against those shown, on its band, and what that's of ("Bulkier than"). */
  standing: Standing | null
  stands: string
}>()
/** Each shelf unfolded into its rows. */
const openAbove = defineModel<boolean>('openAbove', { required: true })
const openUnder = defineModel<boolean>('openUnder', { required: true })
const emit = defineEmits<{
  chip: [e: MouseEvent, key: string]
  /** One on a shelf tapped, to be measured against. */
  shelf: [e: MouseEvent, key: string]
}>()

// One axis for every row: from the lowest any could reach to the highest.
const axis = computed(() => {
  const lo = Math.min(...props.rows.map((r) => r.reach.min), props.mine ?? Infinity)
  const hi = Math.max(...props.rows.map((r) => r.reach.max), props.mine ?? -Infinity)
  const span = hi - lo || 1
  return { lo: lo - span * 0.01, span: span * 1.02 }
})
const share = (v: number) => ((v - axis.value.lo) / axis.value.span).toFixed(4)
const at = (v: number) => `${(Number(share(v)) * 100).toFixed(2)}%`
/** The lines down the rows, each where it is along the axis. */
const lines = computed(() => ({
  '--mine': props.mine === null ? undefined : share(props.mine),
  '--median': props.median === null ? undefined : share(props.median),
}))
// The lines' labels, over the axis: each hangs off its line away from the other's, so they never meet, and turns back in
// at the axis' edge; an end's word gives way to one that reaches it.
const axisHead = useTemplateRef<HTMLElement>('axisHead')
const { width: axisWidth } = useElementSize(axisHead)
/** About how wide a label is, by its letters (larger on phones), and an end's word; and how far out of the axis one may
 * reach. */
const phone = useMediaQuery('(max-width: 720px)')
const LETTER = 6.9
const PHONE_LETTER = 8
const OUT = 10
const labels = computed(() => {
  const w = axisWidth.value || 300
  const letter = phone.value ? PHONE_LETTER : LETTER
  const ends = props.ends.map((word) => word.length * letter + 4)
  const x = (v: number) => ((v - axis.value.lo) / axis.value.span) * w
  const text = {
    mine: props.mine === null ? null : t('tiers.yoursAt', { value: props.format(props.mine) }),
    median: props.median === null ? null : t('tiers.medianAt', { value: props.format(props.median) }),
  }
  const mineFirst = props.mine !== null && props.median !== null && props.mine < props.median
  const place = (v: number, words: string, before: boolean) => {
    const long = words.length * letter + 12
    const left = before ? x(v) - long >= -OUT : x(v) + long > w
    return { words, left, from: left ? x(v) - long : x(v), to: left ? x(v) : x(v) + long }
  }
  const mine = text.mine ? place(props.mine!, text.mine, mineFirst) : null
  let median = text.median ? place(props.median!, text.median, !mineFirst) : null
  if (mine && median && median.from < mine.to && mine.from < median.to) median = null
  const all = [mine, median].filter((l) => l !== null)
  return { mine, median, covered: [all.some((l) => l.from < ends[0]!), all.some((l) => l.to > w - ends[1]!)] }
})
/** Yours against one with no sets, by what it could be: above all of it, none or part. */
const reachOf = (above: number) =>
  t(above >= 1 ? 'speed.oddsReach.always' : above <= 0 ? 'speed.oddsReach.never' : 'speed.oddsReach.depends')
/** A mark's side of yours: above it (yours'), level, or not. */
const sideOf = (v: number) =>
  props.mine === null ? '' : props.mine > v ? 'yours' : props.mine === v ? 'tie' : 'theirs'
const marksOf = (r: TierRow) => {
  const top = Math.max(...r.marks.map((m) => m.share), 0.0001)
  const vals = r.marks.map((m) => m.value)
  return {
    marks: r.marks.map((m) => ({
      ...m,
      left: at(m.value),
      tall: m.share / top,
      cls: [sideOf(m.value), { own: m.value === r.own }],
    })),
    span: vals.length
      ? { left: at(Math.min(...vals)), width: `calc(${at(Math.max(...vals))} - ${at(Math.min(...vals))})` }
      : null,
  }
}
/** The ladder's parts in order: its rows, yours' band and, folded, a shelf at each end with those settled (but for the ones
 * found or measured against, which keep their rows). */
type Shelf = 'above' | 'under'
type Part =
  | ({ kind: 'row'; r: TierRow; starts: boolean } & ReturnType<typeof marksOf>)
  | { kind: 'mine'; r: TierRow }
  | { kind: 'shelf'; side: Shelf; rows: TierRow[]; open: boolean }
const parts = computed<Part[]>(() => {
  const { mine } = props
  const shelves: Record<Shelf, TierRow[]> = { above: [], under: [] }
  const settled = new Set<string>()
  if (props.fold && mine !== null)
    for (const r of props.rows) {
      const side = r.mine || r.hit || r.versus ? null : settledTier(r, mine)
      if (!side) continue
      settled.add(r.key)
      shelves[side].push(r)
    }
  const out: Part[] = []
  // The rows at one value under one number, said again past a shelf's heading or yours' band.
  const add = (rows: readonly TierRow[]) => {
    for (const r of rows) {
      const last = out.at(-1)
      if (r.mine) out.push({ kind: 'mine', r })
      else out.push({ kind: 'row', r, starts: last?.kind !== 'row' || last.r.label !== r.label, ...marksOf(r) })
    }
  }
  const shelf = (side: Shelf, open: boolean) => {
    if (!shelves[side].length) return
    out.push({ kind: 'shelf', side, rows: shelves[side], open })
    if (open) add(shelves[side])
  }
  shelf('above', openAbove.value)
  add(props.rows.filter((r) => !settled.has(r.key)))
  shelf('under', openUnder.value)
  return out
})
function toggleShelf(side: Shelf) {
  if (side === 'above') openAbove.value = !openAbove.value
  else openUnder.value = !openUnder.value
}

// The marks' tooltip: one for the ladder, placed by hand on the mark nearest the pointer along the row's bar (within
// reach, a finger's wider), what it says drawn by `TierMarkTip`; as the speed tiers' (`SpeedOdds`). With a mouse, it
// shows after a moment over a bar (so sweeping across the list doesn't fire it), or at once on a click, then follows
// the pointer from mark to mark; leaving the bars hides it. With a finger, a tap shows it and it stays, and dragging
// along the bar moves it (the bars leave the browser only vertical pans, so scrolling the page still works); a tap
// elsewhere or a scroll hides it.
const BENCH = ['min', 'none', 'maxNeutral', 'max'] as const
const SHOW_DELAY = 80
const REACH = { mouse: 12, touch: 24 }
const byKey = computed(() => new Map(props.rows.map((r) => [r.key, r])))
const tipState = shallowReactive<{ pointed: TierPointed | null }>({ pointed: null })
const tipBody = useTemplateRef<ComponentPublicInstance>('tipBody')
const list = useTemplateRef<HTMLElement>('list')
let tip: Instance | undefined
let tipResize: ResizeObserver | undefined
let pending: ReturnType<typeof setTimeout> | undefined
/** The mark the tooltip is on, and which it is by its row and index: the ladder drawn again can put another element in
 * its place, or move it. */
let markEl: HTMLElement | undefined
let pointedAt: { key: string; i: string } | undefined
/** A finger down on a bar: dragging moves the tooltip along it. */
let dragging = false
function nearest(e: PointerEvent) {
  const track = (e.target as Element).closest<HTMLElement>('.row .track')
  const row = track && byKey.value.get(track.parentElement!.dataset.key!)
  if (!track || !row) return null
  let best: HTMLElement | undefined
  let gap = e.pointerType === 'mouse' ? REACH.mouse : REACH.touch
  for (const el of track.querySelectorAll<HTMLElement>('.mark')) {
    const box = el.getBoundingClientRect()
    const d = Math.abs(box.left + box.width / 2 - e.clientX)
    if (d <= gap) [best, gap] = [el, d]
  }
  if (!best) return null
  const i = Number(best.dataset.i)
  const move = row.move
  if (row.noSets) {
    const value = row.bench![i]!
    return { el: best, key: row.key, pointed: { label: props.format(value), bench: BENCH[i]!, move } }
  }
  const m = row.marks[i]!
  return { el: best, key: row.key, pointed: { label: props.format(m.value), share: m.share, sets: m.sets, move } }
}
type Hit = NonNullable<ReturnType<typeof nearest>>
function mark(el: HTMLElement) {
  if (markEl === el) return
  markEl?.classList.remove('active')
  markEl = el
  el.classList.add('active')
}
function point(hit: Hit) {
  pointedAt = { key: hit.key, i: hit.el.dataset.i! }
  if (markEl === hit.el) return
  mark(hit.el)
  tipState.pointed = hit.pointed
}
function show(hit: Hit) {
  clearTimeout(pending)
  pending = undefined
  point(hit)
  if (tip?.state.isVisible) void tip.popperInstance?.update()
  else tip?.show()
}
function hide() {
  clearTimeout(pending)
  pending = undefined
  pointedAt = undefined
  dragging = false
  markEl?.classList.remove('active')
  markEl = undefined
  tip?.hide()
}
function onMove(e: PointerEvent) {
  const hit = nearest(e)
  if (!hit) {
    if (e.pointerType === 'mouse') hide()
    return
  }
  if (tip?.state.isVisible) {
    // A finger moves it only while dragging; a mouse, wherever it goes along the bars.
    if (e.pointerType === 'mouse' || (dragging && e.buttons)) show(hit)
  } else if (e.pointerType === 'mouse') {
    point(hit)
    if (pending === undefined) pending = setTimeout(() => show(nearest(e) ?? hit), SHOW_DELAY)
  } else if (e.buttons) show(hit)
}
function onDown(e: PointerEvent) {
  const hit = nearest(e)
  dragging = e.pointerType !== 'mouse' && !!hit
  if (hit) show(hit)
  else hide()
}
function onUp() {
  dragging = false
}
function onLeave(e: PointerEvent) {
  if (e.pointerType === 'mouse') hide()
}
function onOutside(e: PointerEvent) {
  if (!list.value?.contains(e.target as Node)) hide()
}
// The ladder drawn again with the tooltip shown: on the mark it points at as it is now, or hidden when that's gone.
watch(
  () => props.rows,
  () => {
    if (!tip?.state.isVisible || !pointedAt) return
    const { key, i } = pointedAt
    const row = [...(list.value?.querySelectorAll<HTMLElement>('.row') ?? [])].find((r) => r.dataset.key === key)
    const el = row?.querySelector<HTMLElement>(`.track .mark[data-i="${i}"]`)
    if (!el) return hide()
    mark(el)
    void tip.popperInstance?.update()
  },
  { flush: 'post' },
)
onMounted(() => {
  const body = tipBody.value!.$el as HTMLElement
  tip = tippy(list.value!, {
    trigger: 'manual',
    hideOnClick: false,
    placement: 'top',
    content: body,
    getReferenceClientRect: () => (markEl ?? list.value!).getBoundingClientRect(),
  })
  // Placed again whenever its text changes size, so it's never drawn off its mark.
  tipResize = new ResizeObserver(() => {
    if (tip?.state.isVisible) void tip.popperInstance?.update()
  })
  tipResize.observe(body)
  document.addEventListener('pointerdown', onOutside)
  window.addEventListener('scroll', hide, { passive: true, capture: true })
})
onDeactivated(hide)
onBeforeUnmount(() => {
  clearTimeout(pending)
  tipResize?.disconnect()
  tip?.destroy()
  document.removeEventListener('pointerdown', onOutside)
  window.removeEventListener('scroll', hide, { capture: true })
})
</script>

<template>
  <div class="odds" :class="{ finding, mined: mine !== null, halved: median !== null, builds }" :style="lines">
    <div class="head">
      <span class="speed"
        ><span v-tip="headTip" class="note" tabindex="0">{{ head }}</span></span
      >
      <span class="who">{{ mine !== null ? t('tiers.tapHint') : '' }}</span>
      <span ref="axisHead" class="track" aria-hidden="true">
        <span class="end" :class="{ covered: labels.covered[0] }">{{ ends[0] }}</span>
        <span
          v-if="labels.median"
          class="line-label"
          :class="{ before: labels.median.left }"
          :style="{ left: at(median!) }"
          >{{ labels.median.words }}</span
        >
        <span
          v-if="labels.mine"
          class="line-label mine-label"
          :class="{ before: labels.mine.left }"
          :style="{ left: at(mine!) }"
          >{{ labels.mine.words }}</span
        >
        <span class="end" :class="{ covered: labels.covered[1] }">{{ ends[1] }}</span>
      </span>
      <span v-if="mine !== null" class="odds-cell"
        ><span v-tip="t('tiers.aboveTip')" class="note" tabindex="0">{{ t('tiers.aboveHead') }}</span></span
      >
    </div>
    <ol
      ref="list"
      class="rows"
      @pointermove="onMove"
      @pointerdown="onDown"
      @pointerup="onUp"
      @pointerleave="onLeave"
      @pointercancel="hide"
    >
      <template v-for="p in parts" :key="p.kind === 'shelf' ? `shelf:${p.side}` : p.r.key">
        <LadderShelf
          v-if="p.kind === 'shelf'"
          :label="shelves[p.side]"
          :side="p.side === 'above' ? 'theirs' : 'yours'"
          :rows="p.rows"
          :open="p.open"
          @toggle="toggleShelf(p.side)"
          @pick="(e: MouseEvent, key: string) => emit('shelf', e, key)"
        />
        <LadderDivide
          v-else-if="p.kind === 'mine'"
          :id="p.r.id"
          :row-key="p.r.key"
          :species="p.r.species"
          :forme="p.r.forme"
          :value="p.r.value"
          :label="p.r.label"
          :reach="p.r.reach"
          :ends="[format(p.r.reach.min), format(p.r.reach.max)]"
          :standing
          :stands
          :lo="axis.lo"
          :span="axis.span"
          @chip="(e: MouseEvent) => emit('chip', e, p.r.key)"
          ><slot name="tags" :row="p.r"
        /></LadderDivide>
        <li
          v-else
          class="row tier"
          :class="{
            starts: p.starts,
            hit: p.r.hit,
            versus: p.r.versus,
            possible: p.r.noSets,
            extra: p.r.extra,
            boost: p.r.boost,
          }"
          :data-key="p.r.key"
        >
          <span class="speed num">{{ p.starts ? p.r.label : '' }}</span>
          <AppLink
            :to="{ name: 'metaPokemon', params: { id: p.r.id } }"
            class="who mon"
            :class="{ hit: p.r.hit }"
            @click.capture="emit('chip', $event, p.r.key)"
          >
            <PokemonIcon :id="p.r.id" /><span class="names"
              ><span class="name">{{ p.r.species }}</span
              ><span class="sub"
                ><span v-if="p.r.forme" class="forme">{{ p.r.forme }}</span
                ><slot v-if="!p.r.verdict" name="tags" :row="p.r" /><span
                  v-else
                  class="verdict"
                  :class="{ good: p.r.verdict.good, bad: p.r.verdict.good === false }"
                  >{{ p.r.verdict.text }}</span
                ></span
              ></span
            >
          </AppLink>
          <span class="track">
            <span
              class="reach"
              :style="{ left: at(p.r.reach.min), width: `calc(${at(p.r.reach.max)} - ${at(p.r.reach.min)})` }"
              aria-hidden="true"
            ></span>
            <template v-if="p.r.noSets">
              <span
                v-for="(b, j) in p.r.bench"
                :key="j"
                :data-i="j"
                class="mark bench"
                :class="sideOf(b)"
                :style="{ left: at(b) }"
              ></span>
            </template>
            <template v-else>
              <span v-if="p.span" class="span" :style="p.span" aria-hidden="true"></span>
              <span
                v-for="(m, j) in p.marks"
                :key="m.value"
                :data-i="j"
                class="mark"
                :class="m.cls"
                :style="{ left: m.left, '--tall': m.tall }"
              ></span>
            </template>
          </span>
          <span v-if="mine !== null" class="odds-cell num">{{
            p.r.above === undefined ? '' : p.r.noSets ? reachOf(p.r.above) : percent(p.r.above)
          }}</span>
        </li>
      </template>
    </ol>
    <!-- The marks' tooltip's content, moved into it by tippy. -->
    <div hidden>
      <TierMarkTip ref="tipBody" :state="tipState" :stat :hp />
    </div>
  </div>
</template>

<style scoped>
/* The heads over the rows, in their columns: the value, the Pokémon, the axis and, with yours, how yours does; on
   phones, the value beside the Pokémon and how yours does, the axis under them (as the speed tiers' ladder). */
.odds {
  position: relative;
  --who: 15em;
  /* How much is stuck over the rows: yours' bar, then the heading (none on phones). */
  --bar-h: var(--stuck, 0px);
  --pin-h: 33px;
  --cols: 3.2em minmax(8em, var(--who)) minmax(10em, 1fr);
}
.odds.mined {
  --cols: 3.2em minmax(8em, var(--who)) minmax(10em, 1fr) 5.4em;
}
.odds.builds {
  --who: 20em;
}
.head,
.row {
  display: grid;
  grid-template-columns: var(--cols);
  grid-template-areas: 'speed who track odds';
  align-items: center;
  gap: 4px 10px;
}
/* In reach as the rows scroll, under yours' bar where there's one (`--stuck`, the page's). */
.head {
  position: sticky;
  top: var(--stuck, 0px);
  z-index: 3;
  min-height: 32px;
  background: var(--panel);
  color: var(--muted);
  border-bottom: 1px solid var(--line);
}
.head > * {
  font-size: 0.85em;
}
.head .speed {
  grid-area: speed;
  align-self: center;
  padding: 0;
  text-align: right;
}
.head .who {
  grid-area: who;
}
.head .track {
  grid-area: track;
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 0;
}
.head .track::before,
.odds .head .track::after {
  content: none;
}
.covered {
  visibility: hidden;
}
.note {
  text-decoration: underline dotted;
  text-underline-offset: 3px;
  cursor: help;
}
/* The lines' values, each hanging off its line, yours' in its color, as its band. */
.line-label {
  position: absolute;
  inset-block: 0 -1px;
  display: flex;
  align-items: center;
  padding: 0 6px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.line-label.before {
  translate: -100% 0;
}
.mine-label {
  margin-left: -1px;
  font-weight: bold;
  color: var(--accent-text);
  background: var(--accent);
}
.mine-label.before {
  margin-left: 1px;
}
.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}
.row {
  position: relative;
  padding: 2px 0;
  border-top: 1px solid color-mix(in srgb, var(--line) 45%, transparent);
}
.row.starts {
  border-top-color: var(--line);
}
/* No rule where a shelf's or yours' own edge parts them already. */
.row:first-child,
.rows > :is(.shelf, .divide) + .row,
.rows > .divide + .shelf,
.shelf:first-child {
  border-top-color: transparent;
}
.speed {
  grid-area: speed;
  align-self: start;
  padding-top: 9px;
  text-align: right;
}
.who {
  grid-area: who;
}
.track {
  grid-area: track;
  position: relative;
  min-height: 40px;
  --bar-y: calc(100% - 15px);
  --mark-w: 5px;
  --mark-max: 19px;
  align-self: stretch;
  /* Dragging along it moves the tooltip; up and down still scroll the page. */
  touch-action: pan-y pinch-zoom;
  isolation: isolate;
}
.odds-cell {
  grid-area: odds;
  text-align: right;
}
.row .odds-cell {
  font-weight: normal;
}
/* No sets: what it could be, not what's run, so quieter than those that are. */
.possible > :is(.speed, .odds-cell) {
  font-weight: normal;
  color: var(--muted);
}
/* Measured against yours: how it does, in its tags' place. */
.verdict {
  color: var(--text);
  white-space: nowrap;
}
.verdict.good {
  color: var(--good);
}
.verdict.bad {
  color: var(--bad);
}
.row.hit {
  background: var(--found);
}
.row.versus {
  background: color-mix(in srgb, var(--opponent) 14%, transparent);
}
/* The row of a Pokémon just found: a ring pulsing twice, softly, as the speed tiers'. */
.row.flash {
  animation: row-flash 0.6s ease-out 2;
}
@keyframes row-flash {
  40% {
    box-shadow: inset 0 0 0 3px color-mix(in srgb, var(--accent) 45%, transparent);
  }
}
@media (prefers-reduced-motion: reduce) {
  .row.flash {
    animation: none;
  }
}
/* Shown though the view leaves it out: a dotted rule over it. */
.row.extra {
  border-top-style: dotted;
}
/* An item or ability that multiplies it, as what could be: dashed around its name, as the speed tiers' boosts. */
.row.boost .mon {
  outline: 1px dashed var(--muted);
  outline-offset: -1px;
}
/* Finding Pokémon, without yours: the rest faded, but for the lines. */
.finding .row:not(.hit) :is(.speed, .mon, .odds-cell, .reach, .span, .mark) {
  opacity: 0.4;
}
.mon {
  /* As wide as its icon and name alone, not the cell: a tap beside it, aiming for the bar, opens nothing. */
  justify-self: start;
  max-width: 100%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
  padding-right: 6px;
  color: var(--text);
}
.mon:hover {
  text-decoration: none;
  background: var(--hover);
}
.mon:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.names {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.2;
}
.name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sub {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 4px;
  font-size: 0.85em;
  color: var(--muted);
}
.sub:empty {
  display: none;
}
.forme {
  white-space: nowrap;
}
.forme:not(:last-child)::after {
  content: ' ·';
}
.num {
  font-weight: bold;
  font-variant-numeric: tabular-nums;
}
/* The axis as a faint groove, what it could reach a deeper stretch of it, what its sets span a baseline on it, a mark
   rising from it at each value (as tall as it's common). */
.track::before {
  content: '';
  position: absolute;
  inset: var(--bar-y) 0 auto;
  height: 4px;
  translate: 0 -50%;
  background: color-mix(in srgb, var(--text) 7%, transparent);
}
.reach {
  position: absolute;
  top: var(--bar-y);
  height: 4px;
  translate: 0 -50%;
  background: color-mix(in srgb, var(--text) 14%, transparent);
}
.span {
  position: absolute;
  top: var(--bar-y);
  height: 2px;
  translate: 0 -50%;
  background: color-mix(in srgb, var(--text) 45%, var(--panel));
}
/* Its color: yours' where yours is above it, the opponents' where it isn't, else the text's. */
.mark {
  --c: color-mix(in srgb, var(--text) 55%, var(--panel));
  position: absolute;
  top: var(--bar-y);
  width: var(--mark-w);
  height: calc(3px + var(--tall) * var(--mark-max));
  translate: -50% -100%;
  background: color-mix(in srgb, var(--c) 40%, var(--panel));
  box-shadow: 0 0 0 1px var(--panel);
}
.mark.yours {
  --c: var(--yours-text);
}
.mark.theirs {
  --c: var(--theirs-text);
}
.mark.tie {
  --c: var(--text);
}
.mark.own {
  z-index: 1;
  background: var(--c);
}
/* The mark the tooltip is on: ringed in the text's color. */
.track .mark.active {
  box-shadow:
    0 0 0 1px var(--panel),
    0 0 0 2px var(--text);
}
/* No sets: its benchmarks, hollow and alike. */
.mark.bench {
  height: 11px;
  background: var(--panel);
  box-shadow:
    inset 0 0 0 1px var(--c),
    0 0 0 1px var(--panel);
}
/* The median of those shown, dashed, and yours, solid, down the rows, each row's part of them in its axis. */
.halved .track {
  background: repeating-linear-gradient(color-mix(in srgb, var(--text) 30%, transparent) 0 3px, transparent 3px 6px)
    calc(100% * var(--median)) 0 / 1px 100% no-repeat;
}
.mined .track::after {
  content: '';
  position: absolute;
  inset: -3px auto -2px calc(100% * var(--mine));
  z-index: 2;
  width: 2px;
  margin-left: -1px;
  background: var(--yours-text);
  pointer-events: none;
}
/* Phones: the value beside the Pokémon and how yours does, the axis under them. */
@media (max-width: 720px) {
  .odds,
  .odds.mined {
    --col-gap: 10px;
    --cols: 3.3em minmax(0, 1fr) auto;
  }
  .head,
  .row {
    grid-template-areas:
      'speed who odds'
      'speed track track';
  }
  /* Its axis on a line of its own, over the rows'. */
  .head {
    position: static;
    row-gap: 0;
    padding-top: 4px;
  }
  .head .track {
    min-height: 24px;
  }
  /* Yours' line goes on over each row's name, faint and behind it. */
  .row {
    isolation: isolate;
  }
  .mined .row::after {
    --from: calc(3.3em + 10px);
    content: '';
    position: absolute;
    inset-block: -1px 38px;
    left: calc(var(--from) + (100% - var(--from)) * var(--mine));
    z-index: -1;
    width: 2px;
    margin-left: -1px;
    background: var(--yours-text);
    opacity: 0.3;
    pointer-events: none;
  }
  .verdict {
    white-space: normal;
  }
  /* Its tallest mark clear of the Pokémon's name over it, so a tap on a bar's marks doesn't land on the link. */
  .track {
    min-height: 38px;
  }
  .row {
    row-gap: 4px;
  }
}
</style>
