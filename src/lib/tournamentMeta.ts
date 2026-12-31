// A new Pokémon's meta page while there's no usage data of it: what its tournament sets run, in the shape the page draws
// (`PokemonMeta`), from its regulation's counts, the official events' and the unofficial ones' added up (`loadSets`; no
// standings loaded). Team lists give no stat points, so no spreads, and its Speeds are an estimate (`estimatedSpeeds`).
// Its shares are only told from `SHARES_MIN` sets up: fewer say little of how it's played.

import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import type { MetaData, PokemonMeta, Share } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import { loadSets, type EventsPicked, type OnlineParts } from '@/data/tournaments'
import { natureEffect } from '@/lib/speed'
import { MAX_POINTS } from '@/lib/stats'

/** The fewest sets a Pokémon's shares are told from without a warning: a share of half of them is give or take 14
 * points. On Regulation M-D's first month, every new Pokémon with as many had over 40 players behind them. */
export const SHARES_MIN = 50

/** As a snapshot's lists are kept: its top ones, those on 1% or more; every move, for its movepool. */
const TOP = 10
const LEAST = 0.01

export interface TournamentMeta {
  /** The events there are teams of: official, online or both. */
  used: EventsPicked
  /** Their teams, what each usage is of. */
  teams: number
  data: MetaData
}

type Counts = Record<string, number>
const added = (a: Counts = {}, b: Counts = {}): Counts => {
  const out = { ...a }
  for (const [k, n] of Object.entries(b)) out[k] = (out[k] ?? 0) + n
  return out
}
const shares = <T extends string>(counts: Counts, total: number, top = TOP) =>
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([id, n]) => ({ id: id as T, share: n / total }) satisfies Share<T>)
    .filter((x) => x.share >= LEAST)
    .slice(0, top)

const loaded = new Map<string, Promise<TournamentMeta | null>>()

/** Every Pokémon at a regulation's tournaments, as a snapshot has them, loaded once: null with no events. */
export function loadTournamentMeta(regulation: string): Promise<TournamentMeta | null> {
  let p = loaded.get(regulation)
  if (!p) {
    p = Promise.all([loadSets(regulation, 'official'), loadSets(regulation, 'online')]).then(([official, online]) => {
      if (!official && !online) return null
      const teams = (official?.teams ?? 0) + (online?.teams ?? 0)
      const ids = new Set([...Object.keys(official?.pokemon ?? {}), ...Object.keys(online?.pokemon ?? {})])
      const entries = [...ids].flatMap((x): [PokemonId, PokemonMeta][] => {
        const id = x as PokemonId
        if (!POKEMON[id]) return []
        const [a, b] = [official?.pokemon[id], online?.pokemon[id]]
        const total = (k: 'teams' | 'sets') => (a?.[k] ?? 0) + (b?.[k] ?? 0)
        const counts = (k: Exclude<keyof OnlineParts, 'teams' | 'sets'>) => added(a?.[k], b?.[k])
        const sets = total('sets')
        // A Mega's ability in team lists is its base forme's: those it can't have left out. One with a single ability
        // has it on every set.
        const can = POKEMON[id].abilities
        const abilities =
          can.length === 1
            ? [{ id: can[0]!, share: 1 }]
            : shares<AbilityId>(counts('abilities'), sets || 1).filter((s) => can.includes(s.id))
        return [
          [
            id,
            {
              rank: 0,
              usage: total('teams') / teams,
              teams: sets,
              items: shares<ItemId>(counts('items'), sets || 1),
              moves: shares<MoveId>(counts('moves'), sets || 1, Infinity),
              natures: shares<string>(counts('natures'), sets || 1),
              abilities,
              teammates: shares<PokemonId>(counts('teammates'), total('teams') || 1),
            },
          ],
        ]
      })
      entries.sort((a, b) => b[1].usage! - a[1].usage!).forEach(([, m], i) => (m.rank = i + 1))
      return {
        used: official && online ? 'both' : official ? 'official' : 'online',
        teams,
        data: Object.fromEntries(entries) as MetaData,
      }
    })
    loaded.set(regulation, p)
  }
  return p
}

/** Its Speeds, estimated: each of its natures at the points the sets of that nature put in Speed in the data shown (a
 * Timid one mostly all, an Impish one mostly none), each Pokémon there counting by its usage. A nature that data doesn't
 * have goes at all of them when it raises Speed, else at none. */
export function estimatedSpeeds(natures: readonly Share<string>[], data: MetaData): NonNullable<PokemonMeta['speeds']> {
  const wanted = new Set(natures.map((n) => n.id))
  const points = new Map<string, Map<number, number>>()
  for (const m of Object.values(data))
    for (const s of m?.speeds ?? []) {
      if (!wanted.has(s.nature) || !m!.usage) continue
      const of = points.get(s.nature) ?? new Map<number, number>()
      of.set(s.points, (of.get(s.points) ?? 0) + s.share * m!.usage)
      points.set(s.nature, of)
    }
  return natures.flatMap(({ id, share = 0 }) => {
    const of = points.get(id) ?? new Map([[natureEffect(id) === 'up' ? MAX_POINTS : 0, 1]])
    const total = [...of.values()].reduce((a, b) => a + b, 0)
    return [...of].map(([p, w]) => ({ points: p, nature: id, share: (share * w) / total }))
  })
}
