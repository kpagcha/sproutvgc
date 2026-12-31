// Your Pokémon against the meta, one matchup a row: your moves on each of its most used Pokémon (at its most common
// set), its hardest hits on yours, who moves first, and the two trading their hardest hits one on one (`duelOf`). From
// that, how much of a threat it is to yours (`threatOf`): its chance to win, 0 a target, 1 a threat, a half even; those
// alike told apart by how far ahead one is (`leadOf`). Weighted by how much it's used, the danger it is
// (`dangerOf`), the meter the list can be sorted by.
import type { MetaData } from '@/data/meta'
import type { TournamentBuilds } from '@/lib/commonSet'
import type { PokemonId } from '@/data/dex'
import type { NewShares } from '@/lib/newShares'
import {
  abilityOf,
  bestHit,
  damaging,
  hit,
  metaFoes,
  SETS_FIELD,
  speedOf,
  type Battlefield,
  type Fighter,
  type Hit,
} from '@/lib/damage'
import { duelOf, EVEN, type OneOnOne } from '@/lib/duel'

export interface Matchup {
  id: PokemonId
  usage: number
  set: Fighter
  /** Each of your damaging moves on it, in your set's order. */
  hits: (Hit | null)[]
  /** Your hardest hit on it, and its two hardest on yours. */
  mine: Hit | null
  theirs: Hit | null
  next: Hit | null
  /** The two trading their hardest hits one on one, yours as `a`. */
  duel: OneOnOne | null
  /** How much of a threat it is to yours, 0 (a target) to 1 (threat). */
  threat: number
  /** How far ahead one is, 1 (the other) to -1 (yours): the meter's bar, and what sorts those as much of a threat
   * (`leadOf`). */
  lead: number
}

/** How much of a threat the other side (`b`) is to yours (`a`) one on one, 0 to 1: its chance to win, the damage tab's
 * verdict's (`OneOnOne.chance`). */
export const threatOf = (duel: OneOnOne | null) => (duel ? 1 - duel.chance : 0.5)

/** A threat in words, as the damage tab's verdict: a target (yours certain to win), a likely target, even, a likely
 * threat, a threat (it certain to). */
export type Lean = 'target' | 'targetLikely' | 'even' | 'threatLikely' | 'threat'
export function leanOf(threat: number): Lean {
  if (Math.abs(threat - 0.5) <= EVEN) return 'even'
  if (threat < 0.5) return threat > 0 ? 'targetLikely' : 'target'
  return threat < 1 ? 'threatLikely' : 'threat'
}

/** How far ahead the likelier winner is, the meter's bar: the share of its HP it has left when it wins, on average, less
 * than 0 for yours, 0 when it's even. From the battle itself, so it's never on the other side from the words, and tells
 * apart matchups alike in chance, as most are certain. */
export function leadOf(duel: OneOnOne | null): number {
  const lean = leanOf(threatOf(duel))
  if (!duel || lean === 'even') return 0
  return lean.startsWith('threat') ? duel.left.b : -duel.left.a
}

/** The danger a matchup is to yours, its threat by how much it's used (each one's usage, the share of teams with it). */
export const dangerOf = (m: Pick<Matchup, 'threat' | 'usage'>) => m.threat * m.usage

/** The field as one of them comes in: its weather or terrain, if its ability sets one, over the calculator's. */
export function fieldWith(field: Battlefield, f: Fighter): Battlefield {
  const a = abilityOf(f)
  return { ...field, ...(a && SETS_FIELD[a]) }
}

/** Every matchup of yours against the meta's `top` most used (a new regulation's new ones among them, `news`), one a step (for `runSliced`), returning them all. */
export function* matchupSteps(
  yours: Fighter,
  data: MetaData | null | undefined,
  top: number,
  field: Battlefield,
  builds?: TournamentBuilds | null,
  news?: NewShares,
): Generator<unknown, Matchup[]> {
  const out: Matchup[] = []
  const moves = yours.member.moves.filter(damaging)
  for (const f of metaFoes(data, top, builds, news)) {
    const on = fieldWith(field, f.set)
    const hits = moves.map((mv) => hit(yours, f.set, mv, on))
    const theirsAll = f.set.member.moves
      .filter(damaging)
      .map((mv) => hit(f.set, yours, mv, on))
      .filter((h): h is Hit => !!h && !h.none)
    const theirs = bestHit(theirsAll)
    const next = bestHit(theirsAll.filter((h) => h !== theirs))
    const mine = bestHit(hits)
    const sa = speedOf(yours, on)
    const sb = speedOf(f.set, on)
    const duel = sa === null || sb === null ? null : duelOf(yours, f.set, on, mine, theirs, sa, sb)
    out.push({ ...f, hits, mine, theirs, next, duel, threat: threatOf(duel), lead: leadOf(duel) })
    yield
  }
  return out
}

/** Out of matchups, by usage, the share for which `pass` holds (a share of it, for a chance). */
export function shareOf(rows: readonly Matchup[], pass: (m: Matchup) => number): number {
  let all = 0
  let got = 0
  for (const m of rows) {
    all += m.usage
    got += pass(m) * m.usage
  }
  return all ? got / all : 0
}

/** Whether a hit surely or possibly knocks out in `n` hits or fewer, as a share: 1 surely, its chance, else 0. */
export const within = (h: Hit | null | undefined, n: number) =>
  !h || h.none || !h.koHits ? 0 : h.koHits < n ? 1 : h.koHits === n ? h.koChance : 0
