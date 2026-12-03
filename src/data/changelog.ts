// The changelog (`/changelog`): a regulation's entry each (`generated/changelog/<reg>.json`, written by gen-data while
// it's the current one and kept after), what's new to it and gone since the one before, and what changed for what both
// have (`scripts/regulationChanges.ts`), with the names of every entry it mentions, as the dex may no longer have them.
// Loaded on demand, by the page alone.

import type { PokemonId } from '@/data/dex'

/** A field before and after. */
export type Change<T = unknown> = [T, T]

/** What changed for what both regulations have, by Showdown ID: each field before and after, and `text` where
 * Showdown's text of it changed (how is our note, `src/i18n/en/changes.ts`). */
export interface Changes {
  pokemon: Record<string, Partial<Record<'types' | 'stats' | 'abilities', Change>>>
  moves: Record<string, Record<string, Change | true>>
  abilities: Record<string, { text: true }>
  items: Record<string, { megas?: Change<Record<string, string>>; text?: true }>
  /** Each move's learners gained and lost, among the Pokémon both regulations have. */
  learnsets: Record<string, { gained?: PokemonId[]; lost?: PokemonId[] }>
  rules: Record<string, Change>
}

/** The categories it lists, by file name. */
export type ChangelogCategory = 'pokemon' | 'moves' | 'abilities' | 'items'

export interface Release {
  regulation: string
  previous: string
  /** When it started (ISO), which orders them. */
  date: string
  new: Partial<Record<ChangelogCategory, string[]>>
  gone: Partial<Record<ChangelogCategory, string[]>>
  changed?: Changes
  /** Every entry it mentions, by locale and category. */
  names: Record<string, Partial<Record<ChangelogCategory, Record<string, string>>> | undefined>
}

const FILES = import.meta.glob<Release>('./generated/changelog/*.json', { import: 'default' })

/** Every regulation's entry, the latest first. */
export async function loadChangelog(): Promise<Release[]> {
  const all = await Promise.all(Object.values(FILES).map((load) => load()))
  return all.sort((a, b) => b.date.localeCompare(a.date))
}

/** A regulation's entry's anchor on the changelog page: `m-d`. */
export const releaseAnchor = (regulation: string) => regulation.toLowerCase()
