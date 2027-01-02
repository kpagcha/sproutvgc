# Layouts wider than 960px

Written 2026-12-29. The owner's idea, while working on [how pages group their content](../../../../docs/design/grouping.md). Not agreed to, nothing built. To be looked into on the team builder, after the Pokémon rankings and before any other page (the owner, 2027-01-02). Until it's decided, 960px
stays the rule ([system.md](../../../../docs/design/system.md), Layout).

## The idea

No page goes past 960px today, whatever the window. Would not being afraid of going past it give more freedom in design and layouts?

- Desktop windows under 1280px seem very uncommon, so there's room that goes unused.
- It would open the way to full width layouts, side panels, better grids.
- Pages already redesigned would be revisited. Worth it, for the owner.
- The cost: a third layout to keep up, for large, medium and small screens.

## Would it help

Claude's view: yes, and with the very problem the grouping work is about. At 960px nearly everything takes the full width, so a page can only stack: panel after panel is partly
the width's doing. With 1280px or more, what's read together can stand together.

Where it would give the most:

- **The team builder:** the team stuck at one side, its type gaps, Speed, Bulk and Power beside it, following as it's edited. It's what pinning a slot does for one Pokémon.
- **A Pokémon's meta page:** its 11 sections in two or three columns, its stats and usage always in view.
- **The rankings and the dex's lists:** the list at one side, the entry picked at the other; or more columns.
- **The damage calculator:** both sides and the result with no scrolling, the threats beside them.
- **Tournaments:** an event's standings beside its Pokémon or its rounds.
- **The damage and speed solvers:** both have changes waiting, which could be done with their wider layout (the owner, 2026-12-31):
  [damage solver](../../../open/2026/12/damage-solver-rethink.md), [speed solver](../../../open/2026/12/speed-solver-fixes.md).

Where it wouldn't: text pages, settings, the quizzes, a short list. A wider page isn't to be a stretched one: lines of text and rows with a gap in their middle get harder to read.

## What it takes

- **The rule.** "Never past 960px" was decided 2026-12-25, after the battle simulator was tried at 1240px, and other choices rest on it.
- **The layouts.** Large from some width up, medium as today, small as today. Medium and small exist already, so a large one can come a page at a time, each page keeping 960px until it has one.
- **The shell.** The header, the page's links and the footer are 960px too: whether they widen with the page or stay is to be decided first, as pages of two widths would make them jump.
- **The parts.** Those that restack by their own width (container queries) mostly carry over; those that ask the window's width don't.
- **Every check** at one more size, and `components.md`'s two breakpoints becoming three.

## To find out first

- **How wide readers' windows really are.** Under 1280px being uncommon isn't checked. What counts is the window in CSS pixels, not the screen: a 1920px screen at 150% is 1280px, at 175% it's
  about 1097px, and a window can be half the screen.
- How wide is wide: about 1280px, or as far as the window goes.
- When: before more pages are redone at 960px, or after the redesign ships. Before saves redoing them; after keeps the redesign from growing.

## How to try it

One page, mocked up at 1280px and 1440px beside today's, before touching the rule. The team builder, or a Pokémon's meta page, whose redesign hasn't started.
