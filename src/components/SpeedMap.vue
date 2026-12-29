<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'

// The speed solver's two on one Speed axis, drawn as the comparison's race (`SpeedRace`): a lane each, whoever's further
// right moving first (under Trick Room it runs the other way), what each could reach a rail along its ground, its numbers
// in it. One with something worked out stands at the Speed it needs, over the Speeds players run it at (a block each, as
// tall as they're common by the square root of their share, in its color where the order holds), the stretch where it holds
// washed; the other at its own Speed, or its most common, a finish line through both there. One with a Speed selected on its
// lane stands at it. The one worked out has a slim lane for each nature effect it could have in place of its one, its builds
// there on one scale, the line where it stands crossing them all, its points said where it does. A click, a finger dragged or the arrow keys pin a Speed on a lane worked out, the nearest it can be at; with a mouse, hovering reads it.
export interface MapCandidate {
  effect: NatureEffect
  points: number
  speed: number
  fit: Fit
}
export interface MapSide {
  s: 'a' | 'b'
  id: PokemonId
  name: string
  /** Its whole range: the slowest and fastest it could be at its modifiers, whatever's given. */
  range: readonly [number, number]
  /** Where it stands, and what's said beside it; `out`: it can't do it, so it's gray. */
  at: number
  text: string
  note: string | null
  out: boolean
  /** Every build it could have (worked out), and its sets by Speed. */
  candidates: MapCandidate[]
  bars: { speed: number; share: number; fit: Fit }[]
  /** Where the order starts holding, said in its ground wherever it stands. */
  from?: number
  /** The Speeds where the order holds, on the one being solved. */
  holds: readonly [number, number] | null
  /** The one being solved: its lanes, one a nature effect. */
  rows?: MapRow[]
}
/** A nature effect's lane of the one worked out. */
export interface MapRow {
  effect: NatureEffect
  /** Its natures by name; none for neutral ones, too many. */
  names: string
  /** The points giving the Speed it stands at, and those only tying; `out`: none do. */
  points: string
  tie: string | null
  out: boolean
  range: readonly [number, number]
  holds: readonly [number, number] | null
  /** Its sets by Speed, of all of its Pokémon's. */
  bars: { speed: number; share: number; fit: Fit }[]
}
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly MapSide[]
  /** The Speed the order is against: the finish line. */
  line: number
  /** The Speeds the builds light, and the ones pinned, by side: a pinned one moves its Pokémon, one hovered or lit is only read. */
  lit?: Partial<Record<Side, number>>
  pinned?: Partial<Record<Side, number>>
  /** The nature effect whose lane the Speed read is on, if it's on one. */
  row?: NatureEffect | null
  trickRoom?: boolean
}>()
const emit = defineEmits<{
  /** On a nature's lane, whose. */
  pin: [s: Side, speed: number | null, row: NatureEffect | null]
  /** The Speed under the mouse on a side, or none. */
  hover: [s: Side, speed: number | null, row: NatureEffect | null]
}>()

const axis = computed(() => {
  const all = props.sides.flatMap((x) => [...x.range, x.at])
  const lo = Math.min(...all)
  return { lo, span: Math.max(1, Math.max(...all) - lo) }
})
/** Where a Speed is along the track, from 0, its start, to 1, moving first. */
const at = (speed: number) => {
  const x = (speed - axis.value.lo) / axis.value.span
  return props.trickRoom ? 1 - x : x
}
const stretch = (lo: number, hi: number) => {
  const xs = [at(lo), at(hi)]
  return { '--at': Math.min(...xs), '--to': Math.max(...xs) }
}

const track = useTemplateRef<HTMLElement>('track')
const { width } = useElementSize(track)
/** The room at the track's ends (`--end`). */
const END = 30
const LABEL_GAP = 8
/** The room for the lanes' names before the track, where there is (`--start`); on phones each is over its lane. */
const start = computed(() => (width.value >= 620 && props.sides.some((x) => x.rows) ? 180 : 0))
const hovered = ref<Partial<Record<Side, number>>>({})
/** The Speed read on a side: hovered, else pinned, else lit by a build. */
const readOf = (s: Side) => hovered.value[s] ?? props.pinned?.[s] ?? props.lit?.[s]

