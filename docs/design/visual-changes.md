# Visual changes to carry over

The substantial visual changes we've made on one page, written down so they can be applied to the other pages where
they fit. Each entry says what it is, where it's done, the rules that make it work, and where it could go next. Tick a
page off once it's carried over; add an entry for every new pattern.

**Keeping it up to date:** whoever makes a major visual change (a new pattern, one replaced or dropped, a lesson
learned) updates this note in the same piece of work, without being asked. Small tweaks (a margin, a size, a word)
don't go in: the note is for what carries over, not a changelog.

Which pages are done and what's next is in [handoff.md](handoff.md); the rules themselves in [system.md](system.md), which
wins where an entry here disagrees.

## Index

Read this, then only the entries that apply: `sed -n '/^## 36\./,/^## 37\./p' docs/design/visual-changes.md`. A new entry gets a line here.

**Setting things up**

- 2: The band is the way to pick (a side's band opens its picker)
- 4: A choice between the two, as two big buttons
- 6: A setting as one joined bar under its question
- 7: Work out as the bands' chips
- 8: Picked filled, the rest ghosts, in a side's panel
- 9: "? Work out" in a part's heading (what's unknown, said where it's set)
- 11: Steps as a bar across the band
- 22: A field's own button joined to its end
- 35: A setting that isn't one of a list, out of it (a default that isn't one of the options)
- 36: What it takes, marked where it's set (the points that would do it, on the points' bar)
- 40: The answer inside the card that sets it (yours and its answer together)
- 46: One choice the whole page follows (a strip stuck to the top)

**Answers and results**

- 1: A side's readout on its band
- 5: Results as tiles
- 12: A callout for what can't be (nothing fits)
- 39: The answer as a sentence, what's unknown in one place (solvers)
- 42: Both sides on one board (two results joined, one across and one down)
- 43: A log that shows what it says (the battle simulator's)
- 47: A sentence, then who's like it (counts too small for a rate)

**Charts**

- 3: A chart of what it could be
- 14: Lanes past a pair (more than two Pokémon on one axis)
- 15: A plane for two stats
- 16: A strip along the value, read under it
- 17: A grid where two numbers decide together
- 24: The whole trend, what's picked in full (under filters)
- 37: The answer as a race
- 44: A row a Pokémon, two sides on one line (the reader's few against a crowd)
- 45: The team on a ladder of the meta
- 51: A change as a dumbbell (before and now)

**Lists**

- 18: Slots to build up and black out (the cores explorer)
- 19: Two levels unfolded at most
- 23: Filters tucked under an icon, a dot while set
- 34: A long list, a line each
- 38: A numbered list, the number its loudest part
- 41: The reader's own on a long list (yours among two hundred)
- 49: A list's find opening the full picker

**Layout**

- 10: Room to breathe (spacing)
- 20: Secondary panels in a column beside the main one
- 25: The page in place while it loads (skeletons)
- 48: Shapes from the page's own slant (slanted panels, the drawer)
- 50: Small, dense panels

**Getting around**

- 13: Tabs that change the page are links
- 21: A shortcut to the same thing seen another way, tinted
- 28: Breadcrumbs, the page itself left out
- 29: Share gathered in a dialog

**The look**

- 26: Two sets of art, one site (pixel and modern artwork)
- 27: A placeholder where art is to be
- 30: The damage tab as a game interface (the base of the redesign)

## What we learned

- **No layout shift, ever.** Anything that changes as the reader hovers, drags or pins (a readout, a label, a share)
  sits over unseen sizers, the widest it can say (`.stack` and `.sizer` in `SpeedMap`), and both states share the same
  cells. A sentence's sizers are whole sentences, so the room it keeps falls at its end, never in its middle. Nothing
  runs past the panel's edge: a row that could is made shorter, or its parts folded into one sentence.
- **A sentence over a label and a value.** One row saying it ("needs ≥ 137 to outspeed [icon] 136") read better than a
  heading row over a bare value, muted or not; a Speed read says it the same way in the same cell ("147 outspeeds
  [icon] 136 · 12% of its sets", the verdict in its words, green where it does it). Worded by the side's part in the
  order and Trick Room, never "outspeed" where it's staying slower.
- **The headline is the largest thing.** What's under it is smaller (sprites at ¾ in its rows and tickets), whole:
  no sprite clipped by its box nor poking past it.
- **The same thing said the same way everywhere.** The band at the screen's bottom words the answer as the chips do
  ("≥ 137 · ⏶ Spe ≥5"); one Speed against one is a word ("Moves first") whether it's two builds or a Speed read on a
  side at its sets; both sides' builds drawn alike (a row each), not one as chips and the other as a footnote.
- **Don't answer what rules out little.** With both sides worked out, what each needs against the other's extreme
  read as a need it wasn't; the lines say it only against a Speed read on the other half, and how to read one until
  then. Nothing fitting is said as such ("can't outspeed"), never as "any Speed fits".
- **Words lead, the picture backs them up.** A chart alone didn't say what's needed as clearly as a sentence did; the
  answer's line ("≥ 154 (over 152)", "≤15 =16") comes first, the chart under it.
- **Say a thing once.** A tie said apart from what wins, and only where it's read ("ties at 152" not beside "(over
  152)").
- **Decoration stays quiet.** Thin points bars, softened colors: when something drew more attention than the
  numbers it was toned down at once.
- **Colors mean one thing each.** A side's color says whose it is; green (`--good`, the table's `--m2-*`) says it fits;
  red (`--bad`) says it can't. A verdict isn't drawn in a side's color.
- **Every control does something visible on the other parts.** Hovering, dragging or pinning on the map lights the
  tiles and the other side; a tile tapped pins the map; a nature's chip hovered lights its stretch on the map. Each side's pin is its own, both at once; a pin keeps its look
  while another value is hovered.
- **Clean geometry.** Borders of two colors meet at a slant, so a thicker edge is the same color drawn inside, or none.
  Lines between cells straddle the boundary so they meet at a turn. A fill goes inside a real border, never under a
  translucent shadow.
- **What didn't land:** headings dressed up as match cards, kickers or tabs on a rule (keep the plain titles until
  there's a better idea); dials at full strength, then half-circle dials at all (they had to be learned to be read:
  points bars instead); gauges in columns (stash@{0}); a callout with a thick colored edge; a "Speed" word before every
  value; the dial lines on the comparison, both builds being set (the tickets say it, a row per side); a heading row
  over each line (one sentence instead); a share beside a Speed on the map's marks, read as the badge's share.

