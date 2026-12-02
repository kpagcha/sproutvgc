<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { createReusableTemplate, useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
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
  /** Its Speed in short ("≤ 148"), and what's said after it ("(over 152)"). */
  short: string
  shortNote: string | null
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
  /** How a pair of Speeds, yours and the opponent's, goes with the order. */
  pairFit?: (a: number, b: number) => Fit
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
/** A Speed read that isn't the one pinned (hovered, or lit by the table): a fainter pin of its own, the pinned one kept. */
const ghostOf = (s: Side) => {
  const v = hovered.value[s] ?? props.lit?.[s] ?? null
  return v === null || v === props.pinned?.[s] ? null : v
}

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
    if (!pts.length) return { effect, pts, text: t('reverse.map.cant'), out: true }
    return { effect, pts, text: ptsText(Math.min(...pts), Math.max(...pts)), out: false }
  })
  const share = x.bars.find((b) => b.speed === speed)?.share ?? null
  return { speed, fit, natures: x.natures ? natures : natures.filter((n) => !n.out), share }
}
function ptsText(from: number, to: number) {
  if (from !== to) return t('reverse.map.pts', { from, to })
  return t(from === 1 ? 'reverse.map.pt' : 'reverse.map.ptsN', { n: from })
}
// The widest each part of a line can say, whatever's read: unseen under it, so no column changes width. A chip's
// label and tie ("28–29 =30–31", "31–32 pts"); a side's Speed ("Speed 167", "≥ 167 (over 167)", "any Speed").
const LABEL_SIZERS = [
  ['28–29', '=30–31'],
  [t('reverse.map.pts', { from: 31, to: 32 }), ''],
] as const
const speedSizers = (x: MapSide) => [
  [String(x.range[1]), t('reverse.speed.over', { n: x.range[1] })],
  [`${x.range[1]}–${x.range[1]}`, ''],
  [t('reverse.gauge.anySpeed'), ''],
]
/** A Speed in short split into its symbol ("≤", "≥", "="; none for a stretch, a Speed read or a word) and the rest, the
 * symbol in a slot of its own on every line so the numbers line up. */
