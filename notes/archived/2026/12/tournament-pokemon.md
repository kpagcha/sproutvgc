# Tournament Pokémon: handoff

Written 2026-12-13. The work on the tournaments' Pokémon (a tab over a window of events, a page per Pokémon) and what
it touched, where it stands, and what's next. All of it is committed on `main` (d94f3df6 … f31e71ab; step 4 ec8cfefb). Nothing was
checked in a browser by Claude: everything was built, linted and type-checked, the look checked from the owner's
screenshots.

## The plan we agreed (2026-12-13)

1. **Pokémon tab on `/meta/tournaments`** over a window of events. Done.
2. **Trends** on it. Done. **Off-meta standouts dropped from the window tab** on purpose: over many events they fill with
   one-off top cuts (they stay on an event's own Pokémon tab).
3. **A Pokémon's builds and teammates.** First tried as panels on the Teams page for a core of one Pokémon: rejected
   ("Pokémon-specific info on a teams page that stops applying with a second core member"). Done instead as **a page per
   Pokémon at the tournaments** (option 2 of three offered).
4. **A summary panel on the Events tab** (`TournamentsView`). Done (ec8cfefb), see below. All four steps are done.

Deferred, offered and not picked: the Teams page saying more about any core ("what pairs with the core", "how the core
runs": each member's builds on its teams, a switch between them), option 3 of step 3.

## What's built, and where

- **Window of events, shared** (`src/composables/useTeamsWindow.ts`): the Teams page's choice (`?w=`, `?cat=`, `?who=`,
  remembered under `sproutvgc.teams.included`), its teams loaded from the team index, `teamsOf(events)`, `extra`
  events to load too (the trends' baseline), and `legacy` (an older URL's keys mapped, the build page's `?reg=`). Used
  by `TeamsView`, `TournamentPokemon`, `TournamentMonView`, `MetaBuildView`.
- **The tab** (`/meta/tournaments/pokemon`, `TournamentPokemon.vue` inside `TournamentsView`, prop `pokemon`): window
  button + facts line, `PokemonStatsPanel` (chart + table + phone list + name search with highlighting, extracted
  from `TournamentView`, shared with an event's Pokémon tab), `UsageMovers` (trends, numbers "18.8% +8.2", no bars;
  `UsageShift` deleted) against `windowBefore` (`src/lib/teamWindow.ts`). Stats: `pokemonStatsOf` (`teamStats.ts`),
  win rate from players' records (not per match: loading every rounds file was too heavy), best placing by
  `betterPlaced`. Rows lead to the Pokémon's page.
- **A Pokémon's page** (`/meta/tournaments/pokemon/:id`, `TournamentMonView.vue`, route `tournamentMon`, in
  `ENTRY_PAGES` in `App.vue` for its title, in `seoPages.ts` for every Pokémon with a meta page): heading with the
  numbers on its right (usage, win rate from `MIN_TEAMS`, top cut vs average, best), back chip to the tab
  (`backLink`), links Meta / Its teams; main column: Builds (`BuildCards`, folds to whole rows now), Best teams
  (`StandingRow` dialog); side column: Cores with a size picker 2–5 (2 = teammates, which replaced the Teammates
  panel; each core shown without the Pokémon itself; to Teams), By event (size
  filter, 20+ online by default, size under each name, first 10 until unfolded).
- **`buildsAndMates`** (`src/lib/teamFilters.ts`): builds and teammates of a Pokémon filter on some teams, shared by an
  event's filtered standings and the Pokémon's page.
- **Side column layout** (`SideLayout.vue`): from 1100px a 16rem column beside the main one, sticky, max the window's
  height, **scrolling on its own** (owner's choice after trying stuck-by-foot, stuck-by-top and follow-both-ways), soft
  faded edges where there's more (mask, never to transparent). `SectionNav` knows panels in `[data-side-col]`: never
  "passed" while scrolling, clicking scrolls the column to them and lights them. Used by both Pokémon tabs and the
  Pokémon's page.
- **Build page** (`MetaBuildView`): now over the window (`useTeamsWindow`, with Official/Other chips beside the
  button), from the team index (no standings loaded), numbers as the Pokémon's page has them. `BuildCards` links pass
  their events (`window` prop; else `regulation` + `events` → `w=reg-<reg>`, `cat`); an event's filtered standings
  pass `w=events-<id>`.
- **Meta Pokémon page**: "Tournaments" shortcut beside the data button (`.btn.quiet.tinted`, new in `retro.css`,
  also on the rankings' Tournament teams button; `align-self: center` so it matches the data button's height); links
  at the foot of Builds ("Explore tournament builds") and Tournaments ("How it does at the tournaments"), and the
  builds' source line, all to the Pokémon's page over the data's regulation (`?w=reg-<reg>`, online too while it has
  no official event). The teammates link was asked for and then removed.
- **Wording changed**: Trends tooltip "Usage change from {before}" ("the previous 3 events", "Regulation M-B");
  standouts tooltip "Outside the ladder's top 40 and on fewer than 5% of teams here, but in the top cut or reaching
  Day 2 more often than average", cards "(60%, average 25%)" ("the field" was jargon).
- **`TeamsWindow`**: the regulation picker keeps the picked regulation among its options even with no events of the
  ticked categories (was an empty select).

Docs updated along the way: `docs/features/meta-tournaments.md`, `meta-pokemon.md`, `meta-teams.md` (shared window),
`docs/visual-changes.md` #20 (side column) and #21 (tinted shortcut).

- **Events tab summary** (`TournamentsSummary.vue`, in `SideLayout` with the new `sideFirst`): over the latest
  regulation's default window (`DEFAULT_WINDOW`, last 4 weeks; not the timeline's scroll), following the timeline's
  Official/Online chips and online size but not its search, regulation or month. Parts: Live (each event under way,
  `LiveTag`, leader, record, six), Next (its own panel, always shown, with **Upcoming (n) ›**, the one way to the
  upcoming page now: removed from the page heading, which keeps only Teams ›), Top Pokémon (12, icons + usage, "All
  Pokémon ›" to the tab), Top cores (6 cores of three, chips to Teams with `?core=`). Links carry `w=recent` (+ `cat`,
  `min`) so the target doesn't restore a last-left window. Layout: from 1100px plain panels (owner: **not banded**,
  small uppercase labels), Live first (CSS `order`), Next under it; 721–1099px the Next panel then one panel with the
  parts side by side; phones the Next panel, then one line folded by default (live event's tag + name, or "Top
  Pokémon", + 6 icons, chevron) that unfolds the rest with rules between parts, remembered under
  `sproutvgc.tournaments.glance`. **Rising was built and removed** at the owner's request (more top Pokémon and cores
  instead). The tournaments route has `dexNames`.

## Open points to raise

- **The Teams › link in the heading**: asked to put it "on the same row as the Tournaments headers"; it already shares
  the title's row (pushed right, wrapping). Asked whether they meant right after the title or on the Events · Pokémon ·
  Players tabs row; no answer yet.

- **Win-rate thresholds over a window**: the tab uses the event's `MIN_MATCHES` (20/10/5); over many events 20 matches
  is two or three players. Maybe raise for the window.
- **Standouts tooltip lost its data label** (`{meta}`, which ladder) when reworded: the site's rule is every number
  labeled with its data. Offered to add "(ladder: …)" back; no answer yet.
- **Rankings' Tournament teams button hides its word on phones**; the meta page's Tournaments keeps it (phones show
  everything). Asked whether to match; no answer.
- **Event tab's section links**: kept on wide screens (they scroll the side column now).
- Nothing browser-checked by Claude: worth a pass on desktop and phone widths, especially `SideLayout` (sticky,
  fades), `SectionNav` side behavior, the build page's legacy `?reg=` redirect, `TeammateList two`, and the summary at
  721–1099px (only phone screenshots seen) and with a live event (none during the work).
