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

// The speed solver's answer as the comparison's Speeds chart (`SpeedSpread`) read backwards: the two on one Speed
// axis, a row each. Its whole range at its modifiers a thin rail, its two ends always said under it; what's set of it
// leaves a deeper stretch; the Speeds where the order holds shaded, solid on the axis. Its sets at what's given of it
// rise from the axis, as tall as they're common (by the square root of their share, so the rare ones still show),
// colored by how they go with the order (its side's color where they fit, outlined on a tie, muted where ruled out).
// One with nothing worked out a diamond at its Speed, a line down the map at it. Anywhere along a row worked out, a
// click, a finger dragged or the arrow keys pin a Speed (the nearest it can be at), a line colored as its marks are:
// under the row, what gives it at each nature effect, its share of the sets and whether it fits; with none pinned, what
// fits at each nature effect. Each side's pin is its own, both at once, as are the Speeds the table lights.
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
  /** Nothing of it worked out: its one Speed, and how it goes with the order. */
  known: { speed: number; fit: Fit } | null
  /** The Speeds where the order holds, worked out; none when it can't. */
  holds: readonly [number, number] | null
  /** Its Speed where the order puts it, in words; and an end of it only as a speed tie. */
  verdict: string | null
  note: string | null
  /** Its nature worked out: the readout says each nature effect, can't included. */
  natures: boolean
  /** Every build it could have (worked out), the slowest first within each nature effect. */
  candidates: MapCandidate[]
  bars: MapBar[]
  /** What fits at each nature effect, in words. */
  summary: { effect: NatureEffect; text: string; out: boolean }[]
}
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly MapSide[]
  /** The Speeds the table lights, by side. */
  lit?: Partial<Record<Side, number>>
  /** The Speed pinned, by side. */
  pinned?: Partial<Record<Side, number>>
}>()
const emit = defineEmits<{ pin: [s: Side, speed: number | null] }>()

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

/** The mark under the mouse, by side, read as a pin is while there. */
const hovered = ref<Partial<Record<Side, number>>>({})
/** The Speed read on a side's row: hovered, else pinned, else lit by the table. */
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
    const lo = Math.min(...pts)
    const hi = Math.max(...pts)
    return { effect, text: ptsText(lo, hi), out: false }
  })
  const share = x.bars.find((b) => b.speed === speed)?.share ?? null
  return { speed, fit, natures: x.natures ? natures : natures.filter((n) => !n.out), share }
}
function ptsText(from: number, to: number) {
  if (from !== to) return t('reverse.map.pts', { from, to })
  return t(from === 1 ? 'reverse.map.pt' : 'reverse.map.ptsN', { n: from })
}
const FIT_WORDS = { fits: 'reverse.fit.fits', tie: 'reverse.fit.tie', no: 'reverse.fit.no' } as const

// Pinning: the nearest Speed it can be at to the pointer along the row; a press pins it, dragging moves it, a press on
// the one pinned without moving lets it go. With a mouse, hovering reads it meanwhile.
/** Each row's plot, by side, to read the pointer against. */
const plots: Partial<Record<Side, HTMLElement | null>> = {}
function snap(x: MapSide, e: PointerEvent) {
  const el = plots[x.s]
  const speeds = speedsOf(x)
  if (!el || !speeds.length) return null
  const r = el.getBoundingClientRect()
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
  } else if (e.pointerType === 'mouse') hovered.value = { ...hovered.value, [x.s]: sp }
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

