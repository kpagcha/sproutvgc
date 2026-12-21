# Competitive area: design and plan

Written 2026-10-05, when the site's structure was
reorganized ahead of the competitive features. Agreed with the user; the reasoning is kept so later decisions stay
consistent with it.

## The idea

A Competitive area beside the dex: meta stats (usage), tournament reports, speed tiers, plus tools such as a damage
calculator and a team builder. It isn't a separate site: it links into the dex and the dex links back, and some meta
insights surface on dex pages (usage % of a Pokémon, its common moves, abilities, items).

Crossing the two is good design (Pikalytics puts usage on its Pokémon pages, Smogon's dex links its strategy and
stats). What has to stay distinct is the **kind of information**, not the pages:

- **Facts** (the dex): what exists in the regulation. Stats, learnsets, abilities. Stable per regulation, from
  Showdown's data (`gen-data`).
- **Observations** (competitive): what people do. Usage %, common sets, teammates, tournament results. They change
  over time and belong to a format, a period and a source (ladder vs. tournaments).

Pages mix both freely, but **every observation is labeled with its period and source** ("Usage: Reg M-C, ladder,
Sep 2026"), so a usage number never reads as a fact about the Pokémon.

## Structure: three areas

| Area            | Holds                                                           | URL prefix      |
| --------------- | --------------------------------------------------------------- | --------------- |
| **Dex**         | Pokémon, moves, abilities, items, conditions, types, type chart | `/dex/`         |
| **Competitive** | meta (usage) stats, tournament reports, speed tiers             | `/competitive/` |
| **Tools**       | damage calculator, team builder, type matchups, type quiz       | `/tools/`       |

- Competitive is data about the meta; Tools is what you interact with. Speed tiers sit on the line (computed from
  base stats, useful because of the spreads people run): they go in Competitive.
- The type matchups calculator and the type quiz moved from Types to Tools: they're tools, not reference.
- The dex moved under `/dex/` (decided by the user: breaking the old links is fine, no redirects kept).
- The header has top-level areas (Search, Dex, Competitive, Tools, Settings) with each area's sections as a
  sub-navigation; on phones the same, folded.

## The competitive layer in the dex

**No global "competitive mode" toggle**: it doubles every page's states and people forget it's on. Instead:

- **Entry pages** get a "Meta" panel, shown only when there's usage data for the current format: usage %, top moves,
  items, abilities, teammates, spreads, each linking to their dex pages and to the full stats in Competitive.
  Collapsible like the type matchups panel.
- **Lists** get a usage column (sortable), and usage can become an advanced filter ("usage > 5%").
- The comparative stat bars ("vs. every Pokémon") can gain "vs. the top 50 by usage": the natural crossover.
- Meta data loads on demand (like the learnsets), so the dex stays fast for those who don't care.
- A setting to hide meta panels (a pure dex) only if someone asks for it.

**2026-10-06 update: the Pokémon page stays simple.** Competitive data doesn't go onto the plain Pokémon page. It goes
into a competitive view of it: either a "Competitive view" / "competitive layer" switch on the page, or a page of its
own (undecided). That view holds natures, stat spreads, common sets, usage, and the stats' ranges (Min−/0/Max/Max+, with
`benchmark` from `src/lib/stats.ts`: tried as columns on the plain page and taken back out). This supersedes the "Meta
panel on entry pages" idea above for Pokémon, and loosens the "no toggle" rule: a toggle on that one page is fine.

## Open questions

1. **Data sources.** Ladder usage: Smogon's monthly usage stats (the "chaos" JSON), if they publish Champions VGC
   formats. Tournament reports: something like RK9 or Limitless. Check terms and licences, as for Bulbapedia (no
   NC sources, see [dex-data](dex-data.md)). Each needs a pinned pipeline like `gen-data`, keyed by format and month.
   **Findings (2026-10-05):** Smogon publishes monthly Showdown stats for the Champions formats, Reg M-C included
   (`smogon.com/stats/2026-09/gen9championsvgc2026regmc-{0,1500,1630,1760}.txt`, plus `regmcbo3`), with `chaos/`
   JSON alongside (the files, their format and the weighting: [usage-stats](usage-stats.md), which also covers the in-game data's collectors). Pikalytics combines Showdown ladder usage (its M-C default), tournament team lists (Limitless,
   RK9), and in-game "Ranked Battle Data" per season (M-B S3 archived; none shown for M-C yet). No official API
   exists for the in-game data: MunchStats reads the game's Battle Data screens with an automated client every night.
   Freshness: Smogon's files are monthly, published on the 1st of the next month (September 2026's M-C on 1 Oct,
   1,631,943 battles). Pikalytics shows no date on its M-C page; its AI endpoint says "2026-05", which looks stale.
