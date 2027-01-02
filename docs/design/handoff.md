# Redesign: handoff

The redesign of the whole site, from the damage calculator's look: where it stands, what comes next, how a page is done, and
every page with its status. Start here. Updated in every commit of this work.

## Now

As of 2026-12-27:

- **Branch `redesign`.** Nothing merged or deployed, no pull request.
- **Done for now:** the calculator's Damage tab, the look every rule is drawn from.
- **Done:** the damage solver, called done by the owner on 2026-12-26. What it does is in `docs/features/tools-calc.md`.
  Not checked since that day's changes: dark (its buttons told from the hits), a real phone, Firefox, Safari, a screen reader.
- **Done:** the Meta tab, called done by the owner on 2026-12-26. Looked at in a browser with one or two Pokémon; not
  checked: a real phone, Firefox, Safari, a screen reader, the list with a Mega of yours.
- **Done:** the Speed comparison, called done by the owner on 2026-12-26 after its three phases, its race then made its only chart
  ([pages/speed.md](pages/speed.md)). Not checked: a real phone (dragging by touch above all), Firefox, Safari, a screen reader, the
  keyboard, the modern artwork, the tour's steps.
- **Phase 2 to offer:** the calculator's three tabs, done before [it was decided](#phase-2-judging-the-page).
- **Done:** the Speed order, called done by the owner on 2026-12-27 after its three phases ([pages/speed-order.md](pages/speed-order.md)). It
  changed the Speed comparison past a pair too, its list and Speed map. Not checked: a real phone (dragging by touch above all), Firefox,
  Safari, a screen reader.
- **Done:** the Speed solver, called done by the owner on 2026-12-27 after its three phases ([pages/speed-solver.md](pages/speed-solver.md)).
  Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, the tour's steps, the way back to unknown after a
  build set from Head to head or a part from the sticky bar.
- **Done:** the Speed tiers, called done by the owner on 2026-12-27 after their three phases ([pages/speed-tiers.md](pages/speed-tiers.md)).
  Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, the tour on a phone.
- **Done:** the type matchups and the type chart, called done by the owner on 2026-12-28 after their three phases
  ([pages/type-matchups.md](pages/type-matchups.md), [pages/type-chart.md](pages/type-chart.md)). They changed the multipliers' colors on the whole site. Not checked: Safari, a screen reader, the
  modern artwork, phase 3 by keyboard.
- **Done:** the battle simulator, called done by the owner on 2026-12-29, built on this look from the start ([its note](../../notes/archived/2026/12/battle-simulator.md)). Not
  checked: a real phone, Firefox, Safari, a screen reader.
- **How pages group their content** ([grouping.md](grouping.md)), as the site was panel after panel: settled on the team builder (the owner, 2026-12-29), its slanted panel and
  drawer part of the design system. A page to do takes them where they fit; one already done, only on the owner's word.
- **Next** (the owner, 2027-01-02): the Pokémon rankings, before wider pages. On branch `redesign-rankings` (worktree `.claude/worktrees/rankings`), not merged here: phases 1 and 2 built, and phase 3's list,
  Types and trends. Left: the trends thought again as one chart with controls, their tabs among them, and the rest of the list, whose two columns read badly. Start from that branch's
  `docs/design/pages/rankings.md`, Pick up here. This branch has moved on a lot since it left: merging the two conflicts in the trends, `en.ts` and the docs, among others.
