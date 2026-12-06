// A new regulation's newcomers: what's in play at its online events while it has had no official one, and what the
// data shown (the regulation before's, standing in, or its own first month) doesn't have. The only data of the new
// regulation then, kept apart from the trends (many small, uneven events: no "how much" is read from them, only that
// it's there). Once its first official event is in, its teams make the tournaments' trends, and this goes.
//
// What's counted, from the online sets in parts (`loadOnlineSets`):
// - Pokémon: on `MON_MIN` of the teams or more, and under `WAS_MAX` usage in the data shown (none, for one new to the
//   regulation).
// - Moves, items and abilities: their usage at the online events, as the rankings count it (`entryUsage.ts`: each
//   Pokémon's share of teams times the share of its sets running it; moves per Pokémon), on `ENTRY_MIN` or more, and
//   under `ENTRY_WAS_MAX` in the data shown.
// - A Pokémon's new picks (`pairs`): a move, item or ability on `PAIR_MIN` of its online sets or more (of `MIN_SETS` at
//   least), that its sets in the data shown run on under `WAS_MAX` of them (none, for a Pokémon with no data there):
//   Assault Vest on Rillaboom.
// A Mega's ability, as team lists give it, is its base forme's (Charizard's Blaze for its Mega Y's Drought): those it
// can't have left out.

import { available, type PokemonId, type Ref } from '@/data/dex'
import type { MetaData } from '@/data/meta'
import { t } from '@/i18n'
import { refName } from '@/i18n/refName'
import type { NamedLocation } from '@/lib/links'
import { POKEMON } from '@/data/pokemon'
import { isNew } from '@/data/regulationNews'
import { eventsOf, hasOnlineSets, type OnlineParts, type OnlineSets } from '@/data/tournaments'
import { standings, type UsageField } from '@/lib/entryUsage'

export const MON_MIN = 0.02
export const WAS_MAX = 0.01
export const ENTRY_MIN = 0.01
export const ENTRY_WAS_MAX = 0.005
export const PAIR_MIN = 0.15
export const MIN_SETS = 10

/** Whether a regulation's newcomers are told: it has online events in parts and no official event yet. */
export const newcomersShown = (regulation: string | undefined): regulation is string =>
  !!regulation && hasOnlineSets(regulation) && !eventsOf(regulation).length

export type PartKind = 'item' | 'ability' | 'move'
export const FIELDS: readonly { kind: PartKind; field: UsageField }[] = [
  { kind: 'item', field: 'items' },
  { kind: 'ability', field: 'abilities' },
  { kind: 'move', field: 'moves' },
]
export const fieldOf = (kind: PartKind): UsageField => FIELDS.find((f) => f.kind === kind)!.field

/** A Pokémon's online counts of a part, those it can have alone for abilities. */
function partsOf(id: PokemonId, p: OnlineParts, kind: PartKind): [string, number][] {
  const counts = Object.entries(p[fieldOf(kind)]) as [string, number][]
  const ref = (x: string) => ({ kind, id: x }) as Ref
  const can = kind === 'ability' ? new Set<string>(POKEMON[id]?.abilities ?? []) : null
  return counts.filter(([x]) => available(ref(x)) && (!can || can.has(x)))
}

/** A newcomer Pokémon: its teams online, and whether it's new to the regulation. */
export interface NewPokemon {
  id: PokemonId
  teams: number
  fresh: boolean
}
export function newPokemon(sets: OnlineSets, d: MetaData): NewPokemon[] {
  return (Object.entries(sets.pokemon) as [PokemonId, OnlineParts][])
    .filter(([id, p]) => POKEMON[id] && p.teams / sets.teams >= MON_MIN && (d[id]?.usage ?? 0) < WAS_MAX)
    .map(([id, p]) => ({ id, teams: p.teams, fresh: isNew('pokemon', id) }))
    .sort((a, b) => b.teams - a.teams)
}

/** A newcomer move, item or ability: its usage online (only to order them), the Pokémon running it most there, and
 * whether it's new to the regulation. */
