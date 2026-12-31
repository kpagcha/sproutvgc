# Speed solver: redesign

The Speed solver (`/tools/compare-speeds/solver`). The whole site's redesign is in [handoff.md](../handoff.md); the page it's a tab
beside, in [speed.md](speed.md). Written 2026-12-27.

Done, called so by the owner on 2026-12-27, after its three phases. Four things asked for since, not started:
[speed-solver-fixes.md](../../../notes/open/2026/12/speed-solver-fixes.md). What stands out: **the Speed or points needed**.

## Decided by the owner

- 2026-12-27: phase 3 waits for the owner's word. It's a mockup, built only once picked.
- 2026-12-27: each nature a row with a bar of its points took too much room. One line of joined cells, words alone.
- 2026-12-27: Head to head keeps its squares, as large as how common the pair is. Tiles of one size were turned down.
- 2026-12-27: a mark selected on either lane moves its Pokémon there, one rule for both. The one worked out stayed at its answer
  before, which read as odd; the sentence, the wash and its number still say it.
- 2026-12-27: the opponent can be known in part when yours is the goal. Known build and All builds, two choices for four states, became the
  ticks yours has; a part set on a panel from unknown has a chip taking it back.
- 2026-12-27: the goal and the order stay stacked. Side by side, they broke the steps' order down the page.

Taken on by the recommendation given with the audit: **Known / Work out goes**, as on the damage solver.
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
8. Head to head's tiles were made one size. Undone in phase 2.
9. Colored left edges, the boxed callout, hard shadows on the order's buttons and the steps: gone.
10. The two sides' editors are the comparison's own layout: nature beside points, common builds always there, so both are as tall.

## Phase 2: the review

2026-12-27, from screenshots of its states, light and dark. Built the same day.

1. The results were still under the first screen. The goal's two choices share a line, and the Speed needed is also in the panel, in the
   unknown points' place ("Needs ≥ 131"), where it repeated the plate's range. The goal and the order side by side was built, then
   taken back.
2. Against one build, Head to head was a column beside an empty half. A cell a build, across the panel; a line each on phones.
3. Out of reach said no way out. What would do it is under it, each on its own (`SpeedModChips`), for yours moving first.
4. Head to head scrolled sideways on phones. It fits at 390 and 360px, neutral builds' points going without the word.
5. The phones' bands: "? Points", so both unknown parts show beside the Speed needed where they fit.

After it, from the owner's use (2026-12-27): hovering the opponent's lane moved its Pokémon, the finish line and the answer with the pointer,
and the lane itself as the answer changed height. A Speed hovered is only read now, and what's over the track keeps its height while one is
dragged. On motion alone: the shots had it reduced, so it was missed.

## Phase 3: a lane for each nature

Built 2026-12-27 from a mockup, by the owner's word.

- The one worked out has a slim lane for each nature it could have, in place of the natures' line and its one lane. Its Pokémon stands over
  them, the line where it stands crossing them all, its points said there ("9+ pts", "can't"), what only ties muted by it.
- Its builds are blocks on one scale across the lanes, so they compare between natures. A block selected is that nature's alone.
- Each lane is named with its natures, neutral without, by the owner's wish. On phones the names are over the lanes.
- The other's lane, the text under the track, the ways back and Head to head stay as they were.
- It came from a slide rule: its rulers took too much room and weren't liked, and its dots for builds were less read than blocks.
- Dropped: a board of every number of points at each nature, as green as how much it outspeeds.

## Checked, and not checked

2026-12-27, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll, light and dark at 1100 and 390; your build, the
opponent's, against every build, out of reach, everything on under Trick Room, empty; a Speed hovered, pinned, stepped to by keyboard
and tapped; the steps, the goal and the order by mouse. The Speed comparison, the Speed order and the damage solver the same as
before, pixel for pixel but for a few in the header.

Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, the tour's steps, motion (the shots had it reduced),
contrast measured on the new parts.

## Where things are

- `src/components/SpeedReverse.vue`: the panel of the goal, the order and the results; what the answer says (`answer`, `sentence`).
- `src/components/SpeedGoal.vue`: the goal and what's unknown.
- `src/components/SpeedMap.vue`: the track, its natures' lanes (`rows`). `src/components/SpeedPairs.vue`: Head to head.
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