## 1. A side's readout on its band

A box on the panel's band (its side's color, faintly lined across) with its inner corner cut off, so the two sides
mirror each other: the Pokémon's small icon (never a large sprite), its name and whose it is ("Your Pokémon",
"Opponent") at the right, a gauge with its stat's tag (`SPE`), then its base stat at the left and its value at the
right, large (a range, "105–137", while something of it is worked out).

- **Done:** speed solver, wide screens (`StatPlate`); the speed comparison's pair, wide screens (at its sets, the
  range of its sets' Speeds; a fold arrow at the band's end, `.plate-fold`).
- **Rules:** the outline follows the cut (the ink a layer under the panel, both clipped alike). The two gauges share one
  scale, the larger of the two's highest value, so they read against each other. Each gauge is only as long as its
  highest value and filled to its end, no empty track past it: the smaller one reads as shorter, not as something
  missing (an empty track read as HP lost). Solid to the lowest value and striped on to the highest when it's a range.
  Labels in the box, muted; no tooltip.
- **Done too:** the damage solver, wide screens (`StatPlate` with `stat`, of HP: a range while its points are worked
  out), through `CalcSide`'s `title` slot; the damage calculator's Damage and Meta tabs the same (its HP as it battles,
  no range), the card under it without its sprite, name and types (`TeamSlot`'s `noMon`).
- **Could go:** the speed tiers' yours card; the bulk and power tiers'
  yours (bulk or power gauge). Phones, in place of the chip bands, is still open.

## 2. The band is the way to pick

The readout is a button opening the Pokémon's picker; the panel under it drops its picker field, its Clear and its big
value line, so it starts at what's left to set. Clear moves into the picker drawer: quiet and small (`btn quiet small`,
a 14px bin), on the row of "Load from your teams", at its end. Where there's no hover, a pencil after the name says it
can be tapped; no tooltip.

- **Done:** speed solver (`SpeedEditor`'s `noHead`, `SpeedPickDrawer`'s `clearable`). Its toolbar's "Clear both" went
  with it. The speed comparison's pair too (folded, the tap unfolds it first).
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

Under the chart a line per side, the two one grid so their columns line up: what it needs as a sentence against the
other's value ("needs ≥ 137 to outspeed [icon] 136", "can't…", "…at any Speed"; the bare value, "≤ 148", "≥ 154 (over
152)", where there's no other value), then a chip per option (a nature) in its own column, a ghost (plain on a soft background, so it's
one thing rather than text and a drawing loose on the panel): its shorthand ("≤15 =16", "≥5", "any", "✕") over a thin
points bar from nothing to all of it (3px), filled in a softened side's color over what wins, a short muted tick across
it at what only ties, a dot where it's one value (a half-circle dial before it, which had to be learned to be read). A
chip hovered lights its stretch on the chart: where it wins washed across its half, where it only ties hatched, what
that option can reach at all outlined on the rail, the order's own wash dimmed; tapped, pinned. A value
pinned or hovered fills the same cells: a sentence again ("147 outspeeds [icon] 136 · 12% of its sets", the verdict in
its words, green where it does it, muted where it doesn't), each chip's dot at what gives it ("12 pts", "can't" muted).
Both sides worked out, a line says what it needs only against a value read on the other half, a hint to read one
until then. No layout shift, ever: each
part sits over unseen sizers, the widest it can be ("167 (over 167)", "31–32 pts", "99.9%", every verdict), and both states
share one set of cells. Linked with the table both ways: a value hovered washes its builds there faintly, a pin's wash
stronger and outlined; a cell tapped pins both its builds' values.

Words lead, the chart backs them up: a tie said apart from what wins, once.

- **Done:** speed solver (`SpeedMap`); the speed comparison's pair and its matchups' pair tapped (`SpeedDuel`, the map's
  `whose`: a side's marks in the color of whoever moves first at them, its most common named by their Speed alone; no
  lines under it, both builds being set: what each needs to outspeed the other is a row of tickets per side, the
  opponent's while it's at one build; under the badge each side's builds a row alike, the natures reaching its Speed,
  those its sets run with their share); the dial
  chips alone, a line per one of yours, in the matchups' Outspeed every opponent (`SpeedDialChip`,
  `src/lib/speedDial.ts`).
- **Was next:** the speed comparison's pair, a Speed map variant in place of its track (`SpeedSpread`, "…'s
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
- **Not for:** the damage solver's "Moves first". Tried as big buttons under the hits and taken back at once: there
  it's an optional extra for Speed, not a step, and big buttons made it read as one. It stays the small pair of icons
  on the hits' controls row, no tooltip.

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

- **Done:** speed solver's builds (`SpeedPairs`, in place of its ✓ = ✕ table); the comparison's matchups
  (`SpeedMatchups`: each tile in a faint frame of the whole, as large as how likely yours moves first, its number on it;
  a last column, All, apart past a gap).
- **Done too:** the damage solver's What fits table (`FitTiles`: its spreads down, its items across, as the matchups'
  cells: a faint frame, the tile inside as large as the share of the damage rolls fitting, its number on it, paler
  under half, ruled out the frame alone; the heads' shares as bars in the opponent's color). No staircase: its rows go
  by how common they are, not along an axis. A spread's head is a column per stat in play, named once in the corner,
  rather than "32 HP / 25 Atk / 9 Def": the numbers line up down the rows and it stays narrow on phones.

## 6. A setting as one joined bar under its question

Its heading a question, on its own row, as the answer's ("What do you want to work out?"). The options cells of one
outlined bar, slim; each its name, then on a row under it what it does in the page's own pieces (the Pokémon's icon and
the bands' dashed chips, "? Nature" "? Pts", a space after the "?"). The one picked washed and outlined (2px, inset) in
the text's color, no side colors, a small play mark (10px) before its name. Two by two
on phones.

- **Done:** speed solver's goals.
- **Done too:** the damage solver's (`SolverGoal`, its chips `GoalParts` with `each`; in short on the steps' bar),
  always shown, under the hits.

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

