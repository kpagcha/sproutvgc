// Spreads for a Pokémon with no usage data of its own (new to a regulation, or too rare): at each nature it runs at
// tournaments, whose team lists give no stat points, the spreads it ran in past games (`past.json`), else those of the
// Pokémon in the usage data with the most similar role; a new Mega's, those of the Pokémon it changes from when that one
// has usage data. A spread is always one somebody ran, its nature and points
// together: points are never averaged, nor a nature's put with another's. How good it is, and why:
// notes/current/2026/12/tournament-data-toggle.md. Its only imports are types and `stats.ts` and `speed.ts`, with their
// extensions, so that a check can run it outside the app.

import type { PokemonId } from '@/data/dex'
import type { MetaData, PokemonMeta, Share, Spread } from '@/data/meta'
import { natureEffect } from './speed.ts'
import { MAX_POINTS } from './stats.ts'

/** Where a Pokémon's spreads at a nature are from: its own in past games; for a Mega, the usage data of the Pokémon it
 * changes from; or Pokémon with a similar role. */
export type SpreadsFrom = 'past' | 'base' | 'similar'

type Points = Spread['points']
/** A Pokémon's spreads in past games, by nature: the most common exact ones, and every Speed investment, each with its
 * share of the sets at that nature, the most common first. */
export type PastSpreads = Record<string, { spreads: [Points, number][]; speeds: [number, number][] }>

export interface SpreadEstimate {
  /** Its spreads, the most likely first, with their share of all its sets. */
  spreads: (Spread & { share: number; from: SpreadsFrom })[]
  speeds: NonNullable<PokemonMeta['speeds']>
  /** Where each nature's are from. */
  from: Record<string, SpreadsFrom>
}

/** What the estimate goes by of each Pokémon in the dex. */
export interface Forme {
  stats: readonly number[]
  mega?: true
  /** The Pokémon a Mega changes from. */
  battleOnly?: PokemonId
}

/** What tells two Pokémon's roles apart, how much each counts, and how fast a Pokémon counts for less the further it is. */
export interface RoleWeights {
  speed: number
  items: number
  moves: number
  bulk: number
  /** The power of its usage it counts by. */
  usage: number
  falloff: number
}
export const ROLE_WEIGHTS: RoleWeights = { speed: 1, items: 0.5, moves: 2, bulk: 0.5, usage: 0.5, falloff: 0.15 }

/** The most spreads to give at each nature. */
const PER_NATURE = 3
/** How many of the spreads at a nature to pick from, the heaviest: past these they hardly count, and each is set against
 * every other. */
const CANDIDATES = 60
/** Two spreads no more than this many points moved apart are taken as the same idea. */
export const CLOSE = 8

type Role = Pick<PokemonMeta, 'items' | 'moves'>
type Dex = Partial<Record<PokemonId, Forme>>

/** Points to move from one spread to have the other. */
export const moved = (a: readonly number[], b: readonly number[]) =>
  Math.max(
    a.reduce((n, x, i) => n + Math.max(0, x - b[i]!), 0),
    b.reduce((n, x, i) => n + Math.max(0, x - a[i]!), 0),
  )

/** How little two lists of shares have in common: 0 the same, 1 nothing shared. */
function apart(a: readonly Share<string>[] = [], b: readonly Share<string>[] = []): number {
  const of = new Map(b.map((x) => [x.id, x.share ?? 0]))
  let both = 0
  let all = 0
  for (const x of a) {
    const y = of.get(x.id) ?? 0
    both += Math.min(x.share ?? 0, y)
    all += Math.max(x.share ?? 0, y)
    of.delete(x.id)
  }
  for (const y of of.values()) all += y
  return all ? 1 - both / all : 1
}

const bulkOf = (s: readonly number[]) => Math.sqrt((s[0]! + 75) * ((s[2]! + s[4]!) / 2 + 20))

