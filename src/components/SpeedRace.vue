<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { useElementSize } from '@vueuse/core'
import { Info } from '@lucide/vue'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { buildSpeed } from '@/lib/speedBuild'
import { baseBuild, odds, type Odds, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS } from '@/lib/speedReverse'
import { NATURE_EFFECTS } from '@/lib/speed'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import type { VersusMon } from '@/components/SpeedDuel.vue'

// The speed comparison's conclusion for a pair, as a race, and its one chart: who moves first in words, then the two on a
// track, a lane each, each standing at its Speed, whoever's further right moving first (under Trick Room the track runs the
// other way). The track is every Speed either could have, so nothing rescales as one's set; a lane's rail along its ground
// is what its own could, its numbers in the ground. Each can stand over a crowd of the Speeds players run it at, a block each,
// taller the more common: at every set at its most common, the blocks in the color of whoever moves first there; at one
// build, only where asked for (`common`), at its own, on a post, the blocks gray, as they aren't counted. A finish line runs through both
// lanes at your Pokémon's Speed (the opponent's, when it alone is at one build), and your lane is washed where yours moves
// first (in most of their matchups), its first Speed said. The one behind that moves after is gray.
// Either can be dragged along its lane, setting its points (its points' bar is the same by keyboard); one at every set is then
// at one build, from its most common. A Speed is read under the mouse, one players run where they show. Selected, by a tap or the arrow keys,
// it's pinned, to be read, again let go, but at one build with its crowd showing: it goes to the build most run there; when read: the wash is then against
// the opponent's Speed read.
type RaceMon = VersusMon & { range?: readonly [number, number] | null }
type Side = 'a' | 'b'
const props = defineProps<{
  a: RaceMon
  b: RaceMon
  /** Who moves first (in most of their matchups), none at a tie; in words; and the shares, either at its sets. */
  first: Side | null
  text: string
  shares: Odds | null
  trickRoom: boolean
  /** The Speed read on each lane (hovered, pinned or lit), and the ones pinned. */
  read: Partial<Record<Side, number>>
  pinned: Partial<Record<Side, number>>
  /** At one build too, the Speeds players run, to pick from. */
  common: boolean
}>()
const emit = defineEmits<{
  /** Dragged, or a build selected: its nature's effect and points from then on. */
  build: [side: Side, build: { effect: NatureEffect; points: number }]
  hover: [side: Side, speed: number | null]
  pin: [side: Side, speed: number | null]
}>()

/** The Speeds players run a side at, when they show: at every set, or at one build where asked for (`common`). */
const crowdOf = (k: Side) => (props[k].sets || props.common ? (props[k].common ?? []) : [])
/** At one build with its crowd showing: a block selected is its build from then on. */
const picks = (k: Side) => !props[k].sets && crowdOf(k).length > 0
/** Every Speed one could have at its modifiers, the slowest first. */
const speedsOf = (m: RaceMon) =>
  [
    ...new Set(
      NATURE_EFFECTS.flatMap((effect) =>
        Array.from({ length: MAX_POINTS + 1 }, (_, points) => buildSpeed(m.id, { ...m.build, effect, points })),
      ),
    ),
  ].sort((x, y) => x - y)
