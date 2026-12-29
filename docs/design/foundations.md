# Design system: foundations

Color, type, space, edges, states and icons. The rules behind them, and what Decided and Proposed mean, are in
[system.md](system.md).

## Color

### Tokens

The site's tokens are in `src/styles/main.css`, the new ones included. Those marked Changed below, and `--sel-quiet`, `--sel-hover`,
`--focus` and the `--fit` ones, are under `.look` (`src/styles/look.css`), for the pages redone, until they're site-wide.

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
| `--bone`      | `#c9c1b1` | `#8a8791` | A bar in place of text still to come (`SkeletonBone`)   | Site             |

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

| Token                               | Value                                                             | For                                                                          |
| ----------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `--sunk`                            | `inset 1px 1px 0 rgb(0 0 0 / 0.22)`                               | Pressed, or on                                                               |
| `--gloss`                           | 2px lit top, 2px shaded foot (1px in a table)                     | Damage and HP bars' fill                                                     |
| `--shine`                           | `0.2` light, `0.12` dark                                          | How bright that lit line is                                                  |
| `--caption-mix`                     | `19%` light, `52%` dark                                           | A side's color washed over a verdict's box                                   |
| `--yours-text`, `--theirs-text`     | The side's color; dark `#8fb2ff`, `#f0958a`                       | A side's color as text or a small mark, on a cell or the page                |
| `--fit`, `--fit-pale`, `--fit-text` | 85% and 38% of `--good` over `--panel-alt`; white, dark `#141414` | How often a build works on the solver: always, under half; text on the first |

Two more: `--ko` `#23803a`, a knockout's filled green (white text on it, 5.0:1), and `--tag` `#141414`, the black of the tag with a
side's main number, the same in both themes.

### What each color means

- **Yellow is on or picked.** Never a warning, a highlight or decoration. Points left to spend were yellow until the audit;
  they're orange now.
- **Dark has two yellows,** both with ink on them (10.8:1 and 7.6:1); in light they're one. Decided 2026-12-25, compared on the
  solver, the speed tiers and a tournament's page. The test: could nothing be on here?
  - **Yes: the bright one** (`--sel`). The reader turned it on and it changes the result: a battle condition, a modifier, Mega, a
    stage not at 0, a filter, a part to work out, and the count of what's on inside a folded part.
  - **No, one always is: the gold one** (`--sel-quiet`). It only says which is shown: tabs, the header's area, a view's or a
    period's joined cells, "Known", the option picked in a list.
  - So a page at rest has gold alone, and what the reader changed stands out from it. On the Damage tab the
    Threats' two switches are still bright, to turn gold in the redesign's step 2 ([handoff.md](handoff.md)).
  - The solver is the first page with both (2026-12-25): its grid's chips gold, its ticks and what's unknown of a
    set bright. The
    calculator's tabs are gold on both pages. Not yet looked at in dark by the owner.
- **Blue is yours, red is the opponent's.** The site's own blue and red; brighter ones were tried and turned down. Where a page
  has no two sides, blue is only the site's accent and red isn't used for decoration.
- **Green and red text are good and bad _for the reader_.** A knockout of yours is good, one of theirs bad. A verdict's
  words aren't in a side's color; its panel is lined inside in the winner's.
- **A type multiplier is green or red** (`--m*`, the owner, 2026-12-28): 2× and 4× green, ½× and ¼× red, 0× black, from the attacker's side; what a
  Pokémon takes has them the other way round where it's the reader's. Its number is always
  on it, as the two are close for some color-blind readers.
- **Orange is unfinished.** Points left to spend. Over the limit is `--bad`.
- **Mega Evolution has colors of its own,** the Mega Stone's, as an edge and, once on, as the fill in place of the yellow, on
  the battle simulator's Mega Evolve, and as the edge of who does.
- **A status is on a wash of the type it's known by** (a burn's Fire, poison's Poison; asleep, Psychic), 45% over the panel (32% in dark, for its name to be read), its name in
  `--text`, on the battle simulator's field.
- **A side's color fills a button that picks one of its Pokémon,** at 18% over `--cell` (28% under the pointer), its text all in `--text`.
  **Proposed**, on the battle simulator's targets.
