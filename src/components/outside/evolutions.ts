import { availableIds } from '@/data/dex'
import { dexPokemon, outsideIds, type DexId } from '@/data/outside'

/** A Pokémon in an evolutionary family, and what it evolves into. */
export interface Branch {
  id: string
  kids: Branch[]
}

/**
 * A Pokémon's whole evolutionary family, from its first stage, or null when it neither evolves nor evolves from
 * anything. With `legal`, the regulation's Pokémon alone, as a legal Pokémon's page shows them; else either set, for a
 * Not legal one's (once they're loaded).
 *
 * A legal Pokémon's record names its legal relatives alone, a Not legal one's both sets, so the links come from both
 * sides: each record's evolutions and what it evolves from.
 */
export function evolutionTree(current: string, legal: boolean): Branch | null {
  const ids: DexId<'pokemon'>[] = [...availableIds('pokemon'), ...(legal ? [] : outsideIds('pokemon'))]
  const has = new Set<string>(ids)
  const prevo = new Map<string, string>()
  const evos = new Map<string, Set<string>>()
  const link = (from: string, to: string) => {
    if (!has.has(from) || !has.has(to)) return
    prevo.set(to, from)
    evos.set(from, (evos.get(from) ?? new Set()).add(to))
  }
  for (const id of ids) {
    const p = dexPokemon(id)
    if (!p) continue
    if (p.prevo) link(p.prevo, id)
    for (const e of p.evos ?? []) link(id, e)
  }
  let root = current
  for (const seen = new Set<string>(); prevo.has(root) && !seen.has(root); root = prevo.get(root)!) seen.add(root)
  if (root === current && !evos.has(root)) return null
  const grow = (id: string, depth: number): Branch => ({
    id,
    kids: depth > 4 ? [] : [...(evos.get(id) ?? [])].sort().map((k) => grow(k, depth + 1)),
  })
  return grow(root, 0)
}
