<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import PokemonIcon from '@/components/PokemonIcon'
import EffectTag from '@/components/EffectTag'

// The speed solver's answer as the comparison's Speeds chart read backwards: the two on one Speed axis, one chart,
// yours above it and the opponent below, mirrored, each half its icon at its start. Each one's whole range at its
// modifiers a thin rail along its side of the axis, its two ends always said (yours' numbers over the chart, the
// opponent's under it); what's set of it leaves a deeper stretch; the Speeds where the order holds shaded across its
// half, solid on its rail. Its sets rise from its rail (yours up, the opponent's down), as tall as they're common (by
// the square root of their share, so the rare ones still show), colored by how they go with the order (its side's
// color where they fit, outlined on a tie, muted where ruled out). One with nothing worked out a diamond on its rail,
// a line through the chart at it. Anywhere in a half worked out, a click, a finger dragged or the arrow keys pin a
// Speed (the nearest it can be at), a line across its half colored as its marks are; under the chart, what gives it at
// each nature effect, its share of the sets and whether it fits. Each side's pin its own, both at once, as are the
// Speeds the table lights.
export interface MapCandidate {
  effect: NatureEffect
  points: number
  speed: number
  fit: Fit
}
export interface MapBar {
  speed: number
  /** Its share of the side's sets at what's given of it. */
  share: number
  fit: Fit
  builds: { effect: NatureEffect; points: number; share: number }[]
}
export interface MapSide {
  s: 'a' | 'b'
  id: PokemonId
  name: string
  /** Its whole range: the slowest and fastest it could be at its modifiers, whatever's given. */
  range: readonly [number, number]
  /** Its four benchmarks at its modifiers: Min−, 0 and Max at a neutral nature, Max+; faint ticks across its rail. */
  benchmarks: readonly number[]
  /** Nothing of it worked out: its one Speed, and how it goes with the order. */
  known: { speed: number; fit: Fit } | null
  /** The Speeds where the order holds, worked out; none when it can't. */
  holds: readonly [number, number] | null
  /** What it needs for the order, in words (none: any Speed it could have fits): its Speed, a tie apart, and its points
   * at each nature effect (its nature given, after its Speed). */
  need: MapNeed | null
  /** Its nature worked out: the readout says each nature effect, can't included. */
  natures: boolean
  /** Every build it could have (worked out). */
  candidates: MapCandidate[]
  bars: MapBar[]
}
export interface MapNeed {
  speed: string
  tie: string | null
  points: { text: string; tie: string | null } | null
  natures: { effect: NatureEffect; text: string; tie: string | null; out: boolean; tieOnly: boolean }[]
}
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly MapSide[]
  /** The Speeds the table lights, by side. */
  lit?: Partial<Record<Side, number>>
  /** The Speed pinned, by side. */
  pinned?: Partial<Record<Side, number>>
}>()
const emit = defineEmits<{
  pin: [s: Side, speed: number | null]
  /** The Speed under the mouse on a side, or none: the table's builds at it lit faintly. */
  hover: [s: Side, speed: number | null]
}>()

const axis = computed(() => {
  const all = props.sides.flatMap((x) => [...x.range, ...(x.known ? [x.known.speed] : [])])
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = Math.max(2, (hi - lo) * 0.03)
  return { from: lo - pad, to: hi + pad }
})
const frac = (v: number) => (v - axis.value.from) / (axis.value.to - axis.value.from)
const pos = (v: number) => `${frac(v) * 100}%`
const between = (lo: number, hi: number) => ({ left: pos(lo), width: `${(frac(hi) - frac(lo)) * 100}%` })

/** The Speed under the mouse, by side, read as a pin is while there. */
const hovered = ref<Partial<Record<Side, number>>>({})
/** The Speed read on a side: hovered, else pinned, else lit by the table. */
const probeOf = (s: Side) => hovered.value[s] ?? props.pinned?.[s] ?? props.lit?.[s] ?? null