export interface NewEntry {
  kind: PartKind
  id: string
  usage: number
  users: PokemonId[]
  fresh: boolean
}
/** Each entry's usage online, and its Pokémon by the teams they bring it. */
function onlineUsage(sets: OnlineSets, kind: PartKind) {
  const by = new Map<string, { usage: number; users: { id: PokemonId; n: number }[] }>()
  let scale = 0
  for (const [id, p] of Object.entries(sets.pokemon) as [PokemonId, OnlineParts][]) {
    if (!p.sets || !POKEMON[id]) continue
    scale += p.teams / sets.teams
    for (const [x, n] of partsOf(id, p, kind)) {
      const e = by.get(x) ?? { usage: 0, users: [] }
      e.usage += (p.teams / sets.teams) * (n / p.sets)
      e.users.push({ id, n: (p.teams * n) / p.sets })
      by.set(x, e)
    }
  }
  // Moves per Pokémon, as `scaleOf` counts them.
  const s = kind === 'move' ? scale || 1 : 1
  return new Map([...by].map(([x, e]) => [x, { usage: e.usage / s, users: e.users }]))
}
export function newEntries(sets: OnlineSets, d: MetaData, kind: PartKind): NewEntry[] {
  const was = standings(d, fieldOf(kind)).usage
  return [...onlineUsage(sets, kind)]
    .filter(([x, e]) => e.usage >= ENTRY_MIN && (was.get(x) ?? 0) < ENTRY_WAS_MAX)
    .map(([x, e]) => ({
      kind,
      id: x,
      usage: e.usage,
      users: e.users
        .sort((a, b) => b.n - a.n)
        .slice(0, 3)
        .map((u) => u.id),
      fresh: isNew(kind, x),
    }))
    .sort((a, b) => b.usage - a.usage)
}

/** A Pokémon's new pick: a move, item or ability its online sets run that its sets in the data shown don't, with the
 * sets running it online (to order them) and whether the Pokémon has data shown at all. */
export interface NewPair {
  pokemon: PokemonId
  kind: PartKind
  id: string
  sets: number
  /** The Pokémon has data in the data shown (else every pick of it is new, said apart). */
  known: boolean
  fresh: boolean
}
export function newPairs(
  sets: OnlineSets,
  d: MetaData,
  only: { pokemon?: PokemonId; kind?: PartKind; id?: string } = {},
): NewPair[] {
  const out: NewPair[] = []
  for (const [mon, p] of Object.entries(sets.pokemon) as [PokemonId, OnlineParts][]) {
    if ((only.pokemon && mon !== only.pokemon) || !POKEMON[mon] || p.sets < MIN_SETS) continue
    const m = d[mon]
    for (const { kind, field } of FIELDS) {
      if (only.kind && kind !== only.kind) continue
      const shown = new Map((m?.[field] ?? []).map((x) => [x.id as string, x.share ?? 0]))
      for (const [x, n] of partsOf(mon, p, kind)) {
        if ((only.id && x !== only.id) || n / p.sets < PAIR_MIN || (shown.get(x) ?? 0) >= WAS_MAX) continue
        out.push({ pokemon: mon, kind, id: x, sets: n, known: !!m, fresh: isNew(kind, x) })
      }
    }
  }
  return out.sort((a, b) => b.sets - a.sets)
}

/** A row of the newcomers' panel (`NewcomersPanel`): a Pokémon, an entry, or the two (a Pokémon's new pick), an
 * entry's Pokémon running it most, and whether it's new to the regulation. */
export interface NewcomerRow {
  key: string
  to: NamedLocation
  mon?: PokemonId
  entry?: { kind: PartKind; id: string }
  users?: readonly PokemonId[]
  fresh?: boolean
  tip?: string
}
export interface NewcomerColumn {
  key: string
  title: string
  tip?: string
  rows: NewcomerRow[]
}

const META_ROUTE = { pokemon: 'metaPokemon', item: 'metaItem', ability: 'metaAbility', move: 'metaMove' } as const
const toMon = (id: PokemonId): NamedLocation => ({ name: META_ROUTE.pokemon, params: { id } })
const toEntry = (kind: PartKind, id: string): NamedLocation => ({ name: META_ROUTE[kind], params: { id } })
const ENTRY_TITLES = { item: 'newcomers.items', ability: 'newcomers.abilities', move: 'newcomers.moves' } as const