type Label = { speed: number; kind: 'read' | 'zone' | 'end'; left: number; right: number }
/** A lane's numbers, in its ground, never overlapping: the Speed read, where the order starts holding, then its ends. */
function labelsOf(x: MapSide) {
  const wanted: { speed: number; kind: Label['kind'] }[] = []
  const read = readOf(x.s)
  if (read !== undefined && x.candidates.length) wanted.push({ speed: read, kind: 'read' })
  if (x.holds) wanted.push({ speed: x.from ?? x.at, kind: 'zone' })
  wanted.push({ speed: x.range[0], kind: 'end' }, { speed: x.range[1], kind: 'end' })
  const out: Label[] = []
  for (const l of wanted) {
    const w = String(l.speed).length * 8 + 6
    const left = start.value + END + (width.value - start.value - 2 * END) * at(l.speed) - w / 2
    if (out.some((o) => o.speed === l.speed || (left < o.right + LABEL_GAP && left + w + LABEL_GAP > o.left))) continue
    out.push({ ...l, left, right: left + w })
  }
  return out
}
/** The most common of its builds, whatever its nature: its lanes share a scale. */
const rowTop = (x: MapSide) => Math.max(...x.rows!.flatMap((r) => r.bars.map((b) => b.share)), 1e-9)
const lanes = computed(() =>
  props.sides.map((x) => {
    const top = Math.max(...x.bars.map((b) => b.share), 1e-9)
    return {
      x,
      live: x.candidates.length > 0,
      rows: x.rows?.map((r) => ({
        ...r,
        blocks: r.bars.map((b) => ({ ...b, tall: Math.sqrt(b.share / rowTop(x)) })),
      })),
      blocks: x.bars.map((b) => ({ ...b, tall: Math.sqrt(b.share / top) })),
      labels: labelsOf(x),
      read: x.candidates.length ? readOf(x.s) : undefined,
    }
  }),
)

/** A side's Speeds it can be at, the slowest first. */
const speedsOf = (x: MapSide, row: NatureEffect | null = null) =>
  [...new Set(x.candidates.filter((c) => !row || c.effect === row).map((c) => c.speed))].sort((p, q) => p - q)
/** The nature's lane under the pointer, if it's on one. */
const rowAt = (e: PointerEvent) =>
  ((e.target as Element).closest<HTMLElement>('.row')?.dataset.effect as NatureEffect | undefined) ?? null
