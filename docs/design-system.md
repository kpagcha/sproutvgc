# Design system

The look and the rules for redesigning every page of the site, drawn from the damage calculator's Damage tab
(`/tools/calc`, branch `redesign`), where they were worked out, audited and decided. Read it before restyling a page, and
update it in the same change when a rule changes.

What each part of this document is worth:

- **Decided**: the owner chose it, or it was built, tried and kept. Don't change it without asking. Everything here is
  this unless marked.
- **Proposed**: an extension to pages where it hasn't been tried. Show it on one page before relying on it.
- **Open**: needs the owner. All in [Open questions](#open-questions).

Where the rest is: how each pattern came about and what was dropped, `docs/visual-changes.md`; what each page does,
`docs/features/`; the Damage tab's handoff, `notes/current/2026/12/calc-redesign.md`. Where this document and an older entry of
`visual-changes.md` disagree, this one wins ([What it replaces](#what-it-replaces)).

**Contents:** [The idea](#the-idea) · [Principles](#principles) · [Color](#color) · [Type](#type) ·
[Space and size](#space-and-size) · [Edges and depth](#edges-and-depth) · [States](#states) · [Icons and art](#icons-and-art) ·
[Components](#components) · [Layout](#layout) · [Phones](#phones) · [Motion](#motion) · [Words](#words) ·
[Accessibility](#accessibility) · [What was tried and dropped](#what-was-tried-and-dropped) ·
[What it replaces](#what-it-replaces) · [Rollout](#rollout) · [Checklist](#checklist-for-a-page) ·
[Open questions](#open-questions)

## The idea

**Loud outside, quiet inside.** The site keeps its pixel-era, slightly brutalist character: square corners, ink outlines, hard
offset shadows, warm paper, highlighter yellow. That character belongs to the _panels_. Inside a panel everything is calm:
faint fills, hairlines, space, neutral headings, and strong color only where the answer is.

It took three rounds to get there, which is the main lesson. The first version outlined every box, washed every move in its
type's color, banded every heading and wrote numbers on the bars. Each was fine alone; together they were hard on the eyes
and nothing stood out. If a page feels heavy, the fix is to remove, not to add emphasis somewhere else.

## Principles

1. **One thing stands out.** Decide what the page's answer is (a damage, a Speed, a rank, a result). It gets the strong
   color and the boldest type. Everything else steps back.
2. **Strong color means something.** On the Damage tab only three things have it: the damage, a knockout, what's switched on.
   A new page names its own short list before any color is used.
3. **Setting up, then the result, close together.** What's set takes the least room over what it gives, and the result
   stays in reach (a bar stuck to the top). Not the result first: there's nothing to show before setting up.
4. **What's finished steps back.** A complete set folds to a row of chips by itself, once, and then stays as the reader
   leaves it.
5. **Settings in view, rare ones behind More.** Folding a page's main settings away was tried and taken back. The common ones
   are on screen; More holds the rest and says how many of them are on.
6. **Nothing jumps.** No layout shift on hover, drag or selection. Two panels side by side stay level.
7. **Say what a change did, and what to do next.** A mark where a bar was, the change named once, Undo, and the few smallest
   changes that would get there.
8. **A pattern fits the page or stays out.** Say what each control is for on the page first. Never make an optional control big,
   nor put the page's main input behind a tap, because another page does it.
9. **Phones get everything.** Restack; don't hide, and don't leave anything to a tooltip alone.

## Color

### Tokens

The site's tokens are in `src/styles/main.css`. The Damage tab and the solver add some and change others, for now only inside
`.calc.arcade` (`src/styles/calc.css`). These are the values to take site-wide.

**Surfaces**

| Token         | Light     | Dark      | For                                                     | Now              |
| ------------- | --------- | --------- | ------------------------------------------------------- | ---------------- |
| `--bg`        | `#f2eee4` | `#1c1b20` | The page                                                | Site             |
| `--panel`     | `#fffdf7` | `#29282e` | A panel; a control or a block lying on a cell           | Site             |
| `--panel-alt` | `#f6f1e4` | `#302f36` | A panel's heading strips                                | Site             |
| `--cell`      | `#efe6d2` | `#3b3a43` | What can be pressed in a panel; a row with its own fill | New              |
| `--hover`     | `#e4d8bd` | `#484752` | Under the pointer                                       | Changed: neutral |
| `--line`      | `#d4c9b1` | `#4c4b55` | The hairline between parts                              | New              |
| `--groove`    | `#cfc4ac` | `#1a191e` | An empty bar                                            | New              |
| `--ink`       | `#141414` | `#000000` | Outlines and hard shadows                               | Site             |

**Text and meaning**

| Token                  | Light               | Dark                | For                                                         | Now              |
| ---------------------- | ------------------- | ------------------- | ----------------------------------------------------------- | ---------------- |
| `--text`               | `#141414`           | `#e8e4da`           | Text                                                        | Site             |
| `--muted`              | `#5d5850`           | `#b0aba1`           | Names of fields, captions, quiet icons                      | Changed in dark  |
| `--link`               | `#1f4fd0`           | `#8fb2ff`           | What leads to another page, and nothing else                | Site             |
| `--accent`             | `#2d5bd8`           | `#4a78ea`           | Your side; the site's own accent                            | Site             |
| `--opponent`           | `#b3261e`           | `#a1302a`           | The opponent's side                                         | Site             |
| `--sel`                | `#ffdf6e`           | `#e6c34f`           | Switched on by the reader                                   | Changed in dark  |
| `--sel-quiet`          | `#ffdf6e`           | `#c9a23a`           | Picked among several, where one always is                   | New              |
| `--sel-text`           | `#141414`           | `#141414`           | Text on either, in both themes                              | New              |
| `--sel-hover`          | 86% of its yellow   | 86% of its yellow   | Something on, under the pointer                             | New              |
| `--good`               | `#1a6c28`           | `#7fcf86`           | Good for the reader                                         | Changed          |
| `--bad`                | `#b3261e`           | `#f0958a`           | Bad for the reader                                          | Changed in dark  |
| `--warn`               | `#964a00`           | `#ffb04d`           | Something left undone                                       | Changed in light |
| `--focus`              | `--accent`          | `#e6c34f`           | The keyboard's ring; the part being picked                  | New              |
| `--lost`, `--lost-alt` | `#a59a84` `#b4a993` | `#605e69` `#53515c` | What a bar has already lost: two near grays, never a side's | New              |

**Effects**

| Token                           | Value                                         | For                                                           |
| ------------------------------- | --------------------------------------------- | ------------------------------------------------------------- |
| `--sunk`                        | `inset 1px 1px 0 rgb(0 0 0 / 0.22)`           | Pressed, or on                                                |
| `--gloss`                       | 2px lit top, 2px shaded foot (1px in a table) | Damage and HP bars' fill                                      |
| `--shine`                       | `0.2` light, `0.12` dark                      | How bright that lit line is                                   |
| `--caption-mix`                 | `19%` light, `52%` dark                       | A side's color washed over a verdict's box                    |
| `--yours-text`, `--theirs-text` | The side's color; dark `#8fb2ff`, `#f0958a`   | A side's color as text or a small mark, on a cell or the page |

Two colors are still written out rather than named and need a token when they leave the tab: the knockout's filled green
`#23803a` (white text on it, 5.0:1), and the black of the HP and hardest-hit tags, `#141414`, the same in both themes.
**Proposed** names: `--ko` and `--tag`.

### What each color means

- **Yellow is on or picked.** Never a warning, a highlight or decoration. Points left to spend were yellow until the audit;
  they're orange now.
- **Dark has two yellows,** both with ink on them (10.8:1 and 7.6:1); in light they're one. Decided 2026-12-25, compared on the
  solver, the speed tiers and a tournament's page. The test: could nothing be on here?
  - **Yes: the bright one** (`--sel`). The reader turned it on and it changes the result: a battle condition, a modifier, Mega, a
    stage not at 0, a filter, "Work out", and the count of what's on inside a folded part.
  - **No, one always is: the gold one** (`--sel-quiet`). It only says which is shown: tabs, the header's area, a view's or a
    period's joined cells, "Known", the option picked in a list.
  - So a page at rest has gold alone, and what the reader changed stands out from it. On the Damage tab the
    Threats' two switches are still bright, to turn gold in the rollout's step 1.
  - The solver is the first page with both (2026-12-25): Known and its grid's chips gold, Work out and its ticks bright. The
    calculator's tabs are gold on both pages. Not yet looked at in dark by the owner.
- **Blue is yours, red is the opponent's.** The site's own blue and red; brighter ones were tried and turned down. Where a page
  has no two sides, blue is only the site's accent and red isn't used for decoration.
- **Green and red text are good and bad _for the reader_.** A knockout of yours is good, one of theirs bad. A verdict's
  words aren't in a side's color; its panel is lined inside in the winner's.
- **Orange is unfinished.** Points left to spend. Over the limit is `--bad`.
- **Gray is gone or out of play:** HP already lost, what a filter leaves out.
- **Blue text is a link to another page.** A name that opens a picker is in the text's color; its pencil says it opens.
- **A type's color is the badge's alone.** No washes of it behind rows.

### Proportions

- A cell's fill is at least **1.2:1** on its panel (now 1.22 light, 1.30 dark). At 1.1 it was lost on a dim screen. Changing
  `--cell` means checking the text, `--groove` and `--line` on it again.
- Bars that aren't the answer (stat points) are flat and softened: `color-mix(in srgb, var(--side) 65%, var(--muted))`. At
  full strength they read as damage; in gray they looked dull. The owner has these colors on trial.
- A chip with a wash of its color: 18% of it over `--cell`.
- Stripes for what _may_ be mix the color with the empty bar (45% over `--groove`), never with white, which goes pink in
  light and pale in dark.

## Type

No new fonts. Text is Verdana with system fallbacks, 13px (`--text-scale` 1.15 on phones, so 15px). JetBrains Mono is the type
badges' alone.

| Role                                    | Size                                             | Weight and color              |
| --------------------------------------- | ------------------------------------------------ | ----------------------------- |
| The page's conclusion ("Garchomp wins") | 1.4em                                            | Bold, `--text`                |
| A panel's one-line summary              | 1.1em                                            | Bold                          |
| A row's name (a move)                   | 1.05em, phones 1em                               | Bold; normal for a lesser row |
| A field's value                         | 0.92 to 0.98em                                   | Bold                          |
| A result's number                       | 1em, `tabular-nums`                              | Bold                          |
| Dense figures (stat points)             | 0.86em, `tabular-nums`                           | Normal; the total bold        |
| A part's heading strip                  | 0.85em, uppercase, tracked 0.04em                | Bold, `--muted`               |
| A field's name, in its cell             | 0.81em, uppercase, tracked 0.06em (phones 0.7em) | Normal, `--muted`             |
| Captions, chips, column headings        | 0.85em                                           | Normal, `--muted`             |

- **Bold is for what's read first,** not for everything. In a field the name is quiet and the value bold.
- Numbers that change or line up are always `tabular-nums`, in a column of fixed width, so bars beside them end alike.
- Nothing a reader needs is under about 10.5px (the ladder's scale on phones, 9.5px, is the one exception, to be fixed). Small labels were enlarged by the audit; don't shrink them back.
- Text beside an icon in a box is trimmed to its capitals: `text-box: trim-both cap alphabetic`. In running text, reuse
  `EffectTag` or its fix (wrapper on the baseline, icon centered itself).

## Space and size

`--panel-pad` is 12px and stays.

| What                                           | Size                                       |
| ---------------------------------------------- | ------------------------------------------ |
| Between a panel's parts                        | 16px                                       |
| Between controls inside a part                 | 12px                                       |
| Between rows that are cells, and a set's cells | 8px (6px across a tight row)               |
| Between small boxes or chips                   | 6px                                        |
| Between joined tiles                           | 1px, the hairline showing through          |
| A cell's padding                               | 9px sides                                  |
| A part's heading strip                         | 34px tall                                  |
| A heading strip that folds to a row of chips   | 40px, phones 46px                          |
| A field cell                                   | 54px, its name at the top, its value under |
| A two-line row (a move)                        | 32px and 26px                              |
| A box in a row of settings                     | 30px, phones 34px                          |
| A chip that opens an editor                    | 28px, phones 34px                          |
| A tile                                         | 34px, phones 54px with its icon on top     |
| A tag                                          | 20px line, 7px sides                       |
| A result's bar                                 | 10px; 8px in a table; 12px for a scale     |
| Icons                                          | 16px; 12px for a cell's pencil             |

The empty room around a control counts as its target too: small ones extend it with an `::after` (the Mega switch 5px round, the
HP steps 4px over and under).

## Edges and depth

One rule each. If two apply, the outer one wins.

| Where                                              | Edge                | Shadow            |
| -------------------------------------------------- | ------------------- | ----------------- |
| A panel, a dialog's card                           | 2px `--ink`         | `--hard` (3px)    |
| A plate or box that sums up a side                 | 2px `--ink`         | None              |
| A field: what you set                              | 1px `--ink`         | None              |
| A row or tile: what you read, or switch in a group | None, `--cell` fill | None              |
| A small box on the page itself, not in a panel     | 1px `--ink`         | `--hard-xs` (1px) |
| A control lying on a cell                          | 1px `--line`        | None              |
| Pressed, or on                                     | As it was           | `--sunk`          |
| Not picked yet                                     | 1px dashed, muted   | None              |

- **Only what lies on the page casts a hard shadow.** In a panel everything is flat.
- **Outlined is what you set, filled is what it gives.** That's how a set's cells are told from the moves under them.
- **Parts are apart by space or a hairline,** never by another box. No box inside a box inside a box.
- **Corners are square,** but for the modern artwork's badges.
- No strips of color down a row's left edge, no black dividers inside bars, no squares behind sprites.

## States

| State          | Looks like                                                                                                       |
| -------------- | ---------------------------------------------------------------------------------------------------------------- |
| Rest           | `--cell`, or the panel                                                                                           |
| Hover          | `--hover`, its quiet icon to full color. Nothing moves; badges inside don't lift (`no-lift`)                     |
| Pressed        | A field or row: `--hover` a shade darker, `--sunk`. A switch: as when on                                         |
| On or picked   | `--sel` or `--sel-quiet`, `--sel-text`, `--sunk`. Keeps its color under the pointer (`--sel-hover`), same weight |
| Being edited   | 3px `--focus` ring, while its picker is open                                                                     |
| Keyboard focus | 3px `--focus` ring: outside a box standing alone, inside (−3px) for one joined to others                         |
| Disabled       | Muted, no fill, `--border` edge, no shadow                                                                       |
| Working out    | What it showed stays, at half opacity, until the new one's in                                                    |
| Empty          | Dashed box saying what to pick ("Pick your Pokémon"); the first one to do glows                                  |

Raised buttons on the page or in a panel's actions (`.btn`) keep the site's lift and press. **Proposed:** buttons inside a
part of a panel follow this table instead.

## Icons and art

- **The owner picks icons.** Lucide, squared off, and Flaticon's Regular Straight for battle conditions. Don't add, draw or
  trace one.
- **A pencil opens an editor or a picker. An arrow drops or folds in place.** Nothing else means either.
- Both are quiet (`--muted`, 75% opacity), without a box of their own, in one column at the end of the rows: the whole cell or
  line is the button. A bordered square round each made the least important part of the row its loudest.
- An arrow that folds something is **one button for both states, in the same exact place,** and turns 180°.
- Sprites sit straight on their card, with no window or square of their own: small icons in rows, larger on the plates.
- Type and category badges are the site's, in both artworks. They stay still inside a button about something else.

## Components

What exists, to reuse before building. "Shared" means it already serves several pages; "tab" that its new look is still only
in `calc.css` and has to be extracted first ([Rollout](#rollout)).

### Panel

`.panel`: 2px ink, hard shadow. Its parts are stacked 16px apart, each under a **heading strip**: across the panel,
`--panel-alt`, a hairline over and under, uppercase and muted, the whole strip folding the part, its arrow at the end. What's on
inside is counted in it (`.on-count`), in yellow. _Shared panel; strip: `CalcSide`'s `.part-toggle`, tab._

### Panel's band

A panel's title is a band across its top in the **accent**, as today, and so are the page's tabs (`BandTabs`), the one shown in
the panel's color. The `soft` and `grey` variants stay too (`.panel.banded`). A side's panel has its side's color instead: the
plates, the yours cards, the Threats. Decided 2026-12-25: ink, slate, paper, olive (the logo's green) and gray were compared on
a tournament's page, in light and dark, and turned down.

Yours is the accent too, and stays so: violet, cyan, navy and teal were compared on the Damage tab the same day, and blue kept.
So the two never meet: **on a page with two sides, blue and red bands are only the sides'**, and any other panel's heading there
is gray (`grey`).

Don't confuse it with a heading strip, which is inside a panel and stays quiet.

### Side's plate

`StatPlate`, on the band of a side's color: icon, name, types, a gauge with a yellow on black tag. The whole plate opens the
Pokémon's picker. The HP on it is the Pokémon's own and never shows damage. A switch only some Pokémon have (Mega) goes in the
plate's corner, so both sides stay as tall. _Shared; the tag's color, tab._

### Field cell

One cell: its name small and quiet in the top left, its value bold under it, a pencil in the top right, 1px ink. The whole cell
is the button. Use it for any value picked elsewhere. On a faint fill without an outline it didn't read as a control. _Tab:
`SolverSet`'s `card`._

### Result row

A cell of two lines, each a button: what it is (badge, name, its verdict chip, pencil), and what it gives (bar, number, arrow).
Two lines need a fill: with space alone, one row's second line reads as the next one's first. Unfolded, its details follow a
hairline, on the same cell. _Tab: `DamageRow`'s `card`._

### Bars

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

### Verdict chip

One per row so they line up, louder the bigger the result, not the surer: filled for a knockout in one hit whatever its chance
("13% OHKO"), an 18% wash for one in two, the panel's own color past that. Filled in `#23803a` for yours, `--opponent` for theirs.
In a table that has the chance in a column of its own (the Threats' list), filled from 50%, colored text under it. _Tab: `.ko`._

### Tag

Only says something: no border, a soft fill at most, so it isn't taken for a button. The black tag with bold white or yellow
numbers is kept for the one number that matters on a colored band.

### Face-off

Who wins between two: each at an end, facing the other, the loser gray; the conclusion between them, and under it a half each,
a bar running to the middle and a line of words, no boxes. _`CalcVerdict`._

### Setting boxes

A row of small boxes on the page over the panels: one of several drops its list, joined to it and as wide; on or off, a box
of its own. Named for what it sets ("Weather") until something's picked. As wide whatever is picked. More, then an eraser at the
end. On phones one row, More opening a dialog. _`CalcFieldRow`, `CalcMoreConditions`; tab._

### Tiles

On or off settings that belong to a panel: joined tiles, three to a row so every name fits on one line, a hairline between, the
last one More. Mixed one- and two-line names don't line up. _Tab: `CalcSideTiles`._

### Compact set

A finished set as a row of chips on as many lines as it takes, each opening its editor, what's missing said on its chip.
_`SolverChips`' `panel`, `useSetFold`._

### Sticky bar

What's set, in short, and the page's main result in a black tag at its end; it comes in once the panels are scrolled past. An
arrow or button in it is level with its chips. _`SolverBands`; phones' bands._

### Table

Rows with a hairline between, no vertical lines, `--hover` under the pointer. Sorting is the columns' own headings (bold when
active), never a labeled group of buttons. Numbers right-aligned. A number that's a share of something is also a bar. On phones,
two lines a row rather than a sideways scroll. _`CalcThreats`; `.dex-table` for the long lists._

### Scale

Results placed along one line, each where it lands, as their badges. Overlapping ones pile up over their own spot. Names up to ten,
badges alone past that; one pointed at stands out and the rest dim to 35%; a mark can be dragged and pinned. A badge
is at the most a move deals, not the middle, and means the same on phones. A list is a switch away. _`CalcLadder`._

### Suggestions

Under a result that falls short: at most three changes, smallest first, each with what it would give, a tap applying it. None
found is said. _`KoHelp`._

### Blocks

A chance out of a few outcomes as that many blocks, those that make it filled, with the count in words ("2 of 16 KO").

### Picker, drawer, dialog

As they are: `SideDrawer` on wide screens, leaving clear what's being edited; `ModalDialog` on phones; its heading a band of
the side's color. **Proposed:** their lists take the field, row and state rules above.

## Layout

- **Order: set up, results, context, conclusion, wider picture.** On the Damage tab: set, moves, in battle, verdict, threats.
- Two sides that are compared share their rows, so each part starts level. When one side folds its set or its moves and the
  other doesn't, they stop sharing, and close up; with In battle folded on one side alone, the headings stay level.
- A row that all sides depend on (the field) goes over both, not in either.
- What's rarely needed goes last or under More; what drives the page never does.
- Secondary panels go in a column beside the main one from 1100px (`SideLayout`).
- **Proposed:** two breakpoints, **900px** where two panels stand side by side, **720px** for everything else, and no new ones for a page;
  container queries for a component that must fit narrow places.

## Phones

- All competitive information is on screen. The exceptions the owner made: something plainly visible right beside it, and a
  Pokémon's types in a table's row when they don't fit.
- Restack, don't scroll sideways: a table's row in two lines, a tile's icon over its name, fields two to a row.
- The sides' bands stick under the page's links, each with its hardest hit.
- Targets are about 34px tall, or extended to it (a stage's steps are 32px); 38 to 42px in a dialog's list.
- Text fields are 16px, or iPhones zoom in (In battle's HP box isn't yet). A dialog's search box isn't focused on opening, so the keyboard stays down.
- On a touch screen a tap does what the control does. A chip that opens an editor has no tooltip there, which would cover it.

## Motion

- A change of height that moves other things slides as one: both panels' parts together, from the heights they had to the ones
  they'll have, 320ms, `cubic-bezier(0.4, 0, 0.2, 1)`. A curve that does most of its way in the first frames looks like a jump.
  Measure with the final layout, then animate (`useSetFold`). So far only the set does: the moves, In battle and an unfolded move
  still open and fold at once.
- When one form replaces another, the first is gone (100ms) before the second fades in (200ms). Their words never overlap.
- An interrupted animation goes on from where it is.
- Small states: 0.08 to 0.15s. Arrows turn in 0.15s. Shared settings are in `src/lib/motion.ts`.
- During a page change, only `transform` and `opacity` (see `CLAUDE.md`).
- `prefers-reduced-motion`: the change happens at once.

## Words

`CLAUDE.md` has the rule: short, only what the reader needs. On top of it, the owner's preferences:

- **Name the thing.** "Your Pokémon", "every opponent". Never "yours", "the two" or "them all" alone.
- "As players run it" and "as you set it", never "its sets".
- No descriptions under links, section buttons or area names.
- A legend's entries are nouns ("Builds that fit the hits"), and don't explain the obvious.
- Errors and statuses are short, separate sentences.
- A nature is its name alone. "Status", not "Healthy". "All builds", not "Likely builds". "Possible 9HKO" stays.
- Champions' terms: no levels, IVs or EVs.
- The same thing is worded the same way everywhere.

## Accessibility

- Text is at least 4.5:1, what identifies a control 3:1. Check it on the surface it's really on: `--cell` and `--hover`, not only
  the panel.
- A button made of text and numbers is read by its text. An `aria-label` on it hides the numbers.
- Color is never alone: a chip has its words, what may be is striped, a side has its name read out.
- Hidden from sight is still read out: whose plate it is, the calculation's full wording behind a short chip.
- Focus never gets lost when a button goes away with what it changed (Undo gives it to the heading).

**Measured, below target** (2026-12-25, from the tokens). Fix them as the tokens go site-wide:

| What                                              | Ratio                               |
| ------------------------------------------------- | ----------------------------------- |
| Text on an 18% wash chip (2HKO), yours and theirs | 4.1 and 4.0 light, 4.2 and 3.7 dark |
| `--muted` on `--hover`, dark                      | 4.0                                 |
| `--bad` on `--hover`, dark                        | 4.1                                 |
| White on `--accent`, dark                         | 4.1                                 |
| `--opponent`'s bar on `--groove`, dark            | 2.5                                 |

The chips' contrast matters most: they carry the page's answer.

Not checked at all yet: Firefox, Safari, a real phone, and a screen reader beyond the audit's fixes.

## What was tried and dropped

Don't bring these back without asking.

- Outlines and shadows on every control; hard shadows on moves; a type's color washed over its move.
- Numbers written on their bars. Labels over boxes. A box round every pencil and arrow.
- Every heading in its side's color. Brighter blue and red.
- A plate whose HP shows the damage. A verdict over the setup. In battle folded to one line.
- A labeled row of buttons for sorting. Gray ranges along a scale's rows, flag-shaped labels, a build sliding out as a drawer.
- Big buttons for an optional setting; a page's main input folded behind a step.
- The empty pickers restyled: they look as on the rest of the site, glow included.
- From other pages: headings dressed as match cards, half-circle dials, callouts with a thick colored edge, results repeated as
  cards.

## What it replaces

Entries of `docs/visual-changes.md` that this changes. The rest still stand.

| Entry     | Said                                                               | Now                                                                 |
| --------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 8         | Fields and toggles: 2px ink on `--panel-alt`, their name over them | Fields 1px ink with the name inside; toggles a fill, joined or thin |
| 8         | What's on is always bold                                           | Same weight on or off, so nothing shifts either way                 |
| 8         | Item, ability and nature with a drop-down's arrow                  | A pencil: they open an editor                                       |
| 10        | A side's answer with a 4px edge in its color                       | No edge strips: a wash, or an inset line round the whole box        |
| Its rules | A verdict isn't drawn in a side's color                            | Its words aren't; its panel is lined in the winner's                |
| 30        | A trial on one page                                                | The base of every page                                              |

Entries 4 and 6, the solvers' big choice buttons and goal bars, stay as they are today (decided 2026-12-25). Entry 9, the Known
and Work out switch, is on the damage solver the foot of its part's cell, two joined halves, gold and bright; on trial, the speed
solver's to follow.

## Rollout

**Decided:** it ships all at once, from this branch, when every page is done; the live site never has two looks. The steps
below are **proposed**: one at a time, each shown before the next. `main` is merged in regularly meanwhile.

### Before anything

1. ~~The battle log lands.~~ Done 2026-12-25. The Damage tab is final.
2. `main` is merged into `redesign`: it was 37 commits ahead on 2026-12-25.

### Step 0: make it shareable, changing nothing on screen

- Add the new tokens to `main.css`, both dark blocks included. Leave the changed ones (`--hover`, `--sel`, `--good`, `--bad`, `--warn`,
  `--muted`) scoped until step 1: they're used all over (`--sel` alone in 47 components), and in dark `--sel` also needs
  `--sel-text` on everything that uses it.
- Move the parts out of `calc.css` into shared classes or components: heading strip, field cell, result row, bar, verdict chip,
  setting box, tile. `calc.css` keeps only what's the calculator's.
- Give the look an opt-in class of its own, so a page moves over whole. `.calc.arcade` starts its rules with `:root` four times
  only to win over the old look; as pages move, the rules go down into the components and that goes.

### Step 1: the colors, everywhere

Switch the changed tokens for the whole site in one change and look at every area in light and dark. It's the step that touches most
and is easiest to undo while it's alone.

### Step 2: the shared controls

They bring the most pages along at once. How many of the site's views use each, counting through other components:

| Component                                  | Views   | To do                                                              |
| ------------------------------------------ | ------- | ------------------------------------------------------------------ |
| `FilterAdder`, `TermOptions`, `DetailMenu` | 20 each | Option rows, hover and picked states                               |
| `SegmentedControl`, `SectionNav`           | 14 each | Joined cells without a shadow inside panels; the links as they are |
| `BandTabs`                                 | 6       | As it is                                                           |
| `PointsBar`, `StageStepper`                | 6, 3    | As the Damage tab already draws them                               |

### Step 3: the pages

Closest to the Damage tab first, as they share its components. The damage solver was done first of them (2026-12-25), before steps
0 to 2, by the owner's wish; the calculator's Meta tab is what's left of row 1.

| Order | Pages                                    | The answer that stands out        | Main work                                                              |
| ----- | ---------------------------------------- | --------------------------------- | ---------------------------------------------------------------------- |
| 1     | Damage solver, the calculator's Meta tab | What fits; the damage             | Turn on what they already share. `CalcReverse`, `CalcMeta`, `CalcHits` |
| 2     | Speed comparison and solver              | Who moves first                   | `SpeedEditor`'s fields, `SpeedReverse`, the tiles and lanes' edges     |
| 3     | Speed, bulk and power tiers              | Where your Pokémon stands         | The yours card as field cells; two of the heaviest stylesheets         |
| 4     | Team builder                             | The team's gaps                   | Slots as field cells or compact sets; its insight panels               |
| 5     | A Pokémon's meta page, rankings, entries | Usage                             | Usage's bars stay blue, the rest gray; many bands on one page          |
| 6     | Tournaments, teams, players              | Placings and results              | `TournamentRounds`, the most outlined component on the site            |
| 7     | Dex                                      | The entry's facts                 | Mostly tokens; few boxes of its own                                    |
| 8     | Quizzes                                  | The question, then right or wrong | Keep the big answer buttons raised: they're the page's main action     |
| 9     | Home, areas, settings and the text pages | The search; the ways in           | Tokens, and a check that nothing looks left behind                     |

Each page is its own commit or branch, with its feature doc, and this document where a rule had to bend.

## Checklist for a page

**Before**

- [ ] Its feature doc read, and `visual-changes.md` for the patterns it has.
- [ ] Its answer named in a sentence, and its short list of what gets strong color.
- [ ] Each control sorted: main input, common setting, rare setting, optional extra.

**While**

- [ ] Shadows on the panels alone; no box inside a box inside a box.
- [ ] Outlined is set, filled is given; yellow only for on or picked.
- [ ] Pencils open, arrows fold, in one column, unboxed.
- [ ] Numbers after bars, in `tabular-nums` columns.
- [ ] Tokens only, no colors written out. No new icons, fonts or breakpoints.
- [ ] Nothing shifts on hover, on selecting or while loading.

**After**

- [ ] Light and dark; both artworks; 1280, 920, 390 and 360px, with no sideways scroll.
- [ ] The longest names, an empty state, and everything on at once.
- [ ] By keyboard, and with reduced motion.
- [ ] Every other page using a component that changed.
- [ ] Contrast on `--cell` and `--hover`.
- [ ] `npm run lint` and `npm run build`; the docs updated in the same change.

## Open questions

None for the site as a whole. What concerns one page (whether its long lists take cells for rows, how a control of its own is
drawn) is decided when that page is redesigned, not here.
