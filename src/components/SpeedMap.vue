<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import { Info } from '@lucide/vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t, tSlots } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import { dialsOf, needOf, probeDial } from '@/lib/speedDial'
import PokemonIcon from '@/components/PokemonIcon'
import SpeedDialChip from '@/components/SpeedDialChip.vue'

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
// The comparison draws it too (`whose`): there what "fits" is a side moving first, so each side's marks are in the color
// of whoever moves first at them, and each line says what it needs to move first against the other's Speed (`target`).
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
  /** The other's Speed its need is against, and what's said after it ("its most common"). */
  target?: { speed: number; note: string | null }
  /** Speeds named on its numbers' line with what's said after them ("154 · 38.5%"): its most common sets'. */
  marks?: readonly { speed: number; text: string }[]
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
  /** The comparison's: a side's fit is it moving first (`pairFit` saying it of yours), its marks colored by who does. */
  whose?: boolean
  title?: string
  /** No lines under the chart: the page says what's read its own way. */
  noReadouts?: boolean
  /** The solver's: which one moved first, and whether under Trick Room, so each line says what it's for ("To outspeed
   * [icon] 122", "To stay slower than [icon] 152"). */
  first?: Side | null
  trickRoom?: boolean
  /**
   * The comparison's photo finish: a finish line through both halves at a Speed of a side (yours' Speed, or the one
   * read), its share stamped over it on that side's numbers' line ("130 · 94.1% first"), taking the place of its other
   * numbers there; a Speed known elsewhere on that side faint meanwhile.
   */
  finish?: { s: 'a' | 'b'; speed: number; text: string } | null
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
// The widest each part of a line can say, whatever's read: unseen under it, so no column changes width. A side's
// Speed ("Speed 167", "≥ 167 (over 167)", "any Speed"); a chip's, `SpeedDialChip`'s own.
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
const FIT_WORDS = computed(() =>
  props.whose
    ? ({ fits: 'compare.map.first', tie: 'compare.map.tie', no: 'compare.map.after' } as const)
    : ({ fits: 'reverse.fit.fits', tie: 'reverse.fit.tie', no: 'reverse.fit.no' } as const),
)
const FLIP: Record<Fit, Fit> = { fits: 'no', tie: 'tie', no: 'fits' }

// Pinning: the nearest Speed it can be at to the pointer along the chart; a press in a half pins its side's, dragging
// moves it, a press on the one pinned without moving lets it go. With a mouse, hovering reads it meanwhile.
const plot = useTemplateRef<HTMLElement>('plot')
const infoBody = useTemplateRef<HTMLElement>('infoBody')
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
type Label = {
  speed: number
  kind: 'stamp' | 'probe' | 'ghost' | 'end' | 'known' | 'mark' | 'holds'
  left: number
  text?: string
}
function labelsOf(x: MapSide): Label[] {
  const w = width.value
  const wanted: Omit<Label, 'left'>[] = []
  const pin = props.pinned?.[x.s]
  const ghost = ghostOf(x.s)
  if (props.finish?.s === x.s) wanted.push({ speed: props.finish.speed, kind: 'stamp', text: props.finish.text })
  if (x.candidates.length) {
    if (pin !== undefined) wanted.push({ speed: pin, kind: 'probe' })
    if (ghost !== null) wanted.push({ speed: ghost, kind: 'ghost' })
  }
  wanted.push({ speed: x.range[0], kind: 'end' }, { speed: x.range[1], kind: 'end' })
  if (x.known) wanted.push({ speed: x.known.speed, kind: 'known' })
  for (const m of x.marks ?? []) wanted.push({ speed: m.speed, kind: 'mark', text: m.text })
  if (x.holds) wanted.push({ speed: x.holds[0], kind: 'holds' }, { speed: x.holds[1], kind: 'holds' })
  const out: (Label & { right: number })[] = []
  for (const l of wanted) {
    if (out.some((o) => o.speed === l.speed)) continue
    // A stamp's frame and padding wider still.
    const lw = (l.text ?? String(l.speed)).length * 7 + (l.kind === 'stamp' ? 20 : 8)
    const left = w ? Math.max(0, Math.min(w - lw, frac(l.speed) * w - lw / 2)) : 0
    if (out.some((o) => left < o.right + LABEL_GAP && left + lw + LABEL_GAP > o.left)) continue
    out.push({ ...l, left, right: left + lw })
  }
  return out
}
/** A label at its side's pinned Speed (the pin's own, or the photo finish's stamp there): tapped, it lets the pin go,
 * a bigger target than the pin's mark. */