2. **Static hosting.** GitHub Pages: everything precomputed. Team builder state in localStorage, shared through the
   URL (like the filters).
3. **Damage calc.** `@smogon/calc` (MIT) is the standard, but may lag the Champions mechanics (the same problem as
   the `@pkmn` packages). Check early: it decides whether the calc is a week or a project.
4. **Time.** The dex is per regulation; meta data is per regulation and per period. Pages need a format/period
   picker, kept in the URL.

## Meta data: one shape, an adapter per source

Decided 2026-10-05. Smogon first; championsbattledata or others may replace or join it. Sources differ in what they
have (Smogon: usage %, full sets, cutoffs; the game: ranks and top 10s, daily; Pikalytics: win rates), so:

- **Adapters at build time.** The generator gets an adapter per source that turns its data into one shape
  (`src/data/meta.ts`), written to `src/data/generated/meta/` (`index.json` listing the snapshots, `<id>.json` each
  one's data, loaded on demand). Which source is chosen there, not in the app. No runtime fetching (CORS, the sources'
  terms, a static site).
- **The shape is the union, every field optional** but a Pokémon's rank (every source has one, Smogon's derivable).
  Lists are most-used first with an optional share, as some sources only rank. A snapshot lists its
  `capabilities`; pages check those, never the source, and show what's there: a % column with `usage`, a rank column
  without; no leads section without `leads`. With no snapshots there's no meta, and nothing breaks.
- **Never blend sources into one number**: the same field means different things (Smogon's weighted % over every set,
  the game's top-10 %). Every number is labeled with its snapshot (`metaLabel`: "Showdown ladder · Sep 2026 · 1760+").
  Measures that must work across sources (top 50 by usage, a usage filter) go by rank.
- **Names fail loudly**: each adapter maps the source's names to our IDs and stops on any it can't, like gen-data.
- **Keyed by source, format and period**, so several can sit side by side later; for now the build ships one, and the
  first snapshot of the regulation is the default. A reader-facing source picker only if a second source arrives.
- Providers of the shipped snapshots are credited on the credits page (championsbattledata requires it).
- Check the shape against Gheist23's CSV before writing the second adapter.

Done (branch `feat/meta`): the shape, loader and labels (`src/data/meta.ts`), the credits panel, the Smogon
adapter (`scripts/smogon.ts`). Smogon's four cutoffs are all generated, as snapshots `smogon-<cutoff>`;
`VITE_META_SETS` (`.env`) picks the ones shown, `smogon-1760` alone by default, ladder not Bo3. With several active,
pages with meta data show a select between them (dev-facing for now, to compare cutoffs). On the dev server, a
dev-only section in Settings picks them in the browser, overriding `.env`. Brought % is included,
labeled "all players": Smogon only counts it unweighted. Next: the Meta panel.

## Plan

1. **Navigation restructure** (branch `feat/areas`): the three areas, `/dex/` prefix, Types' tools under Tools,
   the new pages as "Coming soon" placeholders. Done 2026-10-05.
2. **Speed tiers** first in Competitive: no outside data needed at first (base stats plus standard spreads), and it
   exercises the crossover (each Pokémon links to its dex page, the dex page links back to its tier).
3. Then the data pipeline for usage, the Meta panel on dex pages, and the rest.

## Tournaments: a dataset of their own, and builds (decided 2026-10-19)

Smogon has no builds (every part of a set is counted on its own), nor does the in-game Battle Data (top 10s per
part). Tournament team lists do: Limitless gives each Pokémon's item, ability, moves and nature together (no stat
points; see [usage-stats](usage-stats.md#limitless)). So:

- **Tournaments first, builds from them.** A Limitless adapter in the generator, then the tournaments page (now
  `ComingSoonView`), then builds on a Pokémon's meta page, counted from tournament teams.
- **A pickable dataset**, beside Smogon's months in `MetaCard`. Its default: every official tournament of the
  regulation so far, aggregated (not a rolling 30 days: the data is built, so a window would end at the last build).
  In the advanced options, one tournament or several. Events have a category (official first; online, from the
  Limitless API, later), so the default is per category.
- **Sources**: official events from Limitless VGC: its lists for which events, its standings site's JSON for the
  whole field's standings, team lists and rounds (a request per player's team list, made once; RK9's terms forbid
  scraping); online events from the Limitless API (no key) later. Ship each event's teams, not counts. Tournaments
  are not part of the data card (decided 2026-10-19): tournament stats on their own pages instead. Status:
  [tournaments](../archived/2026/10/tournaments.md).
- **Builds without points** are fine: the spreads stay Smogon's, which the speed pages already use.