- **Gray is gone or out of play:** HP already lost, what a filter leaves out.
- **Blue text is a link to another page.** A name that opens a picker is in the text's color; its pencil says it opens.
- **A type's color is the badge's alone.** No washes of it behind rows. The one exception is the corner behind the Pokémon on a team builder's
  slot, flat, nothing written on it (the owner, 2026-12-28).

### Proportions

- A cell's fill is at least **1.2:1** on its panel (now 1.22 light, 1.30 dark). At 1.1 it was lost on a dim screen. Changing
  `--cell` means checking the text, `--groove` and `--line` on it again.
- Bars that aren't the answer (stat points) are flat and softened: `color-mix(in srgb, var(--side) 65%, var(--muted))`. At
  full strength they read as damage; in gray they looked dull. The owner has these colors on trial.
- A chip with a wash of its color: 18% of it over `--cell`, its text the color mixed with `--text` (`--chip-text`), to be read.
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

| Where                                              | Edge                         | Shadow            |
| -------------------------------------------------- | ---------------------------- | ----------------- |
| A panel, a dialog's card                           | 2px `--ink`                  | `--hard` (3px)    |
| A plate or box that sums up a side                 | 2px `--ink`                  | None              |
| A field: what you set                              | 1px `--ink`                  | None              |
| A row or tile: what you read, or switch in a group | None, `--cell` fill          | None              |
| A small box on the page itself, not in a panel     | 1px `--ink`                  | `--hard-xs` (1px) |
| A control lying on a cell                          | 1px `--line`                 | None              |
| Pressed, or on                                     | As it was                    | `--sunk`          |
| Not picked yet                                     | 1px dashed, muted            | None              |
| One more to add, under what it's added to          | 2px dashed, its side's color | None              |

- **A slant is always the slots'**: 1 across, 2 up, leaning right, on a panel's title and its cut corner ([components.md](components.md)).
- **Only what lies on the page casts a hard shadow.** In a panel everything is flat.
- **Outlined is what you set, filled is what it gives.** That's how a set's cells are told from the moves under them.
- **Parts are apart by space or a hairline,** never by another box. No box inside a box inside a box.
- **Corners are square,** but for the modern artwork's badges.
- No strips of color down a row's left edge, no black dividers inside bars, no squares behind sprites.

## States

| State          | Looks like                                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Rest           | `--cell`, or the panel                                                                                                                                     |
| Hover          | `--hover`, its quiet icon to full color. Nothing moves; badges inside don't lift (`no-lift`)                                                               |
| Pressed        | A field or row: `--hover` a shade darker, `--sunk`. A switch: as when on                                                                                   |
| On or picked   | `--sel` or `--sel-quiet`, `--sel-text`, `--sunk`. Keeps its color under the pointer (`--sel-hover`), same weight                                           |
| Being edited   | 3px `--focus` ring, while its picker is open                                                                                                               |
| Keyboard focus | 3px `--focus` ring: outside a box standing alone, inside (−3px) for one joined to others; in the text's color on the types to pick, where yellow is picked |
| Disabled       | Muted, `--border` edge, no shadow, no fill; a cell among others, half its fill and its badges gray                                                         |
| Working out    | What it showed stays, at half opacity, until the new one's in                                                                                              |
| Empty          | Dashed box saying what to pick ("Pick your Pokémon"); the first one to do glows                                                                            |

Raised buttons on the page or in a panel's actions (`.btn`) keep the site's lift and press. **Proposed:** buttons inside a
part of a panel follow this table instead.

## Icons and art

- **The owner picks icons.** Lucide, squared off, and Flaticon's Regular Straight for battle conditions. Don't add, draw or
  trace one.
- **A pencil opens an editor or a picker. An arrow drops or folds in place.** Nothing else means either. The exception is a team's
  slots, whose parts are cells of islands that open pickers with no pencil, there would be over fifty, only the Pokémon's name having one (2026-12-28).
- Both are quiet (`--muted`, 75% opacity), without a box of their own, in one column at the end of the rows: the whole cell or
  line is the button. A bordered square round each made the least important part of the row its loudest.
- An arrow that folds something is **one button for both states, in the same exact place,** and turns 180°.
- Sprites sit straight on their card, with no window or square of their own: small icons in rows, larger on the plates.
- Type and category badges are the site's, in both artworks. They stay still inside a button about something else.
