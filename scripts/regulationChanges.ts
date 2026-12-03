import { createHash } from 'node:crypto'

// What changed from one regulation to the next for the entries both have: each regulation's archive keeps the facts
// of its entries (`Facts`, written by `gen-data.ts` with what it has, read back for the regulation before), and the
// two are compared (`changesBetween`) for `news.json`'s `changed`, the "Changed" tab of the app's "New in M-D". What
// Showdown's text says changed is ours to put in words (`src/i18n/en/changes.ts`); the numbers say themselves.

/** A Pokémon's facts: what its dex entry shows. */
export interface PokemonFacts {
  types: string[]
  stats: number[]
  abilities: string[]
}
/** A move's facts: its numbers, and its text's fingerprint (`hashText` of Showdown's), for what the numbers don't
 * say. */
export interface MoveFacts {
  type: string
  category: string
  power: number
  accuracy: number | true
  pp: number
  priority: number
  target: string
  hits?: number
  flags: string[]
  text: string
}
/** An ability's facts: its text's fingerprint. */
export interface AbilityFacts {
  text: string
}
/** An item's facts: the Megas it brings out, by holder, and its text's fingerprint. */
export interface ItemFacts {
  megas?: Record<string, string>
  text: string
}
/** The team rules a regulation's teams are held to (`rules.json`). */
export interface RulesFacts {
  teamSize: number
  moves: number
  speciesClause: boolean
  itemClause: number | null
  megas: number
}

/** A regulation's facts, each entry's by Showdown ID. */
export interface Facts {
  pokemon: Record<string, PokemonFacts>
  moves: Record<string, MoveFacts>
  abilities: Record<string, AbilityFacts>
  items: Record<string, ItemFacts>
  /** Each Pokémon's moves. */
  learnsets: Record<string, string[]>
  rules: RulesFacts
}

/** A field before and after. */
export type Change<T> = [T, T]

export interface Changes {
  pokemon: Record<string, { types?: Change<string[]>; stats?: Change<number[]>; abilities?: Change<string[]> }>
  /** A move's changed numbers, and `text` when Showdown's text changed: what for is a note of ours. */
  moves: Record<string, Partial<Record<Exclude<keyof MoveFacts, 'text'>, Change<unknown>>> & { text?: true }>
  abilities: Record<string, { text: true }>
  /** An item's Megas changed for a Pokémon both regulations have (those new to this one are news of their own). */
  items: Record<string, { megas?: Change<Record<string, string>>; text?: true }>
  /** Each move's learners gained and lost, among the Pokémon both regulations have. */
  learnsets: Record<string, { gained?: string[]; lost?: string[] }>
  rules: Partial<Record<keyof RulesFacts, Change<unknown>>>
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/** The fields of `a` and `b` that differ, as before and after; none when nothing does. */
function fieldChanges<T extends object>(a: T, b: T, skip: readonly string[] = []): Record<string, Change<unknown>> {
  const out: Record<string, Change<unknown>> = {}
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (skip.includes(k)) continue
    const x = (a as Record<string, unknown>)[k]
    const y = (b as Record<string, unknown>)[k]
    if (!same(x, y)) out[k] = [x ?? null, y ?? null]
  }
  return out
}

const nonEmpty = (o: object) => Object.keys(o).length > 0