const unpins = (s: Side, l: Label) => (l.kind === 'probe' || l.kind === 'stamp') && props.pinned?.[s] === l.speed
/**
 * A side as the other's Speed read (hovered, pinned or lit) leaves it: each of its builds, its sets and its Speed known
 * going with the order against that one Speed alone, what no longer fits muted; where the order holds narrowed to
 * what's left, and what it needs said again from it. With none read on the other, as it is.
 */
function against(x: MapSide): MapSide & { against: boolean } {
  const other = props.sides.find((y) => y.s !== x.s)
  const at = other?.candidates.length ? probeOf(other.s) : null
  if (at === null || !props.pairFit) return { ...x, against: false }
  const fit = (v: number) =>
    x.s === 'a' ? props.pairFit!(v, at) : props.whose ? FLIP[props.pairFit!(at, v)] : props.pairFit!(at, v)
  const candidates = x.candidates.map((c) => ({ ...c, fit: fit(c.speed) }))
  const ok = candidates.filter((c) => c.fit !== 'no').map((c) => c.speed)
  // What it needs, said again from scratch against the Speed read: it may need nothing, or something where it needed
  // nothing before.
  const n = needOf(candidates)
  const need = n && { speed: '', ...n, tie: null, points: null, natures: [] }
  return {
    ...x,
    against: true,
    candidates,
    bars: x.bars.map((b) => ({ ...b, fit: fit(b.speed) })),
    holds: ok.length ? ([Math.min(...ok), Math.max(...ok)] as const) : null,
    known: x.known && { ...x.known, fit: fit(x.known.speed) },
    need,
    target: { speed: at, note: null },
  }
}
// A nature effect's chip under the chart hovered or focused lights what it says on its side's half, tapped pins it
// (again lets it go): where it does it at that nature washed across the half, where it only ties hatched, and what
// that nature can reach at all outlined on the rail, the order's own wash dimmed meanwhile.
const natLit = ref<{ s: Side; effect: NatureEffect } | null>(null)
const natPinned = ref<{ s: Side; effect: NatureEffect } | null>(null)
const natShown = computed(() => natLit.value ?? natPinned.value)
const isNat = (n: { s: Side; effect: NatureEffect } | null, s: Side, effect: NatureEffect) =>
  n?.s === s && n.effect === effect
function lightNat(s: Side, effect: NatureEffect, on: boolean) {
  if (on) natLit.value = { s, effect }
  else if (isNat(natLit.value, s, effect)) natLit.value = null
}
function pinNat(s: Side, effect: NatureEffect) {
  natPinned.value = isNat(natPinned.value, s, effect) ? null : { s, effect }
}
/** What a nature effect's chip lights on its half: what it can reach, where it does it, where it only ties. */
function natOf(x: MapSide) {
  const n = natShown.value
  if (n?.s !== x.s) return null
  const at = x.candidates.filter((c) => c.effect === n.effect)
  if (!at.length) return null
  const ends = (vs: number[]) => (vs.length ? ([Math.min(...vs), Math.max(...vs)] as const) : null)
  const wins = ends(at.filter((c) => c.fit === 'fits').map((c) => c.speed))
  const ties = [...new Set(at.filter((c) => c.fit === 'tie').map((c) => c.speed))]
  return { reach: ends(at.map((c) => c.speed))!, wins, ties }
}
/** A stretch of Speeds as wide as its values' own room, half a Speed either side, so one value has a width. */
const around = (lo: number, hi: number) => between(lo - 0.5, hi + 0.5)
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
      nat: natOf(x),
      labels: labelsOf(x),
      cands: x.candidates.length
        ? ([Math.min(...x.candidates.map((c) => c.speed)), Math.max(...x.candidates.map((c) => c.speed))] as const)
        : null,
    }
  }),
)
/** What it needs at each nature effect, as dial chips (`src/lib/speedDial.ts`), worded as its need says them. */
function needDials(x: MapSide) {
  return dialsOf(x.candidates, (effect) => {
    const w = x.need?.natures.find((n) => n.effect === effect)
    return w ? `${w.text}${w.tie ? `, ${w.tie}` : ''}` : null
  })
}
/** A Speed read on a side as the same chips: at each nature effect, a dot at the points giving it. */
const probeDialsOf = (probe: NonNullable<ReturnType<typeof readout>>) =>
  probe.natures.map((n) => probeDial(n.effect, n.pts, probe.fit, n.text, n.out))