const speeds = computed(() => ({ a: speedsOf(props.a), b: speedsOf(props.b) }))
const axis = computed(() => {
  const all = [...speeds.value.a, ...speeds.value.b]
  const lo = Math.min(...all)
  return { lo, span: Math.max(1, Math.max(...all) - lo) }
})
/** Where a Speed is along the track, from 0, its start, to 1, moving first. */
const at = (speed: number) => {
  const x = (speed - axis.value.lo) / axis.value.span
  return props.trickRoom ? 1 - x : x
}
/** A stretch of Speeds, from its start along the track. */
const stretch = (vs: readonly number[]) => {
  const xs = [at(vs[0]!), at(vs[vs.length - 1]!)]
  return { '--at': Math.min(...xs), '--to': Math.max(...xs) }
}
const one = (speed: number): SpreadPoint[] => [{ speed, share: 1, builds: [] }]
/** Who a Speed on a lane has moving first, against the other as it is (or at the Speed read on it). */
function winsAt(k: Side, speed: number, against?: number): Side | 'tie' {
  const other: Side = k === 'a' ? 'b' : 'a'
  const r = odds(one(speed), against === undefined ? props[other].spread : one(against), props.trickRoom)
  return r.first > 0.5 ? k : r.after > 0.5 ? other : 'tie'
}
/** The Speeds yours moves first at: against the opponent as it is, or at the Speed read on it. */
const zone = computed(() => {
  const ok = speeds.value.a.filter((v) => winsAt('a', v, props.read.b) === 'a')
  if (!ok.length) return null
  const [lo, hi] = [ok[0]!, ok[ok.length - 1]!]
  return { style: stretch([lo, hi]), speed: props.trickRoom ? hi : lo, text: props.trickRoom ? `≤ ${hi}` : `≥ ${lo}` }
})

const says = useTemplateRef<HTMLElement>('says')
/** The sentence focused: where the focus goes when what had it does. */
defineExpose({ focus: () => says.value?.focus({ preventScroll: true }) })
const track = useTemplateRef<HTMLElement>('track')
const { width } = useElementSize(track)
/** The room at the track's ends, half a runner's (`--end`). */
const END = 30
// A lane's numbers, in its ground, never overlapping: the Speed read, where yours starts moving first, its most common
// ones, then its ends, each left out where it wouldn't clear those before it.
const MARKS = 3
const MARK_MIN = 0.05
const LABEL_GAP = 8
type Label = { speed: number; kind: 'read' | 'zone' | 'mark' | 'end'; text: string }
function labelsOf(k: Side) {
  const m = props[k]
  const wanted: Label[] = []
  const add = (speed: number, kind: Label['kind'], text = String(speed)) => wanted.push({ speed, kind, text })
  if (props.read[k] !== undefined) add(props.read[k]!, 'read')
  if (k === 'a' && zone.value) add(zone.value.speed, 'zone', zone.value.text)
  if (crowdOf(k).length)
    for (const p of [...crowdOf(k)]
      .filter((p) => p.share >= MARK_MIN)
      .sort((x, y) => y.share - x.share)
      .slice(0, MARKS))
      add(p.speed, m.sets ? 'mark' : 'end')
  add(speeds.value[k][0]!, 'end')
  add(speeds.value[k][speeds.value[k].length - 1]!, 'end')
  const out: (Label & { left: number; right: number })[] = []
  for (const l of wanted) {
    const w = l.text.length * 8 + 6
    const left = END + (width.value - 2 * END) * at(l.speed) - w / 2
    if (out.some((o) => o.speed === l.speed || (left < o.right + LABEL_GAP && left + w + LABEL_GAP > o.left))) continue
    out.push({ ...l, left, right: left + w })
  }
  return out
}
const lanes = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const m = props[k]
    const common = crowdOf(k)
    const most = Math.max(...common.map((p) => p.share))
    const crowd = common.map((p) => ({
      speed: p.speed,
      at: at(p.speed),
      tall: Math.sqrt(p.share / most),
      wins: m.sets ? winsAt(k, p.speed) : ('uncounted' as const),
    }))
    const r = m.range
    return {
      k,
      m,
      at: at(m.speed),
      crowd,
      rail: stretch(speeds.value[k]),
      ends: [speeds.value[k][0]!, speeds.value[k][speeds.value[k].length - 1]!] as const,
      labels: labelsOf(k),
      picks: picks(k),
      speed: !r || r[0] === r[1] ? String(m.speed) : `${r[0]}–${r[1]}`,
    }
  }),
)
/** The one that moves after, gray: not one standing ahead at its most common Speed, whatever the rest of its crowd does. */
const behind = computed(() => {
  const [a, b] = lanes.value
  if (props.first === 'a' && b!.at < a!.at) return 'b'
  if (props.first === 'b' && a!.at < b!.at) return 'a'
  return null
})
const line = computed(() => at(props.a.sets && !props.b.sets ? props.b.speed : props.a.speed))

