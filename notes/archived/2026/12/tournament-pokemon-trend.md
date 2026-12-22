# A Pokémon at the tournaments: its trend, and one set of numbers

Written 2026-12-22. Planned and agreed with the owner, and built. It follows
[Tournament Pokémon](../../../archived/2026/12/tournament-pokemon.md), which built the page.

Two pages say how a Pokémon does at the tournaments: its meta page's Tournaments section (`/meta/pokemon/:id`,
`MetaPokemonView`) and its page at the tournaments (`/meta/tournaments/pokemon/:id`, `TournamentMonView`). They should
agree, the first an overview that leads to the second, the second the one in depth, its trend included.

## The idea

**The filter picks which events are counted, never what an event is compared against.** An event's change is a fact of
that event: its usage against the events before it (`baselineOf`), whatever the filter takes. So both pages show the
same change for the same event, and a filter down to one event still has a trend.

## What's inconsistent today

- **Trend**: the meta page has each event's change; the tournament page has team counts alone.
- **Win rate**: the meta page counts matches (`usage.json`), the tournament page the players' records (`numbersOf`).
  Sneasler over M-C's official events: 50.2% against 50.3%. Matches leave out byes and matches neither player won.
- **Best placing**: the meta page takes the lowest placing, the latest first among equals; the tournament page weighs it
  by the field's size (`betterPlaced`).
- **Links that change the events counted** (bugs):
  - `windowQuery` in `TournamentMonView` falls back to `w=recent` for the default window. The default has been the
    latest regulation since 3ab498eb, so its builds open over the last 4 weeks. Name the regulation instead.
  - `min` is left out of the choice carried by `TournamentPokemon` (`to`), `TournamentMonView` (`kept`,
    `windowQuery`), `MetaBuildView` (`kept`) and the way back in `App.vue` (`tournamentMon`). Use `INCLUDED_KEYS`, or
    `useTeamsWindow`'s own `kept`.

## Decisions (2026-12-22)

1. **While a regulation has no official event** (M-D now), the meta overview's numbers are over its unofficial events,
   labeled so, and the rows under them are the regulation before's, headed "Latest official events".
2. **The chart shows every regulation**, the filtered events highlighted: Worlds was M-B's only official event and M-D
   has none, so either alone would be next to empty.
3. **The full list of events leaves the meta page.** Older regulations' rows are reached by the tournament page's filter.
4. **Win rates count matches** everywhere, as an event's own page does; **best placing is `betterPlaced`** everywhere.
5. **Rows with unofficial events in**: the official ones first, the unofficial ones folded under "Other events", as the
   meta page had them.
6. **The chart's highlight** is on the filtered events' own points, not a band, so events picked one by one work too.
7. **A point clicked**: an official event's leads to its standings filtered to the Pokémon, as its row does; a week of
   unofficial events only shows its numbers.
8. **The meta overview's 3 best teams** are from every regulation, each with its regulation named, so Worlds doesn't
   drop out.
9. **No usage before** is "New", as the rows have it; nothing to compare against, no change shown.

## The tournament page

- **Usage's change** beside it, over the filtered events against `windowBefore`, as the Pokémon tab's Trends, so the tab
  and the page agree. Sneasler over M-C: 39.4%, +13.1 against Regulation M-B (26.3%). What it's against is named.
- **"Usage by event"**, a panel of the main column, the first, in place of By event in the side column (which keeps the
  cores):
  - A line chart as the meta page's usage by month (`monthChart`): every official event, oldest to latest, a divider
    between regulations, the filtered events highlighted and the rest faded.
  - Rows for the filtered events only, as the meta page's: usage, change, top cut. The first 5 until unfolded.
- **Unofficial events**, when the filter includes them: a point per week, pooled, on a fainter line of their own, and no
  change on their rows (a single one is too small to compare; `baselineOf` gives them none already). Sneasler in M-D at
  20+ players, by week from 30 November: 37.1%, 42.4%, 42.8%, 35.0% (the last week just begun).
- **Whose teams** (Day 2, top cut) applies to the chart and the changes too: `usage.json` has all three counts.

The numbers come from `usage.json`, the official one light (100 KB). The online one is 4.8 MB (0.8 MB gzipped): load it
only when the filter includes unofficial events.

## The meta page's overview

- The tournament page's four numbers (usage with its change, win rate, top cut against the average, best), over exactly
  the events its link opens (`monAtTournaments`), so clicking through shows the same figures.
- The last 5 official events, the same rows, and its 3 best teams.
- Out: the rest of the events, the regulation dividers and the "Other events" fold.
- The win rate under its name comes from the same numbers. The online `usage.json`, loaded on every visit now, is then
  needed only while the regulation has no official event.

## Steps

1. **One set of numbers.** Fix the links above. Add each team's matches won and lost to the teams' index
   (`scripts/teamIndex.ts`, read by `src/data/teams.ts`) where they differ from its record, which stays what's shown for
   a player; `numbersOf` and `pokemonStatsOf` then count matches. `betterPlaced` for the meta page's best teams.
2. **Shared pieces.** The event row out of `MetaPokemonView` into a component, and an event's usage, change and top cut
   into `src/lib/`, for both pages.
3. **The tournament page**: the usage's change, the chart, the rows.
4. **The meta page** trimmed to the overview.
5. **Docs**: `docs/features/meta-tournaments.md`, `meta-pokemon.md`, `docs/architecture.md` (the index's shape), and
   `docs/visual-changes.md` if the chart becomes a pattern.

## Where it stands (2026-12-22)

All five steps built; not checked in a browser by Claude, the look adjusted from the owner's screenshots. The shared logic is `src/lib/monEvents.ts`, its parts
`MonStats` (the numbers), `MonTrend` (the chart) and `MonEvents` (the rows). Every online event has its rounds, so every
win rate counts matches. A week of unofficial events is a point only from 100 teams, which leaves out the last few
events of a regulation played after the next one started.

The side column has the cores alone. The best teams and then the numbers were tried there and moved back: the best teams
made the column scroll, and the numbers didn't look good in it.

Changed while building:

- "Usage by event" is called Events. Its chart is a `ScrollRow` moved a page at a time, dragged with the mouse, its
  tooltips over the points (`v-tip:group.at.slow`).
- The cores are as many as the window's height fits, with the way to all of them on the Teams page.
- Builds are every one on 1% of the sets, past the first 10 only those 2 teams ran (`src/lib/listedBuilds.ts`), instead
  of the 10 most common.

## To check while building

- Step 1: that every online event has its rounds to count matches from; without them, its records stand in.
- Step 1 regenerates data: `--offline-tournaments`, and no `--update`, so no source moves in the same change.
- Step 3: the first panel pushes Builds down; the 5 rows and the chart's height are what to tune.
- Phones show all of it, restacked: nothing left to a tooltip alone.
