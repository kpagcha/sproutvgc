# Battle simulator: genders, and Ditto and Hisuian Zoroark tested

Written 2026-12-31. Asked for by the owner, on the immediate list. Nothing built nor tested yet. It hangs on nothing else there, wider pages
included.

The page is `/tools/simulator`; what it does now is in `docs/features/tools-simulator.md`.

## Genders

**The gap:** a Pokémon's gender can't be set, for those that have one to set.

What it does now, read in the code on 2026-12-31:

- A set has no gender. One pasted with "(M)" or "(F)" loses it (`src/lib/pokepaste.ts`).
- It's a roll of the leads' step (`genderOf`, `src/lib/sim/engine.ts`), and only when a Pokémon in the battle has Attract, Cute Charm or
  Rivalry. With none of them, it's the likelier of the two, male when even, and isn't said anywhere.
- One whose species has a single gender, or none, has its own already.

To work out:

- Where it's set: on the set, with its item and nature, or still at the leads. Whether the roll stays for one left unsaid.
- Where it's shown, on the field and in the log, without adding to a field already full.
- Whether a paste's is kept, and whether the team builder has it too, so that a saved team brings its own.
- The battle's link (`src/lib/sim/pack.ts`) has the gender as a roll now. Links already shared have to keep opening.
- The damage calculator knows no genders either, so Rivalry changes nothing there (`src/lib/damage.ts`). Whether it follows.

## Ditto and Hisuian Zoroark

To be tested in battles played out. Both are in Regulation M-D. Transform, Imposter and Illusion were part of the check that plays every
legal move and ability (`npm run sim-check`), but neither Pokémon has cases of its own there.

**Ditto** (Imposter, Transform):

- Coming in as a lead and later on, across from an empty place, a Substitute, another Ditto or a Zoroark under Illusion.
- What it copies: moves at 5 PP, stats but HP, stat changes, types, ability, the Speed shown and its place in the order. A Choice Scarf on it.
- Its choices: the copied moves, their damage and their targets.
- Copying a Mega: whether it's offered Mega Evolution. Going back to itself on switching out.
- The log, Watch again, Undo and Go back across a transformation.

**Hisuian Zoroark** (Illusion):

- The page names it as itself from the start, on purpose, as both sides are known (`unmask`, `engine.ts`). To be judged: whether the
  field should say who it looks like, as the opponent sees that one.
- Illusion ending on a hit, and what the field and the log say of it. Not ending by damage that isn't a hit.
- Who it looks like: the last of those brought, as they're ordered; that one fainted, or Mega Evolved.
- Damage, types and immunities by what it is, Normal and Ghost, not by who it looks like.
