# Redesign: handoff

The redesign of the whole site, from the damage calculator's look: where it stands and what comes next. Start here. Updated in every commit of this work.

## Now

As of 2027-01-02:

- **Next** (the owner, 2027-01-02): the Pokémon rankings, before wider pages, on branch `redesign-rankings` (worktree `.claude/worktrees/rankings`), this branch merged into it on 2027-01-02, it not merged
  here. Phases 1 and 2 built, and phase 3's list, Types and trends. Left: the trends (on all four rankings) thought again as one chart with controls, their tabs among them, and the rest of the
  list, whose two columns read badly. Start from that branch's `docs/design/pages/rankings.md`, Pick up here.
- **After the rankings, before any other page:** pages wider than 960px, looked into on the team builder ([wider-layouts.md](../../notes/ideas/2026/12/wider-layouts.md)), in a worktree of its own. 960px stays the rule until it's decided.
- **Branch `redesign`.** Nothing merged into `main` or deployed, no pull request. `main` merged in up to 2027-01-02: builds and spreads for Pokémon with no usage data, in the pickers
  (`SourceNote` says where they're from), not looked at on the redesigned pages.
- **How pages group their content** ([grouping.md](grouping.md)), as the site was panel after panel: settled on the team builder (the owner, 2026-12-29), its slanted panel and
  drawer part of the design system. A page to do takes them where they fit; one already done, only on the owner's word.
- **Done:** the calculator, the speed pages, the tiers, the type tools and the battle simulator. What wasn't checked on each: [tracker.md](tracker.md#checks-left).
- **Immediate too** (the owner, 2026-12-31), not started:
  - The battle simulator: genders, and Ditto and Hisuian Zoroark tested ([simulator-genders.md](../../notes/open/2026/12/simulator-genders.md)). It hangs on nothing else here.
- **And the two solvers** (the owner, 2026-12-31), immediate as well, not started. Both could be done together with their pages' wider layout, when wider pages get to them:
  - The damage solver rethought, asking for the hits first, with the outcome per build ([damage-solver-rethink.md](../../notes/open/2026/12/damage-solver-rethink.md)).
  - The speed solver: unknown from the pickers, scrolling along, the likeliest build, a clearer Head to head ([speed-solver-fixes.md](../../notes/open/2026/12/speed-solver-fixes.md)).
- **In progress:** the team builder, merged into `redesign` on 2026-12-29, its three phases and its grouping built, as good as done but for the wider layout
  ([pages/team-builder.md](pages/team-builder.md)). Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, signed in.
- **Banked** (the owner, 2027-01-02): the home page as trading cards, built and committed on branch `redesign-home`, not merged. Its note is there, `docs/design/pages/home.md`.
- **After the redesign, not before** (the owner, 2026-12-29): the team builder's bigger ideas, a Pokémon set up against a target first
  ([team-builder-ideas.md](../../notes/ideas/2026/12/team-builder-ideas.md)). They aren't part of any step.
  The same goes for [the other ideas](steps.md#ideas-for-after-it).
- **The shared look** is `src/styles/look.css`, under `.look`, which a page puts on its root; the calculator's own is in `calc.css`.
  A page takes the changed colors through `.look` until step 2.
- **Then: the pages** (step 1), from the team builder on (the speed, bulk and power tiers are done). After them all, the colors everywhere (step 2), then the shared
  controls and the shell (step 3).

## The folder

| File                                   | What it holds                                                                                            | Read it                                          |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `handoff.md`                           | Where it stands, what's next, what was decided                                                           | First, always                                    |
| [tracker.md](tracker.md)               | Every page with its status, and the checks left on those done                                            | Its row, when starting or ending a page          |
| [doing-a-page.md](doing-a-page.md)     | How a page is done: working in few tokens, the phases, its artifact, the checklist                       | Before a page's redesign; then the phase it's in |
| [steps.md](steps.md)                   | Each step in detail: bringing `main` in, the colors, the shared controls, the last pass, ideas for after | When on that step                                |
| [system.md](system.md)                 | The rules: principles, layout, phones, motion, words, accessibility                                      | Before any work on screen                        |
| [foundations.md](foundations.md)       | Color, type, space, edges, states, icons                                                                 | Before any work on screen                        |
| [components.md](components.md)         | What's built, to reuse                                                                                   | Before building or changing a part               |
| [grouping.md](grouping.md)             | How a page groups its content, past panel after panel, and the pages left                                | Before laying out a page's sections              |
| [visual-changes.md](visual-changes.md) | The log of patterns, numbered: how each came about, what was dropped                                     | Its index, then the entries that apply           |
| [pages/](pages/)                       | A note per page being redone, or done with something to remember about it                                | When working on that page                        |

What a page does stays in its feature doc (`docs/features/`). Each fact goes in one place:

- A rule for every page: `system.md`, `foundations.md` or `components.md`.
- A pattern added, replaced or dropped, and why: `visual-changes.md`.
- A page's status: its row [here](tracker.md). Its decisions, checks and what's left: its note in `pages/`.
- What it does now: its feature doc.

## Decided

- It ships **all at once**, from this branch, when every page is done: the live site never has two looks.
- `main` is merged in once, after every page is done (2026-12-26), not before nor along the way.
- One page at a time, each shown to the owner before the next.
- **The pages first, then the colors everywhere, then the shared controls and the shell** (2026-12-27): dialogs, menus, selects,
  tooltips, the header.
- **Every page in up to three phases** (2026-12-26): [the design system applied](doing-a-page.md), [the page judged by its
  looks](doing-a-page.md#phase-2-judging-the-page), [something inventive](doing-a-page.md#phase-3-creativity). The owner is asked before each next one: a page can
  stop at any of them.

## The steps

| Step | What                                                      | Status      |
| ---- | --------------------------------------------------------- | ----------- |
| –    | The battle log, on the Damage tab                         | Done        |
| –    | The damage solver, ahead of the steps by the owner's wish | Done        |
| 0    | Make the look shareable, changing nothing on screen       | Done        |
| 1    | The pages, by group                                       | In progress |
| 2    | The colors, everywhere                                    | To do       |
| 3    | The shared controls and the shell                         | To do       |
| –    | `main` merged in                                          | To do       |
| –    | New icons, and perhaps new type, explored                 | To do       |
| 4    | A last pass over the whole site, then ship                | To do       |

Each in detail: [steps.md](steps.md).
