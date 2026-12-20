import { t } from '@/i18n'
import { split, type Marks } from '@/lib/search'
import { cellStyle } from '@/lib/sprites'
import {
  dexItem,
  dexPokemon,
  generationsOf,
  loadGenerations,
  loadOutside,
  outsideIds,
  outsideName,
  outsideText,
  OUTSIDE_SHEETS,
  type OutsideKind,
} from '@/data/outside'

// The site's search's Not legal entries (`useSearch` with `outside`, the home and area pages' search alone, loading this
// on demand): one result each, whatever the generations that have it, named after the latest of them. Each carries
// what the search shows of it, so the search knows nothing of where it's from: its icon's style (from the Not legal
// sheets), Showdown's short text, and the latest generation's tag ("8 Sword/Shield").

export interface OutsideHit {
  id: string
  name: string
  parts: Marks
  icon?: Record<string, string>
  short: string
  gen?: string
}

/** Loads the Not legal entries and which generations each is in, once. */
export const loadOutsideSearch = () => Promise.all([loadOutside(), loadGenerations()]).then(() => undefined)

/** A category's Not legal entries whose name matches the folded query `q`; formes that only look different left out. */
export function outsideHits(kind: OutsideKind, q: string): OutsideHit[] {
  return outsideIds(kind).flatMap((id) => {
    if (kind === 'pokemon' && dexPokemon(id as never)?.cosmetic) return []
    const name = outsideName(kind, id)
    const parts = split(name, q)
    if (!parts) return []
    const latest = generationsOf(kind, id).at(-1)
    const icon =
      kind === 'pokemon'
        ? cellStyle('pokemon', dexPokemon(id as never)!.icon, 1, OUTSIDE_SHEETS.pokemon)
        : kind === 'item'
          ? cellStyle('items', dexItem(id as never)!.icon, 1, OUTSIDE_SHEETS.item)
          : undefined
    return [
      {
        id,
        name,
        parts,
        icon,
        short: kind === 'pokemon' ? '' : (outsideText(kind, id)?.short ?? ''),
        gen: latest ? `${latest} ${t(`gen.games.${latest}`)}` : undefined,
      },
    ]
  })
}
