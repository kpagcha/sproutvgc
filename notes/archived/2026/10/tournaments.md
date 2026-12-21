# Tournaments: where we're at (2026-10-19)

Handoff for a fresh session. Background: [competitive](../../../reference/competitive.md) (the plan), [usage-stats](../../../reference/usage-stats.md)
(sources: Limitless VGC, its standings API, terms, what was learned).

## Branches

- **`feat/tournaments`** (checked out), 8 commits ahead of `main`, **not merged, not pushed**:
  - `763a3d5` scraper of limitlessvgc.com's pages (Day 2 teams), weekly workflow `.github/workflows/tournaments.yml`
  - `a041d85` tournaments as a meta dataset (added up in the app), Megas counted as their Mega, a Pokémon's builds on
    its meta page, the data card a modal everywhere
  - `a56e662` the tournaments pages (`/meta/tournaments`, `/meta/tournaments/:id`)
  - `571da11` the set cards (type-colored band, sprite, labeled item/ability/nature, moves 2×2 tinted)
  - `a66fbee` events addressed by name slugs (`regional-nice-2026`, `worlds-2026`, `naic-2026`; `slugOf`)
  - `36cc308` tournaments out of the data card's offer
  - `f1790cc` Day 2 labels (the data was Day 2 only)
  - `bf5783d` **the generator rewritten around the standings API** (whole field, team lists, rounds); not run yet
- **`wip/standings-api`** (`b4f68a2`): the first, banked try at the API. Superseded by `bf5783d` and `ff99324`; can be deleted.

## Committed: the app adapted to whole-field data (`ff99324`)

Checked in Chrome on Nice generated offline (see below):

- `src/data/tournaments.ts`: whole-field `Standing` (wins, losses, day2, topCut, dropped), `listed()` (a set from a team
  list vs the Pokémon alone), subsets **all / Day 2 / top cut** (`TOURNAMENT_PLAYERS`, IDs `@day2`, `@topcut`, default
  all), usage and teammates over every team, item/ability/nature/move/build shares over listed sets only.
- `src/data/meta.ts`: `TournamentPlayers`, three snapshots per regulation, subset labels.
- `MetaCard.vue`: **tournaments not part of the data card at all** (the user's call): while tournament data is shown,
  the shown regulation's datasets are listed, none picked. So the all / Day 2 / top cut choice has no UI yet (URL only).
- `TournamentView.vue`: the whole field in parts (Top cut / Day 2 / Day 1), records (15–2), "Drop" mark, "No team list"
  cards, rows `content-visibility: auto`. `TournamentsView.vue`: "N in Day 2" from the index's `day2`.
- CLAUDE.md describes all of this.

- "Show every set": a row's sets are built only once it comes within a screen of the viewport
  (IntersectionObserver, `near`), kept once built; an unfolded row not built yet keeps their room (`.sets-room`,
  440 / 670 / 1340 px, measured). Nice's 862 rows: 0.42 s to unfold all (was 2.6 s), worst frame ~115 ms scrolling fast.

## Data: gathered (`f304829`)

- All 10 events (6 Regionals of M-C, Worlds of M-B, Indianapolis, Turin and NAIC of M-A) in `FORMAT` 2: whole fields
  (222 to 1,129 players), every team list but 2 (Recife and Nice one each), every round's matches; 6.5 MB on disk.
  The backfill took ~15 min (4 at once, at most 8 a second); a run now requests only new events (an event in the
  current `FORMAT` is kept from its committed files).
- Handled on the way: 2 disqualified players at Baltimore and 2 at NAIC (no placing): left out of the standings, their
  matches kept against no one. One Frankfurt list's Indeedee holds Choice Band (not in M-C): a player's slip, left out
  with a warning (items, abilities, moves, natures a regulation hasn't only warn; an unknown Pokémon still stops).
- Cache (`node_modules/.cache/limitlessvgc/api/<t>/`, by standings number) has every response; stale `42/done` unused.
- To test offline without requests: `npm run gen-data -- --offline-tournaments` (events not whole in the cache are left
  out). It rewrites the generated files: restore them with git before committing.
- What's per event once generated: `index.json` entry (players, day2, topCut, rounds, winner, `n`, `t`, `format`),
  `<slug>.json` (whole field by placing, sets), `<slug>.rounds.json` (each round's phase 1/2/3 and matches
  `[placingA, placingB|null, 0|1|2]`). Not kept: game scores within a match, tables, tiebreakers (the API has opw/opw2:
  easy to add), divisions other than Masters.
- Nice's full file: 586 KB minified, 64 KB gzipped; 862 rows render in ~0.5 s.
- Ask Limitless for a bulk endpoint or an export someday (they give API keys to public projects).

## Next (the user's plan)

1. **Tournament stats**, started (`32a8702`): the event page's day tabs (Top cut default, Day 2, Day 1, All apart),
   standings first with each player's record that day, then each Pokémon's usage, win rate and record
   (`src/lib/tournamentStats.ts`), section links stuck to the top. Still to do: a minimum of matches for sorting by
   win rate (top-cut samples are tiny), and the rest of the original plan: the tournament page with **day tabs**
   (all / Day 1 / Day 2 / top cut) and stats computed from the data: win rate per Pokémon, a simpler subset of the
   meta, a win rate vs usage chart, speed tiers.
2. A player's **matches** (round, opponent and their team, result) on the standings, as
   standings.limitlessvgc.com/0041/player/0755 shows; the **pairings / rounds** view (maybe a bracket library for the
   top cut).
3. The builds section on a Pokémon's meta page, from the whole field.
4. Later: online tournaments (Limitless play API) as another category; the weekly workflow only runs once merged.

## Decided 2026-10-19

- (Corrected the same day) A tournament's links to the meta (an event's or a regulation's Meta, a Pokémon in an
  event's stats) open the **regulation's** data, its latest Smogon month (`regulationSnapshot`), not tournament data:
  Louisville's Meta is Reg M-C's default, its URL bare. Tournament snapshots are out of `VITE_META_SETS`, so no page
  shows or remembers them (a remembered one no longer resolves). Remembering it had put `?meta=tournaments-…` on every
  page and taken the speed pages' spreads (no "Every set" on the comparison).