/** A side's Speeds it can be at, the slowest first. */
const speedsOf = (x: MapSide) => [...new Set(x.candidates.map((c) => c.speed))].sort((p, q) => p - q)
const RANK: Record<Fit, number> = { fits: 2, tie: 1, no: 0 }
/** What gives a Speed on a side: at each nature effect its points there (none: can't), the best fit, its share. */
function readout(x: MapSide, speed: number) {
  const at = x.candidates.filter((c) => c.speed === speed)
  const fit = at.reduce<Fit>((f, c) => (RANK[c.fit] > RANK[f] ? c.fit : f), 'no')
  const effects = [...new Set(x.candidates.map((c) => c.effect))]
  const natures = effects.map((effect) => {
    const pts = at.filter((c) => c.effect === effect).map((c) => c.points)
    if (!pts.length) return { effect, text: t('reverse.map.cant'), out: true }
    return { effect, text: ptsText(Math.min(...pts), Math.max(...pts)), out: false }
  })
  const share = x.bars.find((b) => b.speed === speed)?.share ?? null
  return { speed, fit, natures: x.natures ? natures : natures.filter((n) => !n.out), share }
}
function ptsText(from: number, to: number) {
  if (from !== to) return t('reverse.map.pts', { from, to })
  return t(from === 1 ? 'reverse.map.pt' : 'reverse.map.ptsN', { n: from })
}
const FIT_WORDS = { fits: 'reverse.fit.fits', tie: 'reverse.fit.tie', no: 'reverse.fit.no' } as const

// Pinning: the nearest Speed it can be at to the pointer along the chart; a press in a half pins its side's, dragging
// moves it, a press on the one pinned without moving lets it go. With a mouse, hovering reads it meanwhile.
const plot = useTemplateRef<HTMLElement>('plot')
function snap(x: MapSide, e: PointerEvent) {
  const speeds = speedsOf(x)
  if (!plot.value || !speeds.length) return null
  const r = plot.value.getBoundingClientRect()
  const v = axis.value.from + ((e.clientX - r.left) / r.width) * (axis.value.to - axis.value.from)
  return speeds.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p))
}
let drag: { s: Side; start: number; was: boolean; moved: boolean } | null = null
function onDown(x: MapSide, e: PointerEvent) {
  if (e.button !== 0) return
  const sp = snap(x, e)
  if (sp === null) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  drag = { s: x.s, start: sp, was: props.pinned?.[x.s] === sp, moved: false }
  if (!drag.was) emit('pin', x.s, sp)
}
function onMove(x: MapSide, e: PointerEvent) {
  const sp = snap(x, e)
  if (sp === null) return
  if (drag?.s === x.s) {
    if (sp !== drag.start || drag.moved) {
      drag.moved = true
      if (props.pinned?.[x.s] !== sp) emit('pin', x.s, sp)
    }
  } else if (e.pointerType === 'mouse' && hovered.value[x.s] !== sp) {
    hovered.value = { ...hovered.value, [x.s]: sp }
    emit('hover', x.s, sp)
  }
}
function onUp(x: MapSide) {
  if (drag?.s === x.s && drag.was && !drag.moved) emit('pin', x.s, null)
  drag = null
}
function onLeave(x: MapSide, e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  const next = { ...hovered.value }
  delete next[x.s]
  hovered.value = next
  emit('hover', x.s, null)
}
function onCancel() {
  drag = null
}
/** The arrow keys step the pin along the Speeds it can be at; Home and End to its ends; Escape lets it go. */
function onKey(x: MapSide, e: KeyboardEvent) {
  const speeds = speedsOf(x)
  if (!speeds.length) return
  const now = props.pinned?.[x.s]
  const i = now === undefined ? -1 : speeds.indexOf(now)
  let to: number | null | undefined
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = speeds[Math.min(speeds.length - 1, i + 1)]
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = speeds[i < 0 ? speeds.length - 1 : Math.max(0, i - 1)]
  else if (e.key === 'Home') to = speeds[0]
  else if (e.key === 'End') to = speeds[speeds.length - 1]
  else if (e.key === 'Escape' && now !== undefined) to = null
  else return
  e.preventDefault()
  emit('pin', x.s, to ?? null)
}

