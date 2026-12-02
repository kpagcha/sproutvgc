# Visual changes to carry over

The substantial visual changes we've made on one page, written down so they can be applied to the other pages where
they fit. Each entry says what it is, where it's done, the rules that make it work, and where it could go next. Tick a
page off once it's carried over; add an entry for every new pattern.

Started on the speed solver (branch `band-readouts`).

## 1. A side's readout on its band

A box on the panel's band (its side's color, faintly lined across) with its inner corner cut off, so the two sides
mirror each other: the Pokémon's small icon (never a large sprite), its name and whose it is ("Your Pokémon",
"Opponent") at the right, a gauge with its stat's tag (`SPE`), then its base stat at the left and its value at the
right, large (a range, "105–137", while something of it is worked out).

- **Done:** speed solver, wide screens (`SpeedPlate`).
- **Rules:** the outline follows the cut (the ink a layer under the panel, both clipped alike). The two gauges share one
  scale, so they read against each other. The gauge is solid to the lowest value and striped on to the highest when it's
  a range. Labels in the box, muted; no tooltip.
- **Could go:** the speed comparison's pair; the damage calculator's and the damage solver's sides (an HP gauge); the
  speed tiers' yours card; the bulk and power tiers' yours (bulk or power gauge). Phones, in place of the chip bands,
  is still open.

## 2. The band is the way to pick

The readout is a button opening the Pokémon's picker; the panel under it drops its picker field, its Clear and its big
value line, so it starts at what's left to set. Clear moves into the picker drawer: quiet and small (`btn quiet small`,
a 14px bin), on the row of "Load from your teams", at its end. Where there's no hover, a pencil after the name says it
can be tapped; no tooltip.

- **Done:** speed solver (`SpeedEditor`'s `noHead`, `SpeedPickDrawer`'s `clearable`). Its toolbar's "Clear both" went
  with it.
- **Could go:** wherever #1 goes.

## 3. A chart of what it could be

The comparison's Speeds chart read backwards, the two on one value axis in one chart: yours above the axis, the
opponent below, mirrored, each half its icon at its start. Its whole range a thin rail along its side of the axis, its
benchmarks (Min−, 0, Max, Max+) faint short ticks across it, its two values always said (yours' numbers over the chart, the opponent's under it); what's set of it leaves
a deeper stretch; where the answer puts it shaded across its half and solid on its rail (ink outline). Its sets grow
from its rail, outwards, as tall as they're common by the square root of their share (the rare ones still show),
colored by the verdict: its side's color where they fit, outlined on a tie, muted where ruled out. One at a single value
a diamond on its rail, a line through the whole chart at it. Anywhere along a half, a click, a finger dragged or the
arrow keys pin that side's value (snapped to the nearest it can be at), a line across its half and a knob on its rail
colored as the marks are; a pin kept as it is while another value is hovered, that one a fainter pin of its own. A value read on one side redraws
the other against it alone: what no longer fits muted, the answer's stretch narrowed, what it needs said again; both
ways.
Numbers never overlap: the pin first, then the ends, then the answer's ends.

Under the chart a line per side, the two one grid so their columns line up: the value it needs in short ("≤ 148",
"≥ 154 (over 152)"), then a chip per option (a nature) in its own column, a ghost (plain on a soft background, so it's
one thing rather than text and a drawing loose on the panel): a small half-circle dial from nothing to all of it, the arc
in a softened side's color over what wins, a short muted tick across the strip at what only ties, a dot where it's one
value; then its shorthand ("≤15 =16", "≥5", "any", "✕"). Kept quiet beside the chart (26×15px, a 3px arc). A value
pinned or hovered fills the same cells: its value alone ("145", the symbols of the line saying what's
needed in a slot of their own so the numbers line up), each chip's dot at what gives it ("12 pts", "can't" muted), then its
share and the verdict on one line ("19.5% Fits", the verdict green as the table's cells). No layout shift, ever: each
part sits over unseen sizers, the widest it can be ("167 (over 167)", "31–32 pts", "99.9%", every verdict), and both states
share one set of cells. Linked with the table both ways: a value hovered washes its builds there faintly, a pin's wash
stronger and outlined; a cell tapped pins both its builds' values.

Words lead, the chart backs them up: a tie said apart from what wins, once.

- **Done:** speed solver (`SpeedMap`).
- **Next, probably:** the speed comparison's pair, a Speed map variant in place of its track (`SpeedSpread`, "…'s
  Speeds at its sets"): yours above the axis at its build (a diamond, a line through the chart), the opponent below at
  its sets, its bars colored by who moves first; pins and hover reading a Speed as here; under it the lines of dial
  chips, here what yours needs at each nature to move first against its sets (or its most common), the opponent's
  share at the Speed read; and a link to the solver with the pair as it is ("Work it out", the route's `reverse` view,
  the URL carried) for further tinkering. Its common Speeds folded under it could become the solver's builds table, or
  stay. Past a pair (the matchups, speed order), one map per pair tapped.
- **Could go:** the damage solver's answer (the opponent's points per stat, its common spreads the bars); the bulk and
  power tiers' yours against one tapped.

## 4. A choice between the two, as two big buttons

