# Speed solver: unknown from the pickers, scrolling, a clearer answer

Written 2026-12-31. Asked for by the owner, on the immediate list with the [damage solver's rethink](damage-solver-rethink.md). Both could
be done together with their pages' wider layout, when [wider pages](../../../ideas/2026/12/wider-layouts.md) get to them. Nothing designed
or built.

The page is `/tools/compare-speeds/solver`; what it does now is in `docs/features/tools-speed.md`, its redesign in
[speed-solver.md](../../../../docs/design/pages/speed-solver.md). The setup it was seen on, Sylveon against Archaludon:

```
/tools/compare-speeds/solver?a=sylveon&anat=down&apts=0&b=archaludon&bnat=neutral&bpts=0
```

## Asked for

1. **Unknown in the pickers,** a question of the owner's: should it be there to pick from the start?
2. **The page scrolls along** as the picks are made through the steps.
3. **The opponent's likeliest build.** With the opponent's build the goal, shouldn't the answer say the most common one closest to the
   goal picked?
4. **Head to head says what it shows.** It's a heading and squares with numbers: what they are might not be obvious at once.

## What it does now

Read in the code on 2026-12-31, not run.

1. A part unknown is set in the Goal step alone. On a panel, "Unknown" is only offered as a way back, once a part that was unknown has been
   set. The damage solver's pickers do have it: "Don't know: work it out".
2. The page moves only when a step is tapped. The damage solver goes to its goal by itself once both Pokémon are in, but not on from there.
3. The answer is the Speed needed and how often the order happens. Which common builds do it is left to the lanes' blocks and Head to
   head: none is named.
4. Its heading is "Head to head" alone. Nothing written says that a square's size is how common the build or pair is, nor its color
   whether the order holds.

## To work out

- **Unknown in the pickers** reopens a decision of 2026-12-27, that what's unknown is set in one place, the Goal step. The two would have to
  agree, as the damage solver's do.
- **When to scroll,** without taking the page from someone still setting a side up: after both Pokémon, after the goal (set by default, so
  there may be nothing to wait for), after the order.
- **"The most common one closest to the goal":** the most run of the builds that do it; and when none of them does, the nearest.
- **Whether both solvers end up with the same** steps, pickers, scrolling and way to name the likeliest build.