// Each side's numbers, on its own line (yours over the chart, the opponent's under it), never overlapping: the Speed
// read first, then its whole range's ends (always said), its known Speed, then where the order holds; each placed where
// it clears those placed before it, by its width as drawn (estimated from its characters), kept within the chart.
const { width } = useElementSize(plot)
const LABEL_GAP = 6
type Label = { speed: number; kind: 'probe' | 'end' | 'known' | 'holds'; left: number }
function labelsOf(x: MapSide): Label[] {
  const w = width.value
  const wanted: Omit<Label, 'left'>[] = []
  const probe = probeOf(x.s)
  if (probe !== null && x.candidates.length) wanted.push({ speed: probe, kind: 'probe' })
  wanted.push({ speed: x.range[0], kind: 'end' }, { speed: x.range[1], kind: 'end' })
  if (x.known) wanted.push({ speed: x.known.speed, kind: 'known' })
  if (x.holds) wanted.push({ speed: x.holds[0], kind: 'holds' }, { speed: x.holds[1], kind: 'holds' })
  const out: (Label & { right: number })[] = []
  for (const l of wanted) {
    if (out.some((o) => o.speed === l.speed)) continue
    const lw = String(l.speed).length * 7.5 + 8
    const left = w ? Math.max(0, Math.min(w - lw, frac(l.speed) * w - lw / 2)) : 0
    if (out.some((o) => left < o.right + LABEL_GAP && left + lw + LABEL_GAP > o.left)) continue
    out.push({ ...l, left, right: left + lw })
  }
  return out
}
const halves = computed(() =>
  props.sides.map((x) => {
    const probe = probeOf(x.s)
    const top = Math.max(...x.bars.map((b) => b.share), 0.0001)
    return {
      x,
      probe: probe === null || !x.candidates.length ? null : readout(x, probe),
      bars: x.bars.map((b) => ({ ...b, tall: Math.sqrt(b.share / top) })),
      labels: labelsOf(x),
      cands: x.candidates.length
        ? ([Math.min(...x.candidates.map((c) => c.speed)), Math.max(...x.candidates.map((c) => c.speed))] as const)
        : null,
    }
  }),
)
/** A readout line for each side worked out, there whether or not a Speed is read on it, so nothing moves. */
const readouts = computed(() => halves.value.filter((h) => h.x.candidates.length))
</script>

<template>
  <figure class="map" :aria-label="t('reverse.map.title')">
    <figcaption class="title">{{ t('reverse.map.title') }}</figcaption>
    <div class="chart">
      <!-- Each half's icon at its start. -->
      <div class="icons" aria-hidden="true">
        <PokemonIcon v-for="h in halves" :id="h.x.id" :key="h.x.s" class="half-icon" :class="h.x.s" />
      </div>
      <div class="field">
        <!-- A side's numbers, yours over the chart and the opponent's under it, around the plot. -->
        <template v-for="h in halves" :key="h.x.s">
          <div class="labels" :class="h.x.s" :style="{ order: h.x.s === 'a' ? 0 : 2 }" aria-hidden="true">
            <span
              v-for="l in h.labels"
              :key="`${l.kind}${l.speed}`"
              class="num"
              :class="[`k-${l.kind}`, l.kind === 'probe' ? h.probe?.fit : '']"
              :style="{ left: `${l.left}px` }"
              >{{ l.speed }}</span
            >
          </div>
        </template>
        <div ref="plot" class="plot">
          <!-- A side's marks in its half: yours above the axis, the opponent's below. -->
          <div
            v-for="{ x, probe, bars, cands } in halves"
            :key="x.s"
            class="half"
            :class="[x.s, { live: x.candidates.length }]"
            :tabindex="x.candidates.length ? 0 : undefined"
            :role="x.candidates.length ? 'slider' : undefined"
            :aria-label="x.candidates.length ? t('reverse.map.pick', { name: x.name }) : x.name"
            :aria-valuemin="x.candidates.length ? x.range[0] : undefined"
            :aria-valuemax="x.candidates.length ? x.range[1] : undefined"
            :aria-valuenow="x.candidates.length ? (pinned?.[x.s] ?? undefined) : undefined"
            @pointerdown="onDown(x, $event)"
            @pointermove="onMove(x, $event)"
            @pointerup="onUp(x)"
            @pointerleave="onLeave(x, $event)"
            @pointercancel="onCancel"
            @keydown="onKey(x, $event)"
          >
            <!-- Where the order holds, shaded across its half. -->
            <span v-if="x.holds" class="holds-zone" :style="between(x.holds[0], x.holds[1])" />
            <span class="rail" :style="between(x.range[0], x.range[1])" />
            <span v-for="(b, i) in x.benchmarks" :key="i" class="bench" :style="{ left: pos(b) }" />
            <span v-if="cands" class="cands" :style="between(cands[0], cands[1])" />
            <span v-if="x.holds" class="holds" :style="between(x.holds[0], x.holds[1])" />
            <!-- Its sets by Speed, as tall as they're common. -->
            <span
              v-for="b in bars"
              :key="b.speed"
              class="bar"
              :class="[b.fit, { lit: probe?.speed === b.speed }]"
              :style="{ left: pos(b.speed), '--tall': b.tall }"
            />
            <template v-if="x.known">
              <span class="guide" :style="{ left: pos(x.known.speed) }" />
              <span class="diamond" :class="{ hollow: x.known.fit === 'no' }" :style="{ left: pos(x.known.speed) }" />
            </template>
            <!-- The Speed read: a line across its half, a knob on its rail, colored as its marks are. -->
            <span v-if="probe" class="pin" :class="probe.fit" :style="{ left: pos(probe.speed) }" />
          </div>
          <span class="axis" aria-hidden="true" />
        </div>
      </div>
    </div>
    <!-- A line per side worked out: what it needs for the order; a Speed read on it, what gives that Speed at each
         nature effect, its share of the sets and whether it fits. The two in one cell, the line as tall as the taller,
         so reading a Speed moves nothing. -->
    <div v-if="readouts.length" class="readouts">
      <div v-for="{ x, probe } in readouts" :key="x.s" class="readout" :class="x.s" role="status">
        <PokemonIcon :id="x.id" class="readout-icon" />
        <p class="say" :class="{ hidden: probe }">
          <template v-if="x.need">
            <b>{{ x.need.speed }}</b>
            <span v-if="x.need.points" class="item"
              >{{ x.need.points.text
              }}<span v-if="x.need.points.tie" class="muted"> · {{ x.need.points.tie }}</span></span
            >
            <span
              v-for="n in x.need.natures"
              :key="n.effect"
              class="item"
              :class="{ out: n.out, 'tie-only': n.tieOnly }"
              ><EffectTag :effect="n.effect" /> <b>{{ n.text }}</b
              ><span v-if="n.tie" class="muted"> · {{ n.tie }}</span></span
            >
          </template>
          <span v-else class="item">{{ t('reverse.map.any') }}</span>
        </p>
        <p class="say" :class="{ hidden: !probe }">
          <template v-if="probe">
            <b>{{ t('reverse.map.at', { speed: probe.speed }) }}</b>
            <span v-for="n in probe.natures" :key="n.effect" class="item" :class="{ out: n.out }"
              ><EffectTag v-if="x.natures" :effect="n.effect" /> {{ n.text }}</span
            >
            <span v-if="probe.share !== null" class="item muted">{{
              t('reverse.map.ofSets', { pct: percent(probe.share) })
            }}</span>
            <span class="item verdict-tag" :class="probe.fit">{{ t(FIT_WORDS[probe.fit]) }}</span>
          </template>
        </p>
      </div>
    </div>
  </figure>