// The numbers under each row, never overlapping: the Speed read first, then its whole range's ends (always said), its
// known Speed, then where the order holds; each placed where it clears those placed before it, by its width as drawn
// (estimated from its characters at the labels' size), kept within the row.
const sized = useTemplateRef<HTMLElement>('sized')
const { width } = useElementSize(sized)
const LABEL_GAP = 6
type Label = { speed: number; kind: 'probe' | 'end' | 'known' | 'holds'; left: number }
function labelsOf(x: MapSide): Label[] {
  const w = width.value
  const wanted: Omit<Label, 'left'>[] = []
  const probe = probeOf(x.s)
  if (probe !== null) wanted.push({ speed: probe, kind: 'probe' })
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
const rows = computed(() =>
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
/** A line down the whole map at each Speed known. */
const guides = computed(() => props.sides.flatMap((x) => (x.known ? [{ s: x.s, speed: x.known.speed }] : [])))
</script>

<template>
  <figure class="map" :aria-label="t('reverse.map.title')">
    <figcaption class="title">{{ t('reverse.map.title') }}</figcaption>
    <div class="grid">
      <!-- A line down the map at each Speed known, its number at the top; the rows' width measured here. -->
      <div ref="sized" class="overlay" aria-hidden="true">
        <span v-for="g in guides" :key="g.s" class="guide" :class="g.s" :style="{ left: pos(g.speed) }" />
      </div>
      <section
        v-for="{ x, probe, bars, labels, cands } in rows"
        :key="x.s"
        class="side"
        :class="x.s"
        :aria-label="x.name"
      >
        <header class="side-head">
          <PokemonIcon :id="x.id" class="head-icon" /><span class="side-name">{{ x.name }}</span
          ><span v-if="x.verdict" class="verdict">{{ x.verdict }}</span
          ><span v-if="x.note" class="note">{{ x.note }}</span>
        </header>
        <div
          :ref="(el) => (plots[x.s] = el as HTMLElement | null)"
          class="plot"
          :class="{ live: x.candidates.length }"
          :tabindex="x.candidates.length ? 0 : undefined"
          :role="x.candidates.length ? 'slider' : undefined"
          :aria-label="x.candidates.length ? t('reverse.map.pick', { name: x.name }) : undefined"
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
          <!-- Where the order holds, shaded up the row. -->
          <span v-if="x.holds" class="holds-zone" :style="between(x.holds[0], x.holds[1])" />
          <span class="rail" :style="between(x.range[0], x.range[1])" />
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
          <span
            v-if="x.known"
            class="diamond"
            :class="{ hollow: x.known.fit === 'no' }"
            :style="{ left: pos(x.known.speed) }"
          />
          <!-- The Speed read: a line up the row, colored as its marks are. -->
          <span v-if="probe" class="pin" :class="probe.fit" :style="{ left: pos(probe.speed) }" />
        </div>
        <div class="labels" aria-hidden="true">
          <span
            v-for="l in labels"
            :key="`${l.kind}${l.speed}`"
            class="label"
            :class="[l.kind, probe && l.kind === 'probe' ? probe.fit : '']"
            :style="{ left: `${l.left}px` }"
            >{{ l.speed }}</span
          >
        </div>
        <!-- The Speed read in words; with none, what fits at each nature effect. -->
        <p v-if="probe" class="readout" role="status">
          <b>{{ t('reverse.map.at', { speed: probe.speed }) }}</b>
          <span v-for="n in probe.natures" :key="n.effect" class="item" :class="{ out: n.out }"
            ><EffectTag v-if="x.natures" :effect="n.effect" /> {{ n.text }}</span
          >
          <span v-if="probe.share !== null" class="item muted">{{
            t('reverse.map.ofSets', { pct: percent(probe.share) })
          }}</span>
          <span class="item verdict-tag" :class="probe.fit">{{ t(FIT_WORDS[probe.fit]) }}</span>
        </p>
        <p v-else-if="x.summary.length" class="readout">
          <span v-for="n in x.summary" :key="n.effect" class="item" :class="{ out: n.out }"
            ><EffectTag v-if="x.natures" :effect="n.effect" /> {{ n.text }}</span
          >
        </p>
      </section>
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
.grid {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.overlay {
  position: absolute;
  inset: 0;
  z-index: 1;
  pointer-events: none;
}
/* A Speed known, a line down the whole map: yours solid, the opponent's dashed. */
.guide {
  position: absolute;
  top: 24px;
  bottom: 0;
  border-left: 1px solid var(--accent);
}
.guide.b {
  border-left: 1px dashed var(--opponent);
}
.side {
  --side: var(--accent);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.side.b {
  --side: var(--opponent);
}
/* Over the lines down the map, which pass behind its text. */
.side-head {
  position: relative;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  align-self: flex-start;
  gap: 2px 8px;
  padding: 0 6px 0 8px;
  background: var(--panel);
  border-left: 4px solid var(--side);
}
.head-icon {
  margin: -6px -4px;
}
.side-name,
.verdict {
  font-weight: bold;
}
.note {
  color: var(--muted);
  font-size: 0.875em;
}
/* The row: its marks rising from the axis at its foot. */
.plot {
  --axis: 8px;
  position: relative;
  height: 52px;
  outline: none;
}
.plot.live {
  cursor: crosshair;
  touch-action: pan-y;
  user-select: none;
  -webkit-user-select: none;
}
.plot.live:focus-visible {
  box-shadow: 0 0 0 2px var(--accent);
}
.rail,
.cands,
.holds {
  position: absolute;
  bottom: var(--axis);
  translate: 0 50%;
}
.rail {
  height: 2px;
  background: color-mix(in srgb, var(--text) 30%, transparent);
}
/* Its ends, short ticks across it. */
.rail::before,
.rail::after {
  content: '';
  position: absolute;
  top: -4px;
  bottom: -4px;
  width: 2px;
  background: inherit;
}
.rail::before {
  left: 0;
}
.rail::after {
  right: 0;
}
.cands {
  height: 4px;
  background: color-mix(in srgb, var(--text) 45%, transparent);
}
.holds {
  height: 8px;
  background: var(--side);
  border: 2px solid var(--ink);
}
.holds-zone {
  position: absolute;
  top: 0;
  bottom: var(--axis);
  background: color-mix(in srgb, var(--side) 12%, transparent);
}
.bar {
  position: absolute;
  bottom: calc(var(--axis) + 4px);
  width: 8px;
  height: calc(3px + var(--tall) * 36px);
  translate: -50% 0;
  background: color-mix(in srgb, var(--text) 30%, var(--panel));
  box-shadow: 0 0 0 1px var(--panel);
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
  z-index: 1;
  box-shadow:
    0 0 0 1px var(--panel),
    0 0 0 3px var(--ink);
}
.diamond {
  position: absolute;
  bottom: var(--axis);
  width: 14px;
  height: 14px;
  background: var(--side);
  border: 2px solid var(--ink);
  transform: translate(-50%, 50%) rotate(45deg);
}
.diamond.hollow {
  background: var(--panel);
}
/* The Speed read: a line up the row with a knob on the axis, its side's color where it fits, ink on a tie, muted where
   ruled out. */
.pin {
  --pin: color-mix(in srgb, var(--text) 45%, transparent);
  position: absolute;
  top: 0;
  bottom: calc(var(--axis) - 6px);
  z-index: 2;
  width: 2px;
  translate: -50% 0;
  background: var(--pin);
  pointer-events: none;
}
.pin::after {
  content: '';
  position: absolute;
  bottom: 0;
  left: 50%;
  width: 10px;
  height: 10px;
  translate: -50% 0;
  background: var(--pin);
  border: 2px solid var(--ink);
}
.pin.fits {
  --pin: var(--side);
}
.pin.tie {
  --pin: var(--text);
}
/* The numbers under the row. */
.labels {
  position: relative;
  height: 1.25em;
  font-size: 0.75em;
  font-variant-numeric: tabular-nums;
  line-height: 1.25;
}
.label {
  position: absolute;
  top: 0;
  padding: 0 4px;
  white-space: nowrap;
}
.label.end {
  color: var(--muted);
}
.label.holds,
.label.known {
  font-weight: bold;
}
.label.probe {
  font-weight: bold;
  color: var(--panel);
  background: color-mix(in srgb, var(--text) 55%, var(--panel));
}
.label.probe.fits {
  background: var(--side);
}
.side.b .label.probe.fits {
  color: var(--opponent-text);
}
.side.a .label.probe.fits {
  color: var(--accent-text);
}
.label.probe.tie {
  background: var(--text);
}
/* What the row says in words, its parts apart. */
.readout {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 2px 12px;
  margin: 0;
  font-size: 0.875em;
}
.item {
  font-variant-numeric: tabular-nums;
}
.item.out {
  color: var(--muted);
}
.verdict-tag {
  font-weight: bold;
}
.verdict-tag.fits {
  color: var(--side);
}
.verdict-tag.no {
  color: var(--muted);
}
</style>