/**
 * Both worked out (the solver's), what each could be against the other at its extreme rules out little and reads as a
 * need it isn't: a side's line says what it needs only against a Speed read on the other's half, else how to get it.
 */
const bothWorked = computed(() => !props.whose && props.sides.filter((x) => x.candidates.length).length === 2)
/**
 * A side's line as a sentence, by its part in the order (moving first, or second; under Trick Room said as moving,
 * Speed being turned over), against the other's Speed (the one read on its half, else its one Speed known): "needs
 * {need} to outspeed {other}", "can't…", or "…at any Speed"; none when there's no such Speed (both worked out, nothing
 * read) or no order, the line its Speed in short alone then.
 */
type LeadKind = 'needs' | 'cant' | 'any'
function leadOf(x: MapSide) {
  const other = props.sides.find((y) => y.s !== x.s)
  const speed = x.target?.speed ?? other?.known?.speed
  if (!props.first || !other || speed === undefined) return null
  const role = `${props.first === x.s ? 'first' : 'second'}${props.trickRoom ? 'Tr' : ''}` as const
  const parts = (kind: LeadKind) => tSlots(`reverse.map.lead.${kind}.${role}`)
  /** A Speed read on it, as the same sentence: "147 outspeeds {other}", the verdict in its words. */
  const read = (fit: Fit) => tSlots(fit === 'tie' ? 'reverse.map.read.tie' : `reverse.map.read.${fit}.${role}`)
  return { parts, read, id: other.id, speed }
}
/** A readout line for each side worked out, there whether or not a Speed is read on it, so nothing moves. */
const readouts = computed(() =>
  halves.value
    .filter((h) => h.x.candidates.length)
    .map((h) => ({
      ...h,
      dials: needDials(h.x),
      probeDials: h.probe ? probeDialsOf(h.probe) : [],
      lead: leadOf(h.x),
      // No need said is any Speed fitting, unless none does: then it can't, every chip ruled out.
      need:
        h.x.need ??
        (h.x.candidates.some((c) => c.fit !== 'no')
          ? null
          : { speed: '', short: '✕', shortNote: null, tie: null, points: null, natures: [] }),
      hint:
        bothWorked.value && !h.x.against
          ? t('reverse.map.readOther', {
              name: h.x.name,
              other: props.sides.find((y) => y.s !== h.x.s)?.name ?? '',
            })
          : null,
    })),
)
</script>

