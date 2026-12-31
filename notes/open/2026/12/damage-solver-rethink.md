# Damage solver: rethought, the hits first

Written 2026-12-31. Asked for by the owner, on the immediate list with the [speed solver's fixes](speed-solver-fixes.md). Both could be done
together with their pages' wider layout, when [wider pages](../../../ideas/2026/12/wider-layouts.md) get to them. Nothing designed or built.

The page is `/tools/calc/solver`; what it does now is in `docs/features/tools-calc.md`.

## The case behind it

In a battle: Sylveon against a Tatsugiri at 60% HP, Tatsugiri faster. Can Quick Attack or Hyper Voice knock it out?

The solver was awkward about it. The Damage tab is faster, as the damage is there right away, but it's against one spread, and the
opponent's is unknown. What was wanted: the chance and the damage against each build, and against the likeliest one.

## Asked for

1. **The hits first.** The first thing the page asks is the hits. Only then the details of each Pokémon's set, by the goal and what's
   unknown or to be worked out.
2. **The outcome per build:** the chance and the damage against each of the opponent's builds, the likeliest one told apart. From the
   tournaments where the Pokémon has no usage data yet. In part there already, by the owner's guess: to be checked.
3. **Builds that make sense.** The one suggested for Tatsugiri was very weird: Modest, 0 HP (143) / 0 SpD (115), Choice Scarf. The owner
   asks why Lax over Modest, and why a Choice Scarf. The nature should be the one that makes the most sense for the Pokémon.
4. **A part set by unticking it is easy to miss.** In the Goal step, unticking an unknown part sets it on the Pokémon, with little to
   show for it. Its chip on the sticky band should flash, or a toast that can be dismissed say so, or both.

## Why it suggests what it does

Read in the code on 2026-12-31, not run.

- **No usage data for Tatsugiri:** it's new in Regulation M-D, which has no ladder month yet, and the regulation before didn't have it.
- **So its spreads are made up** (`extremeSpreads`, `src/lib/damageReverse.ts`): none or all of the points in each stat hit, with a nature
  lowering, leaving or raising it. All count the same, the frailest first, so of those fitting as well the frailest leads: 0 HP / 0 SpD.
- **Lax is the alphabet's.** For a nature lowering Sp. Def, the first in the list that does is taken: Lax, before Naive, Naughty and
  Rash. What the Pokémon attacks with isn't looked at.
- **The Choice Scarf isn't random, but nothing says why.** Its items do come from the tournaments (`useGapItems`), and it's the most run.
  Where the hits can't tell items apart, the first of them is given.
- **The tournaments know better.** In Regulation M-D's online ones, 46 Tatsugiri sets: Choice Scarf on 20, Focus Sash on 16. The ten most
  common builds are all Timid or Modest (`generated/tournaments/online/builds/md.json`). The solver uses the items from there, not the
  natures. Team lists have no stat points, so those still have to be guessed.

## To work out

- **How the hits go first.** The steps are Pokémon, Goal, Hits, Results (`StepBar`). A hit needs the two Pokémon, so they'd stay ahead of
  it; the goal and what's unknown would come after.
- **Whether this case is a third goal.** The two there work backwards, to the opponent's build or your spread. This one goes forwards:
  a hit not dealt yet, against a build that's unknown.
- **Several moves at once,** each with its own answer, as Quick Attack and Hyper Voice here.
- **What's known narrowing the builds:** its HP left, and that it moved first.
- **Where it stops and the Damage tab's own work starts.**
- **Stat points with no usage data:** what to go by, with the nature and the item known from the tournaments.
- **The speed solver** has the same steps and ticks. Whether it follows, with [its own fixes](speed-solver-fixes.md).