</template>

<style scoped>
.map {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
}
.title {
  font-size: 1.125em;
  font-weight: bold;
}
/* The icons' column, then the chart; each half its icon by it. */
.chart {
  --half: 52px;
  --gap: 10px;
  --labels: 18px;
  display: grid;
  grid-template-columns: 32px minmax(0, 1fr);
  column-gap: 8px;
}
.icons {
  position: relative;
}
.half-icon {
  position: absolute;
  left: 0;
  translate: 0 -50%;
}
.half-icon.a {
  top: calc(var(--labels) + var(--half) / 2);
}
.half-icon.b {
  top: calc(var(--labels) + var(--half) * 1.5 + var(--gap));
}
.field {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
/* The two halves around the axis, a gap between them for their rails. */
.plot {
  position: relative;
  order: 1;
  display: flex;
  flex-direction: column;
  gap: var(--gap);
}
.axis {
  position: absolute;
  top: calc(var(--half) + var(--gap) / 2);
  left: 0;
  right: 0;
  height: 1px;
  background: color-mix(in srgb, var(--text) 15%, transparent);
  pointer-events: none;
}
.half {
  --side: var(--accent);
  /* Its rail, along its side of the axis: yours at its foot, the opponent's at its top. */
  --rail: calc(100% - 1px);
  position: relative;
  height: var(--half);
  outline: none;
}
.half.b {
  --side: var(--opponent);
  --rail: 1px;
}
.half.live {
  cursor: crosshair;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.half.live:focus-visible {
  box-shadow: inset 0 0 0 2px var(--side);
}
.rail,
.cands,
.holds,
.diamond {
  position: absolute;
  top: var(--rail);
}
.rail,
.cands,
.holds {
  translate: 0 -50%;
}
.rail {
  height: 2px;
  background: color-mix(in srgb, var(--text) 30%, transparent);
}
/* Its benchmarks (Min−, 0, Max, Max+; the first and last its ends): faint short ticks across it, under what's drawn on
   it. */
.bench {
  position: absolute;
  top: var(--rail);
  width: 1px;
  height: 10px;
  translate: -50% -50%;
  background: color-mix(in srgb, var(--text) 30%, transparent);
  pointer-events: none;
}
.cands {
  height: 4px;
  background: color-mix(in srgb, var(--text) 45%, transparent);
}
.holds {
  z-index: 1;
  height: 8px;
  background: var(--side);
  border: 2px solid var(--ink);
}
.holds-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  background: color-mix(in srgb, var(--side) 12%, transparent);
}
/* Its sets, rising from its rail: yours up, the opponent's down. */
.bar {
  position: absolute;
  width: 8px;
  height: calc(3px + var(--tall) * (var(--half) - 12px));
  translate: -50% 0;
  background: color-mix(in srgb, var(--text) 30%, var(--panel));
  box-shadow: 0 0 0 1px var(--panel);
}
.half.a .bar {
  bottom: 6px;
}
.half.b .bar {
  top: 6px;
}
.bar.fits {
  background: color-mix(in srgb, var(--side) 80%, var(--panel));
}
.bar.tie {
  background: var(--panel);
  box-shadow:
    inset 0 0 0 1px var(--ink),
    0 0 0 1px var(--panel);
}
.bar.lit {
  z-index: 2;
  box-shadow:
    0 0 0 1px var(--panel),
    0 0 0 3px var(--ink);
}
.diamond {
  z-index: 2;
  width: 14px;
  height: 14px;
  background: var(--side);
  border: 2px solid var(--ink);
  transform: translate(-50%, -50%) rotate(45deg);
}
.diamond.hollow {
  background: var(--panel);
}
/* A Speed known: a line through the whole chart, across the other half too. */
.guide {
  position: absolute;
  z-index: 1;
  width: 0;
  border-left: 1px solid var(--side);
  pointer-events: none;
}
.half.a .guide {
  top: 0;
  bottom: calc(-1 * (var(--half) + var(--gap)));
}
.half.b .guide {
  top: calc(-1 * (var(--half) + var(--gap)));
  bottom: 0;
  border-left-style: dashed;
}
/* The Speed read: a line across its half, a knob on its rail; its side's color where it fits, ink on a tie, muted
   where ruled out. */
.pin {
  --pin: color-mix(in srgb, var(--text) 45%, transparent);
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 3;
  width: 2px;
  translate: -50% 0;
  background: var(--pin);
  pointer-events: none;
}
.pin::after {
  content: '';
  position: absolute;
  top: var(--rail);
  left: 50%;
  width: 8px;
  height: 8px;
  translate: -50% -50%;
  background: var(--pin);
  border: 2px solid var(--ink);
}
.pin.fits {
  --pin: var(--side);
}
.pin.tie {
  --pin: var(--text);
}
/* A side's numbers on a line of its own: yours over the chart, the opponent's under it. */
.labels {
  --side: var(--accent);
  --side-text: var(--accent-text);
  position: relative;
  height: var(--labels);
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
}
.labels.b {
  --side: var(--opponent);
  --side-text: var(--opponent-text);
}
.num {
  position: absolute;
  bottom: 2px;
  padding: 0 4px;
  line-height: 1.4;
  white-space: nowrap;
}
.labels.b .num {
  top: 2px;
  bottom: auto;
}
.num.k-end {
  color: var(--muted);
}
.num.k-holds,
.num.k-known {
  font-weight: bold;
}
.num.k-probe {
  font-weight: bold;
  color: var(--panel);
  background: color-mix(in srgb, var(--text) 55%, var(--panel));
}
.num.k-probe.fits {
  color: var(--side-text);
  background: var(--side);
}
.num.k-probe.tie {
  background: var(--text);
}
.readouts {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
/* A side's line, its side's color on its edge: its icon, then what it needs and the Speed read in one cell, one of
   them shown. */
.readout {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  column-gap: 8px;
  padding-left: 8px;
  font-size: 0.875em;
  border-left: 4px solid var(--accent);
}
.readout-icon {
  grid-row: 1;
  grid-column: 1;
  margin: -4px;
}
.say {
  grid-row: 1;
  grid-column: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  margin: 0;
}
.say.hidden {
  visibility: hidden;
}
.item.tie-only b {
  font-weight: normal;
}
.readout.b {
  border-left-color: var(--opponent);
}
.item {
  font-variant-numeric: tabular-nums;
}
.item.out,
.item.out b {
  color: var(--muted);
  font-weight: normal;
}
.verdict-tag {
  font-weight: bold;
}
.readout.a .verdict-tag.fits {
  color: var(--accent);
}
.readout.b .verdict-tag.fits {
  color: var(--opponent);
}
.verdict-tag.no {
  color: var(--muted);
}
</style>
