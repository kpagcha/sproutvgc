import { percent } from '@/data/meta'
import { t } from '@/i18n'
import { movesBefore, odds, type Odds, type SpreadPoint } from './speedLineup'

// Who moves first between two of the speed comparison's Pokémon, in words: the pair's conclusion and a matchup's.

interface One {
  name: string
  speed: number
  spread: readonly SpreadPoint[]
  /** At its sets rather than at one build. */
  sets: boolean
}
export interface First {
  /** The one that moves first, in most of their matchups when either is at its sets; none at a tie, or at most half each. */
  first: 'a' | 'b' | null
  /** The shares of their matchups, either at its sets. */
  shares: Odds | null
  /** Said of the one that does, yours (`a`) when neither. */
  text: string
}

export function firstOf(a: One, b: One, trickRoom: boolean): First {
  if (!a.sets && !b.sets) {
    const r = movesBefore(a.speed, b.speed, trickRoom)
    const first = r > 0 ? 'a' : r < 0 ? 'b' : null
    const text = first ? t('compare.first', { name: (first === 'a' ? a : b).name }) : t('compare.tie')
    return { first, shares: null, text }
  }
  const shares = odds(a.spread, b.spread, trickRoom)
  const first = shares.first > 0.5 ? 'a' : shares.after > 0.5 ? 'b' : null
  const [m, o] = first === 'b' ? [b, a] : [a, b]
  const key = m.sets && o.sets ? 'compare.setsVsSets' : 'compare.vsSets'
  const text = t(trickRoom ? (`${key}Tr` as const) : key, {
    name: m.name,
    pct: percent(first === 'b' ? shares.after : shares.first),
    other: o.name,
  })
  return { first, shares, text }
}

/** A share in whole numbers, for where there's little room; next to none or all said so. */
export const wholeShare = (n: number) =>
  n <= 0 ? '0%' : n >= 1 ? '100%' : n < 0.005 ? '<1%' : n > 0.995 ? '>99%' : `${Math.round(n * 100)}%`
