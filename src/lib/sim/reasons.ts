// The rolls a result of the turn hangs on: over the goes at it, how often it came about by how each roll came out.

import type { Roll } from './types'

/** A go: its outcomes, by their rolls' keys, and whether it came out as wanted. */
export interface Go {
  made: Record<string, string>
  met: boolean
}
/** One side of a roll: an outcome alone (`is`), or, of those with an order (damage, hits), so much `from` or `under`. */
export interface Side {
  how: 'is' | 'from' | 'under'
  /** The outcome it's named by; of `under`, the least of those over it. */
  value: string
  /** What to set for it: the nearest to the other side. */
  set: string
  /** How often the turn comes out as wanted when the roll does. */
  p: number
}
export interface Reason {
  roll: Roll
  sides: [Side, Side]
}

/** The fewest goes on either side for what they say to be worth anything. */
const FEWEST = 6
/** How much more often it must come about on one side than the other: by a tenth at least, and by more than chance alone
 * would have it (in standard errors; strict, as so many are tried). */
const APART = 0.1
const SURE = 3.5
const share = (goes: readonly Go[]) => goes.filter((g) => g.met).length / goes.length

/** The rolls that weigh the most on it, at most `most`, each split where it tells the most. */
export function reasonsOf(rolls: readonly Roll[], goes: readonly Go[], most = 3): Reason[] {
  const found: (Reason & { weight: number })[] = []
  for (const roll of rolls) {
    const rolled = goes.filter((g) => roll.key in g.made)
    if (rolled.length < FEWEST * 2) continue
    const p = share(rolled)
    let best: (Reason & { weight: number }) | null = null
    const split = (test: (value: string) => boolean, name: (yes: number, no: number) => [Side, Side]) => {
      const yes = rolled.filter((g) => test(g.made[roll.key]!))
      const no = rolled.filter((g) => !test(g.made[roll.key]!))
      if (yes.length < FEWEST || no.length < FEWEST) return
      const [py, pn] = [share(yes), share(no)]
      const error = Math.sqrt(p * (1 - p) * (1 / yes.length + 1 / no.length))
      if (Math.abs(py - pn) < APART || Math.abs(py - pn) < SURE * error) return
      // How much of the doubt over it knowing the roll takes away.
      const weight = (yes.length * (py - p) ** 2 + no.length * (pn - p) ** 2) / goes.length
      if (!best || weight > best.weight) best = { roll, sides: name(py, pn), weight }
    }
    if (roll.kind === 'damage' || roll.kind === 'hits') {
      // Of a damage roll 0 is the most; of hits, the highest number.
      const up = roll.kind === 'hits' ? 1 : -1
      const values = roll.options.map((o) => Number(o.value)).sort((x, y) => (x - y) * up)
      values.slice(1).forEach((v, i) => {
        split(
          (x) => (Number(x) - v) * up >= 0,
          (yes, no) => [
            // The most, or the least, alone on its side: it by itself, nothing being past it.
            { how: i + 2 === values.length ? 'is' : 'from', value: String(v), set: String(v), p: yes },
            i
              ? { how: 'under', value: String(v), set: String(values[i]!), p: no }
              : { how: 'is', value: String(values[0]!), set: String(values[0]!), p: no },
          ],
        )
      })
    } else if (roll.options.length === 2) {
      const [a, b] = roll.options.map((o) => o.value) as [string, string]
      split(
        (x) => x === a,
        (yes, no) => [
          { how: 'is', value: a, set: a, p: yes },
          { how: 'is', value: b, set: b, p: no },
        ],
      )
    }
    if (best) found.push(best)
  }
  return found
    .sort((x, y) => y.weight - x.weight)
    .slice(0, most)
    .map(({ roll, sides }) => ({ roll, sides }))
}

/** Of the goes it came about in, the one whose rolls are the likeliest to come together, damage aside. */
export function likeliest(rolls: readonly Roll[], goes: readonly Go[]): Go | null {
  const chance = new Map(
    rolls.flatMap((r) => (r.kind === 'damage' ? [] : r.options.map((o) => [`${r.key}=${o.value}`, o.p] as const))),
  )
  const of = (g: Go) =>
    Object.entries(g.made).reduce((sum, [key, value]) => sum + Math.log(chance.get(`${key}=${value}`) ?? 1), 0)
  let best: { go: Go; at: number } | null = null
  for (const go of goes) {
    if (!go.met) continue
    const at = of(go)
    if (!best || at > best.at) best = { go, at }
  }
  return best?.go ?? null
}