- **Done, then replaced** by the terrain bar's look (below): the speed comparison's editor (`SpeedEditor`); `.tactile`
  on every `ScrollRow`'s arrows still.
- **Could go:** the speed tiers' and bulk and power tiers' yours card, the team builder's slots, in the look below.
- **Ghosts are for groups of options.** A field that opens a picker (an item, an ability, a nature, the stat points)
  isn't a choice among options but a value to change, and as a ghost it read as a label, easy to miss. It's drawn as the
  calc's weather and terrain bar's cells are (`CalcConditions`' `.choice`): a 2px ink border on `--panel-alt`, `--hover`
  on hover, its value bold; item, ability and nature with a drop-down's chevron at their end. One control language for
  the page. What's on (a chip, a stage not at 0, the nature picked, the common build it's at) in `--sel`, always bold
  so nothing shifts; the common builds' shortcuts as the other chips, bordered (quieter, they were missed). Done on every
  damage calculator side (`SolverSet`; In battle, `CalcBattle`) and the speed pages' editor (`SpeedEditor`: chips, the
  nature's joined cells, the points bar and its steps, the stage). Tried and dropped: the tactile hard shadow on every field
  (eight raised boxes on a panel, too loud); a quiet 1px outline with no fill (calm, but still easy to miss).
- **A border means a control.** With the fields and toggles bordered, anything that only says something (a tag such as
  "+1 priority", a count) has no border: a soft wash of the text's color at most, so it can't be mistaken for a button.
  Its link color is for what leads to another page alone (a move's name opening its picker is in the text's color, its
  pencil saying so; "Meta ›" is blue). Done on the damage rows (`DamageRow`), whose open move sits on a faint wash
  across the panel so where it ends reads at a glance.

## 9. "? Work out" in a part's heading

What's worked out isn't a separate row of toggles but "? Work out" at the end of the heading of the part it replaces,
outlined and muted, dashed while on. Its control then shows it as unknown: a choice with none picked, a bar turned into
a dashed, hatched stretch saying what it could be ("Worked out: Speed 105–137"); a tap on it sets it, no longer worked
out, in the same change. A row's height stays the same either way.

- **Done:** speed solver (`SpeedEditor`).
- **Removed since** (2026-12-25) from the damage solver's sides: a third way to what the question's boxes and the pickers do.
  What's unknown is yellow on the set, as its box. Before it:
- **Done differently:** the damage solver's sides (`SolverSet`), a switch, `Known | ? Work out`, at the heading's end:
  joined cells as the terrain bar's, a notch smaller (22px) so it sits under the heading rather than matching the
  fields, the picked one in `--sel`, the other plain, its words muted. A lone "? Work out" toggle, dashed while on, read
  backwards there (dashed looks unset, so on looked weaker than off), and with the field under it dashed too ("? Worked
  out") said the same thing twice. Worked out, the field is a quiet placeholder: 1px dashed, muted, "? Calculated from
  the hits", no chevron, its padding a pixel more so switching moves nothing; a tap still opens its picker. Switching
  eases: the field fades out, then the other in, rising 2px (a Vue `Transition`, `swap`), rather than snapping from a
  bold value in a solid border to muted words in a dashed one. The speed solver's headings have the same switch now.

## 10. Room to breathe

Parts of a panel 16px apart; a title and the line under it closer (−6px). Each side's answer a column of its own side
by side on wide screens (16px × 24px gaps), a 4px edge in its side's color, its rows 6px apart.

- **Done:** speed solver.
- **Could go:** the damage solver's What fits; any panel of stacked parts.

## 11. Steps as a bar across the band

A flow of steps (the order, what to work out, what fits) as one bar across the panel's grey band, its header: a
numbered square dot each joined by a line, each saying what it settled ("▶ Gholdengo moves first ✎", the goal's name
and its dashed chips, "What fits ⓘ"); a tap opens its choices under the bar, again folds them, their height sliding. Its
dot filled in ink once set; one not reached faint, the line dashed to it. On one line while they fit, else stacked, dot
under dot (measured). Saying the order opens what to work out; a goal picked folds it; a link with the order lands on
the answer.

- **Done:** speed solver (`SpeedReverse`).
- **Since 2026-12-25** the damage solver's steps are stuck to the top of the page (`StepBar`), as in the panel's band they
  weren't seen on landing and left out picking the Pokémon. Before it:
- **Done:** the damage solver (`SolverSteps`: Hits, the goal, What fits), but nothing folding there: the
  hits are what it's used for and stay in front, the goal and the answer under them, a step tapped bringing its part
  into view. Folding them behind taps was tried and read as worse.

## 12. A callout for what can't be

When the answer is that nothing fits ("Gholdengo can't move first: 149 at most, against Dragonite (Mega)'s 152."): a
light wash of `--bad` (8%) behind it and a thin 1px outline in a softened `--bad`, the same on every side; what can't
happen in `--bad` and bold, why after it in the text's color. No thick colored edge, no full-strength outline: it
stands out without shouting.

- **Done:** speed solver (`.callout` in `SpeedReverse`).
- **Not for:** a page's standing caveat (the dex's Not legal entries'): even in `--warn` it read as a warning, too
  loud. That's a small dashed card instead, as wide as its text, muted, as the caveat tags (`LegalTag`), the lead in
  the text's color (`OutsideNote`).
- **Could go:** the damage solver when no build fits; any "nothing matches" state worth more than a muted line.

## 13. Tabs that change the page are links

Folder tabs whose views are pages of their own (each its URL) render as links (`FolderTabs` given an `href` per option):
a plain click switches as before, carrying the setup; a new tab, a middle click or a copied link work as links do; the
one shown marked as the current page.

- **Done:** the speed comparison's views, the damage calculator's tabs, the type tools' (on `main` too).
- **Could go:** any other row of tabs that changes the route.

## 14. Lanes past a pair

The Speed map for more than two: a lane per Pokémon on one Speed axis, each drawn as a half of the pair's map (its
rail with its benchmarks, its sets as bars as tall as they're common, or its one build a diamond). With several on a
side a mark can't be colored by who moves first (it can be ahead of one and behind another), so each lane is in its
team's color until a Speed is read on any lane: a line down every lane at it, every other lane's marks then solid
where they move before it, faint after, outlined on a tie, and each lane's end saying so ("Moves before", "81%
before"), over sizers so nothing moves. Those at one Speed are tagged tied at their end, in place of a panel of ties.
The two tapped among the matchups are brought out, the rest dimmed. Lanes of 40px, 28px past five.

- **Done:** the speed comparison past a pair and in speed order (`SpeedLanes`); with it, its matchups headed by each
  opponent's Speed as the pair's page leads with it (its most common at its sets), tiles' shares cut to fit ("100%"),
  and Outspeed the other side as the pair's sentences ("needs ≥ 137 to outspeed every opponent ([icon] 136)"), a
  line for each of yours and, mirrored, each opponent at one build.
- **Could go:** the speed tiers' ladder, read the same way (a Speed read lighting who's before and after it).

