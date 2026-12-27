// The speed order's what-ifs: the fewest points that pass the next one ahead, and the place each modifier would give one.

import type { PokemonId } from '@/data/dex'
import { buildSpeed, modButtons, toggled, type SpeedBuild } from './speedBuild'
import { movePlaces, movesBefore } from './speedLineup'
import { POINTS } from './speedReverse'

interface Mover {
  key: string
  id: PokemonId
  name: string
  build: SpeedBuild
  speed: number
}

/**
 * The next one ahead of (or tied with) one among others, and how many more points of its own pass it at its nature and
 * modifiers (fewer, below 0, under Trick Room); `by` is null out of reach. None with nobody ahead.
 */
export function toPass(m: Mover, all: readonly Mover[], trickRoom: boolean) {
  const ahead = all.filter((o) => o.key !== m.key && movesBefore(o.speed, m.speed, trickRoom) >= 0)
  if (!ahead.length) return null
  const next = ahead.reduce((x, y) => (movesBefore(x.speed, y.speed, trickRoom) > 0 ? y : x))
  const by = POINTS.filter(
    (points) => movesBefore(buildSpeed(m.id, { ...m.build, points }), next.speed, trickRoom) > 0,
  ).map((points) => points - m.build.points)
  return { next, by: by.length ? by.reduce((x, y) => (Math.abs(y) < Math.abs(x) ? y : x)) : null }
}

/**
 * What one would be at with each modifier turned on, or off when it's on, and with its stage a step up and down: its
 * Speed, its place among the others, and whether that's earlier or later than now.
 */
export function modChoices(m: Mover, all: readonly Mover[], trickRoom: boolean) {
  const placeAt = (speed: number) =>
    movePlaces(
      all.map((o) => ({ key: o.key, speed: o.key === m.key ? speed : o.speed })),
      trickRoom,
    ).get(m.key)!
  const now = placeAt(m.speed).rank
  const at = (to: Partial<SpeedBuild>) => {
    const speed = buildSpeed(m.id, { ...m.build, ...to })
    const place = placeAt(speed)
    return { to, speed, place, way: place.rank < now ? 'earlier' : place.rank > now ? 'later' : 'same' } as const
  }
  return {
    mods: modButtons(m.id).map((b) => ({
      ...b,
      on: m.build.toggles.includes(b.key),
      ...at({ toggles: toggled(m.build.toggles, b.key) }),
    })),
    stage: { down: at({ stage: Math.max(-6, m.build.stage - 1) }), up: at({ stage: Math.min(6, m.build.stage + 1) }) },
  }
}