/** What changed from `before` to `after` for the entries both have. */
export function changesBetween(before: Facts, after: Facts): Changes {
  const changes: Changes = { pokemon: {}, moves: {}, abilities: {}, items: {}, learnsets: {}, rules: {} }
  const both = <T>(a: Record<string, T>, b: Record<string, T>) =>
    Object.keys(b)
      .filter((id) => id in a)
      .sort()
  for (const id of both(before.pokemon, after.pokemon)) {
    const c = fieldChanges(before.pokemon[id]!, after.pokemon[id]!)
    if (nonEmpty(c)) changes.pokemon[id] = c as Changes['pokemon'][string]
  }
  for (const id of both(before.moves, after.moves)) {
    const a = before.moves[id]!
    const b = after.moves[id]!
    const c: Changes['moves'][string] = fieldChanges(a, b, ['text'])
    if (a.text !== b.text) c.text = true
    if (nonEmpty(c)) changes.moves[id] = c
  }
  for (const id of both(before.abilities, after.abilities)) {
    if (before.abilities[id]!.text !== after.abilities[id]!.text) changes.abilities[id] = { text: true }
  }
  const hadPokemon = (id: string) => id in before.pokemon && id in after.pokemon
  for (const id of both(before.items, after.items)) {
    const a = before.items[id]!
    const b = after.items[id]!
    const c: Changes['items'][string] = {}
    const megasOf = (m: Record<string, string> | undefined) =>
      Object.fromEntries(Object.entries(m ?? {}).filter(([holder]) => hadPokemon(holder)))
    if (!same(megasOf(a.megas), megasOf(b.megas))) c.megas = [megasOf(a.megas), megasOf(b.megas)]
    if (a.text !== b.text) c.text = true
    if (nonEmpty(c)) changes.items[id] = c
  }
  const learners = (f: Facts) => {
    const by = new Map<string, Set<string>>()
    for (const [mon, moves] of Object.entries(f.learnsets)) {
      if (!hadPokemon(mon)) continue
      for (const m of moves) (by.get(m) ?? by.set(m, new Set()).get(m)!).add(mon)
    }
    return by
  }
  const was = learners(before)
  const is = learners(after)
  for (const move of both(before.moves, after.moves)) {
    const a = was.get(move) ?? new Set<string>()
    const b = is.get(move) ?? new Set<string>()
    const gained = [...b].filter((m) => !a.has(m)).sort()
    const lost = [...a].filter((m) => !b.has(m)).sort()
    if (gained.length || lost.length)
      changes.learnsets[move] = { ...(gained.length && { gained }), ...(lost.length && { lost }) }
  }
  changes.rules = fieldChanges(before.rules, after.rules) as Changes['rules']
  return changes
}

/** Whether anything changed. */
export const anyChanges = (c: Changes) => Object.values(c).some(nonEmpty)

/** The entries whose text changed, as `kind:id` (the app's kinds: `move:rockslide`), each needing a note of ours. */
export const textChanged = (c: Changes): string[] => [
  ...Object.keys(c.moves)
    .filter((id) => c.moves[id]!.text)
    .map((id) => `move:${id}`),
  ...Object.keys(c.abilities).map((id) => `ability:${id}`),
  ...Object.keys(c.items)
    .filter((id) => c.items[id]!.text)
    .map((id) => `item:${id}`),
]

/** A short fingerprint of Showdown's text of an entry (`hashText` in `gen-data.ts`, the one descriptions record). */
function hashText(short: string, long: string): string {
  return createHash('sha256').update(`${short}\n${long}`).digest('hex').slice(0, 8)
}

/** A regulation's facts from its generated files (`read('moves.data.json')`): those `gen-data.ts` has just written, or
 * a past generation's, from git, for a regulation archived before its archive kept them. */
export function factsFrom(read: (file: string) => unknown): Facts {
  type Text = Record<string, { available: boolean; short?: string; long?: string }>
  const text = (file: string) => {
    const t = read(file) as Text
    return (id: string) => hashText(t[id]!.short ?? '', t[id]!.long ?? '')
  }
  const moveText = text('moves.json')
  const itemText = text('items.json')
  const abilityText = text('abilities.json')
  const abilities = read('abilities.json') as Text
  const moves = read('moves.data.json') as Record<string, Omit<MoveFacts, 'text'> & Record<string, unknown>>
  const items = read('items.data.json') as Record<string, { megas?: Record<string, string> }>
  const pokemon = read('pokemon.data.json') as Record<string, PokemonFacts>
  return {
    pokemon: Object.fromEntries(
      Object.entries(pokemon).map(([id, p]) => [id, { types: p.types, stats: p.stats, abilities: p.abilities }]),
    ),
    moves: Object.fromEntries(
      Object.entries(moves).map(([id, m]) => [
        id,
        {
          type: m.type,
          category: m.category,
          power: m.power,
          accuracy: m.accuracy,
          pp: m.pp,
          priority: m.priority,
          target: m.target,
          ...(m.hits && { hits: m.hits }),
          flags: m.flags,
          text: moveText(id),
        },
      ]),
    ),
    abilities: Object.fromEntries(
      Object.keys(abilities)
        .filter((id) => abilities[id]!.available)
        .map((id) => [id, { text: abilityText(id) }]),
    ),
    items: Object.fromEntries(
      Object.entries(items).map(([id, it]) => [id, { ...(it.megas && { megas: it.megas }), text: itemText(id) }]),
    ),
    learnsets: read('pokemon.learnsets.json') as Record<string, string[]>,
    rules: read('rules.json') as RulesFacts,
  }
}