Two buttons, half the width each, the icon and the name (cut short with "…" where narrow). The one picked filled in its
side's color, a small play mark (12px, filled) before it; the other keeps that mark's room, so they line up. Hover
outlines in the side's color.

- **Done:** speed solver's "Which one moves first?" (`SpeedReverse`). The band at the screen's bottom keeps its small
  icon buttons.
- **Could go:** the damage solver's "which moved first".

## 5. Results as tiles

A grid of one side's options against the other's as tiles rather than a table of marks: sorted along the same axis as
the chart over it, each pair a tile as large as the two meet (one's share times the other's, by its square root, at least
a third of its cell), green where it fits (the table's `--m2-bg`), hatched on a tie, an empty outline where it can't;
each tile a real 1px border, its fill inside it. Where the verdict changes between neighbouring tiles, an ink line on
their boundary, half in each cell so the lines overlap at a turn: the threshold reads as a staircase. Each option's head
its value large, its details small, its share a short bar in its side's color over its number; yours' heads edged in
its color down the left, the opponent's name over a rule in its color. In the margins, how much of the other's whole
spread each option holds against, a thin green bar and its share. Under its own heading, apart from the chart by a
rule.

- **Done:** speed solver's builds (`SpeedPairs`, in place of its ✓ = ✕ table).
- **Could go:** the damage solver's What fits table (spreads against items).

## 6. A setting as one joined bar under its question

Its heading a question, on its own row, as the answer's ("What do you want to work out?"). The options cells of one
outlined bar, slim; each its name, then on a row under it what it does in the page's own pieces (the Pokémon's icon and
the bands' dashed chips, "? Nature" "? Pts", a space after the "?"). The one picked washed and outlined (2px, inset) in
the text's color, no side colors, a small play mark (10px) before its name. Two by two
on phones.

- **Done:** speed solver's goals.
- **Could go:** the damage solver's goals (`SolverGoal`).

## 7. Work out as the bands' chips

What of a side is worked out, under its card, as chips drawn as the bands' are: worked out dashed with a question mark
("? Nature"), set solid, each a tap opening that part's picker step in the drawer (where it's set, or worked out from
its "Don't know: work it out"), rather than a toggle. The tooltip on "Work out" says what dashed and solid mean.

- **Done:** damage solver (`WorkOutToggles`' `chips`).
- **Could go:** superseded on the speed solver by #9.

## 8. Picked filled, the rest ghosts, in a side's panel

Inside a side's panel, one pattern for every control: what's picked is filled (the text's color behind, the panel's in
front), the rest are ghosts (plain on a soft background, no outline but on hover). So what's on stands out at a glance,
and there's no wall of outlined boxes. Never bold when picked, so nothing shifts. The nature's choice one soft strip,
its options one width; the stage's stepper a chip like the modifiers; shortcuts (common builds) quieter still, no
background, underlined on hover, their label outside their scrolling row. The points bar the part's main control, as
tall as its row (30px). No rules between parts, space instead (20px), each headed in small capitals. No side colors, no
tooltips. Hard shadows stay for what changes the page (the big choice buttons, Clear, primary buttons); the tactile
variant (`.tactile`: a thin ink outline on `--hard-xs`) for small page-level controls such as `ScrollRow`'s arrows.

- **Done:** the speed comparison's editor, every view (`SpeedEditor`'s `.chip`, `.ghost-seg`); `.tactile` on every
  `ScrollRow`'s arrows.
- **Could go:** the damage calculator's sides (`TeamSlot`, `CalcBattle`), the speed tiers' and bulk and power tiers'
  yours card, the team builder's slots.

## 9. "? Work out" in a part's heading

What's worked out isn't a separate row of toggles but "? Work out" at the end of the heading of the part it replaces,
outlined and muted, dashed while on. Its control then shows it as unknown: a choice with none picked, a bar turned into
a dashed, hatched stretch saying what it could be ("Worked out: Speed 105–137"); a tap on it sets it, no longer worked
out, in the same change. A row's height stays the same either way.

- **Done:** speed solver (`SpeedEditor`).
- **Could go:** the damage solver's sides, in place of the Work out chips (#7), if it reads better there.

## 10. Room to breathe

Parts of a panel 16px apart; a title and the line under it closer (−6px). Each side's answer a column of its own side
by side on wide screens (16px × 24px gaps), a 4px edge in its side's color, its rows 6px apart.

- **Done:** speed solver.
- **Could go:** the damage solver's What fits; any panel of stacked parts.

## Under consideration

### Steps on a rail

The solver as three steps down a line, a numbered square dot each (the order, what to work out, what fits): only the
one being set open, one set folded to a line saying it ("▶ Basculegion moves first ✎"), a tap opening it again; its dot
filled in the color of what it settled; one not reached dimmed, the line dashed to it. The answer, the table and the
track a panel each under the last. Saying the order opens what to work out; a goal picked folds it; a link with the
order lands on the answer.

- **State:** built, not sold yet; stashed on `band-readouts` as "Speed solver: steps rail (option A), not sold yet"
  (`git stash list`).
- **Could go:** the damage solver, whose flow is the same.
