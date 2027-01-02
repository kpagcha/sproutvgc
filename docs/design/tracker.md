# Redesign: the tracker

Where the redesign stands: [handoff.md](handoff.md). To read one page's row: `grep "/tools/calc/meta" docs/design/tracker.md`.

Every page of the site, from `src/router.ts`. A new page gets a row in the same change that adds it.

- **To do:** as on the live site.
- **In progress:** being redone, or built and with the owner, in any phase; the row says which.
- **To rethink:** it was done, and the owner has asked for it to be done again, whole or in part; the row links to why.
- **Done:** the owner has called it done, at whichever phase, and its checks are gone through; what wasn't checked is in its note.

"Stands out" is the page's answer, which gets the strong color and the boldest type. For a page to do it's **proposed**, to
be settled when the page is started.

## 1. Damage calculator

Feature doc: `tools-calc.md`. Note: [pages/calc.md](pages/calc.md). One view, `CalcView`.

| Page       | Address              | Status       | Stands out               | Main work                                                                                                                |
| ---------- | -------------------- | ------------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Damage tab | `/tools/calc`        | Done for now | The damage and knockouts | Phase 2. Gaps in its checks, in its note                                                                                 |
| Solver     | `/tools/calc/solver` | To rethink   | What fits                | [Rethought](../../notes/open/2026/12/damage-solver-rethink.md), perhaps with its wider layout. `CalcReverse`, `CalcHits` |
| Meta tab   | `/tools/calc/meta`   | Done         | Who wins                 | Phase 2. Its checks left, under Checks left. `CalcMeta`                                                                  |

## 2. Speed comparison and solver

Feature doc: `tools-speed.md`. Note: [pages/speed.md](pages/speed.md). One view, `SpeedCompareView`. The solver's map and tiles are still to be looked at on phones. Two
old stashes (`git stash list`, "Speed map: nature…") are drafts no longer used, and can be dropped.

| Page             | Address                        | Status     | Stands out                 | Main work                                                                                                                                                                                                                                          |
| ---------------- | ------------------------------ | ---------- | -------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Speed comparison | `/tools/compare-speeds`        | Done       | Who moves first            | Phase 3. Its checks left, under Checks left. `SpeedRace`, `SpeedEditor`, `SpeedVerdict`, `SpeedDuel`, `SpeedMatchups`                                                                                                                              |
| Speed order      | `/tools/compare-speeds/order`  | Done       | The order they move in     | Phase 3. Its checks left, under Checks left. `SpeedLineup`, `SpeedOrderRow`, `SpeedOrderMods`, `SpeedTrack`. Note: [pages/speed-order.md](pages/speed-order.md)                                                                                    |
| Speed solver     | `/tools/compare-speeds/solver` | To rethink | The Speed or points needed | [In part](../../notes/open/2026/12/speed-solver-fixes.md), perhaps with its wider layout. Phase 3. Its checks left, under Checks left. `SpeedReverse`, `SpeedGoal`, `SpeedMap`, `SpeedPairs`. Note: [pages/speed-solver.md](pages/speed-solver.md) |

## 3. Speed, bulk and power tiers

Feature doc: `meta-tiers.md`. To carry over when `main` comes in: it changed their finds (entry 30 there).

| Page        | Address             | View               | Status | Stands out                | Main work                                                                                                                                                                |
| ----------- | ------------------- | ------------------ | ------ | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Speed tiers | `/meta/tiers/speed` | `SpeedTiersView`   | Done   | Where your Pokémon stands | Phase 3. Its checks left, in its note. `SpeedOdds`, `LadderDivide`, `SpeedRanges`. [pages/speed-tiers.md](pages/speed-tiers.md)                                          |
| Bulk tiers  | `/meta/tiers/bulk`  | `BalanceTiersView` | Done   | Where your Pokémon stands | Phase 3. Its checks left, in its note: [pages/bulk.md](pages/bulk.md). `TierLadder`, `LadderDivide`, `LadderShelf`, `BalanceLanes`                                       |
| Power tiers | `/meta/tiers/power` | `BalanceTiersView` | Done   | Where your Pokémon stands | Has all of the bulk's, sharing its view, phase 3 included; its own switches and states gone through. Its checks left, in the bulk's note: [pages/bulk.md](pages/bulk.md) |

## 4. Team builder