const opOf = (short: string) => {
  const m = /^([≤≥=]) (.*)$/.exec(short)
  return m ? { op: m[1]!, value: m[2]! } : { op: '', value: short }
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
type Label = { speed: number; kind: 'probe' | 'ghost' | 'end' | 'known' | 'holds'; left: number }
function labelsOf(x: MapSide): Label[] {
  const w = width.value
  const wanted: Omit<Label, 'left'>[] = []
  const pin = props.pinned?.[x.s]
  const ghost = ghostOf(x.s)
  if (x.candidates.length) {
    if (pin !== undefined) wanted.push({ speed: pin, kind: 'probe' })
    if (ghost !== null) wanted.push({ speed: ghost, kind: 'ghost' })
  }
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
/**
 * A side as the other's Speed read (hovered, pinned or lit) leaves it: each of its builds, its sets and its Speed known
 * going with the order against that one Speed alone, what no longer fits muted; where the order holds narrowed to
 * what's left, and what it needs said again from it. With none read on the other, as it is.
 */
function against(x: MapSide): MapSide & { against: boolean } {
  const other = props.sides.find((y) => y.s !== x.s)
  const at = other?.candidates.length ? probeOf(other.s) : null
  if (at === null || !props.pairFit) return { ...x, against: false }
  const fit = (v: number) => (x.s === 'a' ? props.pairFit!(v, at) : props.pairFit!(at, v))
  const candidates = x.candidates.map((c) => ({ ...c, fit: fit(c.speed) }))
  const ok = candidates.filter((c) => c.fit !== 'no').map((c) => c.speed)
  const all = candidates.map((c) => c.speed)
  const wins = candidates.filter((c) => c.fit === 'fits').map((c) => c.speed)
  let need = x.need
  if (need && all.length) {
    const base = wins.length ? wins : ok
    const [min, max] = [Math.min(...all), Math.max(...all)]
    const [lo, hi] = base.length ? [Math.min(...base), Math.max(...base)] : [null, null]
    const short =
      lo === null || hi === null
        ? '✕'
        : lo === hi
          ? `= ${lo}`
          : lo === min && hi === max
            ? t('reverse.gauge.anySpeed')
            : lo === min
              ? `≤ ${hi}`
              : hi === max
                ? `≥ ${lo}`
                : `${lo}–${hi}`
    need = { ...need, short, shortNote: null }
  }
  return {
    ...x,
    against: true,
    candidates,
    bars: x.bars.map((b) => ({ ...b, fit: fit(b.speed) })),
    holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
    known: x.known && { ...x.known, fit: fit(x.known.speed) },
    need,
  }
}
const halves = computed(() =>
  props.sides.map((side) => {
    const x = against(side)
    const probe = probeOf(x.s)
    const top = Math.max(...x.bars.map((b) => b.share), 0.0001)
    const pin = props.pinned?.[x.s]
    const ghost = ghostOf(x.s)
    const live = !!x.candidates.length
    return {
      x,
      probe: probe === null || !live ? null : readout(x, probe),
      /** The Speed pinned and the one read besides it, each with how it goes. */
      pin: pin === undefined || !live ? null : readout(x, pin),
      ghost: ghost === null || !live ? null : readout(x, ghost),
      bars: x.bars.map((b) => ({ ...b, tall: Math.sqrt(b.share / top) })),
      labels: labelsOf(x),
      cands: x.candidates.length
        ? ([Math.min(...x.candidates.map((c) => c.speed)), Math.max(...x.candidates.map((c) => c.speed))] as const)
        : null,
    }
  }),
)
// What it needs at each nature effect as a dial: a half circle from no points (its left end) to all of them (its
// right), its arc in its side's color over the points that move it first, a short ink tick straight across the strip
// at each point that only ties, a faint track under it; its points given, a needle at them in the color of how they go. Beside it, its points in short:
// "≤15", "≥5", "any", "5–20", one number; only a tie, "=16"; none, "✕"; a tie besides, "=16" after it, muted.
const DIAL = { r: 13, cx: 16, cy: 16 }
/** Each nature effect's column on the lines' shared grid (after the icon and the Speed), so the two line up. */
const NATURE_COLUMNS: Record<NatureEffect, number> = { up: 3, neutral: 4, down: 5 }
const angleOf = (p: number) => Math.PI - (Math.max(0, Math.min(MAX_POINTS, p)) / MAX_POINTS) * Math.PI
const dialAt = (p: number, r = DIAL.r) => ({
  x: +(DIAL.cx + r * Math.cos(angleOf(p))).toFixed(2),
  y: +(DIAL.cy - r * Math.sin(angleOf(p))).toFixed(2),
})
/** The arc over the points from `from` to `to`, each point half a step either side of it. */
const arc = (from: number, to: number) => {
  const a = dialAt(from - 0.5)
  const b = dialAt(to + 0.5)
  return `M ${a.x} ${a.y} A ${DIAL.r} ${DIAL.r} 0 0 1 ${b.x} ${b.y}`
}
const span = (pts: number[]) => {
  const lo = Math.min(...pts)
  const hi = Math.max(...pts)
  return lo === hi ? String(lo) : `${lo}–${hi}`
}
function dialsOf(x: MapSide) {
  const effects = [...new Set(x.candidates.map((c) => c.effect))]
  return effects.map((effect) => {
    const at = x.candidates.filter((c) => c.effect === effect).sort((p, q) => p.points - q.points)
    // Its runs of points alike, an arc each.
    const runs: { from: number; to: number; fit: Fit }[] = []
    for (const c of at) {
      const last = runs[runs.length - 1]
      if (last && last.fit === c.fit && last.to === c.points - 1) last.to = c.points
      else runs.push({ from: c.points, to: c.points, fit: c.fit })
    }
    const wins = at.filter((c) => c.fit === 'fits').map((c) => c.points)
    const ties = at.filter((c) => c.fit === 'tie').map((c) => c.points)
    const one = at.length === 1 ? at[0]! : null
    let label: string
    if (one) label = one.fit === 'no' ? '✕' : one.fit === 'tie' ? `=${one.points}` : String(one.points)
    else if (!wins.length) label = ties.length ? `=${span(ties)}` : '✕'
    else {
      const lo = Math.min(...wins)
      const hi = Math.max(...wins)
      label =
        lo === 0 && hi === MAX_POINTS
          ? t('reverse.dial.any')
          : lo === 0
            ? `≤${hi}`
            : hi === MAX_POINTS
              ? `≥${lo}`
              : span(wins)
    }
    const words = x.need?.natures.find((n) => n.effect === effect)
    return {
      effect,
      column: NATURE_COLUMNS[effect],
      runs: one ? [] : runs.filter((r) => r.fit === 'fits'),
      // A tick across the strip at each point only tying: its inner end and its outer.
      ties: one ? [] : ties.map((p) => ({ from: dialAt(p, DIAL.r - 3), to: dialAt(p, DIAL.r + 3) })),
      needle: one ? { tip: dialAt(one.points), fit: one.fit } : null,
      label,
      tie: wins.length && ties.length && !one ? `=${span(ties)}` : null,
      out: !wins.length && !ties.length,
      aria: words ? `${t(`speed.effect.${effect}`)}: ${words.text}${words.tie ? `, ${words.tie}` : ''}` : label,
    }
  })
}
type Dial = ReturnType<typeof dialsOf>[number]
/** A Speed read on a side as the same chips: at each nature effect, a needle at the points giving it (a stretch, an
 * arc), in the color of how it goes; "11 pts"; none, "can't", muted. */
function probeDialsOf(x: MapSide, probe: NonNullable<ReturnType<typeof readout>>): Dial[] {
  return probe.natures.map((n) => {
    const lo = n.pts.length ? Math.min(...n.pts) : 0
    const hi = n.pts.length ? Math.max(...n.pts) : 0
    return {
      effect: n.effect,
      column: NATURE_COLUMNS[n.effect],
      runs: n.pts.length && lo !== hi ? [{ from: lo, to: hi, fit: probe.fit }] : [],
      ties: [],
      needle: n.pts.length && lo === hi ? { tip: dialAt(lo), fit: probe.fit } : null,
      label: n.text,
      tie: null,
      out: n.out,
      aria: `${t(`speed.effect.${n.effect}`)}: ${n.text}`,
    }
  })
}
/** A readout line for each side worked out, there whether or not a Speed is read on it, so nothing moves. */
const readouts = computed(() =>
  halves.value
    .filter((h) => h.x.candidates.length)
    .map((h) => ({ ...h, dials: dialsOf(h.x), probeDials: h.probe ? probeDialsOf(h.x, h.probe) : [] })),
)
/** A nature effect's chip, what it needs and a Speed read drawing it alike. */
const [DefineDial, DialChip] = createReusableTemplate<{ d: Dial }>()
</script>

<template>
  <!-- A nature effect's chip: its name, its dial, its points in short. -->
  <DefineDial v-slot="{ d }">
    <span
      class="dial"
      :class="{ out: d.out }"
      :style="{ '--col': d.column, '--col-phone': d.column - 1 }"
      role="img"
      :aria-label="d.aria"
    >
      <EffectTag :effect="d.effect" aria-hidden="true" />
      <svg :viewBox="`0 0 ${DIAL.cx * 2} ${DIAL.cy + 3}`" class="dial-face" aria-hidden="true">
        <path :d="arc(0, MAX_POINTS)" class="track" />
        <path v-for="(r, k) in d.runs" :key="k" :d="arc(r.from, r.to)" :class="r.fit" />
        <line
          v-for="(k, j) in d.ties"
          :key="`t${j}`"
          :x1="k.from.x"
          :y1="k.from.y"
          :x2="k.to.x"
          :y2="k.to.y"
          class="tie-tick"
        />
        <circle
          v-if="d.needle"
          :cx="d.needle.tip.x"
          :cy="d.needle.tip.y"
          r="2.75"
          class="needle"
          :class="d.needle.fit"
        />
      </svg>
      <span class="stack dial-label" aria-hidden="true"
        ><span
          ><b>{{ d.label }}</b
          ><span v-if="d.tie" class="muted dial-tie">{{ d.tie }}</span></span
        ><span v-for="w in LABEL_SIZERS" :key="w[0]" class="sizer"
          ><b>{{ w[0] }}</b
          ><span v-if="w[1]" class="dial-tie">{{ w[1] }}</span></span
        ></span
      >
    </span>
  </DefineDial>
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
              :class="[`k-${l.kind}`, l.kind === 'probe' ? h.pin?.fit : l.kind === 'ghost' ? h.ghost?.fit : '']"
              :style="{ left: `${l.left}px` }"
              >{{ l.speed }}</span
            >
          </div>
        </template>
        <div ref="plot" class="plot">
          <!-- A side's marks in its half: yours above the axis, the opponent's below. -->
          <div
            v-for="{ x, pin, ghost, bars, cands } in halves"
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
              :class="[b.fit, { lit: pin?.speed === b.speed || ghost?.speed === b.speed }]"
              :style="{ left: pos(b.speed), '--tall': b.tall }"
            />
            <template v-if="x.known">
              <span class="guide" :style="{ left: pos(x.known.speed) }" />
              <span class="diamond" :class="{ hollow: x.known.fit === 'no' }" :style="{ left: pos(x.known.speed) }" />
            </template>
            <!-- The Speed read: a line across its half, a knob on its rail, colored as its marks are. -->
            <span v-if="pin" class="pin" :class="pin.fit" :style="{ left: pos(pin.speed) }" />
            <span v-if="ghost" class="pin ghost" :class="ghost.fit" :style="{ left: pos(ghost.speed) }" />
          </div>
          <span class="axis" aria-hidden="true" />
        </div>
      </div>
    </div>
    <!-- A line per side worked out, the two one grid so their columns line up: what it needs for the order, its Speed
         in short and a chip per nature effect, each in its column; a Speed read on it, what gives that Speed at each
         nature effect, its share of the sets and whether it fits, over the same cells, the line as tall as the taller,
         so reading a Speed moves nothing. -->
    <div v-if="readouts.length" class="readouts">
      <div v-for="{ x, probe, dials, probeDials } in readouts" :key="x.s" class="readout" :class="x.s" role="status">
        <PokemonIcon :id="x.id" class="readout-icon" />
        <div class="need" :class="{ hidden: probe }">
          <template v-if="x.need">
            <span class="need-speed"
              ><span class="op">{{ opOf(x.need.short).op }}</span
              ><span class="stack"
                ><span
                  ><b>{{ opOf(x.need.short).value }}</b
                  ><span v-if="x.need.shortNote" class="muted note-small">{{ x.need.shortNote }}</span></span
                ><span v-for="w in speedSizers(x)" :key="w[0]" class="sizer" aria-hidden="true"
                  ><b>{{ w[0] }}</b
                  ><span v-if="w[1]" class="note-small">{{ w[1] }}</span></span
                ></span
              ></span
            >
            <!-- A chip per nature effect: the points that move it first, its arc. -->
            <DialChip v-for="d in dials" :key="d.effect" :d="d" />
          </template>
          <span v-else class="need-any">{{ t('reverse.map.any') }}</span>
        </div>
        <div class="need" :class="{ hidden: !probe }">
          <template v-if="probe">
            <span class="need-speed"
              ><span class="op" /><b>{{ probe.speed }}</b></span
            >
            <DialChip v-for="d in probeDials" :key="d.effect" :d="d" />
            <!-- Its share of the sets (a bare percentage; none when no set runs it) and whether it fits, one line. -->
            <span class="probe-end"
              ><span class="stack share-cell"
                ><span class="muted">{{ probe.share !== null ? percent(probe.share) : '' }}</span
                ><span class="sizer" aria-hidden="true">99.9%</span
                ><span class="sizer" aria-hidden="true">&lt;0.1%</span></span
              ><span class="stack"
                ><span class="verdict-tag" :class="probe.fit">{{ t(FIT_WORDS[probe.fit]) }}</span
                ><span v-for="w in FIT_WORDS" :key="w" class="verdict-tag sizer" aria-hidden="true">{{
                  t(w)
                }}</span></span
              ></span
            >
          </template>
        </div>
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
  /* Read against the other side's Speed, its color eased from one to the next. */
  transition: background-color 0.15s ease-out;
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
/* A Speed read besides the one pinned: fainter, its knob smaller, the pinned one kept as it is. */
.pin.ghost {
  z-index: 2;
  opacity: 0.55;
}
.pin.ghost::after {
  width: 6px;
  height: 6px;
  border-width: 1px;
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
.num.k-ghost {
  font-weight: bold;
  color: var(--text);
  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--text) 45%, transparent);
}
/* The two lines one grid, their columns shared: the icon, the Speed, then a column per nature effect; the rest of the
   width last. */
.readouts {
  display: grid;
  grid-template-columns: auto auto repeat(3, max-content) minmax(0, 1fr);
  column-gap: 8px;
  row-gap: 6px;
}
/* A side's line, its side's color on its edge, on the shared columns: what it needs and the Speed read over the same
   cells, one of them shown. */
.readout {
  grid-column: 1 / -1;
  display: grid;
  grid-template-columns: subgrid;
  align-items: center;
  padding-left: 8px;
  font-size: 0.875em;
  border-left: 4px solid var(--accent);
}
.readout.b {
  border-left-color: var(--opponent);
}
.readout-icon {
  grid-row: 1;
  grid-column: 1;
  margin: -4px;
}
.need {
  display: contents;
}
.need > * {
  grid-row: 1;
}
.need-any {
  grid-column: 2 / -1;
}
/* A Speed read: its share of the sets and whether it fits, after the chips. */
/* One line, short enough never to wrap: its share, then its verdict, each over unseen sizers (the widest shares, every
   verdict) so neither changes width as another Speed is read. */
.probe-end {
  grid-column: 6;
  display: flex;
  align-items: center;
  gap: 10px;
  margin-left: 4px;
  white-space: nowrap;
}
.hidden {
  visibility: hidden;
}
/* Its Speed in short, then its dials. */
.need-speed {
  grid-column: 2;
  margin-right: 8px;
  display: inline-flex;
  align-items: baseline;
  gap: 6px;
  min-width: 4.5em;
  font-size: 1.125em;
  font-variant-numeric: tabular-nums;
}
/* The symbol's slot, as wide on every line, empty or not, so the numbers after it line up. */
.op {
  display: inline-block;
  width: 1em;
  margin-right: 2px;
  font-weight: bold;
}
.note-small {
  margin-left: 6px;
  font-size: 0.75em;
}
/* A nature effect's chip, in its own column: a ghost, plain on a soft background, so it's one thing rather than text
   and a drawing loose on the panel. */
.dial {
  grid-column: var(--col);
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px 3px 8px;
  font-variant-numeric: tabular-nums;
  background: color-mix(in srgb, var(--text) 6%, transparent);
}
.dial-face {
  width: 26px;
  height: 15px;
  overflow: visible;
}
.readout.a .dial-face {
  --side: var(--accent);
}
.readout.b .dial-face {
  --side: var(--opponent);
}
.dial-face path {
  fill: none;
  stroke-width: 3;
}
/* Quiet beside the chart: a faint track, what fits in a softened side's color, a tie's tick muted. */
.dial-face .track {
  stroke: color-mix(in srgb, var(--text) 10%, transparent);
}
/* A Speed read: the points giving it, in the color of how it goes. */
.dial-face path.tie {
  stroke: color-mix(in srgb, var(--text) 55%, transparent);
}
.dial-face path.no {
  stroke: color-mix(in srgb, var(--text) 35%, transparent);
}
.dial-face .fits {
  stroke: color-mix(in srgb, var(--side) 65%, var(--panel));
}
.dial-face .tie-tick {
  stroke: color-mix(in srgb, var(--text) 55%, transparent);
  stroke-width: 1.5;
}
/* Its points given, or a Speed read: a dot on the strip at them. */
.needle {
  fill: color-mix(in srgb, var(--text) 45%, transparent);
}
.needle.fits {
  fill: var(--side);
}
.needle.tie {
  fill: var(--text);
}
/* Its text over an unseen sizer, the widest it can be ("Speed 167", "32 pts"), so its column is as wide whether it says
   what's needed or a Speed read: reading one moves nothing. */
.stack {
  display: inline-grid;
}
.stack > * {
  grid-area: 1 / 1;
}
.sizer {
  visibility: hidden;
}
/* A share, its digits lined up at its right edge. */
.share-cell {
  justify-items: end;
  font-variant-numeric: tabular-nums;
}
.dial.out .dial-label b {
  color: var(--muted);
  font-weight: normal;
}
.dial-tie {
  margin-left: 4px;
  font-size: 0.875em;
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
/* It fits: green, as the builds table's cells that fit; not its side's color, which says whose it is. */
.verdict-tag.fits {
  color: var(--good);
}
.verdict-tag.no {
  color: var(--muted);
}
/* On phones the chips on a row of their own under the Speed, sharing its width, still lined up between the two. */
@media (max-width: 720px) {
  .readouts {
    grid-template-columns: auto repeat(3, minmax(0, 1fr));
  }
  .need > .dial {
    grid-row: 2;
    grid-column: var(--col-phone);
    flex-wrap: wrap;
    justify-content: center;
    gap: 2px 6px;
    padding-inline: 4px;
  }
  .readout-icon {
    grid-row: 1 / span 2;
  }
  .need-speed {
    grid-column: 2;
  }
  .probe-end {
    grid-column: 3 / -1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .bar {
    transition: none;
  }
}
</style>
