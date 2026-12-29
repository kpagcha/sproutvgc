# Design system: components

What exists, to reuse before building. "Shared" means it already serves several pages; "look" that it's a class of `look.css`, for any
page with `.look`; "tab" that its new look is still only in `calc.css` and has to be extracted first.

## Panel

`.panel`: 2px ink, hard shadow. Its parts are stacked 16px apart, each under a **heading strip**: across the panel,
`--panel-alt`, a hairline over and under, uppercase and muted, the whole strip folding the part, its arrow at the end. What's on
inside is counted in it (`.on-count`), in yellow. _Shared panel; strip: `.part-strip`,
look; folding, `CalcSide`'s `.part-toggle`, tab._

A part that folds as a `<details class="folding">` with its strip the summary: _`.folding`, look; the type matchups' Resisted or immune._

## Panel's band

A panel's title is a band across its top in the **accent**, as today, and so are the page's tabs (`BandTabs`), the one shown in
the panel's color. The `soft` and `grey` variants stay too (`.panel.banded`). A side's panel has its side's color instead: the
plates, the yours cards, the Threats. Decided 2026-12-25: ink, slate, paper, olive (the logo's green) and gray were compared on
a tournament's page, in light and dark, and turned down.

Yours is the accent too, and stays so: violet, cyan, navy and teal were compared on the Damage tab the same day, and blue kept.
So the two never meet: **on a page with two sides, blue and red bands are only the sides'**, and any other panel's heading there
is gray (`grey`).

Don't confuse it with a heading strip, which is inside a panel and stays quiet.

## Slanted panel

The slots' slant (`SLANT`, 1 across, 2 up) as a panel's shape: its title stands over its top edge, as wide as `--slant-w`, its color stepping out in two bands and its end cut on
the slant; its lower right corner is cut on it; the ink outline and the hard shadow follow it all. `quiet`: the title on `--cell`, the accent in its two bands alone. `end`: the title at the
right and the upper left corner cut, for the second of a pair that face each other. What fills to the cut corner takes `clip-path: var(--slant-foot)`. The title takes 34px over the panel, so there are
26 to 30px between two. Decided 2026-12-29, for any page where it fits: the reasons in [grouping.md](grouping.md). _`.panel.banded.slanted`, look._

## Drawer

A panel that belongs to the one over it: narrower (28px a side, 8px on phones), square, out from under its foot with a shade along its top, its name a heading strip, no band. The one over it is
above it (`z-index`). Decided as the slanted panel. _`.panel.tucked`, look; the team builder's type gaps._

## Side's plate

`StatPlate`, on the band of a side's color: icon, name, types, a gauge with a yellow on black tag. The whole plate opens the
Pokémon's picker. The HP on it is the Pokémon's own and never shows damage. A switch only some Pokémon have (Mega) goes in the
plate's corner, so both sides stay as tall. _Shared, look._

## Field cell

One cell: its name small and quiet in the top left, its value bold under it, a pencil in the top right, 1px ink. The whole cell
is the button. Use it for any value picked elsewhere. On a faint fill without an outline it didn't read as a control. _Tab:
`SolverSet`'s `card`._

## Result row

A cell of two lines, each a button: what it is (badge, name, its verdict chip, pencil), and what it gives (bar, number, arrow).
Two lines need a fill: with space alone, one row's second line reads as the next one's first. Unfolded, its details follow a
hairline, on the same cell. _Tab: `DamageRow`'s `card`._

## Bars

- A result: `--groove`, the fill with `--gloss`, solid for what's sure and striped for what may be, unbroken between.
- HP, a plate's or the one the reader sets: `--gloss` too.
- An amount that's neither (stat points): flat, softened, no gloss.
- Usage: flat, thin, in the **accent**, as today, and every other share beside it (items, abilities, moves, brought) in
  `--muted`, so the page's main number stands out. Decided 2026-12-25 over a soft and a pale blue, gray, ink, olive and cyan,
  compared on the rankings and a Pokémon's meta page.
- A result's number goes **after** the bar, in a column, never on it. The HP bar the reader drags has its percent on it, and a
  share's thin bar runs under its number.
- What the last change did: a 2px mark where it ended before, how far it moved in small type over its end, in room already
  there. The change is named once, by the heading, with Undo. _`useBefore`, `calcChanges.ts`._
- HP over time: a bar a turn, a column a Pokémon: what's left solid, what may be striped, then a bite for each thing
  that took some in the two grays, the Pokémon standing where its HP ends. Folded behind its button. _`CalcLog`._
- An amount the reader sets (HP) is the bar itself, with a step at each end. Full, as at rest, its color is faint: 38% of it
  over `--groove`. _`HpBar`._

## Verdict chip

One per row so they line up, louder the bigger the result, not the surer: filled for a knockout in one hit whatever its chance
("13% OHKO"), an 18% wash for one in two, the panel's own color past that. Filled in `#23803a` for yours, `--opponent` for theirs.
In a table that has the chance in a column of its own (the Threats' list), filled from 50%, colored text under it. _Tab: `.ko`._

## Tag

Only says something: no border, a soft fill at most, so it isn't taken for a button. The black tag with bold white or yellow
numbers is kept for the one number that matters on a colored band.

## Face-off

Who wins between two: each at an end, facing the other, the loser gray; the conclusion between them, and under it a half each,
a bar running to the middle and a line of words, no boxes; where it's a share, one bar split between them. _`CalcVerdict`, `SpeedVerdict`._

## Race

Who's ahead of whom on one stat, as a track: a lane each, the Pokémon standing at its value, a chequered line through both at yours, and
where it could be many, a crowd of blocks under it. Its numbers are in its ground, its range a rail along it. The sentence stays over it: the track shows it, the words say it. It's the
only chart of that stat on the page. Only where being
further along is the answer. _`SpeedRace`; the speed comparison's._

With more than two, a lane each on one axis, the icon its runner, what's said beside it on the side with room, or the lane in the row of
a list that's in that order: then the list is the chart. _`SpeedTrack`, `useSpeedLanes`._

## Add slot

What adds one more to a side or a list: a dashed box as wide as what it adds to, right under it, a plus and what it adds ("Add another
of yours"), bold in its side's color on a faint wash of it (8%, 16% under the pointer), 2px dashed. It stands where the new one will
go, so it reads as an empty place rather than a setting. In place from the start, faded until there's a first one. On phones the two
sides' share a row, with fewer words. Not a small box in a toolbar: tried on the speed comparison to save height and turned down
(2026-12-26). In a list with no sides it's in the text's color on `--panel-alt`, how many there are at its end; the list full, that's said
in its place, not on a button that refuses. _`SpeedAddSecond`; the calculator's own (`CalcView`'s `.add-partner`) is thinner, 1px with no wash, to match when it's
next touched._

## Setting boxes

A row of small boxes on the page over the panels: one of several drops its list, joined to it and as wide; on or off, a box
of its own. Named for what it sets ("Weather") until something's picked. As wide whatever is picked. More, then an eraser at the
end. On phones one row, More opening a dialog. _`.setting`, look; one of
several, `CalcFieldRow` and `CalcMoreConditions`._

## Choice in a panel

One of a few where one always is (a chart's view): joined cells, 1px ink round them, a hairline between, the one shown in the gold.
In a part's heading strip it's at its end. _`SegmentedControl` with `cells-switch`, look. **Proposed:** on the team builder first._

## Tiles

On or off settings that belong to a panel: joined tiles, three to a row so every name fits on one line, a hairline between, the
last one More. Mixed one- and two-line names don't line up. Two to a row where
the names are longer. _`CalcSideTiles`, `SpeedEditor`'s `.tiles`._

## Types picked

`TypePicker`: the site's badges, still raised; a picked one pushed in, on the selection's yellow with a thin ink outline round it, on phones
round the badge as it fills its cell. _`.picker`, look; the type matchups'._

## Team slot

A team's set in layers: 1px ink round it, the card itself on `--cell`, the Pokémon on it, its sprite, name and types; over it, on `--panel`, an island each for
what's edited. One spot of it is loud: a corner of the card, behind the Pokémon, in its types' colors, flat, half and half, one stepping into the other in two bands, cut on a slant.
Its islands, 6px apart and from its edges, with no outline: its item over its ability, its nature beside its stat points, its moves two by two, each a cell, `--line`
hairlines between an island's own, the moves headed by their type on a block of its color cut on the same slant, flush with the cell's edge, which is the team's slots' alone. The one
that Mega Evolves looks as the others do. Each part is a button in the text's color, its whole cell filled under the pointer, ringed inside while picked, a dashed box in its cell until
it's picked; narrow, a part too long for its half takes a line; an empty slot is one dashed box, as tall as the slots beside it. Its name, which isn't a cell, has the slot's one pencil. What's the whole
slot's, its menu, is on the card, never on an island.
Several lie on the page's own color (`--bg`) across the panel, two to a row, 12px apart: on the panel's, dark's black outline is 1.4:1 and they run together. _`TeamSlot`, `typeBands`;
the team builder's._

## Team strip

A team as joined icons (1px ink, `--hard-xs`) beside the row of links, stuck to the top with it, no line under the two, a box to tick on each, and how many before it ("Bring 2/4", or "All 6" with none picked), any other switch after it a box of its own: those picked in the selection's yellow, the rest dimmed, and every panel under it following. Narrow, a row of its own
across, under the links. What's left out of a panel is dimmed in its place (`.left-out`, look), never taken away. A result far from the strip says who it counts, across from its title, in a button
that opens into the same icons in its own place, so nothing the panel says is covered. _`TeamStrip`, `BroughtIcons`, `BroughtMenu`, `SectionNav` with `endBar`; the team builder's._

## Tabs on a panel

One of several things of the reader's, each a folder tab on the panel it fills: 2px ink, the open one in the panel's color and joined to it, higher, its name the panel's title; the others on `--panel-alt`,
their name over what they hold. As many as fit, then "6 more", opening them all. They don't change places while in use. _`TeamTabs`; the team builder's._

## Compact set

A finished set as a row of chips on as many lines as it takes, each opening its editor, what's missing said on its chip.
_`SolverChips`' `panel`, `useSetFold`._

## Sticky bar

What's set, in short, and the page's main result in a black tag at its end; it comes in once the panels are scrolled past. An
arrow or button in it is level with its chips. _`SolverBands`, `SpeedSolverChips`; its tag
`.result-tag`, look; phones' bands._

## Table

Rows with a hairline between, no vertical lines, `--hover` under the pointer. Sorting is the columns' own headings (bold when
active), never a labeled group of buttons. Numbers right-aligned. A number that's a share of something is also a bar. On phones,
two lines a row rather than a sideways scroll. _`CalcThreats`; `.dex-table` for the long lists._

## Scale

Results placed along one line, each where it lands, as their badges. Overlapping ones pile up over their own spot. Names up to ten,
badges alone past that; one pointed at stands out and the rest dim to 35%; a mark can be dragged and pinned. A badge
is at the most a move deals, not the middle, and means the same on phones. A list is a switch away. _`CalcLadder`._

## Steps

What a tool asks for in order, all of it in view, none folded behind another.

- **Stuck to the top** (`StepBar`): numbered, joined by a line; done filled in ink, the one to do now gold, ahead faint and
  dashed; a line under them says what to do now; with nothing left to do, it slides away under them, its room kept so nothing moves. Each part of the page is headed by the same
  number (`.step-n`). It takes the place of the page's row of links. _The damage solver's._
- **Across a panel's band** (`SolverSteps`): the same dots, each step saying what it settled in quiet chips, stacked where they
  don't fit. _On no page for now; kept for another use, by the owner's wish (2026-12-25). Don't remove it._

## Heat grid

Two stats' points against each other, a square a pair, as green as how often it works; under half still told from empty. Lines
and the square picked are in the text's color on a rim of the plane's, so they read on any green. Beside it a card with the
square read, its share the largest thing on it. _`HeatPlane`, `GridCard`; the solver's. On trial._

## Suggestions

Under a result that falls short: at most three changes, smallest first, each with what it would give, a tap applying it. None
found is said. _`KoHelp`._

## Blocks

A chance out of a few outcomes as that many blocks, those that make it filled, with the count in words ("2 of 16 KO").

## Picker, drawer, dialog

As they are: `SideDrawer` on wide screens, leaving clear what's being edited; `ModalDialog` on phones; its heading a band of
the side's color. **Proposed:** their lists take the field, row and state rules above.

## Yours on a ladder

The reader's own as a row of the list filled in its color, in the rows' columns, its share at the end, stuck to the end of the screen it's
past. At each end of the list a shelf folds those all but always ahead of it or behind it to icons over their number. _Shared:
`LadderDivide`, `LadderShelf` (the Speed, Bulk and Power tiers)._