Feature doc: `tools-team-builder.md`.

| Page          | Address               | View              | Status      | Stands out     | Main work                                                                                                                                                                                                                                                                                                     |
| ------------- | --------------------- | ----------------- | ----------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Team builder  | `/tools/team-builder` | `TeamBuilderView` | In progress | The team panel | Phase 3 built 2026-12-29; its grouping too ([grouping.md](grouping.md)), for the owner to call done; its bigger ideas wait for after the redesign. `TeamStrip`, `TeamTabs`, `TeamSlot`, `TeamSpeed`, `TeamBalance`, `TeamCoverage`, `TeamAtTournaments`. Note: [pages/team-builder.md](pages/team-builder.md) |
| A shared team | `/t/:slug`            | `SharedTeamView`  | To do       | The team       | `TeamSets` and `TeamActions`, from step 3                                                                                                                                                                                                                                                                     |

## 5. Type tools

Feature doc: `tools-types.md`. The two are tabs of `TypeToolsView`. Missing from the first plan; put here as the matchups' results (`DefenseResults`) are also on a
Pokémon's meta page.

| Page          | Address                 | View               | Status | Stands out                | Main work                                                                                                                                                                                           |
| ------------- | ----------------------- | ------------------ | ------ | ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Type matchups | `/tools/types/matchups` | `TypeMatchupsView` | Done   | The weaknesses, the holes | Phase 3. Its checks left, in its note. `TypePicker`, `DefenseResults`, `OffenseResults`, `TypeField`; also `/def` and `/atk`, one side each. Note: [pages/type-matchups.md](pages/type-matchups.md) |
| Type chart    | `/tools/types/chart`    | `TypeChartView`    | Done   | The multipliers           | Phase 3. Its checks left, in its note. Note: [pages/type-chart.md](pages/type-chart.md). The multipliers' colors (`--m*`) on the new surfaces                                                       |

## Battle simulator

Feature doc: `tools-simulator.md`. Note: `notes/archived/2026/12/battle-simulator.md`. Built on this look from the start; its styles are its own
(`SimulatorView`'s tokens, the `Sim*` components), not under `.calc.arcade`.

| Page             | Address            | Status | Stands out                              | Main work                                                                                                                          |
| ---------------- | ------------------ | ------ | --------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Battle simulator | `/tools/simulator` | Done   | The turn: damage, knockouts, who's next | [Genders, and Ditto and Hisuian Zoroark tested](../../notes/open/2026/12/simulator-genders.md). Its checks left, under Checks left |

## 6. Usage: rankings and meta pages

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

## 7. Tournaments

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

## 8. Dex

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

## 9. Quizzes

Feature doc: `quizzes.md`. The big answer buttons stay raised: they're the page's main action.

| Page       | Address          | View            | Status | Stands out                        | Main work                                  |
| ---------- | ---------------- | --------------- | ------ | --------------------------------- | ------------------------------------------ |
| Speed quiz | `/quizzes/speed` | `SpeedQuizView` | To do  | The question, then right or wrong | `SpeedQuizCard`, its settings and progress |
| Type quiz  | `/quizzes/types` | `TypeQuizView`  | To do  | The question, then right or wrong | `QuizCard`, `TypePicker`                   |

## 10. Home, areas and the rest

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

## Checks left

The pages done, and what wasn't checked on each.

- **Done for now:** the calculator's Damage tab, the look every rule is drawn from.
- **Done:** the damage solver, called done by the owner on 2026-12-26. What it does is in `docs/features/tools-calc.md`.
  Not checked since that day's changes: dark (its buttons told from the hits), a real phone, Firefox, Safari, a screen reader.
- **Done:** the Meta tab, called done by the owner on 2026-12-26. Looked at in a browser with one or two Pokémon; not
  checked: a real phone, Firefox, Safari, a screen reader, the list with a Mega of yours.
- **Done:** the Speed comparison, called done by the owner on 2026-12-26 after its three phases, its race then made its only chart
  ([pages/speed.md](pages/speed.md)). Not checked: a real phone (dragging by touch above all), Firefox, Safari, a screen reader, the
  keyboard, the modern artwork, the tour's steps.
- **Phase 2 to offer:** the calculator's three tabs, done before [it was decided](doing-a-page.md#phase-2-judging-the-page).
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
