# Design system: the rules

The look and the rules of every page of the site, drawn from the damage calculator's Damage tab (`/tools/calc`), where
they were worked out, audited and decided. In three files:

- **This one:** the idea, the principles, layout, phones, motion, words, accessibility, and what was dropped.
- [foundations.md](foundations.md): color, type, space, edges, states, icons.
- [components.md](components.md): what's built, to reuse before building.

What each part of the three is worth:

- **Decided**: the owner chose it, or it was built, tried and kept. Don't change it without asking. Everything is this
  unless marked.
- **Proposed**: an extension to pages where it hasn't been tried. Show it on one page before relying on it.
- **Open**: needs the owner. All in [Open questions](#open-questions).

A rule that changes is updated here in the same change. Which page has the look yet, and how a page is redone:
[handoff.md](handoff.md). How each pattern came about: [visual-changes.md](visual-changes.md); where an older entry there
disagrees with these files, these win ([What it replaces](#what-it-replaces)).

## The idea

**Loud outside, quiet inside.** The site keeps its pixel-era, slightly brutalist character: square corners, ink outlines, hard
offset shadows, warm paper, highlighter yellow. That character belongs to the _panels_. Inside a panel everything is calm:
faint fills, hairlines, space, neutral headings, and strong color only where the answer is.

A page isn't the same panel again and again. Shapes tell its sections apart and what belongs together: a slanted panel, a drawer under what it belongs to, two that
face each other ([components.md](components.md), [grouping.md](grouping.md)).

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

## Layout

- **No page goes past the site's 960px,** whatever the window: what doesn't fit is restacked or asked a step at a time.
  Decided 2026-12-25, after the battle simulator was tried wider.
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

| What                                   | Ratio |
| -------------------------------------- | ----- |
| `--muted` on `--hover`, dark           | 4.0   |
| `--bad` on `--hover`, dark             | 4.1   |
| White on `--accent`, dark              | 4.1   |
| `--opponent`'s bar on `--groove`, dark | 2.5   |

The chips' own (2HKO, its text on an 18% wash) was below it too, fixed 2026-12-26 on the calculator: its text is mixed with
`--text` (`--chip-text`, 82% its color in light, 58% in dark), over 4.5 on both.

Not checked at all yet: Firefox, Safari, a real phone, and a screen reader beyond the audit's fixes.

## What was tried and dropped

Don't bring these back without asking.

- Outlines and shadows on every control; hard shadows on moves; a type's color washed over its move.
- Numbers written on their bars. Labels over boxes. A box round every pencil and arrow.
- Every heading in its side's color. Brighter blue and red.
- A plate whose HP shows the damage. A verdict over the setup. In battle folded to one line.
- A labeled row of buttons for sorting. Gray ranges along a scale's rows, flag-shaped labels, a build sliding out as a drawer.
- Adding another to a side as a small box in the toolbar, away from where it goes.
- Big buttons for an optional setting; a page's main input folded behind a step.
- The empty pickers restyled: they look as on the rest of the site, glow included.
- From other pages: headings dressed as match cards, half-circle dials, callouts with a thick colored edge, results repeated as
  cards.

## What it replaces

Entries of [visual-changes.md](visual-changes.md) that this changes. The rest still stand.

| Entry     | Said                                                               | Now                                                                 |
| --------- | ------------------------------------------------------------------ | ------------------------------------------------------------------- |
| 8         | Fields and toggles: 2px ink on `--panel-alt`, their name over them | Fields 1px ink with the name inside; toggles a fill, joined or thin |
| 8         | What's on is always bold                                           | Same weight on or off, so nothing shifts either way                 |
| 8         | Item, ability and nature with a drop-down's arrow                  | A pencil: they open an editor                                       |
| 10        | A side's answer with a 4px edge in its color                       | No edge strips: a wash, or an inset line round the whole box        |
| Its rules | A verdict isn't drawn in a side's color                            | Its words aren't; its panel is lined in the winner's                |
| 30        | A trial on one page                                                | The base of every page                                              |

Entries 4 and 6, the solvers' big choice buttons and goal bars, stay as they are today (decided 2026-12-25). Entry 9's Known and Work out
switch is gone from the damage solver's sets (2026-12-25): the question's boxes and the pickers do it, and what's unknown is
yellow on the set. The speed solver's still has it, to be looked at with that page.

## Open questions

One for the site as a whole: whether pages may go wider than 960px, an idea, to be looked into on the team builder after the Pokémon rankings (the owner, 2027-01-02):
[wider-layouts.md](../../notes/ideas/2026/12/wider-layouts.md). What concerns one page (whether its long lists take cells for rows, how a control of its own is
drawn) is decided when that page is redesigned, in its row or note
in [tracker.md](tracker.md), not here.
