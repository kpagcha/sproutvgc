import { cellStyle } from '@/lib/sprites'
import { familyMembers, OUTSIDE_SHEETS, type FamilyMember } from '@/data/outside'

/** A Pokémon in an evolutionary family, and what it evolves into; a Not legal one with its name and icon as given. */
export interface Branch {
  id: string
  kids: Branch[]
  /** A Not legal one's name and icon (its cell on the Not legal sheet), as the family file has them. */
  name?: string
  icon?: Record<string, string>
}

/**
 * A Pokémon's whole evolutionary family across both sets, legal or Not legal, from its first stage, or null when it
 * neither evolves nor evolves from anything: from `outside/families.json` (`loadFamilies`, which the router loads
 * before a Pokémon's page opens), so a legal Pokémon's page needs none of the Not legal records. With `has`, only the
 * members it keeps.
 */
export function evolutionTree(current: string, has: (id: string) => boolean = () => true): Branch | null {
  const all = familyMembers()
  // Those `has` keeps (a generation's games' alone, on a page of that generation's): a member it leaves out leaves its
  // evolutions to the one before it (Pichu's out in Gen 1, so Pikachu starts the family).
  const members: Record<string, FamilyMember> = {}
  for (const [id, m] of Object.entries(all)) {
    if (!has(id)) continue
    let prevo = m.prevo
    while (prevo && !has(prevo)) prevo = all[prevo]?.prevo
    members[id] = { ...m, prevo }
  }
  if (!members[current]) return null
  const evos = new Map<string, string[]>()
  for (const [id, m] of Object.entries(members)) if (m.prevo) evos.set(m.prevo, [...(evos.get(m.prevo) ?? []), id])
  // Alone once the rest are left out (Scyther in Gen 1): no family.
  if (!members[current].prevo && !evos.has(current)) return null
  let root = current
  for (const seen = new Set<string>(); members[root]?.prevo && !seen.has(root); root = members[root]!.prevo!)
    seen.add(root)
  const grow = (id: string, depth: number): Branch => {
    const m = members[id]
    return {
      id,
      kids: depth > 4 ? [] : (evos.get(id) ?? []).sort().map((k) => grow(k, depth + 1)),
      ...(m?.name && { name: m.name }),
      ...(m?.icon !== undefined && { icon: cellStyle('pokemon', m.icon, 1, OUTSIDE_SHEETS.pokemon) }),
    }
  }
  return grow(root, 0)
}