## 15. A plane for two stats

Where an answer hangs on two stats of one side at once, a grid of both rather than a strip each: the first stat up, the
second across, a cell per pair of their points (33×33), washed in the fits' green as deep as its chance, so the whole
trade-off is seen rather than each stat at the other's best. The goals are lines, not tags: a thin line along the cell
edges where the chance crosses 50%, 90% or 100%, a staircase as the Head to head tiles' boundary, the higher goal the
deeper ink, each named faintly on the axis where it meets the plane's edge (the far sides only when it meets neither
axis), the cheapest cell reaching each outlined in the accent (tags would pile up on a plane). A line is one SVG path
per goal with square caps, so its corners join: edges drawn per cell (inset shadows) leave a notch at every corner. Drawn as plain spans under one memo, the
picked and hovered cells outlines laid over them, so picking redraws none of the 1,089; a tap picks a cell as a strip's
bar, a mouse drags across it, a finger's vertical drag scrolls the page, the arrow keys move it.

- **Done:** the damage solver's Your spread with two of yours in play, neither Speed (`PointGrid`).
- **Could go:** the opponent's strips when two of its stats are in play (`TheirBuild` curves), the same plane.

## 16. A strip along the value, read under it

A strip of what a stat could be runs along the stat's values, not the points put in it: a bar per total, from the lowest
its nature effects give to the highest (`statAxis`), so one bar is one total whatever nature and points give it, and
nothing averages a +nature's total with a neutral one's at the same points (a bar per point did, which read as two
totals at once). A total nothing gives (a raising nature skips one every tenth point) is a hatched bar. The bar hovered,
else the one picked, is read under the strip on one line, as the speed solver's map reads a Speed: the total, a compact
chip per nature effect that reaches it with its points (`SpeedDialChip`'s `compact`: name and points alone, no points
bar, the strip over it being the scale; those that can't left out), and the share of the sets at it where some run it;
the line holds its room whether or not a bar's read.

- **Done:** the damage solver's strips, the opponent's and yours (`PointStrip`).
- **Could go:** the plane for two stats (#15), along both values rather than both points.

## 17. A grid where two numbers decide together

When an answer hangs on two stats at once (the opponent's HP and Def against your hits), a grid of the two rather
than a strip per stat: a strip can only average the other stat away, hiding the trade-off (more HP needs less Def).
Each pair of points a square, filled in `--good` as far as the hits' rolls fit there (faint to full), so the
staircase of what fits shows whole; a line in the text's color where it starts fitting and a dashed one where it
always does (not ink, black in the dark theme); the spreads players run as dots on it, as large as they're common,
hollow where they don't fit. Two such grids (physical and special hits) side by side, sharing HP: the HP picked a band
across both, what the other's pick leaves over the points a set has hatched, and picking in one moving the other to
its cheapest square that fits best, so what's read is always a whole build. Beside it (under it on phones) a readout
card: the share fitting large, the spread on its own line, nature and item under it, whether players run it, and Use
for the pick alone (a hovered square says how to pick it instead). Over it, chips for the choices that change it
(item groups, natures), each with how likely it is. SVG, a cell per square with `crispEdges` so no seams show,
padded so the dots on the edges show whole; on phones two grids still side by side; on a touch screen, a finger picks the square under it and then slides
the pick square by square as it moves (14px a square), a cross following it, the grid not scrolling the page, since
its squares are too small to tap one by one.

- **Since 2026-12-25** yours is the same grid (`HeatPlane`, `GridCard`), with its goals' lines named outside it at their
  ends: names written on the squares covered the green, and had to be staggered not to overlap.
- **Done:** the damage solver's opponent's points (`FitGrid`), its strips kept only for any other stat in play, its
  table of tiles dropped where the grid shows (the readout comparing the build read across the item groups instead).
- **Could go:** the bulk tiers' "what survives what". (Your spread's HP × Def went its own way: `PointGrid`, 15.)

## 18. Slots to build up and black out

The Teams page's cores explorer: a team's six slots as cards (each its sprite, name and a quiet X), the empty ones
dashed, the next in the accent, and beside them the core's numbers in a card that's dashed while there's no core. What
pairs with the core is a list under them, each a row with a bar of its share and its count; a pick lands in the next
slot (a short drop), and the list follows the new core. A slot tapped is blacked out (its sprite a silhouette, its name
struck through, the card dashed on the alternate panel): kept in place, out of the core, to see the core without it.
The panel stands out on the accent's shadow, as the home page's Meta and Tools cards do.

- **Done:** the Teams page (`CoreExplorer`).
- **Could go:** the team builder's gauge, its slots read against the meta the same way.

## 19. Two levels unfolded at most

A list whose rows unfold to rows that would unfold again (the Teams page's compositions, to their players, to their
sets) stops at the second: the third opens in a dialog over the page (`ModalDialog`), its band the player, the sets
scrolling under it, and the team's actions at its foot (`TeamTools`).

- **Done:** the Teams page's players (`StandingRow`'s `dialog`).

## 20. Secondary panels in a column beside the main one

From 1100px, a page whose main panel is a long list or table puts its secondary panels (trends, standouts) in a column
16rem wide beside it, stuck under what's stuck to the top (`SideLayout`), at most the window's height and scrolling on
its own: the simplest to read and predict; where there's more of it above or below, that edge fades a little rather
than cutting off (a mask, never to transparent). Tried and dropped: stuck by its foot (stuck partway down its first panel),
by its top (its foot out of reach until the main panel's end), and following the scroll both ways as a feed's sidebar
does (it felt weird).
Narrower, under the main panel. A row of links to the page's panels (`SectionNav`) still leads to those in the column
(`data-side-col`): it scrolls the column to one and lights it a moment, marked until the reader scrolls; as the page
scrolls it marks the main column's alone, the stuck ones never passing. A panel that can land in that column lays itself out by
its own width (container queries), not the window's: the trends' rising and falling one under the other there, as on a
phone. A column that sums the page up rather than adding to it goes over the main panel instead (`sideFirst`), as one
compact panel, its parts side by side where they fit (the Events tab's summary), never dropped on phones; there, where
the main list matters most, folded to one line of its most telling parts that unfolds the rest, remembered.

- **Done:** an event's and the tournaments' Pokémon tabs; the tournaments' Events tab (its summary, over it narrower); the Teams page's cores explorer, stuck (its own layout).

## 21. A shortcut to the same thing seen another way, tinted

A page's way to another view of what it shows (a Pokémon's meta page to its page at the tournaments, the rankings to
the Teams page) is a small quiet button on the row of the data shown, its icon and a word, tinted (`.btn.quiet.tinted`,
`retro.css`): a faint wash and outline of the accent, the icon in it, the text in the text's color. Not a bold "Name ›"
link, which goes deeper into one section, nor the quiet primary, a way on.

- **Done:** a Pokémon's meta page (Tournaments), the Pokémon rankings (Tournament teams).

## 22. A field's own button joined to its end

A button that belongs to a field (the filter search's advanced mode) is the field's end, not a button beside it: as
tall as the field, sharing its outline (no left border of its own), its icon alone (the name its tooltip), flat (no
hard shadow, no lift on hover nor press, a wash on hover), filled with the selection color while on. The field itself
flat too on focus, its border the accent, as a hard shadow under a joined pair reads as two. Sized with the field: the
compact box's smaller. Replaces the separate "Advanced" button.

- **Done:** every `FilterSearch`, full and compact.
- **Could go:** any other field with an action of its own beside it.

## 23. Filters tucked under an icon, a dot while set

A list's filters, when there are many: the one or two most used always in sight (the tournaments' Official and Other
checkboxes), the rest under a filter icon (`ListFilter`, quiet, as a panel's options' button), a drop-down of them
(`OptionsMenu`'s `button` slot); on phones a dialog, the ones in sight repeated in it. A dot at the icon's top right,
ringed in the panel's color, and the icon in the accent, while anything tucked away isn't its default, so a list
narrowed out of sight says so. The same filters on every tab of a page, and remembered.

- **Done:** the tournaments' Events, Pokémon and Players tabs (`TournamentFilters`).
- **Could go:** the Teams page, whose dialog of the same settings (`TeamsWindow`) is a button saying them in short.

## 24. The whole trend, what's picked in full

A line chart under filters keeps showing everything there is, what the filters take in full and the rest faded, rather
than redrawing with only what's picked: a filter down to one event still has its context, and a change is always against
what came before it. Rows under it follow the filters.

- **Done:** a Pokémon's page at the tournaments (`MonTrend`), drawn as its meta page's usage by month.

## 25. The page in place while it loads

A page whose data arrives after it opens is laid out from the start: its links, headings and panels where they'll be,
with placeholders in them (`SkeletonBone`), and everything shown at once when it's all in, rather than a "Loading…" panel
the page then grows out of, or parts arriving one by one. Another choice of events afterwards fades what's shown instead.

- **Done:** a Pokémon's page at the tournaments (`TournamentMonView`).
- **Could go:** the Teams page, a build's page.

## 26. Two sets of art, one site

Settings' Artwork: Pixel, or Modern (HOME renders, Champions' menu icons, smooth items, and the type and category badges
as Champions draws them: flat, slightly rounded, a large one's name on a dark strip). Art and badges change together; the
panels, outlines and hard shadows are the site's own and stay in both. Every legal item has smooth art, the Mega Stones all in Champions' outlined style; a Not legal one takes Scarlet/Violet's or Legends: Z-A's icon, else Global Link's, and with none keeps its pixel icon: art of about 30 px blurs when enlarged, and smoothing pixel art looks worse than the pixels.

- **Done:** everywhere, through `cellStyle`, `PokemonImage` and `retro.css`.

## 27. A placeholder where art is to be

An icon or a large sprite not in yet is a faint block of its size, as the skeletons' bars, after a moment so a cached one
doesn't flicker (`src/lib/imageWait.ts`): the large sprites pulse, the icons, hundreds on a list, don't. A new large
sprite's `<img>` takes `v-wait`; anything drawn with `cellStyle` or `iconStyle` has it already.

## 28. Breadcrumbs, the page itself left out

The way back names the pages above this one, each a plain link, "Tournaments › Pokémon › Kecleon" (`BreadCrumbs`,
`src/lib/crumbs.ts`). No box around them: in one, as first built, they read as a single button. The page isn't named in it, as its title is right under. A page with several ways in has one fixed
trail, a link under its title leading to the other (a build's, Meta ›). One page above alone is a button.

- **Done:** the tournaments' pages and the builds'.
- **Could go:** the meta pages (Usage › Pokémon), the dex's.

## 29. Share gathered in a dialog

A team's ways out are one Share button, beside the main thing to do with it (Team builder): a small dialog with a row
each, a thumb tall (Copy link, Copy paste, Image). Before, each was a button under the team, stacked across a phone's
screen, taking a card's height. A dialog rather than a menu where a menu would be cut off: at the foot of a panel, or
in a dialog that scrolls.

- **Done:** a tournament team's (`TeamTools`) and one shared by link (`SharedTeamView`), through `TeamActions` and `ShareTeam`.

## 30. The damage tab as a game interface

**Where:** the damage calculator's damage tab and its solver (`src/styles/calc.css`, `.calc.arcade`), the base of the
redesign of every page: its rules and values are in `docs/design/system.md`, its rollout in
`docs/design/handoff.md`.

**Milestone:** `ea56c95` (2026-12-24), the calm version after its audit, to come back to. Before it, the calm one as first
pinned: `3ab8059`; the bold one: `bf4e9e0`.

- Loud outside, quiet inside: ink outlines and hard shadows for the panels and plates alone; in a panel a faint fill for
  what can be pressed, space or a hairline between parts, neutral headings. The first take outlined every box, washed
  every move in its type's color, banded every heading in its side's and wrote on the bars: each fine alone, together hard
  on the eyes, with nothing standing out.
- Strong color for three things: the damage, a knockout, what's switched on. Bold for what's read first, not for all.
- A field one cell with its name small in it, rather than a label over a box: its name quiet, its value bold, outlined
  thin. On a faint fill alone it didn't read as a control, nor apart from the results.
- Bars that aren't damage flat and in a softened color: at full strength they read as damage, in gray they went dull.
- A switch only some have goes by what it changes, in room already there, not on a row of its own, so two panels side by side stay level.
- A fill that sets cells apart is at least 1.2:1 on its panel; at 1.1:1 it's lost on a dim screen.
- A line of text and numbers turned into one button is read by its text: an `aria-label` on it hides the numbers.
- Results near what changes them: a tool set up once is then tried a change at a time, so what's set takes the least room
  over what it gives, and the answer stays in the bar stuck to the top. Not the answer first: there's none before setting up.
- What a change did drawn where it's read: a thin mark where the bar ended, how far it moved over its end, in room already
  there so nothing shifts; changes close together count as one, and what a change didn't touch is unmarked. The change is named, once
  over them all: a mark that doesn't say what it's since reads as a modifier that's on.
- What to do about a result under it, not only the result: the few smallest changes that get there, each with what it
  gives, a tap making it.
- What's done being set up steps back by itself: a complete set folds to a row of chips, once, then stays as it's left. Its
  arrow is one button for both forms, never moving; one form is gone before the other shows; everything under it slides
  together, so nothing jumps.
- A chance out of a few outcomes as that many blocks, those that make it filled, rather than a list of numbers.
- Rows of two lines each on a fill of their own: by space alone, a row's second line reads as the next one's first.
- A bar's stripes mixed with the empty bar under them, not with white, which goes pink or pale in dark.
- Text level with its icon by trimming it to its capitals (`text-box: trim-both cap alphabetic`), whatever the font.
- Numbers after their bars, not on them: outlined white over stripes was the hardest thing to read.
- What matters most the largest type; the verdict leads with who wins, who moves first a quiet line under it.
- A table of damages drawn as bars, the moves' own; on phones two lines a row rather than a sideways scroll.
- Two Pokémon followed turn by turn: a column each, one bar a turn, a hatched bite for each thing that took HP with its
  move's badge on it, the Pokémon standing where its HP ends. Not a row an event: the moves stood out on their fills, or
  sat across from the bar they caused, and the turns were tall and half empty.
- A choice of order, the columns' own headings, rather than a labeled group of buttons.
- A knockout a chip each, so they line up: filled at one hit, a wash of its color at two, gray past that.
- An icon per meaning: a pencil opens an editor or picker, an arrow drops or folds in place. They're quiet,
  in one column and with no box of their own: the whole line or cell is the button. A bordered square round each made the
  least of the row its loudest part.
- The sides' blue and red stay the site's: brighter ones in dark were too much.
- Settings always in view rather than folded: one of several a box dropping its list, on or off a box or a tile of its
  own, the rare ones behind a More that counts what's on in it. The color of what's on says it, so no tags nor count.
- Tiles of icon and name in a grid wide enough for every name on one line: some on one and some on two don't line up.
- Sprites straight on their card, no window or square of their own.
- In dark, the selection a soft yellow with ink on it.
- Quiet where nothing has changed: a full HP bar and stages at 0 are faint, their color coming in when they're set. Bright green
  bars at 100% were the loudest thing on the page.
- A conclusion about two as a face-off, not as boxes in a box: the two at the ends, the loser gray, a bar each between them.

## 34. A long list, a line each

On the calculator's Meta tab (`CalcMeta`), 2026-12-26. Numbered past `main`'s, which end at 32, and 33, what 30 becomes once
it's merged in.

- A row says its answer and little else: one strong color a row (who wins), the rest plain text, bolder the more it matters.
  A row with a meter, a verdict, two filled chips, ranges and names was a jumble: each fine alone, nothing leading.
- What's left out unfolds under the row, with the way on from there as a button, rather than a tap leaving the page.
- Every row as tall: a mark that wraps under some of them reads as noise. If it has no room, it goes in the unfolded part.
- Headings name columns. An order that isn't a column's goes in a drop-down over the list, named by what it puts first
  ("Biggest threats").
- A table of like words, a row a thing and a column a choice, turned round: a block a choice, with what it's good for as
  icons, and what another choice does better on folded away under how many.
- Where it could go: the speed comparison's lists, a tournament's Pokémon.

## 35. A setting that isn't one of a list, out of it

On the speed comparison, 2026-12-26, the second page with the calculator's look.

- "Every set", the opponent's default, was a chip among its common builds and read as one more of them. It's a switch over them now,
  One build or Every set: what decides how the rest is read goes first, apart.
- What a setting takes out of play stays in place, dashed with nothing picked, rather than going: the panel is as tall either way, and a
  tap on it brings it back.
- An answer said four times (a sentence, a bar's legend, a badge, a stamp on a chart) leads nowhere. Once, large, under what's set,
  named for whoever wins; the chart's stamp stays, as it follows what's read there.
- Tickets with a perforated edge became plain rows: what's needed bold in a column of its own.
- Where it could go: the speed tiers' yours card, the team builder's slots.

## 36. What it takes, marked where it's set

On the speed comparison, 2026-12-26, from its phase 2.

- The points that would do it are a line on the points' bar and a few words by its name, a tap setting them: no scrolling to an answer
  and back to the control.
- A chance is a depth of color in tiles of one size, not the tile's size: a small share's number has room.
- A setup too tall for the first screen is packed before it's folded: a switch into its heading, two short controls side by side, tiles
  three to a row.
- Where it could go: the calculator's stat points, the speed tiers' yours card.

## 37. The answer as a race

The speed comparison's phase 3, 2026-12-26: the two on a track, each at its Speed, over a finish line (`SpeedRace`).

- A chart's marks replaced by the things themselves read at once, once they stand clear of the data under them.
- The picture and the sentence can disagree: the likelier to move first may stand behind the other's most common Speed. The one ahead
  isn't grayed then, and the crowd's colors say why.
- What's shown can be what's set: dragging a runner sets its points.
- No entrance: the runners dashed in at first, and on a reload it was in the way. What moves is what was set.
- What's shown as a mark can be picked, or it reads as disabled.
- In the exact chart's place, not beside it: over the Speed map it repeated it. It took the map's numbers, into its ground, and its
  reading of a Speed; dragging means one thing, setting.

## 38. A numbered list, the number its loudest part

The Speed order, 2026-12-26 (`SpeedLineup`), and the speed comparison past a pair.

- An outlined box a row, with an outlined badge in it, is a grid of black where nothing leads. One panel with hairlines, the place the
  largest type of the row and without a box: the order reads down the left edge.
- What's compared down a list is a column (the Speeds), not wherever the name before it ends.
- A row that opens takes the heading strips' fill; ink only where what it opened ends.
- A chart under a list with the same things in the same order goes into its rows (2026-12-27): each row its lane on one shared axis, the
  thing itself its mark. The page is a panel shorter, and the order shows as a staircase.
- A row dragged along its lane reorders the list once let go.
- A choice says what it would do where it's made (its Speed, the place it would give), rather than standing where it would lead: put between the
  rows, the choices broke the list up and moved it all on opening.
- What opens in a list is one card with its row, short, with its rare actions as icons in the row; what's under it slides once, by `transform`.
  Animating heights, or scrolling to hold something still, feels heavy.
- A line that follows the pointer keeps every part in its place, those with nothing to say included, and as tall.
- Where it could go: the rankings, an event's standings, the tiers' lists.

## 39. The answer as a sentence, what's unknown in one place

On the speed solver, 2026-12-27, after the damage solver (its goal and steps) and the comparison's race.

- A solver's largest line is what it solved ("Garchomp needs ≥ 131 to outspeed Basculegion's 130"), how often it happens under it, small.
- What's unknown is ticked in the goal alone; on the panels its parts are dashed and tagged "? Unknown", and once solved, the answer
  goes in their place.
- What gives it at each nature is on the chart itself: a slim lane a nature, one line crossing them all, the points said where it does. Rows with
  a bar each, then a line of joined cells, were tried before.
- The race's track where one has a range: it stands at the nearest Speed that does it, over the Speeds players run.
- Builds against a single other are a cell each across the panel, not a column of a grid. Their squares stay sized by how common they are.
- Parts that can each be unknown are a tick each, not named combinations: those leave cases out, and say the wrong thing in between.
- Hovering a chart reads; only selecting moves what's in it. Marks and an answer that follow the pointer jitter.
- Steps stay stacked, one under another: two side by side, to save height, broke their order.
- Where it could go: the damage solver's results.

## 40. The answer inside the card that sets it

On the speed tiers, 2026-12-26, their phase 1.

- Yours' card ended in what it comes to (since phase 3 beside the ladder it's on yours' row there): the share it moves first against, the largest number on it, over one bar split by who does. A
  sentence of three shares had no order.
- A page setting the same thing as another uses its editor, not a copy (`SpeedEditor`).
- A share's color says who's ahead, so where a column turns from red to blue is where yours stands.
- A number on a line lies on its row's color, so the line stops at it.
- Its row in a long list sticks to the end of the screen it's past, so where it stands is never out of view.
- A list measured against something isn't faded by a find: those found are tinted.
- Phase 3: a list where most rows say the same folds those onto a shelf at each end, icons with their one number, and keeps full rows for
  the ones in doubt. The thing measured is the row that divides them, filled in its color, in
  the same columns as the rest, with the answer on it. A banner out of the columns, or a wash instead of the fill, were tried.
- A heading for several rows (a Speed's number) follows along them as they scroll.
- Where it could go: the bulk and power tiers, a team's Speed in the team builder.

## 41. The reader's own on a long list

On the bulk tiers, 2026-12-26, from their redesign.

- Yours is the only strong color of a list of two hundred: a band filled in its color (entry 40's, shared since 2026-12-27, with the
  shelves for those settled; first a wash across its row), one line down every row, and each mark in its color or the opponents' by the side of it it's on.
- A line down a list is drawn in each row's chart. Where rows stack it goes on over the names, faint and behind them.
- Its value stays in reach: the heading sticks, two lines' labels hanging away from each other.
- What a tap on a row does is said on the row, not only in a card that may be folded.
- What could be is quieter than what's run, and in words where a percent would be of nothing real.
- A chart's crowd is gray and the reader's own is the color, whatever badge the chart is of.
- Settings over a list are its panel's quiet head, not a darker slab.
- Where it could go: the power tiers have it; the rankings' overview, a tournament's Pokémon.

## 42. Both sides on one board

On the type matchups and the type chart, 2026-12-28, their phase 3.

- Two results read apart are joined on a board, one across and one down, with the things themselves in its cells: the corner says who's a problem. A count of
  every case there could be said nothing of who it was.
- Rows and columns with nothing in them are left out, not drawn empty.
- What a choice would add is on the choice itself, before it's made; pointed at, what it changes stands out.
- A table sorts itself by what's picked on its edges, and glides there, so the eye follows. What it's sorted by is first, ruled off, and stays on phones.
- Where it could go: the damage calculator's Meta tab, the team builder's coverage.

## 43. A log that shows what it says

The battle simulator's log (2026-12-26): each turn under a heading strip that folds it, a move as its Pokémon, its type's badge and its name, and what it did to each
under it: whose and the HP before and after ("100% → 58%") level down the turn, over a thin bar with what went in gray and what came back in green, a KO tag beside the
name, how it landed small under it. The numbers were first in a line with the note, and dropped to the next whenever it was long: what lines up goes first,
what varies in length under it. Its Turn odds follow the same: a bar beside each number, never under it.

## 44. A row a Pokémon, two sides on one line

On the team builder's Bulk and Power, 2026-12-29. They were the meta's curves with the team's sprites on them.

- An average hides the one that matters: "bulkier than most of the meta on both sides" with one at 19% on the special side. The verdict names who to know of.
- Where a few of the reader's own are set against a crowd, each gets a row and a number; the crowd is only a line at its middle.
- Two values of one thing share a line, a badge each, joined: how lopsided it is shows with nothing read.
- The number is a share of the meta, not the stat behind it, which says nothing alone.
- Marks that would cover each other go one up and one down.
- Compact, an icon stands for the name, a line a row.
- Where it could go: a Pokémon's meta page, its two bulks.

## 45. The team on a ladder of the meta

On the team builder's Speed, 2026-12-29. It was the meta's curve with the team's sprites on it and its average.

- Speed is about who's before whom, so the crowd is the Pokémon themselves, each at its place on the axis, one over another where they'd overlap. A curve says how many, not who.
- The team stands in a row under the axis, never overlapping, a line from each to its place: its numbers are read on a phone too.
- What's past the end stands at the end, marked, and the axis keeps its scale.
- Where it could go: the bulk and power tiers' charts.

## 46. One choice the whole page follows

On the team builder, 2026-12-29, its phase 3: the four Pokémon brought to a battle, once picked in one panel for it alone, are picked in a strip stuck to the top.

- A choice that matters to every panel goes where it's always in reach, and every panel follows.
- What it leaves out stays in place, dimmed: nothing moves, and the rest is still there to compare with. What can still be edited dims less, and comes back whole as it's gone to.
- The sentences and what depends on the others (the weather they set) are worked out again, not only dimmed.
- Saved things as tabs on the panel they fill save a box, and the open one's name isn't said twice.
- Where it could go: a tournament team's page, the simulator's teams.

## 47. A sentence, then who's like it

On the team builder's Tournaments, 2026-12-29. It was three big numbers beside the closest teams.

- Counts too small for a rate are said in a sentence. "1 team, 100%, —" set large said nothing.
- A rate stands beside everyone's, and has color only when it's far enough from it to mean something.
- What's compared with the reader's own is drawn in the reader's order: what's missing grayed in its place, what's there instead after it, by name. The difference is the loudest part of the row, not the faintest.
- The same as the reader's own takes two rows at most, so the differences always show.
- Where it could go: a tournament's teams, the Teams page's compositions.

## 48. Shapes from the page's own slant

On the team builder, 2026-12-29, as the site was panel after panel. Every section under the team had the same outlined box with a blue band across.

- The slant behind each slot's Pokémon is the source of every shape: titles that stand over their panel and end on it, a corner cut on it. All lean the same way; one leaning back left an odd triangle.
- A panel that belongs to another comes out from under it, as a drawer.
- Two that answer each other face each other, a title at each end.
- The full blue title is for the first section alone; the others have it in two bands.
- Tried and turned down: no panels at all (text floating), a block of solid blue, everything in one board (it changed what the panels hold), a frame each from an unrelated object (paper read as tabs, a gray
  screen outshone its chart), three joined in one block (plain panels again), blue plates in place of the ink shadow (the secondary panels outshone the team).
- Straight edges are real outlines and shadows, only the slants cut out: a whole outline cut out as a shape isn't put on whole pixels, so at 125% or 175% its lines blurred, differed in thickness and missed each
  other at the joints. Look at a new shape enlarged, at a scale of 1.75 too.
- Where it could go: any page of several sections.

## 49. A list's find opening the full picker

A page's find is a field that opens the speed pages' drawer (`SpeedPickDrawer` with `many`) rather than a list dropping
from it: drawn as a search box (`PickField`'s `find`), adding Pokémon one at a time, or a paste's or a team's all at
once. "/" still opens it.

- **Done:** the speed, bulk and power tiers' finds, and yours beside them.

## 50. Small, dense panels

A meta page's panels cut to what's read at a glance, the finer numbers on hover or tapped: a low chart by month,
the current one's number standing out, spreads as chips (six stats side by side, each filled by its points) rather than tall cards,
natures as one bar of all the sets, teammates as a grid with cells the size of their share, in their types'
colors. A list from before the
current regulation is folded. A chart's groups (the regulations over the months) are small names by their
dividers, the current one's in the accent, in the chart itself where nothing runs into them; as filled bands they were the
heaviest thing in it, and under the axis they were missed. A panel joined to the one over it by a border alone was
tried and dropped: it read as part of it, with nowhere for its legend and options. Usage data and tournaments are told
apart by their lines (solid accent, solid ink, dashed and muted), whose keys are in the chart's options and its
tooltips rather than a legend over it. A chart near a page's top is quiet (a thin dimmed line,
muted numbers, the current ones alone in bold): with three lines and filled labels it drew the eye before all else.
What a chart shows isn't explained
under it: what matters is labeled on it, the rest in tooltips. What's behind the chart's own bars (the meta's Pokémon) is dim, with no numbers until pointed
at, and can be hidden.

- **Done:** a Pokémon's meta page (`UsageChart`, `SpeedSpread`, `SpreadChips`, `NatureBar`, `TeammateMap`).
- **Could go:** a Pokémon's page at the tournaments (its trend, its teammates).

## 51. A change as a dumbbell

The rankings' trends (`RankingTrends`): each riser and faller's usage before (hollow) and now (filled), joined, on one
scale from 0 for all, beside its name and its change, so a Pokémon going from 2% to 7% no longer reads as one going from
40% to 45%. Those with no before are a bar from 0, in the accent. What each mark is of is named once over them, dates and all, in place of the line saying it. On a narrow
column the dumbbell goes under the name. The changes too small to see keep their number.

- **Done:** the rankings of Pokémon, moves, abilities and items.
- **Could go:** a tournament's trends, the home page's.

## Not kept

### Common values as cards

The comparison's common Speeds as a row of cards under the map, each its Speed, share and builds, its foot what yours
needs in the color of whoever moves first, linked with the map. Built, then dropped: the cards repeated the map's
bars, and "what would do it" three times. The map names its most common bars instead ("154 · 38.5%"), and yours' one
line says what it outspeeds and what it takes, once; a Speed read along its half answers the rest.

### Steps on a rail

The solver's steps down a line, only the one being set open. Built, then replaced by the bar across the band (#11);
its stash is gone.
