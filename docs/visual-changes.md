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

## 3. A track of ranges

Pokémon on one value axis, a row each, three weights on one line: everything it could be (a thin 2px rail), what's set
of it leaves (a medium bar, its side's color half-tinted), where the answer puts it (solid, full height, ink outline).
One at a single value is a diamond. Its icon sits over its mark, not in a column. One row of numbers under the line:
the solid part's ends bold, the rail's muted and set outward, none said twice (ends too close said once, "98–108"); no
axis. A line down the track at a single value (yours solid, the opponent's dashed), the other's stretch shaded across
the rows. A panel of its own, under the table it backs up.

- **Done:** speed solver (`SpeedTrack`).
- **Could go:** the speed comparison's pair (in place of, or beside, `SpeedSpread`); the damage solver's answer (the
  opponent's points per stat); the bulk and power tiers' yours against one tapped.

## 4. A choice between the two, as two big buttons

Two buttons, half the width each, the icon and the name (cut short with "…" where narrow). The one picked filled in its
side's color, a small play mark (12px, filled) before it; the other keeps that mark's room, so they line up. Hover
outlines in the side's color.

- **Done:** speed solver's "Which one moves first?" (`SpeedReverse`). The band at the screen's bottom keeps its small
  icon buttons.
- **Could go:** the damage solver's "which moved first".

## 5. Results as marks

A table's verdicts as a mark alone, ✓ fits, = a tie, ✕ ruled out, the word on hover and read out. Ruled out is muted
and dimmed, not red: only what fits has a color.

- **Done:** speed solver's builds table.
- **Could go:** the damage solver's What fits table.

## 6. A setting as one joined bar under its question

Its heading a question, on its own row, as the answer's ("What do you want to work out?"). The options cells of one
outlined bar, slim; each its name, then on a row under it what it does in the page's own pieces (the Pokémon's icon and
the bands' dashed chips, "? Nature" "? Pts", a space after the "?"). The one picked tinted and outlined (2px, inset) in
the color of whose it is, a small play mark (10px) before its name; one that's either side's (Custom) in ink. Two by two
on phones.

- **Done:** speed solver's goals.
- **Could go:** the damage solver's goals (`SolverGoal`).

## 7. Work out as the bands' chips

What of a side is worked out, under its card, as chips drawn as the bands' are: worked out dashed with a question mark
("? Nature"), set solid, each a tap opening that part's picker step in the drawer (where it's set, or worked out from
its "Don't know: work it out"), rather than a toggle. The tooltip on "Work out" says what dashed and solid mean.

- **Done:** damage solver (`WorkOutToggles`' `chips`).
- **Could go:** the speed solver's sides (`SpeedEditor`, which still has toggles).

## 8. Room to breathe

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
