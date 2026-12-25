// The one-on-one turn by turn (`CalcLog`): the verdict's own moves, order and winner (`oneOnOne`), each hit with the HP
// it leaves, until one faints for certain. Past a knockout that may not come, it goes on as if it hadn't, but stops short
// of a hit that would surely knock the likelier winner out: it never tells it otherwise than the verdict. The HP left counts what the calc's knockouts do (hazards, and each turn's end:
// sand, burn, Leftovers…), so the two never disagree; a turn's end is counted with the hit before it, its healing from the
// next. Left out, as in the verdict: healing berries, Focus Sash and Sturdy, recoil and Life Orb, what a move drains or
// changes (Draco Meteor's drop), misses, and moves that can't be used every turn (Fake Out).

import type { MoveId } from '@/data/dex'
import { faintedBy, hit, hpShown, type Battlefield, type Fighter, type Hit, type OneOnOne } from '@/lib/damage'

/** The most turns told: past them the calc puts no chance on a knockout either. */
const MAX_TURNS = 4

export interface LogLine {
  by: 'a' | 'b'
  move: MoveId
  /** The other's HP left, the least and the most, in whole percents: 0 when it may faint. */
  lo: number
  hi: number
  /** The chance it has fainted by this hit. */
  faints: number
}

/** The turn the one-on-one's first knockout may come at, none when there's none or it's past `MAX_TURNS`: known from the
 * verdict alone, so whether there's a log to show takes no working out. */
export function koTurnOf(duel: OneOnOne): number | null {
  const n = Math.min(...[duel.a, duel.b].map((h) => (h && !h.none && h.koHits) || Infinity))
  return n <= MAX_TURNS ? n : null
}

/** Each turn's hits, in order; none when neither side knocks the other out, or not soon enough. */
export function battleLog(a: Fighter, b: Fighter, field: Battlefield, duel: OneOnOne): LogLine[][] {
  if (!koTurnOf(duel)) return []
  const tie = duel.winner === 'tie'
  const sides = { a, b }
  const other = (k: 'a' | 'b') => (k === 'a' ? 'b' : 'a')
  const hitBy = (k: 'a' | 'b'): Hit | null => {
    const h = duel[k]
    if (!h) return null
    const f = sides[k]
    return hit(f, sides[other(k)], h.move, field, { ...f.hitOpts?.[h.move], lean: true, besides: MAX_TURNS })
  }
  const hits = { a: hitBy('a'), b: hitBy('b') }
  const fainted = { a: faintedBy(hits.a, MAX_TURNS), b: faintedBy(hits.b, MAX_TURNS) }
  // On a Speed tie, the winner second: it wins even so.
  const first = duel.first !== 'tie' ? duel.first : duel.winner === 'a' ? 'b' : 'a'
  // Each one's HP left, from the hit on it.
  const left = {
    a: { lo: hits.b?.hp ?? 0, hi: hits.b?.hp ?? 0 },
    b: { lo: hits.a?.hp ?? 0, hi: hits.a?.hp ?? 0 },
  }
  const log: LogLine[][] = []
  for (let n = 1; n <= MAX_TURNS; n++) {
    const lines: LogLine[] = []
    for (const k of [first, other(first)] as const) {
      const h = hits[k]
      if (!h || h.none) continue
      const hp = left[other(k)]
      const besides = h.besides?.[n - 1] ?? 0
      if (h.move === 'superfang') {
        // Half of what's left each time.
        hp.lo -= Math.max(1, Math.floor(hp.lo / 2))
        hp.hi -= Math.max(1, Math.floor(hp.hi / 2))
      } else if (h.move === 'endeavor') {
        // Down to its user's.
        hp.lo = Math.min(hp.lo, left[k].lo)
        hp.hi = Math.min(hp.hi, left[k].hi)
      } else {
        hp.lo = h.hp - n * h.max - besides
        hp.hi = h.hp - n * h.min - besides
      }
      const faints = hp.hi <= 0 ? 1 : fainted[k][n]!
      if ((duel.winner === 'a' || duel.winner === 'b') && k !== duel.winner && faints >= 1)
        return lines.length ? [...log, lines] : log
      const pct = (x: number) => (x <= 0 ? 0 : hpShown((x * 100) / h.maxHp))
      lines.push({ by: k, move: h.move, lo: pct(hp.lo), hi: pct(hp.hi), faints })
      // A sure knockout ends it, the other not getting to move.
      if (!tie && faints >= 1) return [...log, lines]
    }
    log.push(lines)
    // Down to the Speed tie, it ends at the knockout: whoever moves first wins.
    if (tie && lines.some((l) => l.faints)) return log
  }
  return log
}