/** The Speed it can be at nearest the pointer, `off` pixels from it (a Pokémon held off its middle). */
function snap(x: MapSide, e: PointerEvent, row: NatureEffect | null, off = 0) {
  const speeds = speedsOf(x, row)
  if (!track.value || !speeds.length) return null
  const r = track.value.getBoundingClientRect()
  const k = (e.clientX - off - r.left - start.value - END) / (r.width - start.value - 2 * END)
  const v = axis.value.lo + (props.trickRoom ? 1 - k : k) * axis.value.span
  return speeds.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p))
}
/** A lane held: what moves with the pointer is at its Speed at once, rather than gliding after it. */
const held = ref(false)
const hoveredRow = ref<NatureEffect | null>(null)
function unhover(s: Side) {
  const next = { ...hovered.value }
  delete next[s]
  hovered.value = next
  hoveredRow.value = null
  emit('hover', s, null, null)
}
/** How far a Pokémon's pressed before it's a drag. */
const DRAG_FROM = 4
interface Drag {
  s: Side
  row: NatureEffect | null
  start: number
  was: boolean
  moved: boolean
  x: number
  /** Nothing's taken until it's moved or let go: held by its Pokémon, or a finger, which may be scrolling the page. */
  waits: boolean
  runner: boolean
  off: number
}
let drag: Drag | null = null
function onDown(x: MapSide, e: PointerEvent) {
  if (e.button !== 0) return
  // Held by its Pokémon, it goes from where it stands, and only once it's moved; anywhere else, the Speed there is taken.
  const runner = (e.target as Element).closest('.runner')
  const box = runner?.getBoundingClientRect()
  const off = box ? e.clientX - (box.left + box.width / 2) : 0
  const row = runner ? null : rowAt(e)
  const sp = runner ? x.at : snap(x, e, row)
  if (sp === null || !x.candidates.length) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  unhover(x.s)
  held.value = true
  drag = {
    s: x.s,
    row,
    start: sp,
    was: props.pinned?.[x.s] === sp,
    moved: false,
    x: e.clientX,
    waits: !!runner || e.pointerType !== 'mouse',
    runner: !!runner,
    off,
  }
  if (!drag.was && !drag.waits) emit('pin', x.s, sp, row)
}
function onMove(x: MapSide, e: PointerEvent) {
  if (drag?.s === x.s && drag.waits && !drag.moved && Math.abs(e.clientX - drag.x) < DRAG_FROM) return
  const row = drag ? drag.row : rowAt(e)
  const sp = snap(x, e, row, drag?.off)
  if (sp === null) return
  if (drag?.s === x.s) {
    if (sp !== drag.start || drag.moved) {
      drag.moved = true
      if (props.pinned?.[x.s] !== sp) emit('pin', x.s, sp, row)
    }
  } else if (e.pointerType === 'mouse' && (hovered.value[x.s] !== sp || hoveredRow.value !== row)) {
    hovered.value = { ...hovered.value, [x.s]: sp }
    hoveredRow.value = row
    emit('hover', x.s, sp, row)
  }
}
function onUp(x: MapSide) {
  if (drag?.s === x.s && !drag.moved) {
    if (drag.was) emit('pin', x.s, null, null)
    else if (drag.waits && !drag.runner) emit('pin', x.s, drag.start, drag.row)
  }
  letGo()
}
/** The page scrolled from it instead: nothing taken. */
function letGo() {
  drag = null
  held.value = false
}
function onLeave(x: MapSide, e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  unhover(x.s)
}
/** The arrow keys step the pin along the Speeds it can be at, right always toward moving first; Home and End to its ends;
 * Escape lets it go. */
function onKey(x: MapSide, e: KeyboardEvent) {
  const speeds = speedsOf(x)
  if (!speeds.length) return
  if (props.trickRoom) speeds.reverse()
  const i = speeds.indexOf(props.pinned?.[x.s] ?? x.at)
  let to: number | null | undefined
  if (e.key === 'ArrowRight' || e.key === 'ArrowUp') to = speeds[Math.min(speeds.length - 1, i + 1)]
  else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') to = speeds[Math.max(0, i - 1)]
  else if (e.key === 'Home') to = speeds[0]
  else if (e.key === 'End') to = speeds[speeds.length - 1]
  else if (e.key === 'Escape' && props.pinned?.[x.s] !== undefined) to = null
  else return
  e.preventDefault()
  emit('pin', x.s, to ?? null, null)
}
</script>

