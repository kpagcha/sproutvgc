<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { useElementSize } from '@vueuse/core'
import type { PokemonId } from '@/data/dex'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { t } from '@/i18n'
import type { Fit } from '@/lib/speedReverse'
import type { NatureEffect } from '@/lib/stats'
import PokemonIcon from '@/components/PokemonIcon'

// The speed solver's two on one Speed axis, drawn as the comparison's race (`SpeedRace`): a lane each, whoever's further
// right moving first (under Trick Room it runs the other way), what each could reach a rail along its ground, its numbers
// in it. One with something worked out stands at the Speed it needs, over the Speeds players run it at (a block each, as
// tall as they're common by the square root of their share, in its color where the order holds), the stretch where it holds
// washed; the other at its own Speed, or its most common, a finish line through both there. One with a Speed selected on its
// lane stands at it. A click, a finger
// dragged or the arrow keys pin a Speed on a lane worked out, the nearest it can be at; with a mouse, hovering reads it.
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
}
type Side = 'a' | 'b'
const props = defineProps<{
  sides: readonly MapSide[]
  /** The Speed the order is against: the finish line. */
  line: number
  /** The Speeds the builds light, and the ones pinned, by side: a pinned one moves its Pokémon, one hovered or lit is only read. */
  lit?: Partial<Record<Side, number>>
  pinned?: Partial<Record<Side, number>>
  /** A nature effect of a side brought out: where it does it, and what it can reach at all. */
  nature?: { s: Side; effect: NatureEffect } | null
  trickRoom?: boolean
}>()
const emit = defineEmits<{
  pin: [s: Side, speed: number | null]
  /** The Speed under the mouse on a side, or none. */
  hover: [s: Side, speed: number | null]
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
    const left = END + (width.value - 2 * END) * at(l.speed) - w / 2
    if (out.some((o) => o.speed === l.speed || (left < o.right + LABEL_GAP && left + w + LABEL_GAP > o.left))) continue
    out.push({ ...l, left, right: left + w })
  }
  return out
}
/** What a nature effect brings out on its lane: where it does it, and what it can reach at all. */
function natureOf(x: MapSide) {
  const n = props.nature
  if (n?.s !== x.s) return null
  const of = x.candidates.filter((c) => c.effect === n.effect)
  if (!of.length) return null
  const ends = (cs: MapCandidate[]) =>
    cs.length ? stretch(Math.min(...cs.map((c) => c.speed)) - 0.5, Math.max(...cs.map((c) => c.speed)) + 0.5) : null
  return { reach: ends(of)!, wins: ends(of.filter((c) => c.fit === 'fits')) }
}
const lanes = computed(() =>
  props.sides.map((x) => {
    const top = Math.max(...x.bars.map((b) => b.share), 1e-9)
    return {
      x,
      live: x.candidates.length > 0,
      blocks: x.bars.map((b) => ({ ...b, tall: Math.sqrt(b.share / top) })),
      labels: labelsOf(x),
      nature: natureOf(x),
      read: x.candidates.length ? readOf(x.s) : undefined,
    }
  }),
)

/** A side's Speeds it can be at, the slowest first. */
const speedsOf = (x: MapSide) => [...new Set(x.candidates.map((c) => c.speed))].sort((p, q) => p - q)
/** The Speed it can be at nearest the pointer, `off` pixels from it (a Pokémon held off its middle). */
function snap(x: MapSide, e: PointerEvent, off = 0) {
  const speeds = speedsOf(x)
  if (!track.value || !speeds.length) return null
  const r = track.value.getBoundingClientRect()
  const k = (e.clientX - off - r.left - END) / (r.width - 2 * END)
  const v = axis.value.lo + (props.trickRoom ? 1 - k : k) * axis.value.span
  return speeds.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p))
}
/** A lane held: what moves with the pointer is at its Speed at once, rather than gliding after it. */
const held = ref(false)
function unhover(s: Side) {
  const next = { ...hovered.value }
  delete next[s]
  hovered.value = next
  emit('hover', s, null)
}
/** How far a Pokémon's pressed before it's a drag. */
const DRAG_FROM = 4
let drag: { s: Side; start: number; was: boolean; moved: boolean; x: number; runner: boolean; off: number } | null =
  null
