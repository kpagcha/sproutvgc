import { TYPE_COLORS } from '@/data/typeColors'
import type { TypeId } from '@/data/types'

/** The angle that draws the slant of the team builder's slots: half as much across as up. */
export const SLANT = '116.6deg'

/** A Pokémon's two colors: its types', or its only one's and a darker shade of it. */
export function typeColors(types: readonly TypeId[]): [string, string] {
  const a = TYPE_COLORS[types[0]!]
  return [a, types[1] ? TYPE_COLORS[types[1]] : `color-mix(in srgb, ${a}, #000000 20%)`]
}

/** The ground behind a Pokémon in the team builder (`TeamSlot`), as a CSS `background`: its types' colors, flat, one
 *  stepping into the other across two bands cut on the slant, between `from` and `to` percent of the way across. Empty
 *  with no type. */
export function typeBands(types: readonly TypeId[], from: number, to: number): string {
  if (!types.length) return ''
  const [a, b] = typeColors(types)
  const step = (part: number) => `color-mix(in srgb, ${a}, ${b} ${part}%)`
  const mid = (from + to) / 2
  // Each step's edge over a little, for it not to be jagged.
  return `linear-gradient(${SLANT}, ${a} ${from}%, ${step(33)} ${from + 0.4}% ${mid}%, ${step(67)} ${mid + 0.4}% ${to}%, ${b} ${to + 0.4}%)`
}