<template>
  <figure class="map" :class="{ whose }" :aria-label="title ?? t('reverse.map.title')">
    <figcaption class="title">
      {{ title ?? t('reverse.map.title')
      }}<span
        v-if="$slots.info"
        v-tip="infoBody ?? false"
        class="info"
        tabindex="0"
        role="img"
        :aria-label="t('compare.map.how')"
        ><Info :size="14" aria-hidden="true"
      /></span>
      <!-- How to read it (the page's own words, the `info` slot), handed to the icon's tooltip. -->
      <div v-if="$slots.info" hidden>
        <div ref="infoBody" class="map-info"><slot name="info" /></div>
      </div>
    </figcaption>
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
              :key="l.kind === 'stamp' ? 'stamp' : `${l.kind}${l.speed}`"
              class="num"
              :class="[
                `k-${l.kind}`,
                l.kind === 'probe' ? h.pin?.fit : l.kind === 'ghost' ? h.ghost?.fit : '',
                { tap: unpins(h.x.s, l) },
              ]"
              :style="{ left: `${l.left}px` }"
              @click="unpins(h.x.s, l) && emit('pin', h.x.s, null)"
              >{{ l.text ?? l.speed }}</span
            >
          </div>
        </template>
        <div ref="plot" class="plot">
          <!-- A side's marks in its half: yours above the axis, the opponent's below. -->
          <div
            v-for="{ x, pin, ghost, bars, cands, nat } in halves"
            :key="x.s"
            class="half"
            :class="[x.s, { live: x.candidates.length, 'nat-on': nat }]"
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
            <!-- A nature's chip lit: where it does it washed, where it only ties hatched. -->
            <template v-if="nat">
              <span v-if="nat.wins" class="nat-zone" :style="around(nat.wins[0], nat.wins[1])" />
              <span v-for="v in nat.ties" :key="v" class="nat-zone tie" :style="around(v, v)" />
            </template>
            <span class="rail" :style="between(x.range[0], x.range[1])" />
            <span v-for="(b, i) in x.benchmarks" :key="i" class="bench" :style="{ left: pos(b) }" />
            <span v-if="cands" class="cands" :style="between(cands[0], cands[1])" />
            <span v-if="x.holds" class="holds" :style="between(x.holds[0], x.holds[1])" />
            <!-- A nature's chip lit: what that nature can reach at all, outlined on the rail. -->
            <span v-if="nat" class="nat-reach" :style="around(nat.reach[0], nat.reach[1])" />
            <!-- Its sets by Speed, as tall as they're common. -->
            <span
              v-for="b in bars"
              :key="b.speed"
              class="bar"
              :class="[b.fit, { lit: pin?.speed === b.speed || ghost?.speed === b.speed }]"
              :style="{ left: pos(b.speed), '--tall': b.tall }"
            />
            <template v-if="x.known">
              <span
                class="guide"
                :class="{ faint: finish?.s === x.s && finish.speed !== x.known.speed }"
                :style="{ left: pos(x.known.speed) }"
              />
              <span class="diamond" :class="{ hollow: x.known.fit === 'no' }" :style="{ left: pos(x.known.speed) }" />
            </template>
            <!-- The Speed read: a line across its half, a knob on its rail, colored as its marks are. -->
            <span v-if="pin" class="pin" :class="pin.fit" :style="{ left: pos(pin.speed) }" />
            <span v-if="ghost" class="pin ghost" :class="ghost.fit" :style="{ left: pos(ghost.speed) }" />
          </div>
          <span class="axis" aria-hidden="true" />
          <!-- The photo finish's line, through both halves. -->
          <span v-if="finish" class="finish-line" aria-hidden="true" :style="{ left: pos(finish.speed) }" />
        </div>
      </div>
    </div>
    <!-- A line per side worked out, the two one grid so their columns line up: what it needs for the order, its Speed
         in short and a chip per nature effect, each in its column; a Speed read on it, what gives that Speed at each
         nature effect, its share of the sets and whether it fits, over the same cells, the line as tall as the taller,
         so reading a Speed moves nothing. -->
    <div v-if="readouts.length && !noReadouts" class="readouts">
      <template v-for="{ x, probe, dials, probeDials, hint, lead, need } in readouts" :key="x.s">
        <div class="readout" :class="x.s" role="status">
          <PokemonIcon :id="x.id" class="readout-icon" />
          <div class="need" :class="{ hidden: probe }">
            <span v-if="hint" class="need-hint">{{ hint }}</span>
            <template v-else-if="need">
              <!-- As a sentence against the other's Speed ("needs ≥ 137 to outspeed [icon] 136"), its need over the
                   widest it can say; else its Speed in short alone. -->
              <span v-if="lead" class="need-speed stack"
                ><span
                  v-for="(n, k) in [
                    { short: need.short, note: need.shortNote },
                    ...speedSizers(x).map((w) => ({ short: `≥ ${w[0]}`, note: w[1] || null })),
                  ]"
                  :key="k"
                  class="sentence"
                  :class="{ sizer: k > 0 }"
                  :aria-hidden="k > 0 || undefined"
                  ><template v-for="(p, i) in lead.parts(need.short === '✕' ? 'cant' : 'needs')" :key="i"
                    ><template v-if="typeof p === 'string'">{{ p }}</template
                    ><span v-else-if="p.slot === 'need'" class="need-value"
                      ><b>{{ n.short }}</b
                      ><span v-if="n.note" class="muted note-small">{{ n.note }}</span></span
                    ><span v-else class="other"
                      ><PokemonIcon :id="lead.id" :scale="0.75" class="lead-icon" /><b>{{ lead.speed }}</b></span
                    ></template
                  ></span
                ></span
              >
              <span v-else class="need-speed"
                ><span class="op">{{ opOf(need.short).op }}</span
                ><span class="stack"
                  ><span
                    ><b>{{ opOf(need.short).value }}</b
                    ><span v-if="need.shortNote" class="muted note-small">{{ need.shortNote }}</span></span
                  ><span v-for="w in speedSizers(x)" :key="w[0]" class="sizer" aria-hidden="true"
                    ><b>{{ w[0] }}</b
                    ><span v-if="w[1]" class="note-small">{{ w[1] }}</span></span
                  ></span
                ></span
              >
              <!-- A chip per nature effect: the points that move it first, its arc. -->
              <SpeedDialChip
                v-for="d in dials"
                :key="d.effect"
                :d="d"
                interactive
                :on="isNat(natPinned, x.s, d.effect)"
                @light="lightNat(x.s, d.effect, $event)"
                @pin="pinNat(x.s, d.effect)"
              />
            </template>
            <span v-else-if="!hint && lead" class="need-any sentence"
              ><template v-for="(p, i) in lead.parts('any')" :key="i"
                ><template v-if="typeof p === 'string'">{{ p }}</template
                ><span v-else class="other"
                  ><PokemonIcon :id="lead.id" :scale="0.75" class="lead-icon" /><b>{{ lead.speed }}</b></span
                ></template
              ></span
            >
            <span v-else-if="!hint" class="need-any">{{ t(whose ? 'compare.map.any' : 'reverse.map.any') }}</span>
          </div>
          <div class="need" :class="{ hidden: !probe }">
            <!-- Against the other's Speed, a sentence in the same cell ("147 outspeeds [icon] 136 · 12% of its sets"),
                 the verdict in its words and colored, over the widest each verdict can say, so a Speed read moves
                 nothing. -->
            <span v-if="lead" class="need-speed stack"
              ><span
                v-for="(r, k) in [
                  ...(probe ? [{ speed: String(probe.speed), fit: probe.fit, share: probe.share }] : []),
                  ...(['fits', 'tie', 'no'] as const).map((fit) => ({
                    speed: String(x.range[1]),
                    fit,
                    share: 0.999 as number | null,
                  })),
                ]"
                :key="k"
                class="sentence read-sentence"
                :class="[r.fit, { sizer: k > 0 || !probe }]"
                :aria-hidden="k > 0 || !probe || undefined"
                ><template v-for="(p, i) in lead.read(r.fit)" :key="i"
                  ><span v-if="typeof p === 'string'" class="verb">{{ p }}</span
                  ><b v-else-if="p.slot === 'speed'">{{ r.speed }}</b
                  ><span v-else class="other"
                    ><PokemonIcon :id="lead.id" :scale="0.75" class="lead-icon" /><b>{{ lead.speed }}</b></span
                  ></template
                ><span v-if="r.share !== null" class="muted read-share">{{
                  t('reverse.map.read.share', { pct: percent(r.share) })
                }}</span></span
              ></span
            >
            <template v-if="probe">
              <span v-if="!lead" class="need-speed"
                ><span class="op" /><b>{{ probe.speed }}</b></span
              >
              <SpeedDialChip v-for="d in probeDials" :key="d.effect" :d="d" />
              <!-- Its share of the sets (a bare percentage; none when no set runs it) and whether it fits, one line. -->
              <span v-if="!lead" class="probe-end"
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
      </template>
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
/* How to read it: a muted icon after the title, its tooltip saying. */
.info {
  display: inline-flex;
  margin-left: 6px;
  vertical-align: -1px;
  color: var(--muted);
  cursor: help;
}
.info:hover,
.info:focus-visible {
  color: var(--text);
}
/* Its tooltip, as the team builder's charts' guides: a few short paragraphs at the tooltip's own size. */
.map-info {
  max-width: 22rem;
}
.map-info :deep(p) {
  margin: 0;
}
.map-info :deep(p + p) {
  margin-top: 6px;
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
  transition: opacity 0.15s;
}
/* A nature's chip lit: the order's own wash dimmed, the nature's where it does it washed stronger across the half,
   where it only ties hatched, and its reach outlined on the rail. */