/** Every other Pokémon with spreads in the usage data, by how much it counts for `id`'s role. */
function similar(id: PokemonId, role: Role, data: MetaData, dex: Dex, w: RoleWeights) {
  const mine = dex[id]?.stats
  const found: { m: PokemonMeta; weight: number }[] = []
  if (!mine) return found
  for (const [key, m] of Object.entries(data)) {
    const stats = dex[key as PokemonId]?.stats
    if (key === id || !stats || !m?.usage || !m.spreads?.length) continue
    const distance =
      w.speed * Math.min(1, Math.abs(mine[5]! - stats[5]!) / 60) +
      w.items * apart(role.items, m.items) +
      w.moves * apart(role.moves, m.moves) +
      w.bulk * Math.min(1, Math.abs(bulkOf(mine) - bulkOf(stats)) / 50)
    found.push({ m, weight: Math.exp(-distance / w.falloff) * m.usage ** w.usage })
  }
  return found
}

/** The spreads that stand for the most others: each picked with what's close to it, which then counts no more, so the
 * next is another idea. Shares add up to 1. */
function typical(list: { points: Points; weight: number }[], n: number): { points: Points; share: number }[] {
  const total = list.reduce((sum, x) => sum + x.weight, 0)
  const out: { points: Points; share: number }[] = []
  let left = [...list].sort((a, b) => b.weight - a.weight).slice(0, CANDIDATES)
  while (left.length && out.length < n) {
    let best = left[0]!
    let most = -1
    for (const x of left) {
      const around = left.reduce((sum, y) => sum + (moved(x.points, y.points) <= CLOSE ? y.weight : 0), 0)
      if (around > most || (around === most && x.weight > best.weight)) [best, most] = [x, around]
    }
    out.push({ points: best.points, share: most / total })
    left = left.filter((y) => moved(best.points, y.points) > CLOSE)
  }
  return out
}

/**
 * Spreads and Speeds for `id`, at its natures at tournaments (`role`'s, with its items and moves), each nature's from its
 * `past` if it ran it there, else, for a Mega, from the Pokémon it changes from, else from Pokémon with a similar role, in
 * the usage data (`data`). None at a nature nobody there runs, but a Speed: all points
 * in it when the nature raises it, else none.
 */
export function estimateSpreads(
  id: PokemonId,
  role: Role & { natures?: readonly Share<string>[] },
  data: MetaData,
  past: PastSpreads | undefined,
  dex: Dex,
  weights: RoleWeights = ROLE_WEIGHTS,
): SpreadEstimate {
  const out: SpreadEstimate = { spreads: [], speeds: [], from: {} }
  const forme = dex[id]
  const base = forme?.mega && forme.battleOnly ? data[forme.battleOnly] : undefined
  let others: ReturnType<typeof similar> | undefined
  for (const { id: nature, share: of = 0 } of role.natures ?? []) {
    const own = past?.[nature]
    if (own) {
      out.from[nature] = 'past'
      for (const [points, share] of own.spreads.slice(0, PER_NATURE))
        out.spreads.push({ nature, points, share: of * share, from: 'past' })
      for (const [points, share] of own.speeds) out.speeds.push({ points, nature, share: of * share })
      continue
    }
    const fromBase = !!base?.spreads?.some((s) => s.nature === nature)
    others ??= similar(id, role, data, dex, weights)
    const spreads: { points: Points; weight: number }[] = []
    const speeds = new Map<number, number>()
    for (const { m, weight } of fromBase ? [{ m: base!, weight: 1 }] : others) {
      for (const s of m.spreads!)
        if (s.nature === nature) spreads.push({ points: s.points, weight: weight * (s.share ?? 0) })
      for (const s of m.speeds ?? [])
        if (s.nature === nature) speeds.set(s.points, (speeds.get(s.points) ?? 0) + weight * s.share)
    }
    const from = fromBase ? 'base' : 'similar'
    out.from[nature] = from
    for (const { points, share } of typical(spreads, PER_NATURE))
      out.spreads.push({ nature, points, share: of * share, from })
    if (!speeds.size) speeds.set(natureEffect(nature) === 'up' ? MAX_POINTS : 0, 1)
    const total = [...speeds.values()].reduce((a, b) => a + b, 0)
    for (const [points, w] of speeds) out.speeds.push({ points, nature, share: (of * w) / total })
  }
  out.spreads.sort((a, b) => b.share - a.share)
  return out
}
