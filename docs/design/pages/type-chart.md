# Type chart: redesign

The chart's tab of the type tools (`/tools/types/chart`). The whole site's redesign is in [handoff.md](../handoff.md); its other tab is in
[type-matchups.md](type-matchups.md). Written 2026-12-28.

Phases 1 and 2 done and committed on branch `redesign-type-tools`, called done by the owner on 2026-12-28 after trying it on their phone. Phase 3
built later that day, and called done by the owner. What stands out: **the multiplier where a row meets a column**.
Strong color: the multipliers', and yellow for the two types of the cell picked.

Every phase, side by side: [its artifact](https://claude.ai/artifact/82zbTY6eZ7b94rnYPED3N6), private to the owner. What makes it is in `notes/scratch/type-chart-phases/` (untracked, in
the main checkout): `shots.mjs` takes a phase's screenshots, `webp.cjs` converts them.

## Phase 1: what changed

- One panel: it was a box for the sentence, then the table and the button loose on the page.
- The chart is as wide as its panel, with taller cells; a third of the page beside it was empty.
- The cell picked has its two types in yellow, and an outline in the text's color rather than blue. They stay yellow while others are pointed at.
- The row and the column pointed at are washed in a neutral gray, easier to see than the pale blue.
- On phones the chart goes to the panel's edges.

The multipliers' colors are as they were: green is good for the attacker, as on the quiz and the dex.

## Tried and dropped

- Every column on a phone at once, the badges their glyph alone: see phase 2.

## Phase 2: the review

2026-12-28, from its states on desktop and phones, a tap on a phone, the image downloaded, and a trial with every column on a phone. Suggested,
all five picked and built the same day:

1. On phones, all 18 columns at once: 18px each at 390px and 17px at 360px, 30px tall, the badges their glyph alone. Read well when tried; the
   cells are narrower than the 34px a target should be, the tooltip naming the one tapped.
2. The matchup picked, in words, in the sentence's place: a link shared to one has no tooltip open.
3. The cells reached with the keyboard: one stop, then the arrows.
4. The types named on hover on the chart's edges, which lead to their matchups.
5. The download button by the sentence on wide screens, so it and the chart fit the first screen.

Nothing to change in the image downloaded.

How they were built:

- **The owner turned the first down once built** (2026-12-28): 18px cells are too small on a phone. Under 600px of the panel's own width (a
  container query) the chart scrolls instead, its rows as tall as lets all 18 end with the phone's first screen, from 24 to 36px, and its cells 8px wider than that (tried at 38 by 34px, too tall
  to fit, and at 30 by 24, too small on a tall phone), with both its headers stuck, which they weren't before. It scrolls both
  ways in a box of its own, as a header can't stick to the page out of a box that scrolls sideways; the box is short enough for its top to be on
  screen at the page's end. Don't fit all 18 again.
- The matchup's words take the sentence's room, two lines on phones, so nothing moves. They're read out as they change.
- The types on the edges are still a stop each by keyboard, being links; the cells are one.

## Phase 3: sorted by the types picked

2026-12-28, picked from [a mockup](https://claude.ai/artifact/KtMi8FvHVaFbhqArNbfYH5) shared with the [matchups](type-matchups.md#phase-3-the-pokémon-players-use), and built the
same day.

- Types picked on the edges, up to four attacking and two defending, come first, and the rest sort by them. Both is the two defending as one Pokémon, with
  its 4× and ¼×; Best is the best of the attacking.
- What it's sorted by is ruled off, and on phones stays as the chart scrolls: a Pokémon's weaknesses are on the first screen.
- The picks are the matchups' too, and go from tab to tab. The edges no longer lead there; the tab does. A See matchups button saying
  the same was dropped (the owner, 2026-12-28), and Clear put at the end of the types' row, with the site's eraser. Both buttons left are flat.
- A link to a cell from before (`?atk=fire&def=steel`) now opens sorted by its two types, their matchup in words.
- With Best and Both the rows go a little past a phone's first screen; the box scrolls.
- The multipliers are in richer greens and reds, on the whole site; the image downloaded too.

## Checked, and not checked

Looked at in Chrome on 2026-12-28, from screenshots at 1100, 870, 720, 390 and 360px, light and dark, with a cell picked and one pointed at. No
sideways scroll of the page nor console errors.

Tried there too: the keyboard, a tap on a phone, a type pointed at, 320px, the modern artwork.

In Firefox at 1100, 720, 412 and 360px: the chart ran past its panel on phones (the owner's screenshot), as a table with margins of its own is
made wider there; the margins are a box's round it since. `ff.mjs`, beside `shots.mjs`, takes Firefox's screenshots.

Phase 3: in Chrome at 1100, 870, 720, 412, 390 and 360px and Firefox at 1100 and 412px, light and dark; picking, clearing, going from tab to tab, an old link.

Not checked: Safari, a screen reader; phase 3 with the keyboard, the modern artwork and the image downloaded.