.nat-on .holds-zone {
  opacity: 0.3;
}
.nat-zone {
  position: absolute;
  top: 0;
  bottom: 0;
  min-width: 2px;
  background: color-mix(in srgb, var(--side) 24%, transparent);
  pointer-events: none;
}
.nat-zone.tie {
  background: repeating-linear-gradient(
    135deg,
    color-mix(in srgb, var(--text) 30%, transparent) 0 1px,
    transparent 1px 4px
  );
}
.nat-reach {
  position: absolute;
  top: var(--rail);
  z-index: 2;
  height: 12px;
  translate: 0 -50%;
  border: 1px solid var(--text);
  pointer-events: none;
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
/* The comparison's: where the other moves first, the other's color, so each half reads by who moves first. */
.whose .half.a {
  --other: var(--opponent);
}
.whose .half.b {
  --other: var(--accent);
}
/* The comparison's: where a side moves first, its rail's stretch slim and without ink, the bars saying the rest. */
.whose .holds {
  height: 4px;
  border: none;
}
.whose .bar.no {
  background: color-mix(in srgb, var(--other) 55%, var(--panel));
}
.whose .pin.no {
  --pin: color-mix(in srgb, var(--other) 80%, transparent);
}
.whose .diamond.hollow {
  background: color-mix(in srgb, var(--other) 25%, var(--panel));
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
/* While the photo finish is at another Speed of its side: faint. */
.guide.faint {
  opacity: 0.3;
}
/* The photo finish's line: through both halves and no further (the numbers' lines are past them), quietly chequered,
   under the marks and the diamond, gliding to a Speed read. */
.finish-line {
  position: absolute;
  top: 0;
  bottom: 0;
  z-index: 1;
  width: 2px;
  translate: -50% 0;
  background: repeating-linear-gradient(
    0deg,
    color-mix(in srgb, var(--text) 50%, transparent) 0 3px,
    transparent 3px 6px
  );
  pointer-events: none;
  transition: left 0.3s cubic-bezier(0.22, 1, 0.36, 1);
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
/* Its most common Speeds, named with their share: quieter than its ends' bold. */
.num.k-mark {
  color: var(--text);
}
/* The photo finish's stamp: its Speed and share, framed in its side's color, as a race result stamped on the line;
   gliding with it. */
.num.k-stamp {
  z-index: 2;
  padding: 0 6px;
  font-weight: bold;
  color: var(--side);
  background: var(--panel);
  border: 1.5px solid var(--side);
  transition: left 0.3s cubic-bezier(0.22, 1, 0.36, 1);
}
/* A label at the Speed pinned: tapped, it lets the pin go; its target a little past it, for a finger. */
.num.tap {
  z-index: 4;
  cursor: pointer;
}
.num.tap::before {
  content: '';
  position: absolute;
  inset: -6px -4px;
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
.whose .labels.a {
  --other: var(--opponent);
  --other-text: var(--opponent-text);
}
.whose .labels.b {
  --other: var(--accent);
  --other-text: var(--accent-text);
}
.whose .num.k-probe.no {
  color: var(--other-text);
  background: var(--other);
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
  grid-column: 2 / 6;
}
/* Both worked out and nothing read on the other's half: how to read what it needs, muted, across the line. */
.need-hint {
  grid-column: 2 / -1;
  color: var(--muted);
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
/* What the line is for, a heading on its own row over it: the text's size and color, the other's Speed bold. */
/* A line as a sentence: the words at the text's size and color, its need and the other's Speed bold, the other's
   icon small. */
.sentence {
  display: inline-flex;
  align-items: center;
  gap: 0;
  font-size: 1.0714em;
  white-space: pre;
}
/* A Speed read's verdict in its words: green where it does it, muted where it doesn't, its share after it muted. */
.read-sentence.fits .verb {
  color: var(--good);
}
.read-sentence.no .verb {
  color: var(--muted);
}
.read-share {
  margin-left: 0.5em;
  font-size: 0.875em;
}
.sentence .need-value b {
  font-size: 1.1em;
}
.other {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}
.lead-icon {
  margin: -6px -2px;
}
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
/* A side's color, for its chips and how its Speed read goes; the other's, for the comparison's. */
.readout {
  --side: var(--accent);
  --other: var(--opponent);
}
.readout.b {
  --side: var(--opponent);
  --other: var(--accent);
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
/* The comparison's: who moves first, in their color, as the marks are. */
.whose .verdict-tag.fits {
  color: var(--side);
}
.whose .verdict-tag.no {
  color: var(--other);
}
.whose .readout {
  --dial-no: color-mix(in srgb, var(--other) 70%, var(--panel));
}
/* On phones the chips on a row of their own under the Speed, sharing its width, still lined up between the two. */
@media (max-width: 720px) {
  .readouts {
    grid-template-columns: auto repeat(3, minmax(0, 1fr));
  }
  /* Its sentence and its chips apart, room above and below each side's line. */
  .readout {
    row-gap: 10px;
    padding-block: 6px;
  }
  .need > .dial {
    grid-row: 2;
    grid-column: var(--col-phone);
    min-width: 0;
    padding-inline: 6px;
  }
  /* What it needs as a sentence: across the line, wrapping as text does (its parts inline, not flex items, so the
     spaces between them stay), its sizers wrapping alike. */
  .need-speed.stack {
    grid-column: 2 / -1;
    margin-right: 0;
  }
  .sentence {
    display: block;
    white-space: normal;
  }
  .sentence .other {
    vertical-align: middle;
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
  .bar,
  .finish-line,
  .num.k-stamp {
    transition: none;
  }
}
</style>
