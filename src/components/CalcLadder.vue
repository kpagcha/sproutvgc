<script setup lang="ts">
import { computed, shallowRef, useTemplateRef } from 'vue'
import { onClickOutside, useElementSize, useMediaQuery } from '@vueuse/core'
import { ability, item, move, type MoveId, type PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { natureName } from '@/data/natures'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { Threat } from '@/lib/threats'
import { chancePct, wholePct } from '@/components/calcKo'
import DexRef from '@/components/DexRef'
import PokemonIcon from '@/components/PokemonIcon'
import TypeIcon from '@/components/TypeIcon'

// The danger ladder, the threats' other view: a line of yours' whole HP, what it has lost first, as the list's bars, and
// each move on it as its type's badge where the most it deals ends; at its end the KO, those with any chance of an OHKO
// over it, however far past, the least damage first. What would overlap piles up, each still over its own spot.
// Up to `LABELED` moves, each has its name, damage and chance of an OHKO beside it; past that, its badge alone. One
// pointed at, tapped or focused stands out, the rest dimmed, its label now with how often it's run and, on a second line
// unfolding under it, the build its most damage is from, its name a link to its page. At a damage on the line, pointed
// at, dragged to or pinned there by a click or a tap, so do those whose damage range has it, or over the KO, those with a
// chance of an OHKO, labeled where there's room.
// One alone has its damage range on the line. Yours stands at the line's far end, past the KO, in room of its own.
// Drawn from the threats' rows alone, nothing worked out again. What deals nothing is left out.
const props = defineProps<{
  /** Yours, what they all hit. */
  target: PokemonId
  rows: readonly Threat[]
  /** The HP yours has left, in percent. */
  hp: number
  /** Whether the data has its builds' moves: one missing from them is run by under 1%. */
  hasMoves: boolean
}>()

const LABELED = 10
/** A badge's room, its gap included, and, without labels, the most rows over the KO before it widens, up to `KO_SHARE`
 * of the whole. */
const BADGE_W = 28
const LANE_H = 24
const KO_ROWS = 3
const KO_SHARE = 0.45
/** Half a badge at each end of the line, so none hangs past it: the scale runs between. */
const INSET = BADGE_W / 2
/** Between a badge and its label, and a label's parts (as its styles have them), and after it. */
const LABEL_GAP = 6
const LABEL_END = 8

const root = useTemplateRef<HTMLElement>('root')
const strip = useTemplateRef<HTMLElement>('strip')
const { width: fullWidth } = useElementSize(root)

/** Phones: its damage alone beside each name, its chance of an OHKO and how often it's run over its build once picked. */
const brief = useMediaQuery('(max-width: 720px)')
/** The room yours stands in, at the line's end, and what's left for the moves. */
const TARGET_W = 42
const width = computed(() => Math.max(0, fullWidth.value - TARGET_W))
const byDamage = computed(() => props.rows.filter((r) => r.maxPct > 0).sort((a, b) => a.maxPct - b.maxPct))
const labeled = computed(() => byDamage.value.length <= LABELED)
const koCount = computed(() => byDamage.value.filter((r) => r.ohko > 0).length)
const koCols = computed(() => {
  if (labeled.value) return 1
  const most = Math.max(1, Math.floor((width.value * KO_SHARE) / BADGE_W))
  return Math.min(most, Math.max(1, Math.ceil(koCount.value / KO_ROWS)))
})
const koWidth = computed(() => Math.max(40, koCols.value * BADGE_W + 6))
const lineWidth = computed(() => Math.max(0, width.value - koWidth.value))

const lost = computed(() => 100 - props.hp)
const scale = computed(() => Math.max(1, lineWidth.value - 2 * INSET) / 100)
/** Where a share of yours' whole HP is along the line, in px. */
const at = (pct: number) => INSET + Math.min(100, pct) * scale.value

/** The middle of a column of badges over the KO, in px. */
const koColumn = (n: number) => lineWidth.value + koWidth.value / 2 + (n - (koCols.value - 1) / 2) * BADGE_W

const nameOf = (r: Threat) => refName(move(r.move))
const rangeOf = (r: Threat) => `${wholePct(r.minPct)}–${wholePct(r.maxPct)}%`
/** Its chance of an OHKO, as the moves' own knockouts are said ("OHKO", "39% OHKO"); none, nothing. */
const koOf = (r: Threat) => {
  if (r.ohko <= 0) return ''
  return r.ohko >= 1 ? 'OHKO' : `${chancePct(r.ohko)} OHKO`
}
/** The build its most damage is from: "117–138% with Adamant, 32 Atk, Life Orb"; nothing where none of it counts. */
const topOf = (r: Threat) => {
  const b = r.top
  const parts = [
    ...(b.nature ? [natureName(b.nature)] : []),
    ...b.points.map((p) => `${p.n} ${t(`stat.${p.stat}`)}`),
    ...(b.item ? [refName(item(b.item))] : []),
    ...(b.ability ? [refName(ability(b.ability))] : []),
  ]
  if (!parts.length) return ''
  return t('calc.threats.topBuild', { pct: `${wholePct(b.minPct)}–${wholePct(r.maxPct)}%`, build: parts.join(', ') })
}
const runOf = (r: Threat) =>
  r.run !== null
    ? t('calc.threats.runBy', { n: percent(r.run) })
    : props.hasMoves
      ? t('calc.threats.runBy', { n: '<1%' })
      : ''

const canvas = document.createElement('canvas').getContext('2d')
/** How wide a text is in a label, in px, a little over. */
function textWidth(text: string, bold: boolean): number {
  if (!text) return 0
  const style = root.value && getComputedStyle(root.value)
  if (!canvas || !style) return text.length * 8
  canvas.font = `${bold ? 'bold ' : ''}${style.fontSize} ${style.fontFamily}`
  return Math.ceil(canvas.measureText(text).width) + 1
}

type Span = readonly [number, number]
const meet = (a: Span, b: Span) => a[0] < b[1] && b[0] < a[1]
type Side = 'right' | 'left' | 'split'
interface Spot {
  r: Threat
  x: number
  lane: number
  side: Side
  /** The most its badge and label can take on its side, in px. */
  room: number
  /** How often it's run doesn't fit beside its name: over its build, on a line of its own. */
  runBelow: boolean
  /** What it takes of its row at rest, and with its whole label, in px. */
  short: Span
  full: Span
}
/** Each move at its spot, in the lowest row with room for it (its label too, with labels): the label on the right where
 * it fits whole, else on the left, else its name on one side and its numbers on the other, else on the roomier side, its
 * name cut short. */
const spots = computed((): Spot[] => {
  if (!width.value) return []
  const lanes: Span[][] = []
  let ko = 0
  return byDamage.value.map((r) => {
    const x = r.ohko > 0 ? koColumn(ko++ % koCols.value) : at(lost.value + r.maxPct)
    const name = LABEL_GAP + textWidth(nameOf(r), false)
    const chance = !brief.value && koOf(r) ? LABEL_GAP + textWidth(koOf(r), true) : 0
    const range = LABEL_GAP + textWidth(rangeOf(r), true) + chance
    const run = !brief.value && runOf(r) ? LABEL_GAP + textWidth(runOf(r), false) : 0
    const whole = INSET + name + range + run + LABEL_END
    const right = width.value - x
    const splits = INSET + name <= x && INSET + range + run <= right
    const side: Side = whole <= right ? 'right' : whole <= x ? 'left' : splits ? 'split' : x > right ? 'left' : 'right'
    const room = INSET + (side === 'right' ? right : x)
    const runBelow = side !== 'split' && whole > (side === 'right' ? right : x)
    let from = x - INSET
    let to = x + INSET
    if (labeled.value) {
      if (side === 'right') to += name + range + LABEL_END
      else if (side === 'left') from -= name + range + LABEL_END
      else {
        from -= name + LABEL_END
        to += range + LABEL_END
      }
    }
    const short: Span = [from, to]
    const full: Span =
      side === 'right'
        ? [x - INSET, Math.min(width.value, x + whole)]
        : side === 'left'
          ? [Math.max(0, x - whole), x + INSET]
          : [x - INSET - name, x + INSET + range + run]
    let lane = lanes.findIndex((taken) => !taken.some((o) => meet(o, short)))
    if (lane < 0) lane = lanes.push([]) - 1
    lanes[lane]!.push(short)
    return { r, x, lane, side, room, runBelow, short, full }
  })
})
const height = computed(() => Math.max(1, ...spots.value.map((s) => s.lane + 1)) * LANE_H)
/** The scale's marks: a quarter of its HP each, from what's left of it. */
const ticks = computed(() => [0, 25, 50, 75].filter((n) => n < props.hp))

// What stands out: one picked, or those at a mark on the line, by its damage or the KO, so that one pinned holds its
// place, and what's there stays right, as the setup or the width changes.
type Mark = number | 'ko'
const one = shallowRef<MoveId | null>(null)
const mark = shallowRef<Mark | null>(null)
/** The mark clicked or tapped into place: it stays until it's clicked again, the room round the moves is, or another's
 * put. */
const pinned = shallowRef(false)
/** The mark pinned, kept while a move's picked over it, and back once that's left. */
const held = shallowRef<Mark | null>(null)
/** The damage at the mark, in percent, whole as the ranges are said; none over the KO. */
const pointed = computed(() => (typeof mark.value === 'number' ? Math.round(Math.min(mark.value, props.hp)) : null))
const pointer = computed(() => {
  const m = mark.value ?? held.value
  if (m === null) return null
  return m === 'ko' ? lineWidth.value + koWidth.value / 2 : at(lost.value + Math.min(m, props.hp))
})
/** What the mark covers: a percent of the line, no thinner than can be seen, or the whole KO. */
const band = computed(() => {
  const w = mark.value === 'ko' ? koWidth.value : Math.max(6, scale.value)
  return { left: `${(pointer.value ?? 0) - w / 2}px`, width: `${w}px`, height: `${height.value}px` }
})
/** Whether a move is one of those at the mark: its range, as it's said, has the damage there. */
function atMark(r: Threat): boolean {
  const n = pointed.value
  if (n === null) return r.ohko > 0
  return wholePct(r.minPct) <= n && n <= wholePct(r.maxPct)
}
const litSpots = computed(() => spots.value.filter((s) => (mark.value === null ? s.r.move === one.value : atMark(s.r))))
const lit = computed(() => new Set(litSpots.value.map((s) => s.r.move)))
const picking = computed(() => mark.value !== null || lit.value.size > 0)
/** Those standing out with room for their whole label, clear of the others in their row, the most damage first. */
const whole = computed(() => {
  const shown = new Set<MoveId>()
  for (const s of [...litSpots.value].reverse()) {
    const others = litSpots.value.filter((o) => o !== s && o.lane === s.lane)
    if (!others.some((o) => meet(s.full, shown.has(o.r.move) ? o.full : o.short))) shown.add(s.r.move)
  }
  return shown
})
/** The damage range of the one picked, on the line itself, up to the KO where it gets there. */
const pickedRange = computed(() => {
  const s = mark.value === null ? litSpots.value[0] : undefined
  if (!s) return null
  const on = (pct: number) => (pct >= props.hp ? lineWidth.value : at(lost.value + pct))
  const from = on(s.r.minPct)
  const to = s.r.ohko > 0 ? lineWidth.value : Math.max(from, at(lost.value + Math.min(s.r.maxPct, props.hp)))
  return { left: `${from}px`, width: `${to - from}px` }
})
const BUILD_H = 20
const BUILD_LINE = 17
/** Each one's build and its box under its row: beside its badge as its label is, kept within the ladder, on as many
 * lines as it takes there. */
const builds = computed(
  () =>
    new Map(
      spots.value.flatMap((s) => {
        const text = topOf(s.r)
        const run = brief.value ? [koOf(s.r), runOf(s.r)].filter(Boolean).join(' · ') : s.runBelow ? runOf(s.r) : ''
        if (!text && !run) return []
        const full = 14 + Math.ceil(Math.max(textWidth(text, false), textWidth(run, false)) * 0.92)
        const w = Math.min(full, width.value)
        const onLeft = s.side === 'left' || (s.side === 'split' && s.x > width.value / 2)
        const x = Math.max(0, Math.min(width.value - w, onLeft ? s.x - INSET + 1 - w : s.x + INSET - 1))
        // Broken between words, its lines don't fill: a little over.
        const lines = full > width.value ? Math.ceil((full * 1.1) / width.value) : 1
        const h = BUILD_H + (lines - 1 + (text && run ? 1 : 0)) * BUILD_LINE
        const style = {
          width: `${w}px`,
          height: `${h}px`,
          whiteSpace: lines > 1 ? 'normal' : 'nowrap',
          // On a phone's card, lined up with its label.
          textAlign: brief.value && onLeft ? 'right' : 'left',
          // From its row's own edge, which is its label's far end or its badge's.
          ...(s.side === 'left' ? { right: `${s.x + INSET - x - w}px` } : { left: `${x - s.x + INSET}px` }),
        } as const
        return [[s.r.move, { text, run, h, style }] as const]
      }),
    ),
)
/** The room kept under the line for the tallest. */
const buildRoom = computed(() => Math.max(0, ...[...builds.value.values()].map((b) => b.h)))
const pickedBuild = computed(() => (mark.value === null && one.value ? builds.value.get(one.value) : undefined))
/** The row of the one picked, its build unfolded under it: the rows below and the line move down for it as it does, in
 * step, the last one's folding back up; the row itself and those over it stay, so it's still under the pointer. */
const openLane = computed(() => (pickedBuild.value ? (litSpots.value[0]?.lane ?? null) : null))
/** Phones: the one picked and its build on one card, the ladder's whole width, under the badges sharing its row. */
const card = computed(() => {
  const b = pickedBuild.value
  if (!brief.value || !b || openLane.value === null) return null
  return { top: `${height.value - (openLane.value + 1) * LANE_H}px`, height: `${LANE_H + b.h}px` }
})
function pick(id: MoveId) {
  if (pinned.value) held.value = mark.value
  one.value = id
  mark.value = null
  pinned.value = false
}
/** Nothing picked nor marked, but for the mark a move was picked over, which is back. */
function clear() {
  one.value = null
  mark.value = held.value
  pinned.value = held.value !== null
  held.value = null
}

const xOf = (e: PointerEvent) => e.clientX - (root.value?.getBoundingClientRect().left ?? 0)
function scrub(e: PointerEvent) {
  const x = xOf(e)
  one.value = null
  mark.value = x > lineWidth.value ? 'ko' : Math.min(props.hp, Math.max(0, (x - INSET) / scale.value - lost.value))
}
// Pressed, the mark goes there and is pinned, dragged along or not; pressed on the one pinned and let go there, it goes.
let dragging = false
/** Where a press on the mark pinned began, until it's dragged off. */
let onPin: number | null = null
const DRAG_FROM = 4
function lineDown(e: PointerEvent) {
  if (e.button !== 0) return
  if (held.value !== null) clear()
  dragging = true
  strip.value?.setPointerCapture(e.pointerId)
  const x = xOf(e)
  const there =
    mark.value === 'ko'
      ? x > lineWidth.value
      : pointer.value !== null && x <= lineWidth.value && Math.abs(x - pointer.value) < INSET
  onPin = pinned.value && there ? x : null
  if (onPin === null) scrub(e)
  pinned.value = true
}
function lineMove(e: PointerEvent) {
  if (dragging) {
    if (onPin !== null && Math.abs(xOf(e) - onPin) < DRAG_FROM) return
    onPin = null
    scrub(e)
  } else if (e.pointerType === 'mouse' && !pinned.value) {
    if (held.value !== null) clear()
    else scrub(e)
  }
}
function lineUp() {
  if (dragging && onPin !== null) clear()
  dragging = false
  onPin = null
}
/** Taken over by the page's scrolling: nothing was pressed. */
function lineCancel() {
  if (dragging && onPin === null) clear()
  dragging = false
  onPin = null
}

// A mouse over one picks it, unless a mark's pinned; a
// tap picks it (a click too, with a mark pinned), the next one puts it back, but on its name, which is then a link.
function enter(e: PointerEvent, id: MoveId) {
  if (e.pointerType === 'mouse' && !dragging && !pinned.value) pick(id)
}
const byTouch = shallowRef(false)
/** The last press was on the line, by where it was, not what it's given to: browsers give a finger's, and its click, to
 * the nearest thing to tap, a move or its link in the row over the line. */
let onLine = false
function press(e: PointerEvent) {
  byTouch.value = e.pointerType !== 'mouse'
  onLine = !!strip.value && e.clientY >= strip.value.getBoundingClientRect().top
  if (onLine) lineDown(e)
}
function keepClick(e: MouseEvent) {
  if (!onLine) return
  onLine = false
  e.preventDefault()
  e.stopPropagation()
}
function tap(e: MouseEvent, id: MoveId) {
  if ((!byTouch.value && !pinned.value) || (e.target as Element).closest('a')) return
  if (one.value === id) clear()
  else pick(id)
}
const leave = (e: PointerEvent) => e.pointerType === 'mouse' && !dragging && !pinned.value && clear()
/** The keyboard's: its name's link focused. */
function focus(e: FocusEvent, id: MoveId) {
  if ((e.target as Element).matches(':focus-visible') && !lit.value.has(id)) pick(id)
}
const blur = () => !pinned.value && clear()
onClickOutside(root, () => !pinned.value && clear())
</script>

<template>
  <div
    ref="root"
    class="ladder"
    :class="{ labeled, picking, open: openLane !== null, carded: card }"
    :style="{ paddingBottom: `${buildRoom}px`, '--build-h': `${pickedBuild?.h ?? 0}px` }"
    @pointerdown="press"
    @click.capture="keepClick"
    @pointerleave="leave"
  >
    <template v-if="width">
      <span v-if="mark !== null" class="band" :style="band"></span>
      <div v-if="card" :key="one!" class="card" :style="card"></div>
      <ul class="spots" :style="{ height: `${height}px` }" :aria-label="t('calc.threats.ladder')" @click.self="clear">
        <li
          v-for="s in spots"
          :key="s.r.move"
          class="spot"
          :class="[
            s.side,
            { lit: lit.has(s.r.move), whole: whole.has(s.r.move), lower: openLane !== null && s.lane < openLane },
          ]"
          :style="{ left: `${s.x}px`, bottom: `${s.lane * LANE_H}px`, '--room': `${s.room}px` }"
          @pointerenter="enter($event, s.r.move)"
          @click="tap($event, s.r.move)"
          @focusin="focus($event, s.r.move)"
          @focusout="blur"
        >
          <TypeIcon :type="MOVES[s.r.move].type" />
          <span class="label name"><DexRef :to="move(s.r.move)" meta /></span>
          <span class="label numbers"
            ><b>{{ rangeOf(s.r) }}</b
            ><b v-if="!brief && koOf(s.r)" class="ko">{{ koOf(s.r) }}</b
            ><span v-if="!brief && s.side === 'split' && runOf(s.r)" class="run">{{ runOf(s.r) }}</span></span
          >
          <span v-if="!brief && s.side !== 'split' && !s.runBelow && runOf(s.r)" class="label run">{{
            runOf(s.r)
          }}</span>
          <span v-if="builds.has(s.r.move)" class="build" :style="builds.get(s.r.move)!.style">
            <span v-if="builds.get(s.r.move)!.run" class="build-run"
              ><template v-if="brief && koOf(s.r)"
                ><b class="ko">{{ koOf(s.r) }}</b
                ><template v-if="runOf(s.r)"> · </template></template
              >{{ runOf(s.r) }}</span
            >
            {{ builds.get(s.r.move)!.text }}
          </span>
        </li>
      </ul>
      <div
        ref="strip"
        class="strip"
        aria-hidden="true"
        @pointermove="lineMove"
        @pointerleave="leave"
        @pointerup="lineUp"
        @pointercancel="lineCancel"
      >
        <span class="target"><PokemonIcon :id="target" /></span>
        <div class="line">
          <span v-if="lost > 0" class="lost" :style="{ width: `${at(lost)}px` }"></span>
          <Transition name="dealt">
            <span v-if="pickedRange" class="dealt" :style="pickedRange"></span>
          </Transition>
          <span v-for="n in ticks" :key="n" class="tick" :style="{ left: `${at(lost + n)}px` }"></span>
          <span class="ko-end" :class="{ some: koCount }" :style="{ left: `${lineWidth}px` }"></span>
          <span
            v-if="pointer !== null"
            class="pointer"
            :class="{ pinned: pinned || held !== null }"
            :style="{ left: `${pointer}px` }"
          ></span>
        </div>
        <div class="scale">
          <b v-if="pointed !== null" class="pointed" :style="{ left: `${at(lost + pointed)}px` }">{{ pointed }}%</b>
          <template v-for="n in ticks" v-else :key="n">
            <span v-if="n % 50 === 0" :style="{ left: `${at(lost + n)}px` }">{{ n }}%</span>
          </template>
          <b :class="{ some: koCount }" :style="{ left: `${lineWidth + koWidth / 2}px` }">{{
            t('calc.threats.ladderKo')
          }}</b>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.ladder {
  --icon-scale: 1;
  position: relative;
  /* What's hidden of the labels by its edges would otherwise widen the page. */
  overflow-x: clip;
  overflow-clip-margin: 12px;
  --fold: 0.14s ease-out;
  --glide: 0.2s ease-out;
  min-height: 60px;
  /* Dragged along sideways; up and down, the page's. */
  touch-action: pan-y;
  font-size: 0.9em;
}
/* What's pointed at on the line, up through the badges. */
.band {
  position: absolute;
  top: 0;
  z-index: 2;
  background: color-mix(in srgb, var(--muted) 20%, transparent);
  pointer-events: none;
}
.spots {
  position: relative;
  margin: 0;
  padding: 0;
  list-style: none;
}
.spot {
  position: absolute;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 24px;
  margin-left: -14px;
  cursor: pointer;
}
.spot > .type-icon,
.labeled .label {
  transition: opacity 0.12s;
}
/* Its label beside its badge: its name, then its numbers, on one side or a side each. */
.label {
  position: absolute;
  top: 0;
  display: flex;
  gap: 6px;
  height: 24px;
  line-height: 24px;
  white-space: nowrap;
}
.name {
  display: block;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.numbers {
  flex: none;
  font-variant-numeric: tabular-nums;
}
.ko {
  color: var(--bad);
}
.right,
.left {
  gap: 6px;
}
.right {
  justify-content: flex-start;
  width: max-content;
  max-width: var(--room);
  padding-left: 1px;
}
.left {
  flex-direction: row-reverse;
  justify-content: flex-start;
  width: max-content;
  max-width: var(--room);
  margin-left: 14px;
  padding-right: 1px;
  transform: translateX(-100%);
}
/* On the left, still read in order. */
.left > .name {
  order: 2;
}
.left > .numbers {
  order: 1;
}
.right > .label,
.left > .label {
  position: static;
}
.split > .name {
  right: calc(100% + 5px);
}
.split > .numbers {
  left: calc(100% + 5px);
}
/* At its label's outer end, so nothing beside it moves as it shows. */
.spot .run {
  display: none;
  color: var(--muted);
}
.spot.whole .run {
  display: block;
}
.left > .run {
  order: 3;
}
/* Its build, a second line of its label, unfolding down from it, in step with the rows it pushes down. */
.build {
  position: absolute;
  top: 24px;
  box-sizing: border-box;
  padding-inline: 6px;
  overflow: hidden;
  font-size: 0.92em;
  line-height: 17px;
  color: var(--muted);
  background: var(--cell);
  clip-path: inset(0 0 100%);
  transition: clip-path var(--fold);
  pointer-events: none;
}
.card {
  position: absolute;
  inset-inline: 0;
  background: var(--cell);
  animation: card-open var(--fold);
}
@keyframes card-open {
  from {
    clip-path: inset(0 0 calc(100% - 24px));
  }
}
.carded .build,
.carded .spot.whole:is(.left, .right),
.carded .spot.whole.split > .label {
  background: none;
}
.build-run {
  display: block;
}
.open .lit > .build {
  clip-path: inset(0);
  pointer-events: auto;
}
:is(.spot, .strip) {
  transition: translate var(--fold);
}
.lower,
.open > .strip {
  translate: 0 var(--build-h);
}
@media (prefers-reduced-motion: reduce) {
  .ladder {
    --fold: 0s;
    --glide: 0s;
  }
}
/* Badges alone: the labels keep out of the way until theirs is picked. */
.ladder:not(.labeled) .spot:not(.whole) {
  width: 28px;
  padding: 0;
}
.ladder:not(.labeled) .left:not(.whole) {
  justify-content: center;
  margin-left: -14px;
  transform: none;
}
.ladder:not(.labeled) .spot:not(.whole) > .label {
  position: absolute;
  right: auto;
  left: 0;
}
.ladder:not(.labeled) .spot:not(.whole) > .label {
  opacity: 0;
  pointer-events: none;
}
/* Its name a link once picked: a finger's first tap picks it. */
.spot:not(.lit) a {
  pointer-events: none;
}
.picking .spot:not(.lit) > .type-icon,
.labeled.picking .spot:not(.lit) > .label {
  opacity: 0.35;
}
.spot.lit {
  z-index: 1;
}
.spot.whole:is(.left, .right),
.spot.whole.split > .label {
  background: var(--cell);
}
/* Yours, its feet on the line. */
.target {
  position: absolute;
  right: 0;
  bottom: calc(100% - 4px);
  pointer-events: none;
}
/* The line, its scale and a little over them: what's pointed at or dragged along. */
.strip {
  position: relative;
  padding-top: 2px;
  cursor: ew-resize;
  user-select: none;
}
.line {
  position: relative;
  height: 12px;
  background: var(--groove);
}
.line > * {
  position: absolute;
  inset-block: 0;
}
.lost {
  left: 0;
  background: repeating-linear-gradient(-45deg, var(--lost) 0 3px, var(--lost-alt) 3px 6px);
}
/* What the one picked deals, from its least to its most. */
.dealt {
  background: var(--opponent);
  transform-origin: left;
  transition:
    left var(--glide),
    width var(--glide),
    transform var(--glide),
    opacity 0.12s;
}
/* The first one's grows from its least; the last one's fades. */
.dealt-enter-from {
  transform: scaleX(0);
}
.dealt-leave-to {
  opacity: 0;
}
.tick {
  width: 2px;
  margin-left: -1px;
  background: var(--muted);
}
/* The line's end, a mark across it: in the opponent's color once a move gets there. */
.ko-end {
  right: 0;
}
.ko-end.some {
  background: var(--opponent);
}
.ko-end::before {
  content: '';
  position: absolute;
  inset: -4px auto -4px 0;
  width: 2px;
  background: var(--text);
}
.line > .pointer {
  inset-block: -3px;
  width: 2px;
  margin-left: -1px;
  background: var(--text);
  box-shadow: 0 0 0 1px var(--panel);
}
.line > .pointer.pinned {
  inset-block: -5px;
  width: 6px;
  margin-left: -3px;
}
.scale {
  position: relative;
  height: 22px;
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
  line-height: 20px;
  color: var(--muted);
}
.scale > * {
  position: absolute;
  transform: translateX(-50%);
}
.scale .some {
  color: var(--bad);
}
.scale .pointed {
  color: var(--text);
}
@media (max-width: 720px) {
  .ladder {
    font-size: 0.75em;
  }
}
</style>