<template>
  <div ref="track" class="map" :class="{ held }" :style="{ '--start': `${start}px` }">
    <span class="finish" :style="{ '--at': at(line) }" aria-hidden="true" />
    <div
      v-for="{ x, live, blocks, rows, labels, read } in lanes"
      :key="x.s"
      class="lane"
      :class="[x.s, { live, split: rows }]"
      :style="rows && { '--rows': rows.length }"
      :tabindex="live ? 0 : undefined"
      :role="live ? 'slider' : undefined"
      :aria-label="live ? t('reverse.map.pick', { name: x.name }) : undefined"
      :aria-valuemin="live ? x.range[0] : undefined"
      :aria-valuemax="live ? x.range[1] : undefined"
      :aria-valuenow="live ? (pinned?.[x.s] ?? x.at) : undefined"
      :aria-valuetext="
        rows
          ? `${pinned?.[x.s] ?? x.at}. ${rows.map((r) => `${t(`speed.effect.${r.effect}`)}: ${r.points}`).join('. ')}`
          : undefined
      "
      @pointerdown="onDown(x, $event)"
      @pointermove="onMove(x, $event)"
      @pointerup="onUp(x)"
      @pointerleave="onLeave(x, $event)"
      @pointercancel="letGo"
      @keydown="onKey(x, $event)"
    >
      <!-- The one worked out: a slim lane a nature effect, its name before it (on phones, over it). -->
      <template v-if="rows">
        <div v-for="r in rows" :key="r.effect" class="row" :data-effect="r.effect">
          <span class="who"
            ><EffectTag :effect="r.effect" class="effect" /><span v-if="r.names" class="names">{{
              r.names
            }}</span></span
          >
          <span v-if="r.holds" class="zone" :style="stretch(...r.holds)" />
          <span
            v-for="b in r.blocks"
            :key="b.speed"
            class="block"
            :class="[b.fit, { lit: read === b.speed && (!row || row === r.effect) }]"
            :style="{ '--at': at(b.speed), '--tall': b.tall }"
          />
          <span
            v-if="read !== undefined && read !== pinned?.[x.s] && (!row || row === r.effect)"
            class="read"
            :style="{ '--at': at(read) }"
          />
          <span class="ground" aria-hidden="true"
            ><span class="rail" :style="stretch(...r.range)" /><span
              v-if="r.holds"
              class="rail holds"
              :style="stretch(...r.holds)"
          /></span>
          <span
            class="points"
            :class="{ out: r.out, before: at(x.at) > 0.88, after: at(x.at) < 0.12 }"
            :style="{ '--at': at(x.at) }"
            aria-hidden="true"
            ><b>{{ r.points }}</b
            ><span v-if="r.tie" class="tie-note" :class="{ flip: at(x.at) < 0.35 }">{{ r.tie }}</span></span
          >
        </div>
      </template>
      <template v-else>
        <span v-if="start" class="who other">{{ x.name }}</span>
        <span v-if="x.holds" class="zone" :style="stretch(...x.holds)" />
        <span
          v-for="b in blocks"
          :key="b.speed"
          class="block"
          :class="[b.fit, { lit: read === b.speed }]"
          :style="{ '--at': at(b.speed), '--tall': b.tall }"
        />
        <span class="ground" aria-hidden="true"
          ><span class="rail" :style="stretch(...x.range)" /><span
            v-if="x.holds"
            class="rail holds"
            :style="stretch(...x.holds)"
          /><span
            v-for="l in labels"
            :key="l.kind + l.speed"
            class="num"
            :class="l.kind"
            :style="{ '--at': at(l.speed) }"
            >{{ l.speed }}</span
          ></span
        >
        <span
          v-if="read !== undefined"
          class="read"
          :class="{ pinned: pinned?.[x.s] === read }"
          :style="{ '--at': at(read) }"
        />
      </template>
      <span v-if="live" class="post" :style="{ '--at': at(x.at) }" />
      <span class="runner" :class="{ out: x.out }" :style="{ '--at': at(x.at) }" aria-hidden="true"
        ><img
          v-if="!POKEMON[x.id]?.noSprite"
          class="pixel"
          :src="spriteUrl(x.id)"
          alt=""
          width="96"
          height="96"
          draggable="false" /><PokemonIcon v-else :id="x.id"
      /></span>
      <span class="tag" :class="{ before: at(x.at) > 0.5 }" :style="{ '--at': at(x.at) }"
        ><span class="sr-only">{{ x.name }}</span
        ><b>{{ x.text }}</b
        ><span v-if="x.note" class="note">{{ x.note }}</span></span
      >
    </div>
  </div>