function onDown(x: MapSide, e: PointerEvent) {
  if (e.button !== 0) return
  // Held by its Pokémon, it goes from where it stands, and only once it's moved; anywhere else, the Speed there is taken.
  const runner = (e.target as Element).closest('.runner')
  const box = runner?.getBoundingClientRect()
  const off = box ? e.clientX - (box.left + box.width / 2) : 0
  const sp = runner ? x.at : snap(x, e)
  if (sp === null || !x.candidates.length) return
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  unhover(x.s)
  held.value = true
  drag = { s: x.s, start: sp, was: props.pinned?.[x.s] === sp, moved: false, x: e.clientX, runner: !!runner, off }
  if (!drag.was && !runner) emit('pin', x.s, sp)
}
function onMove(x: MapSide, e: PointerEvent) {
  if (drag?.s === x.s && drag.runner && !drag.moved && Math.abs(e.clientX - drag.x) < DRAG_FROM) return
  const sp = snap(x, e, drag?.off)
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
  emit('pin', x.s, to ?? null)
}
</script>

<template>
  <div ref="track" class="map" :class="{ held }">
    <span class="finish" :style="{ '--at': at(line) }" aria-hidden="true" />
    <div
      v-for="{ x, live, blocks, labels, nature: nat, read } in lanes"
      :key="x.s"
      class="lane"
      :class="[x.s, { live }]"
      :tabindex="live ? 0 : undefined"
      :role="live ? 'slider' : undefined"
      :aria-label="live ? t('reverse.map.pick', { name: x.name }) : undefined"
      :aria-valuemin="live ? x.range[0] : undefined"
      :aria-valuemax="live ? x.range[1] : undefined"
      :aria-valuenow="live ? (pinned?.[x.s] ?? x.at) : undefined"
      @pointerdown="onDown(x, $event)"
      @pointermove="onMove(x, $event)"
      @pointerup="onUp(x)"
      @pointerleave="onLeave(x, $event)"
      @pointercancel="onUp(x)"
      @keydown="onKey(x, $event)"
    >
      <span v-if="x.holds" class="zone" :class="{ dim: nat }" :style="stretch(...x.holds)" />
      <span v-if="nat?.wins" class="zone strong" :style="nat.wins" />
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
        /><span v-if="nat" class="rail reach" :style="nat.reach" /><span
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
  background: var(--cell);
}
.rail,
.zone {
  position: absolute;
  left: calc(var(--end) + (100% - 2 * var(--end)) * var(--at));
  width: calc((100% - 2 * var(--end)) * (var(--to) - var(--at)));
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
.rail.reach {
  top: -3px;
  height: 7px;
  background: none;
  border: 1px solid var(--text);
}
.zone {
  inset-block: 0 var(--ground);
  background: color-mix(in srgb, var(--side) 10%, transparent);
  pointer-events: none;
}
.zone.dim {
  opacity: 0.4;
}
.zone.strong {
  background: color-mix(in srgb, var(--side) 20%, transparent);
}
.block,
.runner,
.post,
.tag,
.read:not(.num),
.num,
.finish {
  position: absolute;
  left: calc(var(--end) + (100% - 2 * var(--end)) * var(--at));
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
.held :is(.runner, .post, .tag, .finish) {
  transition: none;
}
@media (max-width: 720px) {
  .map {
    --ground: 22px;
  }
}
@media (prefers-reduced-motion: reduce) {
  .runner,
  .post,
  .tag,
  .finish,
  .block {
    transition: none;
  }
}
</style>