/** The Speeds a lane is read or selected at: those of its crowd, the slowest first; with none showing, every one it could have. */
const run = computed(() => {
  const of = (k: Side) => {
    const vs = crowdOf(k)
      .map((p) => p.speed)
      .sort((x, y) => x - y)
    return vs.length ? vs : speeds.value[k]
  }
  return { a: of('a'), b: of('b') }
})

// What's set glides to its new place; another Pokémon, or one going to every set (its data in, on a reload), is there at once.
const still = ref(false)
watch(
  () => [props.a.id, props.a.sets, props.b.id, props.b.sets, props.trickRoom].join(),
  async () => {
    still.value = true
    await nextTick()
    requestAnimationFrame(() => requestAnimationFrame(() => (still.value = false)))
  },
  { flush: 'sync' },
)

/** The Speed under the pointer along the track. */
function under(e: PointerEvent | MouseEvent) {
  const box = track.value!.getBoundingClientRect()
  const x = (e.clientX - box.left - END) / (box.width - 2 * END)
  return axis.value.lo + (props.trickRoom ? 1 - x : x) * axis.value.span
}
const nearest = (vs: readonly number[], v: number) => vs.reduce((p, q) => (Math.abs(q - v) < Math.abs(p - v) ? q : p))

// Dragged along its lane, a Pokémon takes the points whose Speed is nearest, at its nature and modifiers; at every set, at
// its most common build's nature, at one build from then on. Only once the pointer has moved a little: a press alone reads.
const DRAG_FROM = 6
const held = ref<Side | null>(null)
let press: { k: Side; x: number } | null = null
/** The last press was a drag: the click it ends in isn't a tap. */
let dragged = false
function drag(k: Side, e: PointerEvent) {
  const m = props[k]
  const base = baseBuild(m)
  const speed = under(e)
  const off = (points: number) => Math.abs(buildSpeed(m.id, { ...base, points }) - speed)
  const points = POINTS.reduce((best, p) => (off(p) < off(best) ? p : best))
  if (m.sets || points !== m.build.points) emit('build', k, { effect: base.effect, points })
}
function down(k: Side, e: PointerEvent) {
  dragged = false
  if (e.button) return
  press = { k, x: e.clientX }
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
function move(k: Side, e: PointerEvent) {
  if (press?.k !== k) return
  if (!held.value) {
    if (Math.abs(e.clientX - press.x) < DRAG_FROM) return
    held.value = k
    dragged = true
    emit('hover', k, null)
  }
  drag(k, e)
}
function up() {
  press = null
  held.value = null
}

// A Speed on a lane: read under the mouse; selected by a tap, or stepped along by the arrow keys.
/** How far from a finger the most common Speed is still what it meant, in pixels: the blocks are thin. */
const FINGER = 12
let finger = false
const touched = (e: PointerEvent) => void (finger = e.pointerType !== 'mouse')
const onRunner = (e: Event) => !!(e.target as Element).closest('.runner')
function pointed(k: Side, e: PointerEvent | MouseEvent) {
  const near = nearest(run.value[k], under(e))
  if (!finger) return near
  const px = (width.value - 2 * END) / axis.value.span
  const close = crowdOf(k).filter((p) => Math.abs(p.speed - under(e)) * px <= FINGER)
  return close.length ? close.reduce((x, y) => (y.share > x.share ? y : x)).speed : near
}
function over(k: Side, e: PointerEvent) {
  if (held.value || e.pointerType !== 'mouse') return
  // Over a Pokémon at one build, a tap does nothing: nothing to read either.
  emit('hover', k, onRunner(e) && !props[k].sets ? null : nearest(run.value[k], under(e)))
}
/** A build of its crowd picked, the most run at that Speed; else the Speed read, pinned, or let go again. */
function select(k: Side, speed: number) {
  const m = props[k]
  if (!picks(k)) return emit('pin', k, props.pinned[k] === speed ? null : speed)
  const { effect, points } = crowdOf(k)
    .find((p) => p.speed === speed)!
    .builds.reduce((x, y) => (y.share > x.share ? y : x))
  if (effect !== m.build.effect || points !== m.build.points) emit('build', k, { effect, points })
}
function tap(k: Side, e: MouseEvent) {
  if (dragged) return void (dragged = false)
  if (onRunner(e) && !props[k].sets) return
  select(k, onRunner(e) ? props[k].speed : pointed(k, e))
}
function key(k: Side, e: KeyboardEvent) {
  const vs = run.value[k]
  // Right is always toward moving first.
  const ahead = props.trickRoom ? -1 : 1
  const step = { ArrowRight: ahead, ArrowUp: ahead, ArrowLeft: -ahead, ArrowDown: -ahead }[e.key]
  if (e.key === 'Escape' && props.pinned[k] !== undefined) emit('pin', k, null)
  else if (step) {
    const now = props.pinned[k] ?? props[k].speed
    const to = step > 0 ? vs.find((v) => v > now) : [...vs].reverse().find((v) => v < now)
    if (to !== undefined) select(k, to)
  } else return
  e.preventDefault()
}
</script>

<template>
  <div class="race">
    <p ref="says" class="says" role="status" tabindex="-1">
      <span class="caption"
        >{{ t('compare.part.first')
        }}<span v-tip="t('compare.race.how')" class="info" tabindex="0" role="img" :aria-label="t('compare.race.how')"
          ><Info :size="13" aria-hidden="true" /></span
        ><span v-if="trickRoom" class="tr-tag">{{ t('speed.mod.trickroom') }}</span></span
      >
      <strong>{{ text }}</strong>
    </p>
    <div ref="track" class="track" :class="{ held, still }">
      <span class="finish" :style="{ '--at': line }" aria-hidden="true" />
      <div
        v-for="l in lanes"
        :key="l.k"
        class="lane"
        :class="[l.k, { crowded: l.crowd.length }]"
        tabindex="0"
        role="slider"
        :aria-label="t(l.picks ? 'compare.race.pick' : 'compare.lanes.pick', { name: l.m.name })"
        :aria-valuemin="l.ends[0]"
        :aria-valuemax="l.ends[1]"
        :aria-valuenow="pinned[l.k] ?? l.m.speed"
        @pointerdown="touched"
        @pointermove="over(l.k, $event)"
        @pointerleave="emit('hover', l.k, null)"
        @click="tap(l.k, $event)"
        @keydown="key(l.k, $event)"
      >
        <span v-if="l.k === 'a' && zone" class="zone" :style="zone.style" aria-hidden="true" />
        <span
          v-for="c in l.crowd"
          :key="c.speed"
          class="block"
          :class="[`by-${c.wins}`, { lit: read[l.k] === c.speed }]"
          :style="{ '--at': c.at, '--tall': c.tall }"
          aria-hidden="true"
        />
        <span class="ground" aria-hidden="true"
          ><span class="rail" :style="l.rail" /><span
            v-if="l.k === 'a' && zone"
            class="rail wins"
            :style="zone.style"
          /><span
            v-for="n in l.labels"
            :key="n.kind + n.speed"
            class="num"
            :class="n.kind"
            :style="{ '--at': at(n.speed) }"
            >{{ n.text }}</span
          ></span
        >
        <span
          v-if="read[l.k] !== undefined"
          class="read"
          :class="{ pinned: pinned[l.k] === read[l.k] }"
          :style="{ '--at': at(read[l.k]!) }"
          aria-hidden="true"
        />
        <!-- At one build, over its crowd: a post down to its Speed. -->
        <span v-if="!l.m.sets && l.crowd.length" class="post" :style="{ '--at': l.at }" aria-hidden="true" />
        <!-- Keyed by its Pokémon, so a new one's at its place at once. -->
        <span
          :key="l.m.id"
          class="runner"
          :class="{ after: behind === l.k }"
          :style="{ '--at': l.at }"
          aria-hidden="true"
          @pointerdown="down(l.k, $event)"
          @pointermove="move(l.k, $event)"
          @pointerup="up"
          @pointercancel="up"
          ><img
            v-if="!POKEMON[l.m.id]?.noSprite"
            class="pixel"
            :src="spriteUrl(l.m.id)"
            alt=""
            width="96"
            height="96"
            draggable="false" /><PokemonIcon v-else :id="l.m.id"
        /></span>
        <span :key="`${l.m.id} tag`" class="tag" :class="{ before: l.at > 0.5 }" :style="{ '--at': l.at }">
          <span class="sr-only">{{ l.m.name }}</span>
          <b>{{ l.speed }}</b>
          <span class="of">
            <template v-if="l.m.sets">{{ t('compare.setsRange', { speed: l.m.speed }) }}</template>
            <template v-else
              ><EffectTag :effect="l.m.build.effect" /> {{ t('speed.points', { n: l.m.build.points }) }}</template
            >
          </span>
        </span>
      </div>
    </div>
    <div class="foot">
      <span>{{ shares?.tie ? t('compare.shareTie', { pct: percent(shares.tie) }) : '' }}</span>
      <!-- What the page puts there: the way back from a drag. -->
      <span class="extra"><slot /></span>
      <span class="ahead" aria-hidden="true">{{ t('compare.map.first') }} →</span>
    </div>
  </div>
</template>

<style scoped>
.race {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.says {
  outline: none;
  margin: 0;
  text-align: center;
}
.says strong {
  display: block;
  font-size: 1.4em;
  line-height: 1.2;
  text-wrap: balance;
}
.caption {
  display: block;
  margin-bottom: 2px;
  color: var(--muted);
  font-size: 0.81em;
  font-weight: bold;
  line-height: 1.3;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.info {
  display: inline-flex;
  margin-left: 6px;
  vertical-align: -2px;
  cursor: help;
}
.info:hover,
.info:focus-visible {
  color: var(--text);
}
.tr-tag {
  margin-left: 8px;
  padding: 1px 6px;
  letter-spacing: 0;
  text-transform: none;
  color: var(--panel);
  background: var(--text);
}
/* The track: a lane each, its ground a strip under it, half a runner's room at its ends. */
.track {
  --end: 30px;
  --runner: 56px;
  --crowd: 18px;
  --ground: 18px;
  --glide: 0.35s cubic-bezier(0.22, 1, 0.36, 1);
  position: relative;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
}
/* As tall with a crowd or without, so going from one build to every set moves nothing. */
.lane {
  position: relative;
  height: calc(var(--runner) + var(--crowd) + var(--ground));
}
/* Its ground, its numbers in it: a rail along its top, what it could reach. */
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
.rail.wins {
  height: 3px;
  background: var(--accent);
}
/* Where yours moves first, washed up its lane. */
.zone {
  inset-block: 0 var(--ground);
  background: color-mix(in srgb, var(--accent) 10%, transparent);
  pointer-events: none;
}
.num {
  position: absolute;
  bottom: 0;
  left: calc(var(--end) + (100% - 2 * var(--end)) * var(--at));
  /* Over the finish line, to be read. */
  z-index: 2;
  padding: 0 3px;
  background: var(--cell);
  font-size: 0.82em;
  line-height: calc(var(--ground) - 4px);
  color: var(--muted);
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
  transform: translateX(-50%);
}
.num.mark {
  color: var(--text);
}
.num.zone {
  inset-block: auto 0;
  width: auto;
  font-weight: bold;
  color: var(--yours-text);
  background: var(--cell);
}
.num.read {
  font-weight: bold;
  color: var(--panel);
  background: var(--text);
}
/* A lane's Speeds can be selected. */
.lane {
  cursor: pointer;
  touch-action: pan-y;
}
.lane:focus-visible {
  outline: 3px solid var(--focus);
  outline-offset: -3px;
}
.block,
.runner,
.post,
.tag,
.read:not(.num),
.finish {
  position: absolute;
  left: calc(var(--end) + (100% - 2 * var(--end)) * var(--at));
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
/* Its crowd, a block a Speed, in the color of whoever moves first at it, as the map's bars. */
.block {
  --by: var(--accent);
  bottom: var(--ground);
  width: 6px;
  height: calc(3px + var(--tall) * (var(--crowd) - 3px));
  margin-left: -3px;
  background: color-mix(in srgb, var(--by) 60%, var(--panel));
  transition:
    left var(--glide),
    background-color 0.15s;
}
.block.by-b {
  --by: var(--opponent);
}
/* At one build they aren't counted: gray, to see what's common and to pick. */
.block.by-uncounted {
  background: color-mix(in srgb, var(--text) 34%, var(--panel));
}
.post {
  bottom: var(--ground);
  z-index: 2;
  width: 2px;
  height: var(--crowd);
  margin-left: -1px;
  background: var(--accent);
  transition: left var(--glide);
}
.lane.b .post {
  background: var(--opponent);
}
.block.by-tie {
  background: var(--panel);
  box-shadow: inset 0 0 0 1px var(--text);
}
/* The Speed read on it: a line up its lane, thicker once pinned. */
.block.lit {
  background: var(--text);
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
/* A runner on its lane's ground, or over its crowd: on its tallest block at every set, its most common Speed. */
.runner {
  display: grid;
  place-items: end center;
  bottom: var(--ground);
  z-index: 2;
  width: var(--runner);
  height: var(--runner);
  margin-left: calc(var(--runner) / -2);
  transition: left var(--glide);
}
.crowded .runner,
.crowded .tag {
  bottom: calc(var(--ground) + var(--crowd));
}
/* Sideways is its own; up and down still scroll the page. */
.runner {
  cursor: grab;
  touch-action: pan-y;
  -webkit-touch-callout: none;
}
.runner img {
  pointer-events: none;
}
.held .runner {
  cursor: grabbing;
}
/* Dragged, everything's at the pointer's Speed at once; nor does what's new glide in. */
:is(.held, .still) :is(.runner, .post, .tag, .finish, .block) {
  transition: none;
}
/* The sprites look left: turned to run right. */
.runner img {
  width: calc(var(--runner) * 1.15);
  max-width: none;
  height: auto;
  margin-bottom: -5px;
  transform: scaleX(-1);
}
.runner.after img {
  filter: grayscale(1) contrast(0.6) brightness(1.3);
}
/* Its Speed and its build beside it, on the side with room. */
.tag {
  bottom: var(--ground);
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
.tag > :not(.sr-only) {
  padding-inline: 3px;
  background: color-mix(in srgb, var(--panel) 85%, transparent);
}
.tag b {
  font-size: 1.15em;
  color: var(--yours-text);
}
.b .tag b {
  color: var(--theirs-text);
}
.lane.a .tag > * {
  background: none;
}
.of {
  color: var(--muted);
  font-size: 0.875em;
}
/* As tall with a way back or without. */
.foot {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 8px;
  min-height: 30px;
  margin: 0;
  color: var(--muted);
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
.extra {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 6px;
}
.ahead {
  text-align: right;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 720px) {
  .track {
    --ground: 22px;
  }
  /* The way back on a row of its own, there only with one. */
  .foot {
    grid-template-columns: auto auto;
    justify-content: space-between;
    gap: 0 8px;
    min-height: 0;
  }
  .ahead {
    grid-column: 2;
  }
  .extra {
    grid-area: 2 / 1 / auto / span 2;
    justify-self: center;
  }
  .extra:not(:empty) {
    margin-top: 8px;
  }
  .says strong {
    font-size: 1.15em;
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
