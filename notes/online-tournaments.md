# Plan: online tournaments beside the official ones

Written 2026-12-05. Decisions taken with the user.

## Status (2026-12-05)

The generator and the site side are both written, on `feat/online-tournaments` (the site's six steps, Site plan
below), checked in the browser on made-up online events (three official events' top players made online ones, with
their usage, players and builds): the timeline's Official / Online / Both switch and size filter, an online event's
pages (header, standings in top cut and Swiss, Pokémon tab without Day 2, rounds, a player's page there), the online
Players tab and an online player's page, and a Pokémon's builds and tournaments with Both picked. Not checked on real
online data yet (Picking it up): the bracket from Limitless's pairings, and how the timeline and a Pokémon's
tournaments panel read with hundreds of online events (the panel lists every event with it, no limit).

- `scripts/limitlessOnline.ts` (the API, the regulation, the checks, the standings and rounds), run by `gen-data` after
  the official events, into `src/data/generated/tournaments/online/`: `index.json`, `<id>.json`, `<id>.rounds.json`,
  `usage.json`, `players.json` (by handle), `builds/<reg>.json` and `skipped.json`. The app's globs over
  `generated/tournaments/` aren't recursive, so none of it reaches the site until the app side is done.
- Overrides by hand in `scripts/onlineOverrides.ts`; M-A's and M-B's starts added to `STARTS`.
- `--online-max=N`: at most N events read anew a run (300 by default, 0 no limit). The weekly workflow runs with 300 and
  takes another number when started by hand; it passes `LIMITLESS_API_KEY` from the repo's secrets if there is one.
- Not run against Limitless yet: the workspace it was written in couldn't reach it. Checked on made-up responses
  (regulations, the SV check, skips and rechecks, rounds and the bracket, a 429), type-checked, linted, built. What
  the real API returns may differ from its docs (the phases' `type`, a bracket's pairings): check the first run's
  output, then run the backfill locally, `just gen-data --update-tournaments --online-max=0`.
- How it turned out where the plan below didn't say:
  - An online event's `n` (official events' is their Limitless VGC number) is its Limitless ID's time, in seconds,
    made unique; its address its name's slug, with its ID's end when another event, official or online, has it.
  - Skipped events aren't dropped from `skipped.json` after the recheck window but marked `final`, so they're never
    requested again; those whose teams aren't their regulation's are final at once. An override set later reads them
    again.
  - Events read a day after they start, and only once every pairing has a result.
  - The check of a `CUSTOM` event's teams: over half with tera types, or over half with a Pokémon the regulation hasn't
    (its roster as the generator knows it), leaves it out.
  - Ties count in neither wins nor losses (official events have none).
  - The players file is `tournaments/online/players.json`, not `players.online.json`.
- Next: run it (a small run checked first: an event's rounds and bracket, and the log for M-A events left out as not
  their regulation's, the roster the check uses being only what the current dex has), then the backfill; the app (the
  `category` union, the files in `tournaments/online/` loaded, the online choices below, the fallbacks for Day 2, type
  and country); then picking finished events up sooner once the backfill is done; and M-C's start checked.

## Picking it up

Everything is on `feat/online-tournaments` (this file too); `main` has none of it. To fetch the data:

