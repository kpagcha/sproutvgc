// The damage solver's strips are laid along a stat's values, not its points: a bar per value the stat can have, from
// the lowest its nature effects in play can give to the highest, so a bar is one total whatever nature and points give
// it, and reading a bar says every way to it. A nature raising the stat skips a value every tenth point (its rounding),
// and two effects' values interleave, so some bars can't be reached: those are left empty.

import { MAX_POINTS, statValue, type NatureEffect } from './stats'

const ORDER: readonly NatureEffect[] = ['up', 'neutral', 'down']
const POINTS = [...Array(MAX_POINTS + 1).keys()]

/** A stat's strip: its stat (in `STATS` order), the nature effects it's drawn for (raising it first; HP's neutral alone),
 * and its first and last values, a bar each and every one between. */
export interface StatAxis {
  stat: number
  effects: NatureEffect[]
  from: number
  to: number
}

/** A stat's strip over the nature effects given (none given, a raising and a neutral one). */
export function statAxis(base: number, stat: number, effects: Iterable<NatureEffect>): StatAxis {
  const hp = !stat
  const set = new Set(effects)
  const list: NatureEffect[] = hp ? ['neutral'] : ORDER.filter((e) => set.has(e))
  if (!list.length) list.push('up', 'neutral')
  const values = list.flatMap((e) => [statValue(base, 0, e, hp), statValue(base, MAX_POINTS, e, hp)])
  return { stat, effects: list, from: Math.min(...values), to: Math.max(...values) }
}

/** How many bars it has. */
export const barsOf = (axis: StatAxis) => axis.to - axis.from + 1

/** Every way to a value on it: at each of its nature effects, the points giving it (none, can't). */
export function waysTo(base: number, axis: StatAxis, value: number): { effect: NatureEffect; points: number[] }[] {
  return axis.effects.map((effect) => ({
    effect,
    points: POINTS.filter((p) => statValue(base, p, effect, !axis.stat) === value),
  }))
}