- **After the rankings, before any other page:** pages wider than 960px, looked into on the team builder ([wider-layouts.md](../../notes/ideas/2026/12/wider-layouts.md)), in a worktree of its own. 960px stays the rule until it's decided.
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
  The same goes for those [below](#ideas-for-after-it).
- **The shared look** is `src/styles/look.css`, under `.look`, which a page puts on its root; the calculator's own is in `calc.css`.
  A page takes the changed colors through `.look` until step 2.
- **Then: the pages** (step 1), from the team builder on (the speed, bulk and power tiers are done). After them all, the colors everywhere (step 2), then the shared
  controls and the shell (step 3).

## The folder

| File                                   | What it holds                                                             | Read it                             |
| -------------------------------------- | ------------------------------------------------------------------------- | ----------------------------------- |
| `handoff.md`                           | Status, order, how a page is done, the tracker                            | First, always                       |
| [system.md](system.md)                 | The rules: principles, layout, phones, motion, words, accessibility       | Before any work on screen           |
| [foundations.md](foundations.md)       | Color, type, space, edges, states, icons                                  | Before any work on screen           |
| [components.md](components.md)         | What's built, to reuse                                                    | Before building or changing a part  |
| [grouping.md](grouping.md)             | How a page groups its content, past panel after panel, and the pages left | Before laying out a page's sections |
| [visual-changes.md](visual-changes.md) | The log of patterns, numbered: how each came about, what was dropped      | For the patterns the page has       |
| [pages/](pages/)                       | A note per page being redone, or done with something to remember about it | When working on that page           |

What a page does stays in its feature doc (`docs/features/`). Each fact goes in one place:

- A rule for every page: `system.md`, `foundations.md` or `components.md`.
- A pattern added, replaced or dropped, and why: `visual-changes.md`.
- A page's status: its row [here](#the-tracker). Its decisions, checks and what's left: its note in `pages/`.
- What it does now: its feature doc.

## Decided

- It ships **all at once**, from this branch, when every page is done: the live site never has two looks.
- `main` is merged in once, after every page is done (2026-12-26), not before nor along the way.
- One page at a time, each shown to the owner before the next.
- **The pages first, then the colors everywhere, then the shared controls and the shell** (2026-12-27): dialogs, menus, selects,
  tooltips, the header.
- **Every page in up to three phases** (2026-12-26): [the design system applied](#doing-a-page), [the page judged by its
  looks](#phase-2-judging-the-page), [something inventive](#phase-3-creativity). The owner is asked before each next one: a page can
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

### Bringing `main` in

`main` has redone parts of pages this redesign will reach: a Pokémon's meta page, the rankings' trends, and the finds of the
speed, bulk and power tiers. It comes in once they're all done, by the owner's decision (2026-12-26), so
expect to carry its changes to those pages over by hand.

```sh
git fetch origin
git merge origin/main
```

Tried on 2026-12-25 without keeping it: the code merges by itself and two docs conflict.

- `docs/design/visual-changes.md` (`docs/visual-changes.md` on `main`): both added an entry 30. Keep both, `main`'s as 30 and
  this branch's as 33 (`main`'s last is 32).
- `docs/features/tools-calc.md`: keep the paragraph "The damage tab's look" from this branch and, under it, `main`'s version
  of the "**Tools**" paragraph.

`CalcView.vue` and `en.ts` changed on both sides, so build and look at the calculator after merging.

### Step 0: make it shareable, changing nothing on screen

Done 2026-12-26, the calculator's three tabs compared pixel for pixel.

- [x] The new tokens in `main.css`, both dark blocks included, `--ko` and `--tag` too. The changed ones (`--hover`, `--sel`, `--good`,
      `--bad`, `--warn`, `--muted`) are under `.look` until step 2, with those worked out from them; `--sel-text` is the text's color
      outside it.
- [x] The parts a second page needed, in `look.css`: the plate, the heading strip (`.part-strip`), a band's result tag
      (`.result-tag`), the tabs (`.page-tabs`), the page's setting boxes (`.setting`). The rest move as a page needs them.
- [x] The opt-in class, `.look`. Its rules start with `:root` four times only to win over the old look; as pages move, they go down into
      the components and that goes.

### Step 1: the pages

Groups in the order below, the closest to the Damage tab first, as they share its components. Each page is a commit of its
own, and goes through [its phases](#doing-a-page), the owner asked before each next one.

### Step 2: the colors, everywhere

After the pages, which have them already through `.look`: the changed tokens switched for the whole site in one change, then every area looked at in light and dark. It's the step that
touches most, and is easiest to undo while it's alone.

- [ ] The tokens switched.
- [ ] The Threats' two switches gold.
- [ ] The contrasts [measured below target](system.md#accessibility) fixed.

### Step 3: the shared controls and the shell

After the pages. A page called done can still open a dialog or a menu not looked at yet: its row says nothing of them, these do. A change
here shows on every page, so the ones done are looked at again. In the order below: dialogs, menus, selects and tooltips, then the rest.

Their rules go in [components.md](components.md) as each is settled: it has two lines on pickers, drawers and dialogs, and nothing yet on
menus, selects or tooltips.

Views: how many of the site's use each, counting through other components.

| Component                                                                | Views     | To do                                                                                                                                                               | Status |
| ------------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `ModalDialog`, `SideDrawer`, `ChoiceDialog`                              | 28, 4, 4  | Their lists take the field, row and state rules (proposed)                                                                                                          | To do  |
| `ConfirmDialog`                                                          | All       | Its buttons, the one that deletes told apart                                                                                                                        | To do  |
| `PasteSetDialog`, `ShareLinkDialog`                                      | 4, 1      | Their fields and buttons, in `ModalDialog`                                                                                                                          | To do  |
| `MetaDialog`, `MetaCard`                                                 | 11 each   | The data picker: gold for the one picked                                                                                                                            | To do  |
| `TeamPicker`, `PointsEditor`                                             | 4 each    | The pickers' lists; the points as the Damage tab has them                                                                                                           | To do  |
| `PokemonPicker` (`PokemonSearchPanel`)                                   | 2         | Its list as the other pickers'                                                                                                                                      | To do  |
| `OptionsMenu`, `ListOptions`                                             | 8, 1      | Option rows, hover and picked states                                                                                                                                | To do  |
| `GenMenu`                                                                | 4         | As `OptionsMenu`                                                                                                                                                    | To do  |
| Native `<select>`s                                                       | 23        | One look for the closed field; the list stays the browser's. In `FilterAdder`, `StatPickHeader`, `TeamsWindowFields`, `CalcBattle`, `MetaBuildView`, `TypeQuizView` | To do  |
| Tooltips (`v-tip`)                                                       | All       | Edge, type and colors, in light and dark; those with content of their own (`SpeedOddsTip`, `TierMarkTip`)                                                           | To do  |
| The tours (`useTour`, `TourToggle`)                                      | 3         | The steps' cards and their buttons                                                                                                                                  | To do  |
| `SearchBox`, `FilterSearch` (`FilterAdder`, `TermOptions`, `DetailMenu`) | 22, 20    | Option rows, hover and picked states                                                                                                                                | To do  |
| `SortHeader`, `MoveTable`, `SkeletonRows`                                | 15, 7, 11 | The table rules                                                                                                                                                     | To do  |
| `SegmentedControl`                                                       | 14        | Joined cells without a shadow inside panels                                                                                                                         | To do  |
| `SectionNav`, `BandTabs`, `FolderTabs`                                   | 14, 6, 3  | As they are, checked against the new colors                                                                                                                         | To do  |
| `MoreToggle`, `ScrollRow`                                                | 13, 10    | States, arrows unboxed                                                                                                                                              | To do  |
| `EntryTitle`, `FavoriteStar`, `SetupStar`                                | 6, 9, 4   | Tokens                                                                                                                                                              | To do  |
| `TeamSets`, `TeamActions`, `StandingRow`                                 | 8, 7, 4   | A team's sets and a result's row, the same wherever they show                                                                                                       | To do  |
| `PointsBar`, `StageStepper`                                              | 6, 3      | As the Damage tab already draws them                                                                                                                                | To do  |

The shell, on every page (`src/App.vue`):

| Part            | Components                       | To do                                                                                   | Status |
| --------------- | -------------------------------- | --------------------------------------------------------------------------------------- | ------ |
| Header          | `AreaNav`, `NavPill`             | Tokens, the current area's mark                                                         | To do  |
| Areas' menu     | `AreaMenu`                       | As the other menus                                                                      | To do  |
| Phones' menu    | `NavDrawer`                      | Its rows and their states                                                               | To do  |
| Site search     | `HeaderSearch`, `RecentSearches` | Result rows, hover and picked states; the home and Dex pages' (`SearchResults`) with it | To do  |
| Account's menu  | `AccountMenu`                    | As the other menus                                                                      | To do  |
| Favorites' menu | `FavoritesMenu`                  | As the other menus                                                                      | To do  |
| Breadcrumbs     | `BreadCrumbs`                    | Tokens                                                                                  | To do  |
| Loading bar     | `NavProgress`                    | Its color                                                                               | To do  |
| Footer          | In `App.vue`                     | Tokens                                                                                  | To do  |

### New icons, and perhaps new type

Asked for by the owner on 2026-12-28, to explore, not started. Lucide is good, but so many sites use it that this one ends up looking
like them. When it's done is still open; before the last pass, as it touches every page.

- [ ] Icon packs to replace Lucide, compared on the site's own pages. The owner picks. Pixelarticons was turned down twice already.
- [ ] Whether Flaticon's icons (battle conditions, Trick Room) stay beside the new pack, or it covers them too.
- [ ] Perhaps the fonts: Verdana for text, JetBrains Mono.
- [ ] Until something is picked, pages keep to the icons and fonts there are. Then the rules in [foundations.md](foundations.md),
      `CLAUDE.md` and the credits page are updated.

### Ideas for after it

Noted by the owner on 2026-12-29, the last on 2026-12-31. Not explored, for after the redesign, every page done.

- [Customizable battle simulator](../../notes/ideas/2026/12/customizable-simulator.md)
- [Full-page animated logo while loading](../../notes/ideas/2026/12/animated-logo-loading.md)
- [Opponent predictor](../../notes/ideas/2026/12/opponent-predictor.md)
- [Advanced team builder](../../notes/ideas/2026/12/advanced-team-builder.md)
- [Battle simulator: a turn under conditions of your own](../../notes/ideas/2026/12/simulator-set-conditions.md)

### Step 4: a last pass, then ship

- [ ] Every row of the tracker, and of step 3's two tables, Done.
- [ ] Every area in light and dark, in both artworks, on desktop and a real phone.
- [ ] Firefox, Safari, a screen reader: none tried yet on any page.
- [ ] How pages link to each other, a pass over the whole site: links to clean up, update or add (the owner, 2026-12-27).
- [ ] A performance check of every page, at the very end, once nothing else changes (the owner, 2026-12-27): on the production build
      (`just preview`), as the dev server is slower.
- [ ] No leftovers: rules for the old look, the opt-in class, `arcade` props. The calculator's old branches (`v-if="arcade"`'s
      else, `CalcView`'s folding conditions bar, `SolverSet` and `DamageRow` without `card`) are on no page since 2026-12-26.
- [ ] Docs: the feature docs, `CLAUDE.md`, the changelog if it's to say so. This file and `pages/` move to
      `notes/archived/2026/12/`; the other files stay.
- [ ] Merged into `main`, by the owner's word.

## The tracker

Every page of the site, from `src/router.ts`. A new page gets a row in the same change that adds it.

- **To do:** as on the live site.
- **In progress:** being redone, or built and with the owner, in any phase; the row says which.
- **To rethink:** it was done, and the owner has asked for it to be done again, whole or in part; the row links to why.
- **Done:** the owner has called it done, at whichever phase, and its checks are gone through; what wasn't checked is in its note.

"Stands out" is the page's answer, which gets the strong color and the boldest type. For a page to do it's **proposed**, to
be settled when the page is started.

### 1. Damage calculator

Feature doc: `tools-calc.md`. Note: [pages/calc.md](pages/calc.md). One view, `CalcView`.

| Page       | Address              | Status       | Stands out               | Main work                                                                                                                |
| ---------- | -------------------- | ------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Damage tab | `/tools/calc`        | Done for now | The damage and knockouts | Phase 2. Gaps in its checks, in its note                                                                                 |
| Solver     | `/tools/calc/solver` | To rethink   | What fits                | [Rethought](../../notes/open/2026/12/damage-solver-rethink.md), perhaps with its wider layout. `CalcReverse`, `CalcHits` |
| Meta tab   | `/tools/calc/meta`   | Done         | Who wins                 | Phase 2. Its checks left, under Now. `CalcMeta`                                                                          |

### 2. Speed comparison and solver

Feature doc: `tools-speed.md`. Note: [pages/speed.md](pages/speed.md). One view, `SpeedCompareView`. The solver's map and tiles are still to be looked at on phones. Two
old stashes (`git stash list`, "Speed map: nature…") are drafts no longer used, and can be dropped.

| Page             | Address                        | Status     | Stands out                 | Main work                                                                                                                                                                                                                                  |
| ---------------- | ------------------------------ | ---------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Speed comparison | `/tools/compare-speeds`        | Done       | Who moves first            | Phase 3. Its checks left, under Now. `SpeedRace`, `SpeedEditor`, `SpeedVerdict`, `SpeedDuel`, `SpeedMatchups`                                                                                                                              |
| Speed order      | `/tools/compare-speeds/order`  | Done       | The order they move in     | Phase 3. Its checks left, under Now. `SpeedLineup`, `SpeedOrderRow`, `SpeedOrderMods`, `SpeedTrack`. Note: [pages/speed-order.md](pages/speed-order.md)                                                                                    |
| Speed solver     | `/tools/compare-speeds/solver` | To rethink | The Speed or points needed | [In part](../../notes/open/2026/12/speed-solver-fixes.md), perhaps with its wider layout. Phase 3. Its checks left, under Now. `SpeedReverse`, `SpeedGoal`, `SpeedMap`, `SpeedPairs`. Note: [pages/speed-solver.md](pages/speed-solver.md) |

### 3. Speed, bulk and power tiers

Feature doc: `meta-tiers.md`. To carry over when `main` comes in: it changed their finds (entry 30 there).

| Page        | Address             | View               | Status | Stands out                | Main work                                                                                                                                                                |
| ----------- | ------------------- | ------------------ | ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Speed tiers | `/meta/tiers/speed` | `SpeedTiersView`   | Done   | Where your Pokémon stands | Phase 3. Its checks left, in its note. `SpeedOdds`, `LadderDivide`, `SpeedRanges`. [pages/speed-tiers.md](pages/speed-tiers.md)                                          |
| Bulk tiers  | `/meta/tiers/bulk`  | `BalanceTiersView` | Done   | Where your Pokémon stands | Phase 3. Its checks left, in its note: [pages/bulk.md](pages/bulk.md). `TierLadder`, `LadderDivide`, `LadderShelf`, `BalanceLanes`                                       |
| Power tiers | `/meta/tiers/power` | `BalanceTiersView` | Done   | Where your Pokémon stands | Has all of the bulk's, sharing its view, phase 3 included; its own switches and states gone through. Its checks left, in the bulk's note: [pages/bulk.md](pages/bulk.md) |

### 4. Team builder

Feature doc: `tools-team-builder.md`.

| Page          | Address               | View              | Status      | Stands out     | Main work                                                                                                                                                                                                                                                                                                     |
| ------------- | --------------------- | ----------------- | ----------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Team builder  | `/tools/team-builder` | `TeamBuilderView` | In progress | The team panel | Phase 3 built 2026-12-29; its grouping too ([grouping.md](grouping.md)), for the owner to call done; its bigger ideas wait for after the redesign. `TeamStrip`, `TeamTabs`, `TeamSlot`, `TeamSpeed`, `TeamBalance`, `TeamCoverage`, `TeamAtTournaments`. Note: [pages/team-builder.md](pages/team-builder.md) |
| A shared team | `/t/:slug`            | `SharedTeamView`  | To do       | The team       | `TeamSets` and `TeamActions`, from step 3                                                                                                                                                                                                                                                                     |

### 5. Type tools

Feature doc: `tools-types.md`. The two are tabs of `TypeToolsView`. Missing from the first plan; put here as the matchups' results (`DefenseResults`) are also on a
Pokémon's meta page.

| Page          | Address                 | View               | Status | Stands out                | Main work                                                                                                                                                                                           |
| ------------- | ----------------------- | ------------------ | ------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type matchups | `/tools/types/matchups` | `TypeMatchupsView` | Done   | The weaknesses, the holes | Phase 3. Its checks left, in its note. `TypePicker`, `DefenseResults`, `OffenseResults`, `TypeField`; also `/def` and `/atk`, one side each. Note: [pages/type-matchups.md](pages/type-matchups.md) |
| Type chart    | `/tools/types/chart`    | `TypeChartView`    | Done   | The multipliers           | Phase 3. Its checks left, in its note. Note: [pages/type-chart.md](pages/type-chart.md). The multipliers' colors (`--m*`) on the new surfaces                                                       |

### Battle simulator

Feature doc: `tools-simulator.md`. Note: `notes/archived/2026/12/battle-simulator.md`. Built on this look from the start; its styles are its own
(`SimulatorView`'s tokens, the `Sim*` components), not under `.calc.arcade`.

| Page             | Address            | Status | Stands out                              | Main work                                                                                                              |
| ---------------- | ------------------ | ------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Battle simulator | `/tools/simulator` | Done   | The turn: damage, knockouts, who's next | [Genders, and Ditto and Hisuian Zoroark tested](../../notes/open/2026/12/simulator-genders.md). Its checks left, above |

### 6. Usage: rankings and meta pages

Feature docs: `meta-rankings.md`, `meta-pokemon.md`. To carry over when `main` comes in: it redid a Pokémon's page and the trends (entries 31 and
32 there). Usage's bars stay blue, every other share gray.

| Page                   | Address                               | View                | Status      | Stands out  | Main work                                                                                                                                |
| ---------------------- | ------------------------------------- | ------------------- | ----------- | ----------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Pokémon rankings       | `/meta/pokemon`                       | `RankingsView`      | In progress | Usage       | Phase 3, on `redesign-rankings`: the trends and the rest of the list to be thought again. `RankingTrends`, `MetaTypes`, `NewcomersPanel` |
| Move rankings          | `/meta/moves`                         | `MoveRankingsView`  | To do       | Usage       | The table, on phones above all                                                                                                           |
| Item rankings          | `/meta/items`                         | `UsageRankingsView` | To do       | Usage       | As the moves'                                                                                                                            |
| Ability rankings       | `/meta/abilities`                     | `UsageRankingsView` | To do       | Usage       | Comes with the items'                                                                                                                    |
| A Pokémon's meta page  | `/meta/pokemon/:id`                   | `MetaPokemonView`   | To do       | Usage       | Many bands on one page; `BuildCards`, `SpeedSpread`                                                                                      |
| A move's meta page     | `/meta/moves/:id`                     | `MetaEntryView`     | To do       | Usage       | Its table of Pokémon                                                                                                                     |
| An item's meta page    | `/meta/items/:id`                     | `MetaEntryView`     | To do       | Usage       | Comes with the moves'                                                                                                                    |
| An ability's meta page | `/meta/abilities/:id`                 | `MetaEntryView`     | To do       | Usage       | Comes with the moves'                                                                                                                    |
| A build's page         | `/meta/tournaments/pokemon/:id/build` | `MetaBuildView`     | To do       | Its results | `StandingRow`, `TeamSets`                                                                                                                |

### 7. Tournaments

Feature docs: `meta-tournaments.md`, `meta-teams.md`. Blue here is only the site's accent: no page has two sides.

| Page                         | Address                                    | View                   | Status | Stands out              | Main work                                                                   |
| ---------------------------- | ------------------------------------------ | ---------------------- | ------ | ----------------------- | --------------------------------------------------------------------------- |
| Events                       | `/meta/tournaments`                        | `TournamentsView`      | To do  | Who won                 | The timeline's cards, `TournamentsSummary`                                  |
| Upcoming                     | `/meta/tournaments/upcoming`               | `TournamentsView`      | To do  | The next event          | Comes with the events                                                       |
| Teams and cores              | `/meta/tournaments/teams`                  | `TeamsView`            | To do  | The teams that did best | `CoreExplorer`, a heavy one; `TeamsWindow`                                  |
| Pokémon                      | `/meta/tournaments/pokemon`                | `TournamentsView`      | To do  | Usage and win rate      | `PokemonStatsPanel`, `WinRateChart`, `UsageMovers`                          |
| Players                      | `/meta/tournaments/players`                | `TournamentsView`      | To do  | Their results           | `TournamentPlayersList`                                                     |
| A Pokémon at the tournaments | `/meta/tournaments/pokemon/:id`            | `TournamentMonView`    | To do  | Usage and win rate      | `MonStats`, `MonTrend`, `MonEvents`                                         |
| An event's standings         | `/meta/tournaments/:id`                    | `TournamentView`       | To do  | Placings                | `StandingRow`, its filters                                                  |
| An event's Pokémon           | `/meta/tournaments/:id/pokemon`            | `TournamentView`       | To do  | Usage and win rate      | As the tournaments' Pokémon; `OffMetaStandouts`                             |
| An event's rounds            | `/meta/tournaments/:id/rounds`             | `TournamentView`       | To do  | Who won each match      | `TournamentRounds`, the most outlined component on the site; `BracketMatch` |
| A player at an event         | `/meta/tournaments/:id/players/:placing`   | `TournamentPlayerView` | To do  | Their placing and team  | `TeamSets`, their matches                                                   |
| A player's record            | `/meta/tournaments/players/:player`        | `PlayerRecordView`     | To do  | Their results           | A row per event                                                             |
| An online player's record    | `/meta/tournaments/online/players/:player` | `PlayerRecordView`     | To do  | Their results           | Comes with the other                                                        |

### 8. Dex

Feature doc: `dex.md`. Mostly tokens; few boxes of its own. The lists and entries of Pokémon, moves, abilities and items also have
a page per generation (`/dex/gen4/…`) and the Not legal entries: check one of each (`src/components/outside/`).

| Page        | Address               | View             | Status | Stands out             | Main work                                                 |
| ----------- | --------------------- | ---------------- | ------ | ---------------------- | --------------------------------------------------------- |
| Pokémon     | `/dex/pokemon`        | `PokedexView`    | To do  | Name and stats         | The long table, `StatPickHeader`                          |
| A Pokémon   | `/dex/pokemon/:id`    | `PokemonView`    | To do  | Its types and stats    | Stat bars flat and softened; `MoveTable`, `EvolutionTree` |
| Moves       | `/dex/moves`          | `MovesView`      | To do  | Name and power         | `MoveTable`, from step 3                                  |
| A move      | `/dex/moves/:id`      | `MoveView`       | To do  | Its numbers and effect | Its facts; `PokemonChips`                                 |
| Abilities   | `/dex/abilities`      | `AbilitiesView`  | To do  | Name and effect        | The list                                                  |
| An ability  | `/dex/abilities/:id`  | `AbilityView`    | To do  | Its effect             | `PokemonChips`, `RefInteractions`                         |
| Items       | `/dex/items`          | `ItemsView`      | To do  | Name and effect        | `ItemList`                                                |
| An item     | `/dex/items/:id`      | `ItemView`       | To do  | Its effect             | As an ability's                                           |
| Conditions  | `/dex/conditions`     | `ConditionsView` | To do  | Name and effect        | The list                                                  |
| A condition | `/dex/conditions/:id` | `ConditionView`  | To do  | Its effect             | As an ability's                                           |
| Types       | `/dex/types`          | `TypesView`      | To do  | The type's matchups    | `SideInteractions`, `QuickLinks`                          |
| A type      | `/dex/types/:type`    | `TypesView`      | To do  | The type's matchups    | Comes with the types                                      |
| Natures     | `/dex/natures`        | `NaturesView`    | To do  | What each raises       | `NatureChart`                                             |
| A nature    | `/dex/natures/:id`    | `NatureView`     | To do  | What it raises         | Comes with the natures                                    |

### 9. Quizzes

Feature doc: `quizzes.md`. The big answer buttons stay raised: they're the page's main action.

| Page       | Address          | View            | Status | Stands out                        | Main work                                  |
| ---------- | ---------------- | --------------- | ------ | --------------------------------- | ------------------------------------------ |
| Speed quiz | `/quizzes/speed` | `SpeedQuizView` | To do  | The question, then right or wrong | `SpeedQuizCard`, its settings and progress |
| Type quiz  | `/quizzes/types` | `TypeQuizView`  | To do  | The question, then right or wrong | `QuizCard`, `TypePicker`                   |

### 10. Home, areas and the rest

Feature doc: `site.md`. Tokens, and a check that nothing looks left behind. The home and area pages' menu buttons, tried
on branch `redesign-home`, and the home page as trading cards, built there and banked (`docs/design/pages/home.md` on that branch).

| Page      | Address      | View            | Status | Stands out                   | Main work                                                                                                                     |
| --------- | ------------ | --------------- | ------ | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Home      | `/`          | `HomeView`      | To do  | The search, then the ways in | A version as trading cards banked on `redesign-home`. The areas' cards, `MetaHighlights`, `LiveTournaments`, `FavoritesPanel` |
| Tools     | `/tools`     | `AreaView`      | To do  | The ways in                  | `SectionDecor`; one view for the three                                                                                        |
| Quizzes   | `/quizzes`   | `AreaView`      | To do  | The ways in                  | Comes with Tools                                                                                                              |
| Dex       | `/dex`       | `AreaView`      | To do  | The search, then the ways in | Comes with Tools                                                                                                              |
| Settings  | `/settings`  | `SettingsView`  | To do  | What's picked                | Its rows and controls; `SharedLinks`                                                                                          |
| Sign in   | `/sign-in`   | `SignInView`    | To do  | The two buttons              | `SignInButtons`                                                                                                               |
| Changelog | `/changelog` | `ChangelogView` | To do  | What changed                 | Its chips                                                                                                                     |
| Credits   | `/credits`   | `CreditsView`   | To do  | The text                     | Tokens                                                                                                                        |
| Privacy   | `/privacy`   | `PrivacyView`   | To do  | The text                     | Tokens                                                                                                                        |

`/meta` has no page of its own: it leads to the Pokémon rankings.

## Doing a page

1. Read what [the folder](#the-folder) says to, the page's feature doc, and its row. Mark the row In progress.
2. Go through Before in the checklist, and tell the owner the page's answer and what gets strong color.
3. Build it, by While. A rule that doesn't fit the page: ask, then change the rule where it's written.
4. Start a note in `pages/` if there's something to remember: the owner's decisions, what was tried and dropped, what's left. A page
   that only took tokens needs none.
5. Show it, in [its artifact](#a-pages-artifact), and stop. Once the owner says it's settled, **ask: phase 2, or happy with it as it is?**
6. [Phase 2](#phase-2-judging-the-page), if they want it: look, suggest, build what they pick, show it. Then **ask: phase 3, or happy with
   phase 2?**
7. [Phase 3](#phase-3-creativity), if they want it.
8. Go through After, update the docs, and mark the row Done, saying which phase it stopped at. Say which checks weren't done: browser
   ones are only on the owner's word.

### A page's artifact

Every page has one artifact, "<Page>, every phase", and it grows: Before and Phase 1 when phase 1 is shown, then Phase 2, then Phase 3, each
added to the same artifact as it's built, never a new one a phase (the owner, 2026-12-27). A page isn't shown without it.

- **Real screenshots, the same setup in every phase**: the same Pokémon, settings, windows and scroll. Before is the page as it was before
  phase 1, shot from a worktree of that commit; it can't be shot later without one, so it's kept.
- A switch stuck to the top flips every desktop screenshot in place; phones' stand side by side. Under each, what changed in that phase, in a
  few short lines.
- The states that matter: the first screen, each main panel, dark, phones, and whatever the phase changed most.
- Look at every screenshot before it goes up, zoomed in, and fix the page where they show something wrong. Taking them is part of the
  phase: it needs no asking, unlike other browser checks.
- A phase changed after it was shown: its screenshots are taken again.
- Its link goes in the page's note. What makes it (the script, the shots, the page) stays in `notes/scratch/<page>-phases/`, untracked, for the
  next phase. The models: [Bulk tiers](https://claude.ai/artifact/J6Eero21NYJbnE6v6tKUHD) and
  [Team builder](https://claude.ai/artifact/EHQEHmbHAW9U7kg3EGqDUt).

### Phase 2: judging the page

Applying the system isn't the end of a page: it can follow every rule and still be dull, long or empty in places. Once phase 1
is settled, look at the page itself, not its code, and at every state it has: empty, half set, usual, everything on, the most it
takes, folded, on phones, in dark. Judge how it looks, its layout, its widgets and components.

- Every redesigned page is offered the review. It doesn't have to end in changes: "nothing worth changing" is an answer.
- Suggest, don't build: the owner picks. Say what's weak, what would be better, and which matter most.
- What was found, picked and turned down goes in the page's note.

The speed comparison's was called an excellent understanding of it, so it's the model ([pages/speed.md](pages/speed.md)). What it did:

- Asked where the answer lands on the first screen, and packed the setup until it fit, without folding or hiding anything.
- Put what's needed where it's set (a mark on the points bar, a tap applying it), not in a panel further down.
- Took out what's said twice: a folded panel repeating its plate, builds repeating the conclusion.
- Used the room a panel has: a result beside its grid, not under it with two thirds empty.
- Fixed what reads wrong: tiny tiles under their numbers, a loud pinned row, a headline naming the loser.
- Showed it before and after, with real screenshots, a crop a change and a line on why.

What it got wrong: moving "Add another" from where the new one goes, and filling an empty side with suggested picks. Improve what's
there; don't move what's liked, nor add content nobody asked for.

### Phase 3: creativity

Where phase 2 improves what's there, phase 3 asks what the page could be: a widget of its own, a bolder way to show its answer,
something found on no other page. Never started without asking, and most pages may not need it.

- One or two ideas, not a list, each with what it gains, what it risks and whether you'd do it.
- A mockup to play with first, with real data, apart from the app. Build it only on the owner's word.
- It may go past the system. If it's kept, the system is updated.
- What it adds takes the place of what says the same, or it isn't worth adding: the speed comparison's race first sat over a map with
  the same bars, and had to be merged with it.

### Checklist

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
- [ ] Its artifact has this phase, its screenshots looked at.
- [ ] `npm run lint` and `npm run build`; the docs updated in the same change.

### A page's note

```md
# <Page>: redesign

Status, what stands out on it, and the link to its artifact.

## Decided by the owner

## Tried and dropped

## Phase 2: the review

## Phase 3: ideas

## Where things are

## Checked, and not checked

## What's left
```