1. `git switch feat/online-tournaments`, `npm ci`.
2. A small run first: `just gen-data --update-tournaments --online-max=20`. It regenerates everything as usual (the
   official tournaments and the rest from their caches and pins), then reads up to 20 online events, the oldest first
   (M-A's), into `src/data/generated/tournaments/online/`; Limitless's responses are cached in
   `node_modules/.cache/limitless-online/` (`lists/`, `events/<ID>/`), to compare with what's written.
3. Check it:
   - The log's last line: how many online events, how many left out, how many requests. Each event left out is named
     with why; "its teams aren't Regulation M-A's" on an event that is M-A's means the check is wrong (see Status).
   - An event's `<id>.rounds.json`: the Swiss rounds `phase: 1`, the top cut's `phase: 3`, the bracket split into its
     rounds (Quarterfinals, Semifinals, Final). If the top cut's missing or all in one round, look at that event's
     `pairings.json` and `details.json` in the cache (the phases' `type`, the bracket's `round` and `match`) and fix
     `roundsOf` in `limitlessOnline.ts`.
   - An event's `<id>.json`: teams whole (items, abilities, natures, moves), `topCut` on the right players.
   - Warnings of names the dex hasn't: Limitless's IDs not matching ours, to map (official events' code does it in
     `known.pokemon`).
4. The backfill: `just gen-data --update-tournaments --online-max=0` (every event left, M-A on; it can take hours
   without a key, and goes on from the cache if stopped and run again). Commit `src/data/generated/` and
   `scripts/sources.json`.
5. Merge to `main` once the data looks right: the weekly workflow then keeps it up to date (300 events a run at most).
   The app ignores the online files until its side is done, so merging the generator first is safe.
6. Then the app (Status's Next, and On the site below).

## Site plan

Written from a read of the app's tournament code (2026-12-05). What it found:

- Official events are `EVENTS` (`src/data/tournaments.ts`, from `tournaments/index.json`, imported eagerly), and
  everything that adds events up reads it: the snapshots made on demand (`tournamentSnapshot`), `baselineOf`, the
  rankings' tournament trends (`RankingsView`), a Pokémon's tournaments panel and builds (`MetaPokemonView`,
  `loadRegulationBuilds`, `buildsRegulation`), build pages (`MetaBuildView`), the players (`tournamentPlayers.ts`).
  Keeping `EVENTS` official and online events in a list of their own makes "official by default" hold everywhere
  for free; `category` already exists (`TournamentCategory = 'official'`, `eventsOf(r, category)`, `baselineOf` by
  category), made for this.
- There's no event picker for readers: tournament snapshots are left out of `VITE_META_SETS` and `MetaCard` hides
  them. Tournament usage reaches readers through each event's Pokémon tab, the rankings' trends, a Pokémon's
  tournaments panel and builds, and build pages. So "online only when explicitly added" needs a place (open question
  1 below).
- `seoPages.ts` reads `tournaments/index.json` alone: online events stay out of the pages meant to be found without
  any change, as decided.
- Day 2 is assumed in: the standings' parts (`TournamentView`), the Pokémon tab's days (`DAYS` in
  `src/lib/tournamentStats.ts`, its `MIN_MATCHES`), the standouts ("surely making Day 2"), a player's page at an event
  (`TournamentPlayerView`'s days), the players list and record (`day2s`). Type and country: the event's header
  (`TournamentView`), the timeline's cards and its major marks (`TournamentsView`).

The steps, in order:

1. Data (`tournaments.ts`): `TournamentEvent` a union on `category` (official: `day2`, `type`, `country`; online:
   `organizer`, `platform`, `key`), fixing what the type-check finds. Online events loaded on demand, never eagerly
   (thousands, about 1 MB of index): `loadOnlineEvents()`, `ONLINE_EVENTS` once in; `eventOf` finding them once
   loaded, the router loading them for an ID it doesn't know before deciding it's no event. Their standings, rounds and
   usage by globs of their own (`generated/tournaments/online/`), `loadEventUsage` by category. `EVENTS` stays
   official.
2. Event pages: the header marked Online, with its organizer and platform in place of type and country; the standings
   in two parts (top cut, the rest); the Pokémon tab's days All and Top cut (no Day 2); the standouts by the top cut
   where official ones go by Day 2; a player's page at an event without its days' split; the movers against the
   regulation's online events before it (`baselineOf` by category, as written). The way to the regulation's meta as
   for official events.
3. The timeline (`TournamentsView`): Official, Online or Both (`?cat=`, official unsaid), online with its size filter
   (20/50/100 players and more, `?min=`), drawn a chunk at a time (`useGradualRows`), the online index loaded once
   the switch asks for it. An online card: its name, players, organizer and who won with what.
4. Players: the Players tab's same switch, online from `tournaments/online/players.json` (by handle, no Day 2s
   column); an online player's page at an address of its own (open question 2), its runs leading to the online events'
   player pages.
5. Online usage beyond its own pages, as open question 1 settles.
6. Credits (Limitless for the online events), the i18n strings, `CLAUDE.md`, and `docs/visual-changes.md` if a
   pattern is added.

Checked against real data: the small generator run (Picking it up) before step 2 is checked in the browser.

Decided (with the user):

- Online usage beyond its own pages: a Pokémon's meta page, its tournaments panel and its builds, get an Official /
  Online / Both switch, official by default, remembered as the page's other choices are. The rankings' tournament
  trends and build pages stay official (a build's teams online could run to thousands); the data picker (`MetaCard`)
  keeps tournament datasets out, as now.
- An online player's address: `/meta/tournaments/online/players/:handle` (stable across display names, and kept apart
  from official slugs a handle can match); the Players tab's switch in the URL as `?cat=online`.

## Source

- Limitless's documented public API (`play.limitlesstcg.com/api`, docs at `docs.limitlesstcg.com/developer.html`),
  not scraping, and not the undocumented `mew.limitlesstcg.com/labs/data/vgc` the official events use
  (`scripts/limitlessVgc.ts`), which stays as it is for those.
  - `GET /tournaments?game=VGC&limit=N`: id, name, date, format, players, organizerId.
  - `GET /tournaments/{id}/details`: organizer, platform, format, whether team lists are published, its phases (Swiss
    rounds, top cut bracket).
  - `GET /tournaments/{id}/standings`: each player's name, country, placing, record, drop, and their team in the same
    standings response (item, ability, nature, tera, moves): no request per player, unlike the official events.
  - No key needed for tournament data; one raises the rate limit, granted to public-facing projects. Webhooks exist for
    finished tournaments.
- Teams map to the official events' sets (Pokémon, item, ability, nature, moves), so the mapping should mostly carry over.

## Decisions

### What's generated (events' size)

- Every size counts for now: the aim is getting the data and building it. The site will filter later (no events under
  20/50/100 players).
- But for under 8 players (`MIN_PLAYERS`), set before the backfill: two or three rounds among a few, adding nothing to
  usage and costing requests without a key.
- A minimum of players is one setting of the generator, so the dataset isn't bloated with events never shown. Applied
  to the list's `players` before any standings are requested: events under it cost nothing. Raising it drops events;
  lowering it fetches the ones skipped (a new request is fine), everything already read staying cached.

### Regulation

- Online events are grouped by regulation as the official ones are (official ones: limitlessvgc.com's lists, else by
  date, `STARTS` in `scripts/regulationDates.ts`).
- No Scarlet and Violet events, ever. Limitless's VGC game covers both games, and SV Regulation I ran online alongside
  M-A (from 1 April 2026 until the Indianapolis Regional, 29–31 May 2026), so a date alone can't tell them apart.
- First, the event's `format`, set by the organizer from Limitless's list (`GET /games`): `M-A`, `M-B`, `M-C` (no
  `M-D` yet), the SV ones (`SVI`, `SVH`… `VGC22`) and `CUSTOM`.
  - An M format: that regulation.
  - An SV format: left out.
  - `CUSTOM` (what every M-D event is until Limitless adds it, and some organizers' choice anyway): the regulation in
    force on its date (`STARTS`), and then its teams checked against that regulation: an event most of whose teams
    aren't legal in it (Pokémon it hasn't, tera types, no Mega Stones where they'd be expected) is left out, said so.
    The generator also warns on a name naming another regulation, SV's ("Reg H", "Reg I") or an M one, to look at.
- Overrides kept by hand, event ID → regulation, or → left out, for whatever the above gets wrong (an event played on
  another regulation within the window of the current one, likely in the days after a change).
- Names never decide on their own: they're inconsistent.
- The regulations' starts (`STARTS` has only M-C and M-D so far; M-A's and M-B's go there):
  - M-A: 8 April 2026 (Pokémon Champions' release; in person from the Indianapolis Regional, 29–31 May).
  - M-B: 17 June 2026.
  - M-C: 9 September 2026 (`STARTS`; Victory Road gives M-B's end as 2 September, to check).
  - M-D: 2 December 2026.
    Anything before 8 April 2026 is left out (SV), whatever its format.

### Official and online on the site

- Tournament usage (the meta snapshots made on demand from the events picked, `src/data/tournaments.ts`): official
  events by default, always. Online ones only when the reader adds or selects them explicitly.
- The players index and player pages: official only by default; online results only through an explicit filter.
  (Online names are Limitless handles, not real names; matching them to official players is open, below.)

### Event fields

- `category: 'official' | 'online'`, the event's type a union on it, so the type-check finds every place assuming an
  event is official.
- `day2`: optional, left out for online events (single day). Their players reach Day 1 or the top cut in the players
  index (stage 0 or 2, never 1).
- `topCut`: the size of the bracket phase, 0 with none.
- `country`: optional, left out for online events (no venue; each player still has their own).
- `type`: official only, left out for online events (`category` says it; a circuit or series can be a field later).
- New: `organizer` (`{ id, name }`, for filters and links) and `platform` (Limitless's value as is, Switch, Showdown…;
  a filter later maybe, Showdown teams being unchecked).
- The UI needs a fallback wherever it shows `type`, `country` or Day 2.

### Team lists

- An event with no team lists published is skipped: pointless without them.
- `teams` as the official events have it (players with a team list); usage counts only those.
- A minimum coverage, `teams / players` (about 50% to start), a setting beside the minimum of players: an event under
  it (e.g. top cut only, which would skew usage toward winning teams) is skipped. Each event's coverage is kept, for
  the site to filter by later.
- Skipped events are kept in a small file (ID, date, why: no lists, low coverage) and rechecked by the weekly
  tournaments run (one details or standings request each), added once they pass, dropped from the file after about
  4 weeks or once their regulation is over. Too small isn't rechecked: an event's players don't change.

### Players

- Online players are kept apart from official ones: keyed by their Limitless handle, never linked to an official
  player, by hand or by name. A player in both is two entries.

### Backfill and volume

- Backfilled for the whole of Pokémon Champions: every regulation of the M family (M-A on), not just the current one.
- The API lists every VGC event Limitless has, Scarlet and Violet's too (page 60 of 50 is September 2025): paged back
  until M-A's start, then stops; SV events after it left out as under Regulation.
- Rounds too: each online event's matches, as the official ones' `<id>.rounds.json`, for its rounds and bracket tab and
  win rates.
- Online players in a file of their own (`players.online.json` beside `players.json`), loaded only once the reader's
  filter takes online events in.
- Volume, rough: about 50 VGC events a week on Limitless before any limit, a 30-player one some 30–40 KB plus its
  rounds; the limits on players and coverage cut that down.

### Requests (no API key)

- We have no key, so it's planned keyless: a key is optional, read from an env var (`LIMITLESS_API_KEY`, a GitHub
  Actions secret, never a `VITE_` one, those being shipped in the app) and sent as `X-Access-Key` if set; nothing
  else changes with it.
- The limits aren't published: the requests follow the rate limit headers each response has (waiting for the reset
  when none are left), back off on a 429, and are paced as the official ones are otherwise (`limitlessVgc.ts`'s
  `PARALLEL`, `GAP_MS`), saying who's asking (the generator's User-Agent).
- Every response cached, as the official ones are; an event once generated kept from its committed files, never
  requested again (but the skipped ones rechecked, above).
- The backfill (a few thousand events, M-A on) is resumable: run in pieces, locally or from a manually started
  workflow, each run going on from what's cached and generated, so hitting the limit only stops it until the next.
  The weekly run is small after it (about 50 events, each details, standings and pairings).

### Live events

- No online events under way on the site (`liveTournaments.ts` stays official only): they're generated once over, by
  the weekly tournaments run.
- Once the backfill is done: the finished ones picked up sooner, the deploy checking for online events newly over (as
  `complete=` does for official ones) and starting the tournaments run, rather than waiting for Tuesday.

### On the site

- Revised after seeing it (2026-12-05): no switches in the panels. On the timeline and the Players tab, two chips on and
  off, Official and Online (one always on; both together allowed, an online player their own row); the size, a small
  drop-down, only while Online is on, 20 players or more by default (official events have no minimum). Panels using
  tournament data (a Pokémon's builds and tournaments) have the choice in their options at the top right, as
  checkboxes: the official events alone by default, unless the regulation shown has had no official event yet, then the
  online ones alone; not remembered.

- Online events get the same pages as official ones (`/meta/tournaments/:id`: standings, Pokémon, rounds), marked as
  online, with their organizer and platform, and the fallbacks for Day 2, type and country.
- Not among the pages meant to be found: no `index.html` of their own nor a place in `sitemap.xml` (`seoPages.ts`),
  thousands of thin pages; deep links still work through `404.html`. The bigger ones could be added later.
- The tournaments' timeline official by default, with a switch for Official, Online or Both, as the usage's events and
  the players are; online, the size filter (20/50/100 players and more) with it.

## Open questions

None left; next, implementing it.
