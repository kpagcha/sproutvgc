// What the pickers go by for a Pokémon with no usage data in the data shown: new to the regulation, or too rare. Its
// nature, items, moves and abilities are its regulation's tournaments', from `SHARES_MIN` sets up, and its spreads those
// it ran before Champions or an estimate (`spreadEstimate.ts`), at its natures at tournaments, or, with too few sets
// there, at those it ran before. Its moves and abilities are never guessed. Kept apart from the usage data, which the
// rankings and averages are made of: a page asks for it by Pokémon (`usePickData`).

import type { PokemonId } from '@/data/dex'
import type { MetaData, PokemonMeta } from '@/data/meta'
import type { PastData } from '@/data/past'
import { t, type MessageKey } from '@/i18n'
import { mostlyFrom, SHARES_MIN, withSpreads, type TournamentMeta } from '@/lib/tournamentMeta'

/** A Pokémon with no usage data: its sets at tournaments, whether they're enough, and its entry, if anything's known. */
export interface Filled {
  sets: number
  enough: boolean
  entry: PokemonMeta | undefined
}

export function fillIn(id: PokemonId, data: MetaData, at: TournamentMeta | null, past: PastData): Filled {
  const own = at?.data[id]
  const sets = own?.teams ?? 0
  const enough = sets >= SHARES_MIN
  if (own && enough) return { sets, enough, entry: withSpreads(id, own, data, past) }
  const before = past[id]
  if (!before) return { sets, enough, entry: undefined }
  const natures = Object.entries(before).map(([nature, x]) => ({ id: nature, share: x.share }))
  return { sets, enough, entry: withSpreads(id, { rank: Infinity, natures }, data, past) }
}

/** A note on data that isn't the Pokémon's usage data (`SourceNote`): what's missing, then where it's from instead. */
export interface Source {
  lead: string
  text?: string
  /** Not this game's, or an estimate. */
  rough?: boolean
}

/** What a list of its parts is from: its `natures`, its stat `points` (at `nature`, when given), or its `parts`, its
 * items, moves and abilities. */
export function sourceOf(f: Filled, of: 'parts' | 'natures' | 'points', nature?: string | null): Source {
  const lead = t(f.enough ? 'source.noUsage' : f.sets ? 'source.few' : 'source.none')
  if (!f.entry) return { lead }
  if (of === 'points') {
    const from = (nature && f.entry.spreadsFrom?.[nature]) || mostlyFrom(f.entry)
    if (!from) return { lead }
    return { lead, text: t(f.enough ? (`source.points.${from}` as MessageKey) : 'source.before'), rough: true }
  }
  if (f.enough) return { lead, text: t('source.tournaments') }
  return of === 'natures' ? { lead, text: t('source.naturesBefore'), rough: true } : { lead }
}

/** Its spreads in the order to offer them: those at the nature it has first. */
export const spreadsAt = (m: PokemonMeta | undefined, nature: string | null) => {
  const all = m?.spreads ?? []
  return m?.spreadsFrom && nature
    ? [...all.filter((s) => s.nature === nature), ...all.filter((s) => s.nature !== nature)]
    : all
}
