# Type matchups: redesign

The matchups tab of the type tools (`/tools/types/matchups`, and `/def` and `/atk`, one side each). The whole site's redesign is in
[handoff.md](../handoff.md). Written 2026-12-28.

Phases 1 and 2 done and committed on branch `redesign-type-tools`, called done by the owner on 2026-12-28. Phase 3 built later that day from a
mockup, and called done by the owner. What stands out: **the weaknesses, and the holes in the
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

## Phase 3: the Pokémon players use

2026-12-28, for this page and the type chart. Three ideas mocked up together, [to play with](https://claude.ai/artifact/KtMi8FvHVaFbhqArNbfYH5), all
three picked and built the same day. The chart's is in [its note](type-chart.md#phase-3-sorted-by-the-types-picked).

1. The board: the Pokémon players use, by how hard you hit them and they hit you. It joins the two sides, and takes the place of the bar of 171 type
   pairs and of Resisted or immune.
2. What each attacking type would add, or takes away, in Pokémon hit super effectively, on the picker itself.

Decided by the owner:

- Who's on it: over 1% usage, not a fixed number, and while a new regulation has no data of its own, those on over 1% of its tournament teams too, new to it
  (Regieleki) or risen (Dragonite). Online events of 20 players or more, as the tournaments' pages.
- One known from the tournaments alone has no share said.
- The multipliers in richer greens and reds, on the whole site. Teal and red was built first, then changed for them; the logo's olive with brick was
  mocked up too.

How it was built:

- A row or column with no one in it is left out: a moveset is rarely resisted by all, so three by three was mostly empty.
- Each Pokémon counts as one, whatever its usage: "+8" is Pokémon. Weighing them by usage was offered, not taken.
- It's types, abilities and moves, not power: a weak move counts as a strong one.
- On a phone it's over a screen tall.
- The keyboard's ring on a type is in the text's color, not yellow, which in dark read as picked.
- The teams come from the tournaments' search file (277 KB for M-D today, compressed), loaded only while another regulation's data stands in.

The owner's taste, from phases 1 and 2:

- No accented (blue) bands on the matchups. Bold only where it points at something.
- On a phone nothing tiny: 18px cells were turned down at once. What's tall should fit a regular phone's height, theirs a Xiaomi 17T, about
  412 by 800 of page.
- They try it on their phone, in Firefox: check both browsers before showing anything.

To work on it:

- `npx vite --port 5191 --strictPort` in the worktree (its packages are installed). Give the owner the link in the state shown, with `localhost` and
  with the computer's network address, for the phone, as well as the artifact.
- A phase's screenshots, phase 3's being `3`: in the main checkout, `notes/scratch/type-matchups-phases/` and
  `type-chart-phases/`, run from inside: `BASE=http://localhost:5191 node shots.mjs 3 [names]`, then `node webp.cjs 3`. `ff.mjs`, in the chart's,
  is Firefox, at 412, 360, 720 and 1100px, for both pages.
- In each `index.html`: the phase's name in `N`, and what changed as one more list in each entry of `S` and `P`.
- An artifact is updated from files in the session's own folder: copy `index.html` and `art/` to the worktree's `notes/scratch/` first. A page has
  one artifact, which grows with each phase; it's never a new one.

## Where things are

- `TypeField`: the board. `src/lib/typeField.ts`: who's on it, and what hits what. `takes` and `deals` (`teamCoverage.ts`) count abilities, as the team
  builder does.
- `TypePicker`'s `notes`: the number by each type. `src/lib/glide.ts`: what changes places glides there; the chart's too.

- `MultRows`: the rows of both sides, a multiplier each.
- `.folding` (`look.css`): a part whose strip folds it, for any page.
- `DefenseResults` without `bare` draws the strips, and swaps the multipliers' greens and reds for all that's in it; a Pokémon's meta page uses it `bare`, unchanged until that page is redone.
- `InfoRows` (the other effects) has its new look only under `.look`; the type pages of the dex use it too.
- The gap between the rows of Less common, which touched, is fixed on every page.

## Checked, and not checked

Looked at in Chrome on 2026-12-28, from screenshots at 1100, 870, 390 and 360px, light and dark: both sides, one alone, none picked, one side
picked, Resisted unfolded, the other effects unfolded. No sideways scroll nor console errors.

Phase 3, the same day: in Chrome at 1100, 870, 412 and 360px and Firefox at 1100 and 412px, light and dark; every number on the picker against what picking
its type does; hover, a Pokémon tapped, one side alone, none picked.

Not checked: the modern artwork, a real phone, Safari, a screen reader; phase 3's keyboard, its board on another regulation's data.

## What's left

- "More", in the other effects, has the browser's own arrow: `SideInteractions` is shared with the dex's type pages.
