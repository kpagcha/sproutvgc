// A few spreads that stand for many: what a Pokémon's sets run, told by its different ideas rather than by its most common
// exact spreads, which are often one idea a point apart. No imports, so that the generator can read it too.

/** Two spreads no more than this many points moved apart are taken as the same idea. */
export const CLOSE = 8
/** How many spreads to pick from, the heaviest: past these they hardly count, and each is set against every other. */
const CANDIDATES = 60

/** Points to move from one spread to have the other. */
export const moved = (a: readonly number[], b: readonly number[]) =>
  Math.max(
    a.reduce((n, x, i) => n + Math.max(0, x - b[i]!), 0),
    b.reduce((n, x, i) => n + Math.max(0, x - a[i]!), 0),
  )

/** The `n` ideas with the most weight behind them: each the spread with the most close to it, given as the most common of
 * those, which then count no more. With their shares of it all. */
export function typical<P extends readonly number[]>(
  list: readonly { points: P; weight: number }[],
  n: number,
): { points: P; share: number }[] {
  const total = list.reduce((sum, x) => sum + x.weight, 0)
  const out: { points: P; share: number }[] = []
  let left = [...list].sort((a, b) => b.weight - a.weight).slice(0, CANDIDATES)
  while (left.length && out.length < n) {
    let best = left[0]!
    let most = -1
    for (const x of left) {
      const around = left.reduce((sum, y) => sum + (moved(x.points, y.points) <= CLOSE ? y.weight : 0), 0)
      if (around > most) [best, most] = [x, around]
    }
    const shown = left.find((y) => moved(best.points, y.points) <= CLOSE)!
    out.push({ points: shown.points, share: most / total })
    left = left.filter((y) => moved(best.points, y.points) > CLOSE && moved(shown.points, y.points) > CLOSE)
  }
  return out
}
