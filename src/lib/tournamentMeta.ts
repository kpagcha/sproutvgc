// A new Pokémon's meta page while there's no usage data of it: what its tournament sets run, in the shape the page draws
// (`PokemonMeta`), from its regulation's counts, the official events' and the unofficial ones' added up (`loadSets`; no
// standings loaded). Team lists give no stat points, so its spreads and
// Speeds are its past ones or an estimate (`withSpreads`).
// Its shares are only told from `SHARES_MIN` sets up: fewer say little of how it's played.

import type { AbilityId, ItemId, MoveId, PokemonId } from '@/data/dex'
import type { MetaData, PokemonMeta, Share } from '@/data/meta'
import { POKEMON } from '@/data/pokemon'
import { loadSets, type EventsPicked, type OnlineParts } from '@/data/tournaments'
import type { PastData } from '@/data/past'
import { estimateSpreads, type SpreadsFrom } from '@/lib/spreadEstimate'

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

/** A Pokémon's entry at the tournaments with the spreads and Speeds its team lists don't give (`estimateSpreads`), out of
 * its past ones and the usage data shown. */
export function withSpreads(id: PokemonId, m: PokemonMeta, data: MetaData, past: PastData): PokemonMeta {
  const { spreads, speeds, from } = estimateSpreads(id, m, data, past[id], POKEMON)
  return { ...m, spreads, speeds, spreadsFrom: from }
}

/** Where most of an entry's sets have their spreads from: undefined for its own. */
export function mostlyFrom(m: PokemonMeta | undefined): SpreadsFrom | undefined {
  const shares = new Map<SpreadsFrom, number>()
  for (const n of m?.natures ?? []) {
    const from = m!.spreadsFrom?.[n.id]
    if (from) shares.set(from, (shares.get(from) ?? 0) + (n.share ?? 0))
  }
  return [...shares].sort((a, b) => b[1] - a[1])[0]?.[0]
}
