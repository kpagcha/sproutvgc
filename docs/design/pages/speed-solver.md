# Speed solver: redesign

The Speed solver (`/tools/compare-speeds/solver`). The whole site's redesign is in [handoff.md](../handoff.md); the page it's a tab
beside, in [speed.md](speed.md). Written 2026-12-27.

In progress. What stands out: **the Speed or points needed**.

## Decided by the owner

- 2026-12-26: the three phases run through, each shown in the artifact. Phase 3 is a mockup, built only once picked.

Taken on by the recommendation given with the audit, for the owner to confirm: **Known / Work out goes**, as on the damage solver.
What's unknown is set in one place, the Goal step.

## Phase 1: the audit, and what came of it

2026-12-26, from the code and from ten states at 1100, 920, 390 and 360px.

1. The answer wasn't what stood out: the largest line was how often the order happens. Now it's a sentence, the page's largest
   line, its Speed in the side's color.
2. It was off the first screen, at 858px of 900. Not settled by phase 1, which made the page taller.
3. With both worked out there was no answer, two hints in its place. It's now against the other's most common Speed, until another
   is read on its lane.
4. What's worked out was set in two places, and "Custom" covered the gap. Two goals, and ticks under them (`SpeedGoal`).
5. The steps were in the results' band and scrolled away. The damage solver's `StepBar`: Pokémon, Goal, Order, Results.
6. The map was harder to read than the race. Redrawn as one (`SpeedMap`): each Pokémon stands at its Speed, the one worked out at the
   nearest one that does it. The race itself doesn't fit, as one worked out has a range and nothing to drag.
7. An order out of reach was said three times. Once, with how near it gets; no builds under it.
8. Head to head's tiles are one size.
9. Colored left edges, the boxed callout, hard shadows on the order's buttons and the steps: gone.
10. The two sides' editors are the comparison's own layout: nature beside points, common builds always there, so both are as tall.

## Where things are

- `src/components/SpeedReverse.vue`: the panel of the goal, the order and the results; what the answer says (`answer`, `sentence`).
- `src/components/SpeedGoal.vue`: the goal and what's unknown.
- `src/components/SpeedMap.vue`: the track. `src/components/SpeedPairs.vue`: Head to head.
- `src/components/SpeedEditor.vue` (`work`): a side's settings, shared with the comparison and the order.
- `src/views/SpeedCompareView.vue`: the steps, the bands, what the goal writes to the URL (`setGoal`).
- `src/lib/speedReverse.ts`: what could be, worked out.

## Links to look at

After the dev server's address:

```
Your build
/tools/compare-speeds/solver?a=garchomp&anat=neutral&apts=0&b=basculegion&bnat=neutral&bpts=32&first=a&awork=nat,pts&bwork=none

Your build against every build of it
/tools/compare-speeds/solver?a=garchomp&anat=neutral&apts=0&b=basculegion&bnat=neutral&bpts=32&first=a&awork=nat,pts&bwork=nat,pts

Opponent's build
/tools/compare-speeds/solver?a=garchomp&anat=neutral&apts=0&b=basculegion&bnat=neutral&bpts=32&first=b&bwork=nat,pts

Out of reach
/tools/compare-speeds/solver?a=incineroar&anat=neutral&apts=0&b=whimsicott&bnat=up&bpts=32&first=a&awork=nat,pts&bwork=none

Everything on, under Trick Room
/tools/compare-speeds/solver?a=garchomp&anat=up&apts=32&amods=tailwind,scarf&astage=1&b=basculegion&bnat=up&bpts=32&bmods=paralysis&bstage=-1&trickroom=1&first=b&awork=nat,pts&bwork=nat,pts
```