</template>

<style scoped>
/* The comparison's track, its measures too (`SpeedRace`). */
.map {
  --end: 30px;
  --runner: 56px;
  --crowd: 24px;
  --ground: 18px;
  --glide: 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}
.lane {
  --side: var(--accent);
  --side-text: var(--yours-text);
  position: relative;
  height: calc(var(--runner) + var(--crowd) + var(--ground));
}
/* The one worked out: its Pokémon over a slim lane a nature effect. */
.lane.split {
  --row: 36px;
  height: calc(var(--runner) + var(--rows) * var(--row));
  padding-top: var(--runner);
}
.row {
  --crowd: 16px;
  /* Its rail along the top of it, clear of the points under it. */
  --points: 16px;
  --ground: calc(var(--points) + 3px);
  position: relative;
  height: var(--row);
}
/* A hairline of the panel between two. */
.row > .zone {
  top: 1px;
}
.who {
  position: absolute;
  top: 1px;
  left: 0;
  z-index: 3;
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
}
.who > .effect,
.who.other {
  font-weight: bold;
}
.who > .effect :deep(svg) {
  vertical-align: -2px;
}
.who > .names {
  display: block;
  font-size: 0.85em;
  color: var(--muted);
}
.who.other {
  top: auto;
  bottom: calc(var(--ground) + 2px);
}
/* The points where it stands, on the lane's ground: the line's own number. */
.points {
  bottom: 0;
  z-index: 3;
  line-height: var(--points);
  white-space: nowrap;
  font-size: 0.9em;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  transform: translateX(-50%);
  transition: left var(--glide);
}
/* By an end of the track, in from it. */
.points.before {
  transform: translateX(-80%);
}
.points.after {
  transform: translateX(-20%);
}
.points > b {
  display: block;
  padding: 0 6px;
  color: #ffffff;
  background: var(--tag);
}
.points.out > b {
  font-weight: normal;
  color: var(--muted);
  background: var(--cell);
}
.tie-note {
  position: absolute;
  top: 0;
  right: calc(100% + 6px);
  color: var(--muted);
}
.tie-note.flip {
  right: auto;
  left: calc(100% + 6px);
}
/* A Speed known: nothing under it but its ground. */
.lane:not(.live) {
  --crowd: 0px;
}
.lane.b {
  --side: var(--opponent);
  --side-text: var(--theirs-text);
}
.lane.live {
  cursor: pointer;
  touch-action: pan-y;
}
.lane:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.ground {
  position: absolute;
  inset: auto 0 0;
  height: var(--ground);
  /* From where the names end. */
  background: linear-gradient(to right, transparent max(0px, var(--start) - 6px), var(--cell) 0);
}
.rail,
.zone {
  position: absolute;
  left: calc(var(--start) + var(--end) + (100% - var(--start) - 2 * var(--end)) * var(--at));
  width: calc((100% - var(--start) - 2 * var(--end)) * (var(--to) - var(--at)));
}
.rail {
  top: 0;
  height: 2px;
  background: color-mix(in srgb, var(--text) 40%, transparent);
}
.rail.holds {
  height: 3px;
  background: var(--side);
}
.zone {
  inset-block: 0 var(--ground);
  background: color-mix(in srgb, var(--side) 10%, transparent);
  pointer-events: none;
}
.block,
.runner,
.post,
.tag,
.points,
.read:not(.num),
.num,
.finish {
  position: absolute;
  left: calc(var(--start) + var(--end) + (100% - var(--start) - 2 * var(--end)) * var(--at));
}
.num {
  bottom: 0;
  /* Over the finish line, to be read. */
  z-index: 2;
  padding: 0 3px;
  font-size: 0.82em;
  line-height: calc(var(--ground) - 4px);
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  background: var(--cell);
  transform: translateX(-50%);
}
/* Named as the wash is, but a number: none of its room. */
.num.zone {
  inset-block: auto 0;
  width: auto;
  font-weight: bold;
  color: var(--side-text);
  background: var(--cell);
}
.num.read {
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
/* Chequered, through both lanes, behind the runners. */
.finish {
  inset-block: 0;
  z-index: 1;
  width: 8px;
  margin-left: -4px;
  background: conic-gradient(#141414 25%, #ffffff 0 50%, #141414 0 75%, #ffffff 0) 0 0 / 8px 8px;
  opacity: 0.55;
  transition: left var(--glide);
}
.block {
  bottom: var(--ground);
  width: 6px;
  height: calc(3px + var(--tall) * (var(--crowd) - 3px));
  margin-left: -3px;
  background: color-mix(in srgb, var(--text) 26%, var(--panel));
  transition: background-color 0.15s;
}
.block.fits {
  background: color-mix(in srgb, var(--side) 60%, var(--panel));
}
.block.tie {
  background: var(--panel);
  box-shadow: inset 0 0 0 1px var(--text);
}
.block.lit {
  background: var(--text);
}
.post {
  bottom: var(--ground);
  z-index: 2;
  width: 2px;
  height: var(--crowd);
  margin-left: -1px;
  background: var(--side);
  transition: left var(--glide);
}
.split > .post {
  bottom: 0;
  height: calc(var(--rows) * var(--row));
}
.split > .runner,
.split > .tag {
  bottom: calc(var(--rows) * var(--row));
}
.read:not(.num) {
  inset-block: 0 var(--ground);
  z-index: 1;
  width: 1px;
  background: var(--text);
  pointer-events: none;
}
.read.pinned:not(.num) {
  width: 2px;
  margin-left: -1px;
}
.runner {
  bottom: calc(var(--ground) + var(--crowd));
  z-index: 2;
  display: grid;
  place-items: end center;
  width: var(--runner);
  height: var(--runner);
  margin-left: calc(var(--runner) / -2);
  pointer-events: none;
  transition: left var(--glide);
}
/* A handle where there's a Speed to pick. */
.live > .runner {
  cursor: grab;
  touch-action: pan-y;
  -webkit-touch-callout: none;
  pointer-events: auto;
}
.held > .live,
.held > .live > .runner {
  cursor: grabbing;
}
/* The sprites look left: turned to run right. */
.runner img {
  pointer-events: none;
  width: calc(var(--runner) * 1.15);
  max-width: none;
  height: auto;
  margin-bottom: -5px;
  transform: scaleX(-1);
}
.runner.out img {
  filter: grayscale(1) contrast(0.6) brightness(1.3);
}
/* What's said of it beside it, on the side with room. */
.tag {
  bottom: calc(var(--ground) + var(--crowd));
  z-index: 3;
  display: flex;
  flex-direction: column;
  justify-content: center;
  height: var(--runner);
  margin-left: calc(var(--runner) / 2 + 6px);
  line-height: 1.25;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  pointer-events: none;
  transition: left var(--glide);
}
.tag.before {
  align-items: flex-end;
  margin-left: calc(var(--runner) / -2 - 6px);
  transform: translateX(-100%);
}
.tag b {
  font-size: 1.15em;
  color: var(--side-text);
}
.note {
  font-size: 0.875em;
  color: var(--muted);
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
.held :is(.runner, .post, .tag, .points, .finish) {
  transition: none;
}
@media (max-width: 720px) {
  .map {
    --ground: 22px;
  }
  /* Their names over their lanes, over the lines too. */
  .lane.split {
    --row: 53px;
  }
  .row {
    --points: 18px;
  }
  .row > .who {
    padding-right: 6px;
    font-size: 0.92em;
    background: var(--panel);
  }
  .who > .names {
    display: inline;
    margin-left: 6px;
  }
  .row > .zone,
  .row > .read:not(.num) {
    top: 17px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .runner,
  .post,
  .tag,
  .points,
  .finish,
  .block {
    transition: none;
  }
}
</style>
