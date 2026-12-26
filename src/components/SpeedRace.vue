<script setup lang="ts">
import { computed, ref, useTemplateRef } from 'vue'
import { POKEMON, spriteUrl } from '@/data/pokemon'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { buildSpeed } from '@/lib/speedBuild'
import { odds, type Odds } from '@/lib/speedLineup'
import { POINTS } from '@/lib/speedReverse'
import { MAX_POINTS, type NatureEffect } from '@/lib/stats'
import EffectTag from '@/components/EffectTag'
import PokemonIcon from '@/components/PokemonIcon'
import type { VersusMon } from '@/components/SpeedDuel.vue'

// The speed comparison's conclusion for a pair, as a race: who moves first in words, then the two on a track, a lane each,
// each standing at its Speed, on the Speed map's axis (every Speed either could have, so nothing rescales as one's set).
// Whoever's further right moves first: under Trick Room the track runs the other way. One at every set stands at its most
// common Speed over a crowd of all of them, a block each, taller the more common, in the color of whoever moves first
// there. A finish line runs through both lanes at your Pokémon's Speed (the opponent's, when it alone is at one build).
// The one behind that moves after is gray. They dash in when a pair is picked; one at one build can be dragged along its lane,
// setting its points (its points' bar is the same by keyboard).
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
}>()
const emit = defineEmits<{ points: [side: Side, points: number] }>()

