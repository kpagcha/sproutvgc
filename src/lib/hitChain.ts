// The hits seen on one Pokémon, one after another (the damage solver's, `damageReverse.ts`): which can follow which. Apart from
// what works them out, for reading a link (`calcState.ts`) without the damage calculator.

import type { MoveId } from '@/data/dex'
import type { Partner, Saw } from '@/lib/damageReverse'

/** Moves whose damage hangs on the target's HP. */
export const ON_TARGET_HP = new Set([
  'superfang',
  'ruination',
  'naturesmadness',
  'crushgrip',
  'wringout',
  'hardpress',
  'endeavor',
])
/** Whether a move can follow another hit: one whose damage hangs on the HP left can't, the calc asked once for all of
 * what the hit before may leave. */
export const follows = (move: MoveId | null) => !move || !(ON_TARGET_HP.has(move) || move === 'brine')

/** What a hit in a chain needs, a draft's too, its move or result maybe not yet in. */
export interface Link {
  by: 'a' | 'b'
  move: MoveId | null
  saw: Saw | null
  after?: true
  with?: Partner
}
/** One on the field: yours (`a`), the opponent (`b`), or a partner. */
export type Slot = 'a' | 'b' | Partner
/** Who a hit is on: the opponent, whoever hit it, or the one the opponent hit. */
export const targetOf = (h: Link): Slot => (h.by === 'a' ? 'b' : (h.with ?? 'a'))
/** The hit before one on the same Pokémon, its place in the list; -1 for none. */
function hitAbove(hits: readonly Link[], i: number) {
  for (let j = i - 1; j >= 0; j--) if (targetOf(hits[j]!) === targetOf(hits[i]!)) return j
  return -1
}
/** Whether a hit can be after the one above on the same Pokémon: there's one, which didn't knock it out. */
export function canFollow(hits: readonly Link[], i: number): boolean {
  const above = hits[hitAbove(hits, i)]
  return !!above && above.saw?.kind !== 'ko' && above.saw?.kind !== 'two' && follows(hits[i]!.move)
}
/** Whether a hit is the first on its Pokémon, which starts from its card's HP: the two are one. */
export const firstOn = (hits: readonly Link[], i: number) => hitAbove(hits, i) < 0
/** The hits, those after one they can't follow any more on their own, and the first on each Pokémon from its card's HP. */
export const relinked = <T extends Link & { before?: number }>(hits: readonly T[]): T[] =>
  hits.map((h, i) =>
    h.before !== undefined && firstOn(hits, i)
      ? { ...h, after: undefined, before: undefined }
      : h.after && !canFollow(hits, i)
        ? { ...h, after: undefined }
        : h,
  )
/** The hits but those left out, what came after one of them on its own. */
export function withoutHits<T extends Link & { before?: number }>(
  hits: readonly T[],
  out: (h: T, i: number) => boolean,
): T[] {
  const cut = hits.map((h, i) => {
    const above = h.after ? hitAbove(hits, i) : -1
    return above >= 0 && out(hits[above]!, above) ? { ...h, after: undefined } : h
  })
  return relinked(cut.filter((_, i) => !out(hits[i]!, i)))
}
/** The hits that are in (`ready`), one after another that isn't waiting for it. */
export function readyHits<T extends Link>(hits: readonly T[], ready: (h: T) => boolean): T[] {
  const ok: boolean[] = []
  hits.forEach((h, i) => ok.push(ready(h) && (!h.after || ok[hitAbove(hits, i)] !== false)))
  return hits.filter((_, i) => ok[i])
}
