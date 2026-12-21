# Tournament builds on the Pokémon meta page

Status (2026-10-23): implemented on branch `feat/tournament-builds`, **not committed**, **not checked in the browser**.
`npm run build`, vue-tsc, ESLint and Prettier all pass.

## What

The meta page's Builds panel (`MetaPokemonView`, `#sec-builds`) now shows whatever dataset is picked, not only
tournament snapshots. Builds = whole sets (item, ability, nature, moves together), a card each, by share.

## Which data, and why

Every official event of the **regulation of the dataset shown**, all players.

- Largest sample under one set of rules (M-C: ~4,600 teams); a regulation lasts ~2 months, so little drift.
- Day 2 only is ~7× fewer sets (Incineroar 1,568 → 257); rarer Pokémon would have nothing.
- One or two recent events: too thin, exact builds are already fragmented (Sneasler: 236 distinct, top one 6.5%).
- A past dataset (M-B, M-A) shows that regulation's builds. A tournament snapshot shown keeps its own builds.

Name kept as "Builds" (already used; "sets" means Smogon sets elsewhere on the site).

## Changes

- `scripts/gen-data.ts`: `addBuilds` adds up each regulation's teams; writes
  `src/data/generated/tournaments/builds/<regulation>.json` (`mc`, `mb`, `ma`):
  `{ pokemon: [sets, [[item, ability, nature, moves, share], …]] }`, top 10, under 1% left out (~126 KB for M-C),
  so the page doesn't load ~4 MB of standings.
- `src/data/tournaments.ts`: `RegulationBuilds`, `loadRegulationBuilds(regulation)` (loaded once, empty without events).
- `src/views/MetaPokemonView.vue`: `regulationBuilds` / `buildsFrom`; uses `m.builds` when the snapshot has the
  `builds` capability, else the regulation's. Line under the heading: "Out of its N sets at the X official tournaments
  of Regulation M-C" linking to the tournaments page (one event: its name, linking to it).
- `src/i18n/en.ts`: `usageMon.buildsFromEvents`, `usageMon.buildsEvents`; `usageMon.buildsTip` mentions team lists.
- `CLAUDE.md`: builds sentence and the generated `builds/<regulation>.json` file documented.
- Data regenerated with `--offline-tournaments`; the formatting-only change it made to `scripts/sources.json` was
  reverted.

## Next

1. Check in the browser (a top Pokémon on M-C, an M-B dataset (single event: Worlds), a Pokémon with few sets, a
   tournament snapshot via the dev meta tools).
2. Commit on the branch, then merge.
3. Ideas, not done: a Day 2 / top cut toggle; each build's win rate.

## Build pages (2026-10-23, same branch, uncommitted)

- Each build card on the meta page ends with "N teams ›" → `/meta/pokemon/:id/build?b=item~ability~nature~m1.m2.m3.m4`
  (`buildParam` / `buildOfParam` / `isSetOf` in `src/data/tournaments.ts`), route `metaBuild`, `MetaBuildView.vue`.
- The page loads every standings file of the regulation shown (~4 MB for M-C), shows the build as a `TeamSets` card,
  its numbers against the Pokémon's sets overall (teams + share, Day 2 %, top cut, win rate), then every team that ran it:
  top cut first by placing, then Day 2, then by win rate, latest event first. Folded to 20 (`MoreToggle`), gradual rows.
- Rows: `StandingRow.vue`, pulled out of `TournamentView` (row and styles), `showEvent` naming the event under the
  player. `TournamentView` now draws a component per row: check a Regional's standings still scroll and filter smoothly.
- Side commits on main, the branch rebased onto them: 67d020c (Builds heading, no tooltip), 22a66ed (meta page Speed
  chart without its title; `SpeedSpread`'s `title` optional).

## Fallback to the regulation before (uncommitted)

- A regulation with no official events yet shows the builds of the regulation before it (`buildsRegulation` in
  `tournaments.ts`: that of the latest event before the regulation's data starts), under a strip saying so
  (`usageMon.buildsFallback`); its cards' links carry `?reg=` so the build page reads that regulation's events.
- Only when the regulation has no events at all; a Pokémon missing from a regulation that has events still has no panel.
- Not seen in the browser: there's no regulation without events to try it on yet.
