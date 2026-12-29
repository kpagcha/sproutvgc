// Which side a move is meant for, to tell a target that's likely a slip: an attack or a hindrance aimed at its user's own
// side, or a help at the other. Attacks and all status moves not listed here are meant for the other side. Kept by hand:
// Showdown's data doesn't say it.

/** Status moves that help who they're aimed at. */
const HELPS = new Set(['afteryou', 'decorate', 'floralhealing', 'healpulse', 'instruct'])
/** Those as good on either side: they heal or hurt by it, or copy, swap or rid of something it can be good to lose. */
const EITHER = new Set([
  ...['conversion2', 'curse', 'doodle', 'electrify', 'entrainment', 'forestscurse', 'gastroacid', 'guardsplit'],
  ...['guardswap', 'magicpowder', 'painsplit', 'pollenpuff', 'powersplit', 'powerswap', 'psychup', 'reflecttype'],
  ...['roleplay', 'simplebeam', 'skillswap', 'soak', 'speedswap', 'switcheroo', 'topsyturvy', 'transform', 'trick'],
  ...['trickortreat', 'worryseed'],
])

/** What's off about aiming a move at a place (Showdown's: its user's own side below 0), if anything. `kind` is Showdown's
 * for who it can be aimed at. */
export function aimSlip(move: string, kind: string | undefined, target: number): 'own' | 'other' | null {
  // Only for its own side: nothing to get wrong.
  if (EITHER.has(move) || kind === 'adjacentAllyOrSelf' || kind === 'adjacentAlly') return null
  if (HELPS.has(move)) return target > 0 ? 'other' : null
  return target < 0 ? 'own' : null
}
