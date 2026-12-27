// The speed order's what-ifs: the fewest points that pass the next one ahead, and where each modifier would put one.

import type { PokemonId } from '@/data/dex'
import { t } from '@/i18n'
import { buildSpeed, modButtons, toggled, type SpeedBuild } from './speedBuild'
import { movesBefore } from './speedLineup'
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

const stageLabel = (n: number) => t('compare.order.stage', { n: n > 0 ? `+${n}` : String(n).replace('-', '−') })

/** A modifier one could take on or off (its stage a step either way), and its build and Speed then. */
export function modChoices(id: PokemonId, build: SpeedBuild) {
  const choices = modButtons(id).map((b) => {
    const on = build.toggles.includes(b.key)
    // Off, its name alone: how much it changes is said by the Speed.
    const label = on ? t('compare.order.without', { mod: b.label.replace(/ ×.*$/, '') }) : b.label
    return {
      key: b.key as string,
      label,
      item: b.item,
      to: { toggles: toggled(build.toggles, b.key) } as Partial<SpeedBuild>,
    }
  })
  const steps = [1, -1]
    .map((d) => ({ key: d > 0 ? 'stage-up' : 'stage-down', stage: build.stage + d }))
    .filter((s) => Math.abs(s.stage) <= 6)
    .map(({ key, stage }) => ({
      key,
      // Back to none, the one it takes off.
      label: stage ? stageLabel(stage) : t('compare.order.without', { mod: stageLabel(build.stage) }),
      item: undefined,
      to: { stage } as Partial<SpeedBuild>,
    }))
  return [...choices, ...steps].map((c) => ({ ...c, speed: buildSpeed(id, { ...build, ...c.to }) }))
}
export type ModChoice = ReturnType<typeof modChoices>[number]