const monRow = (s: OnlineSets, n: NewPokemon): NewcomerRow => ({
  key: n.id,
  to: toMon(n.id),
  mon: n.id,
  fresh: n.fresh,
  tip: t('newcomers.teamsTip', { n: n.teams, teams: s.teams }),
})
const pairRow = (s: OnlineSets, p: NewPair, show: 'both' | 'entry' | 'mon'): NewcomerRow => ({
  key: `${p.pokemon}:${p.kind}:${p.id}`,
  to: show === 'entry' ? toEntry(p.kind, p.id) : toMon(p.pokemon),
  mon: show === 'entry' ? undefined : p.pokemon,
  entry: show === 'mon' ? undefined : { kind: p.kind, id: p.id },
  fresh: show === 'mon' ? isNew('pokemon', p.pokemon) : p.fresh,
  tip: t('newcomers.setsTip', { n: p.sets, sets: s.pokemon[p.pokemon]!.sets }),
})

/** A rankings tab's columns: the Pokémon, moves, items or abilities in play, then the new picks of the Pokémon already
 * in the data shown (a new one's every pick is new: its own column says it), each leading to the Pokémon's meta page;
 * on an entry's tab, those of entries not new to the meta themselves (their column has them). */
export function rankingColumns(s: OnlineSets, d: MetaData, list: 'pokemon' | PartKind): NewcomerColumn[] {
  if (list === 'pokemon')
    return [
      {
        key: 'pokemon',
        title: t('newcomers.pokemon'),
        tip: t('newcomers.pokemonTip'),
        rows: newPokemon(s, d).map((n) => monRow(s, n)),
      },
      {
        key: 'picks',
        title: t('newcomers.picks'),
        tip: t('newcomers.picksTip'),
        rows: newPairs(s, d)
          .filter((p) => p.known)
          .map((p) => pairRow(s, p, 'both')),
      },
    ]
  const entries = newEntries(s, d, list)
  const own = new Set(entries.map((e) => e.id))
  return [
    {
      key: 'entries',
      title: t(ENTRY_TITLES[list]),
      tip: t('newcomers.entriesTip'),
      rows: entries.map((e) => ({
        key: e.id,
        to: toEntry(list, e.id),
        entry: { kind: list, id: e.id },
        users: e.users,
        fresh: e.fresh,
      })),
    },
    {
      key: 'picks',
      title: t(list === 'item' ? 'newcomers.holders' : 'newcomers.users'),
      tip: t('newcomers.usersTip'),
      rows: newPairs(s, d, { kind: list })
        .filter((p) => p.known && !own.has(p.id))
        .map((p) => pairRow(s, p, 'both')),
    },
  ]
}

/** A Pokémon's meta page's: what its sets run there that they don't in the data shown, a column per kind; for one with
 * no data shown, only what's new to the regulation, and a line saying it's new to the meta itself. */
export function pokemonColumns(
  s: OnlineSets,
  d: MetaData,
  id: PokemonId,
): { lead?: string; columns: NewcomerColumn[] } {
  const known = !!d[id]
  const pairs = newPairs(s, d, { pokemon: id }).filter((p) => known || p.fresh)
  const mon = newPokemon(s, d).some((n) => n.id === id)
  return {
    lead: mon ? t('newcomers.monLead', { name: refName({ kind: 'pokemon', id }) }) : undefined,
    columns: FIELDS.map(({ kind }) => ({
      key: kind,
      title: t(ENTRY_TITLES[kind]),
      rows: pairs.filter((p) => p.kind === kind).map((p) => pairRow(s, p, 'entry')),
    })),
  }
}

/** A move's, item's or ability's meta page's: the Pokémon running it there that don't in the data shown, and a line
 * saying it's new to the meta itself when it is. */
export function entryColumns(
  s: OnlineSets,
  d: MetaData,
  kind: PartKind,
  id: string,
): { lead?: string; columns: NewcomerColumn[] } {
  const own = newEntries(s, d, kind).some((e) => e.id === id)
  return {
    lead: own ? t('newcomers.entryLead', { name: refName({ kind, id } as Ref) }) : undefined,
    columns: [
      {
        key: 'users',
        title: t(kind === 'item' ? 'newcomers.holders' : 'newcomers.users'),
        tip: t('newcomers.usersTip'),
        rows: newPairs(s, d, { kind, id }).map((p) => pairRow(s, p, 'mon')),
      },
    ],
  }
}
