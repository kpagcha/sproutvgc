// A Pokémon's most common sets, as a team builder's slot has them (`Member`): what the damage calculator's sides and the
// team builder's slots can load rather than be put together a part at a time. Whole sets come from the tournaments'
// team lists (`TournamentBuilds`, `useTournamentBuilds`), the only data with an item, ability, nature and moves run
// together; the ladder's stats count each part on its own, so they fill in what a list doesn't say: the stat points (its
// most common spread at that nature), and the moves' order (the most used first).

import type { PokemonId } from '@/data/dex'
import { ITEMS } from '@/data/items'
import type { Build, MetaData } from '@/data/meta'
import { MOVES } from '@/data/moves'
import { POKEMON } from '@/data/pokemon'
import type { RegulationBuilds } from '@/data/tournaments'
import { emptyMember, MOVE_SLOTS, type Member, type Points } from '@/lib/team'

export const isMega = (id: PokemonId) => !!POKEMON[id]?.mega && !!POKEMON[id]?.battleOnly

/** Each Pokémon's whole sets at the tournaments, by Pokémon (a Mega its own). */
export type TournamentBuilds = Partial<Record<PokemonId, RegulationBuilds>>

/** A set as the tournaments have it, with its share of the Pokémon's sets there. */
export interface CommonSet {
  member: Member
  share: number
}

/** The Pokémon a set is of, and whether it's a Mega (the Pokémon it changes from holding its stone). */
function baseOf(id: PokemonId) {
  const mega = isMega(id)
  return { mega, base: mega ? POKEMON[id].battleOnly! : id }
}

/** A Pokémon's most used ability in the data; with none of it there, its only one, else none: which isn't known. With no
 * data at all, its first. */
function usualAbility(base: PokemonId, data: MetaData | null | undefined) {
  const abilities = POKEMON[base].abilities
  const used = data?.[base]?.abilities?.[0]?.id
  return used ?? (!data || data[base] || abilities.length === 1 ? (abilities[0] ?? null) : null)
}

/** A whole set from the tournaments as a slot: its item (a Mega's stone), ability, nature and moves, the moves in the
 * ladder's order, the most used first; its stat points the ladder's most common spread at its nature. */
function memberOf(id: PokemonId, b: Build, data: MetaData | null | undefined): Member {
  const { mega, base } = baseOf(id)
  const entry = data?.[id]
  const m: Member = { ...emptyMember(), pokemon: base }
  const abilities = POKEMON[base].abilities
  m.ability = b.ability && abilities.includes(b.ability) ? b.ability : usualAbility(base, data)
  m.item = mega ? (POKEMON[id].item ?? null) : b.item && ITEMS[b.item] ? b.item : null
  const spreads = entry?.spreads ?? []
  // A spread filled in (`spreadsFrom`) is only ever given at its own nature.
  const at = b.nature ? spreads.find((s) => s.nature === b.nature) : undefined
  const spread = at ?? (entry?.spreadsFrom && b.nature ? undefined : spreads[0])
  m.nature = b.nature ?? spread?.nature ?? null
  if (spread) m.points = [...spread.points] as Points
  const rank = new Map((entry?.moves ?? []).map((x, i) => [x.id, i]))
  const moves = b.moves.filter((x) => MOVES[x]).sort((x, y) => (rank.get(x) ?? 99) - (rank.get(y) ?? 99))
  m.moves = Array.from({ length: MOVE_SLOTS }, (_, i) => moves[i] ?? null)
  return m
}

/** A Pokémon's most common whole sets at the tournaments, `n` at most, the most run first; none where it has none. */
export function commonSets(
  id: PokemonId,
  data: MetaData | null | undefined,
  builds: TournamentBuilds | null | undefined,
  n = 3,
): CommonSet[] {
  if (!POKEMON[id]) return []
  return (builds?.[id]?.builds ?? [])
    .filter((b) => b.moves.length)
    .slice(0, n)
    .map((b) => ({ member: memberOf(id, b, data), share: b.share }))
}

/** A Pokémon's most common set: its most common whole set at the tournaments; with none there, each part the ladder's
 * most used (its item, ability, spread, and its four most used moves, which needn't be run together). A Mega is the
 * Pokémon it changes from holding its stone. With no meta, or none of it, the Pokémon alone, with its only ability if it
 * has one. */
export function commonMember(
  id: PokemonId,
  data: MetaData | null | undefined,
  builds?: TournamentBuilds | null,
): Member {
  const whole = commonSets(id, data, builds, 1)[0]
  if (whole) return whole.member
  const { mega, base } = baseOf(id)
  const entry = data?.[id]
  const m: Member = { ...emptyMember(), pokemon: base }
  m.ability = usualAbility(base, data)
  if (mega) m.item = POKEMON[id].item ?? null
  else m.item = entry?.items?.find((x) => ITEMS[x.id])?.id ?? null
  const spread = entry?.spreads?.[0]
  if (spread) {
    m.nature = spread.nature
    m.points = [...spread.points] as Points
  } else m.nature = entry?.natures?.[0]?.id ?? null
  const moves = (entry?.moves ?? []).map((x) => x.id).filter((x) => MOVES[x])
  m.moves = Array.from({ length: MOVE_SLOTS }, (_, i) => moves[i] ?? null)
  return m
}

/** The forme whose common sets there are to load for a Pokémon just picked: its own, a Mega apart from the Pokémon it
 * changes from, as the tournaments count them and the pickers list them; none when the tournaments have no whole sets
 * of it. */
export const commonForme = (id: PokemonId, builds: TournamentBuilds | null | undefined): PokemonId | undefined =>
  builds?.[id]?.builds.some((b) => b.moves.length) ? id : undefined
