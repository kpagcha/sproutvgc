import type { OddsRow } from '@/components/SpeedOdds.vue'

// How yours does against a row of the speed tiers' ladder (`SpeedOdds`): against its sets, or, with none in the
// snapshot, against what it could reach.

export interface RowOdds {
  /** The shares of its sets yours moves first against, ties with and moves after. */
  first: number
  ties: number
  after: number
}
export type Verdict = 'yours' | 'theirs' | 'tie'

/** Who moves first, yours at `mine` against one at `speed`. */
export const verdictOf = (speed: number, mine: number, trickRoom: boolean): Verdict =>
  speed === mine ? 'tie' : speed < mine !== trickRoom ? 'yours' : 'theirs'

/** Yours against a row's sets; none without any. */
export function oddsOf(row: Pick<OddsRow, 'builds'>, mine: number, trickRoom: boolean): RowOdds | null {
  const tally = { yours: 0, tie: 0, theirs: 0 }
  for (const b of row.builds) tally[verdictOf(b.speed, mine, trickRoom)] += b.share
  const total = tally.yours + tally.tie + tally.theirs
  return total ? { first: tally.yours / total, ties: tally.tie / total, after: tally.theirs / total } : null
}

/** With no sets: whether yours moves first against the whole of what it could reach, none of it, or part of it. */
export function reachOf(row: Pick<OddsRow, 'reach'>, mine: number, trickRoom: boolean): 'always' | 'never' | 'depends' {
  const ends = [row.reach.min, row.reach.max].map((s) => verdictOf(s, mine, trickRoom))
  return ends.every((x) => x === 'yours') ? 'always' : ends.every((x) => x === 'theirs') ? 'never' : 'depends'
}

/** The least share of a row's sets that settles it, either way. */
const SETTLED = 0.95

/** Whether a row moves before yours or after it all but always, so that it folds; not when it's in doubt. */
export function settledOf(row: OddsRow, mine: number, trickRoom: boolean): 'before' | 'after' | null {
  if (row.noSets) {
    const reach = reachOf(row, mine, trickRoom)
    return reach === 'always' ? 'after' : reach === 'never' ? 'before' : null
  }
  const odds = oddsOf(row, mine, trickRoom)
  return !odds ? null : odds.first >= SETTLED ? 'after' : odds.after >= SETTLED ? 'before' : null
}
