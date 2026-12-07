# Teams page

Written 2026-12-05. Decisions taken with the user, and where the work stands.

## Decisions

- **Tournaments only.** No usage-data mode: Smogon's stats only have pairs of teammates, no whole teams, cores of three
  or more, nor win rates by team.
- **Default window: recent.** The 4 weeks up to the latest event, within that event's regulation: never empty between
  events (now, M-D having none, M-C's last 4 weeks), never mixing two rosters. By days rather than a number of events,
  as online events (about 50 a week) would make "the last N" mean days with them and weeks without.
- **Filters:** official, online or both; whose teams (everyone, Day 2, top cut); the window: recent (1, 2, 4, 8 or 13
  weeks), a regulation, since an event, events picked one by one, or between two dates.
- **One team is its six by species, Megas apart** (each Mega its own, and apart from its base forme).
- **Numbers per team and core:** teams, share of all those counted, top cut rate, win rate (from the players' records,
  shown from 5 teams up, `MIN_TEAMS`), best placing.
- **Finder:** several Pokémon at once, the advanced compound filters (groups, AND/OR, negated), a Pokémon narrowed to a
  build (item, ability, moves): the standings' filters (`teamFilters.ts`).
- **Cores:** suggestions sorted by how often they're on the core's teams alone, not win rate.
- **Links:** each team leads to every player who ran it, their page at the event, and the event's standings with that
  team open (`?open=`).
- **Its own page**, `/meta/teams`, a Meta section after Tournaments, findable; a shortcut from the Pokémon rankings.
- **Nothing hidden**: not shipping yet, built on `feat/online-tournaments` (merged with `main`) to see it on the site.
- **The team builder's gauge** (how meta or niche a team and its sets are): a later phase, after this page.

## How it's built (`feat/teams-page`)

- **Data:** `scripts/teamIndex.ts`, run by `gen-data` after the tournaments: every team of a regulation in one file,
  `tournaments/teams/<reg>.json` (official), `tournaments/online/teams/<reg>.json` (online), a line per team (placing,
  record, stage, player, country, the six's sets as numbers into a `dict`). M-C's is 1.3 MB (about 360 KB gzipped)
  for 11 events, against 10 MB of standings. The official ones are generated from the committed standings; the online
  ones come with the first run of the online generator.
- **App:** `src/data/teams.ts` (loads a regulation's teams, a category at a time), `src/lib/teamWindow.ts` (the
  window, in the URL), `src/lib/teamStats.ts` (numbers, compositions, cores, companions).
- **Page:** `TeamsView` with `CoreExplorer` (six slots: filled from the suggestions, tapped to black one out, its X to
  take it out; the core's numbers beside them) and `TeamsWindow` (the button and dialog of which teams), then the teams
  as compositions (each unfolding to its players, `StandingRow`) or the most common cores of a size (2 to 5), both
  narrowed by the finder and the core.
- **URL:** `?w=` (`recent-56`, `reg-M-C`, `since-<id>`, `events-<id>.<id>`, `dates-<from>~<to>`), `?cat=`
  (`online`, `both`), `?who=` (`day2`, `topcut`), `?core=a,b,-c` (`-` blacked out), `?f=`/`?fm=`, `?view=cores`,
  `?size=`.

## Next

- Check it with online events once the online generator has run (`--online-max=20`).
- The team builder's gauge, the phase after this one.
- Maybe: a tour, as the speed pages have; the window's choice remembered.
