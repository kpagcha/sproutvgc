// The spreads a regulation's new Pokémon ran in past games (Sword and Shield, Scarlet and Violet), from Smogon's stats of
// their VGC formats (the months pinned as `past` in `sources.json`, a month of each set of rules): what the app gives one
// with no usage data of its own yet (`src/lib/spreadEstimate.ts`). Written to `past.json`, for the new Pokémon alone.

import { typical } from '../src/lib/typicalSpreads.ts'
import type { Smogon } from './smogon.ts'

/** The rating cutoff read: against M-C's real spreads the 1500 one did as well as the 1760 one, and it has more behind
 * the rare Pokémon, which are most of the new ones. */
const CUTOFF = 1500
/** The fewest uses, over every month, for a Pokémon's spreads to be told. */
const MIN_USES = 200
/** What's kept of each: the natures on this share of its sets or more, and at each as many spreads, those of its
 * different ideas (`typical`), as the most common alone are mostly one, a point apart. */
const KEEP = { nature: 0.01, spreads: 3 }
const MAX_POINTS = 32
const TOTAL_POINTS = 66

/** A nature's share of its sets, and its spreads (each with the share of those close to it) and Speed investments, as
 * shares of the sets at that nature, the most common first. */
interface PastNature {
  share: number
  spreads: [number[], number][]
  speeds: [number, number][]
}
export type PastEntry = Record<string, PastNature>

/** The Pokémon wanted: its ID, and that of the Pokémon whose spreads are its own where the stats don't have it apart: a
 * forme's species, with the same base stats (Tatsugiri's formes, counted as one). */
export interface PastWanted {
  id: string
  same?: string
}

/** Effort values as stat points: 4 for the first, 8 for each after. */
const pointsOf = (evs: number) => Math.min(MAX_POINTS, Math.floor((evs + 4) / 8))
const round = (x: number) => Math.round(x * 1e4) / 1e4
const total = (list: Iterable<number>) => [...list].reduce((a, b) => a + b, 0)

/** Each wanted Pokémon's spreads over the months (`[month, format]`), those with too few uses left out. */
export async function pastSpreads(
  months: readonly (readonly [string, string])[],
  wanted: readonly PastWanted[],
  source: (format: string) => Smogon,
  toId: (name: string) => string,
): Promise<Record<string, PastEntry>> {
  const ids = new Set(wanted.flatMap((x) => [x.id, x.same ?? x.id]))
  const found = new Map<string, { uses: number; natures: Map<string, Map<string, number>> }>()
  // One month in memory at a time.
  for (const [month, format] of months) {
    const { data } = await source(format).chaos(month, CUTOFF)
    for (const [name, d] of Object.entries(data)) {
      const id = toId(name)
      if (!ids.has(id)) continue
      const f = found.get(id) ?? { uses: 0, natures: new Map<string, Map<string, number>>() }
      found.set(id, f)
      f.uses += d['Raw count']
      for (const [spread, weight] of Object.entries(d.Spreads)) {
        const [nature, evs] = spread.split(':') as [string, string]
        const points = evs.split('/').map((x) => pointsOf(Number(x)))
        if (points.length !== 6 || total(points) > TOTAL_POINTS)
          throw new Error(`${name}'s spread of ${month} isn't one of at most ${TOTAL_POINTS} points: ${spread}`)
        const n = nature.toLowerCase()
        const of = f.natures.get(n) ?? new Map<string, number>()
        f.natures.set(n, of)
        const key = points.join('/')
        of.set(key, (of.get(key) ?? 0) + weight)
      }
    }
  }
  const out: Record<string, PastEntry> = {}
  for (const { id, same } of wanted) {
    const f = [id, same].map((x) => (x ? found.get(x) : undefined)).find((x) => x && x.uses >= MIN_USES)
    if (!f) continue
    const all = total([...f.natures.values()].map((of) => total(of.values())))
    const natures = [...f.natures]
      .map(([nature, of]) => ({ nature, of, weight: total(of.values()) }))
      .filter((n) => n.weight > 0 && n.weight / all >= KEEP.nature)
      .sort((a, b) => b.weight - a.weight)
    if (!natures.length) continue
    out[id] = Object.fromEntries(
      natures.map(({ nature, of, weight }): [string, PastNature] => {
        const spreads = [...of].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        const speeds = new Map<number, number>()
        for (const [key, w] of spreads) {
          const p = Number(key.split('/')[5])
          speeds.set(p, (speeds.get(p) ?? 0) + w)
        }
        return [
          nature,
          {
            share: round(weight / all),
            spreads: typical(
              spreads.map(([key, w]) => ({ points: key.split('/').map(Number), weight: w })),
              KEEP.spreads,
            ).map(({ points, share }): [number[], number] => [points, round(share)]),
            speeds: [...speeds]
              .map(([p, w]): [number, number] => [p, round(w / weight)])
              .filter(([, share]) => share > 0)
              .sort((a, b) => b[1] - a[1] || a[0] - b[0]),
          },
        ]
      }),
    )
  }
  return out
}
