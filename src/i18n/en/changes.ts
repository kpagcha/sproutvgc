// Our English notes on what changed in a regulation that its numbers don't say: a move, ability or item whose effect
// changed (Showdown's text of it did), by regulation and then by entry, as `kind:id`. The numbers (power, accuracy,
// stats...) the app shows on their own (`news.json`'s `changed`); `npm run gen-data` lists the entries whose text
// changed and have no note here yet. Markers as in the descriptions: `{move:taunt}`. No imports: `scripts/gen-data.ts`
// reads this file too.

/** By regulation, then by entry (`move:rockslide`). */
export const notes: Record<string, Record<string, string>> = {
  'M-D': {
    'move:rockslide': 'Its chance to make the foe(s) flinch is 20%, down from 30%.',
    'ability:stalwart': 'Its moves now also ignore substitutes.',
  },
}
