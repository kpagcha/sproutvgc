import { computed, onScopeDispose, ref } from 'vue'
import type { PokemonId } from '@/data/dex'
import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { NATURE_EFFECTS } from '@/lib/speed'
import { buildSpeed, type SpeedBuild } from '@/lib/speedBuild'
import { movePlaces, movesBefore, type SpreadPoint } from '@/lib/speedLineup'
import { POINTS } from '@/lib/speedReverse'
import { MAX_POINTS } from '@/lib/stats'

// Several Pokémon as lanes of one track (`SpeedTrack` draws each): the speed comparison's past a pair (`SpeedLanes`) and
// the speed order's rows. One Speed axis for them all, whoever's further right moving first (under Trick Room it runs the
// other way, as the pair's race), and one Speed read at a time: hovered on a lane, or pinned by a tap or the arrow keys,
// a line through every lane at it, those that move after it gray.
export interface LaneMon {
  key: string
  id: PokemonId
  name: string
  team: 'yours' | 'opponent' | null
  build: SpeedBuild
  /** At one build its Speed; at its sets, the most common. */
  speed: number
  spread: readonly SpreadPoint[]
  sets: boolean
}

/** The room at a lane's ends, half a runner's (`SpeedTrack`'s `--end`). */
export const LANE_END = 20

export function useSpeedLanes(mons: () => readonly LaneMon[], trickRoom: () => boolean) {
  const lanes = computed(() =>
    mons().map((m) => {
      // Every build it could have, and every Speed it could be at, for a Speed read to snap to.
      const cands = NATURE_EFFECTS.flatMap((effect) =>
        POINTS.map((points) => ({ effect, points, speed: buildSpeed(m.id, { ...m.build, effect, points }) })),
      )
      const speeds = [...new Set([...cands.map((c) => c.speed), ...m.spread.map((p) => p.speed)])].sort((x, y) => x - y)
      const most = Math.max(...m.spread.map((p) => p.share), 0.0001)
      const own = (effect: 'down' | 'neutral' | 'up', points: number) =>
        cands.find((c) => c.effect === effect && c.points === points)!.speed
      return {
        m,
        cands,
        speeds,
        range: [own('down', 0), own('up', MAX_POINTS)] as const,
        benchmarks: [own('neutral', 0), own('neutral', MAX_POINTS)],
        crowd: m.sets ? m.spread.map((p) => ({ speed: p.speed, tall: Math.sqrt(p.share / most) })) : [],
      }
    }),
  )
  const axis = computed(() => {
    const all = lanes.value.flatMap((l) => [...l.range, l.m.speed])
    const lo = Math.min(...all)
    return { lo, span: Math.max(1, Math.max(...all) - lo) }
  })
  /** Where a Speed is along the track, from 0, its start, to 1, moving first. */
  const at = (speed: number) => {
    const x = (speed - axis.value.lo) / axis.value.span
    return trickRoom() ? 1 - x : x
  }
  /** The Speed at a place along the track. */
  const speedAt = (x: number) => axis.value.lo + (trickRoom() ? 1 - x : x) * axis.value.span

  type Read = { key: string; speed: number }
  const hovered = ref<Read | null>(null)
  const pinned = ref<Read | null>(null)
  const unpin = () => void (pinned.value = null)
  /** The one being dragged along its lane, where they can be (`SpeedTrack`'s `movable`). */
  const dragging = ref<string | null>(null)
  /** Read under the pointer; off a lane, let go a moment later, so going from one to the next doesn't blink. */
  /** Nothing read under the pointer meanwhile, only by a tap. */
  const quiet = ref(false)
  let leaving: ReturnType<typeof setTimeout> | undefined
  function hover(r: Read | null) {
    clearTimeout(leaving)
    if (r && !quiet.value) hovered.value = r
    else leaving = setTimeout(() => (hovered.value = null), 180)
  }
  onScopeDispose(() => clearTimeout(leaving))
  /** The Speed read, while its lane is there and could be at it. */
  const read = computed(() => {
    const r = hovered.value ?? pinned.value
    return r && lanes.value.some((l) => l.m.key === r.key && l.speeds.includes(r.speed)) ? r : null
  })
  /** How a Speed goes against another: moving before it, tying, or after it. */
  const kindOf = (speed: number, against: number) => {
    const r = movesBefore(speed, against, trickRoom())
    return r > 0 ? 'before' : r < 0 ? 'after' : 'tie'
  }
  /**
   * The Speed read, for the line that says it: whose lane it's on, the points giving it at every nature
   * effect (a stretch where several do, none out of its reach), with their share of its sets, whether it's its most common, and, all at one build, the place it would move in.
   */
  const readOut = computed(() => {
    const r = read.value
    const l = r && lanes.value.find((x) => x.m.key === r.key)
    if (!r || !l) return null
    const known = l.m.sets ? (l.m.spread.find((p) => p.speed === r.speed)?.builds ?? []) : []
    // Every nature effect in its own place, whether it gives this Speed or not, so nothing moves from one Speed to the next.
    const builds = NATURE_EFFECTS.map((effect) => {
      const pts = l.cands.filter((c) => c.effect === effect && c.speed === r.speed).map((c) => c.points)
      const [lo, hi] = [Math.min(...pts), Math.max(...pts)]
      const run = known.filter((k) => k.effect === effect).reduce((n, k) => n + k.share, 0)
      return {
        effect,
        points: !pts.length
          ? null
          : lo === hi
            ? t('speed.points', { n: lo })
            : t('reverse.map.pts', { from: lo, to: hi }),
        share: run ? percent(run) : null,
      }
    })
    const all = lanes.value.map(({ m }) => ({ key: m.key, speed: m.key === r.key ? r.speed : m.speed }))
    const place = lanes.value.some((x) => x.m.sets) ? null : movePlaces(all, trickRoom()).get(r.key)!
    return { id: l.m.id, speed: r.speed, common: l.m.sets && r.speed === l.m.speed, builds, place }
  })
  return { lanes, at, speedAt, hovered, hover, quiet, pinned, unpin, dragging, read, kindOf, readOut }
}
export type SpeedLanesState = ReturnType<typeof useSpeedLanes>
export type SpeedLane = SpeedLanesState['lanes']['value'][number]