const reach = (m: RaceMon, effect: NatureEffect, points: number) => buildSpeed(m.id, { ...m.build, effect, points })
const axis = computed(() => {
  const ms = [props.a, props.b]
  const lo = Math.min(...ms.map((m) => reach(m, 'down', 0)))
  const hi = Math.max(...ms.map((m) => reach(m, 'up', MAX_POINTS)))
  return { lo, span: Math.max(1, hi - lo) }
})
/** Where a Speed is along the track, from 0, its start, to 1, moving first. */
const at = (speed: number) => {
  const x = (speed - axis.value.lo) / axis.value.span
  return props.trickRoom ? 1 - x : x
}
const lanes = computed(() =>
  (['a', 'b'] as const).map((k) => {
    const m = props[k]
    const o = props[k === 'a' ? 'b' : 'a']
    const most = Math.max(...m.spread.map((p) => p.share))
    const crowd = m.sets
      ? m.spread.map((p) => {
          const r = odds([{ speed: p.speed, share: 1, builds: [] }], o.spread, props.trickRoom)
          const own = r.first > 0.5 ? k : r.after > 0.5 ? (k === 'a' ? 'b' : 'a') : 'tie'
          return { speed: p.speed, at: at(p.speed), tall: Math.sqrt(p.share / most), wins: own }
        })
      : []
    const r = m.range
    return { k, m, at: at(m.speed), crowd, speed: !r || r[0] === r[1] ? String(m.speed) : `${r[0]}–${r[1]}` }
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

// Dragged along its lane, one at one build takes the points whose Speed is nearest, at its nature and modifiers.
const track = useTemplateRef<HTMLElement>('track')
const held = ref<Side | null>(null)
/** The room at the track's ends, half a runner's (`--end`). */
const END = 30
function drag(k: Side, e: PointerEvent) {
  const box = track.value?.getBoundingClientRect()
  if (!box) return
  const x = (e.clientX - box.left - END) / (box.width - 2 * END)
  const speed = axis.value.lo + (props.trickRoom ? 1 - x : x) * axis.value.span
  const m = props[k]
  const off = (p: number) => Math.abs(reach(m, m.build.effect, p) - speed)
  const points = POINTS.reduce((best, p) => (off(p) < off(best) ? p : best))
  if (points !== m.build.points) emit('points', k, points)
}
function down(k: Side, e: PointerEvent) {
  if (props[k].sets || e.button) return
  held.value = k
  ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
}
const move = (k: Side, e: PointerEvent) => held.value === k && drag(k, e)
const up = () => (held.value = null)
</script>

<template>
  <section class="verdict race panel" :class="{ yours: first === 'a', theirs: first === 'b' }">
    <p class="says" role="status">
      <span class="caption"
        >{{ t('compare.part.first') }}<span v-if="trickRoom" class="tr-tag">{{ t('speed.mod.trickroom') }}</span></span
      >
      <strong>{{ text }}</strong>
    </p>
    <div ref="track" class="track" :class="{ held }">
      <span class="finish" :style="{ '--at': line }" aria-hidden="true" />
      <div v-for="l in lanes" :key="l.k" class="lane" :class="[l.k, { crowded: l.crowd.length }]">
        <span
          v-for="c in l.crowd"
          :key="c.speed"
          class="block"
          :class="`by-${c.wins}`"
          :style="{ '--at': c.at, '--tall': c.tall }"
          aria-hidden="true"
        />
        <!-- Keyed by its Pokémon, so a new one dashes in. -->
        <span
          :key="l.m.id"
          class="runner"
          :class="{ after: behind === l.k, live: !l.m.sets }"
          :style="{ '--at': l.at }"
          aria-hidden="true"
          @pointerdown="down(l.k, $event)"
          @pointermove="move(l.k, $event)"
          @pointerup="up"
          @pointercancel="up"
          ><span class="dash"
            ><img
              v-if="!POKEMON[l.m.id]?.noSprite"
              class="pixel"
              :src="spriteUrl(l.m.id)"
              alt=""
              width="96"
              height="96"
              draggable="false" /><PokemonIcon v-else :id="l.m.id" /></span
        ></span>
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
    <p class="foot">
      <span>{{ shares?.tie ? t('compare.shareTie', { pct: percent(shares.tie) }) : '' }}</span>
      <span aria-hidden="true">{{ t('compare.map.first') }} →</span>
    </p>
  </section>
</template>

<style scoped>
.race {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-bottom: 8px;
}
/* Lined inside its frame in the color of the one that moves first, plain at a tie. */
:root:root .race:is(.yours, .theirs) {
  box-shadow:
    inset 0 0 0 3px var(--won),
    var(--hard);
}
.race.yours {
  --won: var(--accent);
}
.race.theirs {
  --won: var(--opponent);
}
.says {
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
  --ground: 8px;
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
.lane::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: var(--ground);
  background: var(--cell);
  border-top: 1px solid var(--line);
}
.block,
.runner,
.tag,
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
.block.by-tie {
  background: var(--panel);
  box-shadow: inset 0 0 0 1px var(--text);
}
/* A runner on its lane's ground, or on its crowd's tallest block, its most common Speed. */
.runner {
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
.runner.live {
  cursor: grab;
  touch-action: pan-y;
}
.held .runner.live {
  cursor: grabbing;
}
/* Dragged, everything's at the pointer's Speed at once. */
.held :is(.runner, .tag, .finish, .block) {
  transition: none;
}
.dash {
  display: grid;
  place-items: end center;
  width: 100%;
  height: 100%;
  animation: dash 0.7s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
}
.lane.b .dash {
  animation-delay: 0.08s;
}
/* From the track's start, in three hops. */
@keyframes dash {
  from {
    opacity: 0;
    transform: translate(-280px, 0);
  }
  25% {
    opacity: 1;
    transform: translate(-150px, -8px);
  }
  50% {
    transform: translate(-60px, 0);
  }
  75% {
    transform: translate(-15px, -5px);
  }
  to {
    transform: none;
  }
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
  /* Once its runner's there. */
  animation: arrive 0.2s 0.55s backwards;
}
@keyframes arrive {
  from {
    opacity: 0;
  }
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
.of {
  color: var(--muted);
  font-size: 0.875em;
}
.foot {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin: 0;
  color: var(--muted);
  font-size: 0.85em;
  font-variant-numeric: tabular-nums;
}
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
}
@media (max-width: 720px) {
  .says strong {
    font-size: 1.15em;
  }
}
@media (prefers-reduced-motion: reduce) {
  .dash,
  .tag {
    animation: none;
  }
  .runner,
  .tag,
  .finish,
  .block {
    transition: none;
  }
}
</style>
