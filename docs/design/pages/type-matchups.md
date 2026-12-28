# Type matchups: redesign

The matchups tab of the type tools (`/tools/types/matchups`, and `/def` and `/atk`, one side each). The whole site's redesign is in
[handoff.md](../handoff.md). Written 2026-12-28.

Phases 1 and 2 done and committed on branch `redesign-type-tools`, called done by the owner on 2026-12-28. Phase 3 asked for later that day, not
started. What stands out: **the weaknesses, and the holes in the
coverage**. Strong color: the multipliers' (on the damage taken, and on what a moveset doesn't hit super effectively), and yellow for the types
picked.

Every phase, side by side: [its artifact](https://claude.ai/artifact/8FcCunb3Wwo2h7oH2CLZus), private to the owner. What makes it is in `notes/scratch/type-matchups-phases/`
(untracked, in the main checkout): `shots.mjs` takes a phase's screenshots, `webp.cjs` converts them.

## Decided by the owner

- No accented panels (2026-12-28), on this page alone: the two panels' bands, and the tabs that take their place on narrow windows, are gray, not blue.

## Phase 1: what changed

- One panel a side, its picker and its results in it: it was a panel for both pickers, then one to four under it. Its parts are under
  heading strips, so the two sides' results start level.
- The coverage bar has its counts under it. They were in tooltips alone, which phones have no hover for.
- Against each type: cells on a faint fill, a 2× in green text, and only what's resisted or immune in its multiplier's color.
- Resisted: its strip folds it; its boxes round each multiplier are gone.
- Other effects comes last on both sides, after everything on the coverage. It was in the middle of the offense's.
- Side by side from 900px, one of the system's two breakpoints; it was 860px.

## Phase 2: the review

2026-12-28, from screenshots of its states: none picked, one type, the usual, the most it takes, everything unfolded, one side alone, phones, dark.
Suggested, all five picked and built the same day:

1. The types hit for 1× at best are nowhere: Fighting, Ghost, Ice and Ground shows fourteen 2× and leaves the reader to work out the other
   four. Against each type as rows, as Damage taken: Super effective, Neutral, Resisted, Immune.
2. Immune says again what Against each type has: only the pairs immune together are new. One fold for both, "Resisted or immune".
3. On the defense, a weakness is green and a resistance red, the other way round from the team builder.
4. The compact badges have no names but in tooltips, with a third of the picker's width to spare.
5. Other effects with nothing but "More" in it is a heading over an empty part.

Fixed on the way: the Results button went away once a second side was picked, a fault of phase 1.

How they were built:

- The weaknesses are in bold. The offense's labels are all in normal weight (the owner, 2026-12-28): what isn't hit super effectively was in
  bold, which skipped the first row and, with a type or two picked, was nearly every row.
- An immune type is a line, "With any second type too", as every pair with it is immune. The count is the bar's ½×, ¼× and 0× together.
- Red for a weakness is this page's alone: the chart, the quiz, the dex's type pages and a Pokémon's meta page keep the attacker's colors.
  Immune stays black on both sides.
- The names picked take the hint's place without moving anything, on wide screens alone: elsewhere the badges have their names.
- On phones the offense's types go under their multiplier.

## Phase 3: where to start

For this page and the type chart, in a new session. Nothing is proposed or built. The rules are in [handoff.md](../handoff.md#phase-3-creativity):
one or two ideas a page, each with what it gains, what it risks and whether you'd do it; a mockup to play with first, with real data, apart
from the app; built only on the owner's word. What's added takes the place of what says the same.

What the two pages don't do today, noticed while redoing them. Facts to think from, not ideas agreed:

- The two sides of the matchups know nothing of each other: a Pokémon's types and its moves are read apart.
- Types are picked by hand alone, not from a Pokémon, a set or a saved team.
- The coverage counts all 171 single and dual types alike, whether any Pokémon has them or players use it.
- The chart answers one matchup at a time; a whole type is a link away, to the matchups.
- The two pages say the same facts in two shapes, and carry nothing from one to the other.
- The team builder's type gaps (`TeamGaps`, on branch `redesign-team-builder`) already answer for a team: don't repeat them.

The owner's taste, from phases 1 and 2:

- No accented (blue) bands on the matchups. Bold only where it points at something.
- On a phone nothing tiny: 18px cells were turned down at once. What's tall should fit a regular phone's height, theirs a Xiaomi 17T, about
  412 by 800 of page.
- They try it on their phone, in Firefox: check both browsers before showing anything.

To work on it:

- `npx vite --port 5191 --strictPort` in the worktree (its packages are installed). Give the owner the link in the state shown, with `localhost` and
  with the computer's network address, for the phone, as well as the artifact.
- Before is shot already: phase 3's screenshots are phase `3`. In the main checkout, `notes/scratch/type-matchups-phases/` and
  `type-chart-phases/`, run from inside: `BASE=http://localhost:5191 node shots.mjs 3 [names]`, then `node webp.cjs 3`. `ff.mjs`, in the chart's,
  is Firefox, at 412, 360, 720 and 1100px, for both pages.
- In each `index.html`: the phase's name in `N`, and what changed as one more list in each entry of `S` and `P`.
- An artifact is updated from files in the session's own folder: copy `index.html` and `art/` to the worktree's `notes/scratch/` first. A page has
  one artifact, which grows with each phase; it's never a new one.

## Where things are

- `MultRows`: the rows of both sides, a multiplier each.
- `.folding` (`look.css`): a part whose strip folds it, for any page.
- `DefenseResults` without `bare` draws the strips, and swaps the multipliers' greens and reds for all that's in it; a Pokémon's meta page uses it `bare`, unchanged until that page is redone.
- `InfoRows` (the other effects) has its new look only under `.look`; the type pages of the dex use it too.
- The gap between the rows of Less common, which touched, is fixed on every page.

## Checked, and not checked

Looked at in Chrome on 2026-12-28, from screenshots at 1100, 870, 390 and 360px, light and dark: both sides, one alone, none picked, one side
picked, Resisted unfolded, the other effects unfolded. No sideways scroll nor console errors.

Not checked: hover, the keyboard, the modern artwork, a real phone, Firefox, Safari, a screen reader.

## What's left

- "More", in the other effects, has the browser's own arrow: `SideInteractions` is shared with the dex's type pages.
