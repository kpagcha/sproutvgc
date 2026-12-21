# Usage data sources

Reference for the meta data (see [competitive](competitive.md), "Data sources"): Smogon's Showdown stats (most of
this file, checked 2026-10-05 against September 2026's files) and the game's own Battle Data (at the end).

## What it is

Monthly stats from **rated battles on Pokémon Showdown**, the simulator. Not data from the Pokémon Champions game: no
battle played on the Switch goes through Showdown. Players there play Showdown's copy of the format
(`gen9championsvgc2026regmc`), so label anything derived from it as such: "Showdown ladder, Reg M-C, Sep 2026, 1760+".

- Code: [smogon/usage-stats](https://github.com/smogon/usage-stats) (MIT). Its README doesn't document the output.
- Described in forum threads by Antar (the original author), the only documentation there is:
  - [Usage Statistics Discussion Thread, mk.3](https://www.smogon.com/forums/threads/official-smogon-university-usage-statistics-discussion-thread-mk-3.3591776/):
    folder layout, cutoffs, Usage/Raw/Real, FAQ ("all data comes from Showdown's rated battles").
  - [Weighted Stats FAQ](https://www.smogon.com/forums/threads/weighted-stats-faq.3478570/): the weighting.
  - [Viability Ceiling](https://www.smogon.com/forums/threads/viability-ceiling-a-measure-of-how-far-a-pokemon-can-take-you.3546373/).
  - [Gen 9 discussion thread](https://www.smogon.com/forums/threads/gen-9-smogon-university-usage-statistics-discussion-thread.3711767/).
- [@pkmn/stats](https://npmjs.com/package/@pkmn/stats) reimplements the processing; not needed to read the output.
- **Licence of the published files: none stated.** Check before shipping anything derived from them (Smogon forums, or
  ask). See [dex-data](dex-data.md) for the no-NC rule.

## Publishing

- `https://www.smogon.com/stats/<YYYY-MM>/`, one folder per month, published on the 1st of the next month
  (September 2026's on 1 Oct, 14:40 UTC). Old months stay up, so a month's files are fixed once out: pin by month.
- Champions VGC formats so far (from the 1760 files):

  | Month   | Formats                    |
  | ------- | -------------------------- |
  | 2026-05 | `regma`, `regmabo3`        |
  | 2026-06 | `regma`, `regmb` (+ `bo3`) |
  | 2026-07 | `regmb` (+ `bo3`)          |
  | 2026-08 | `regmb` (+ `bo3`)          |
  | 2026-09 | `regmb`, `regmc` (+ `bo3`) |

  A regulation overlaps two months when it changes mid-month; September is M-C's first (partial) month. Also there:
  `gen9championsbssreg*` (Battle Stadium Singles), `gen9championsou`, `gen9championsuu`.

- File names: `<format>-<cutoff>.<ext>`, e.g. `gen9championsvgc2026regmc-1760.json`. `bo3` variants are best-of-3
  battles, a separate (smaller) ladder.
- Served gzipped, with no CORS headers: fetch at build time (a `gen-data`-style script), not from the app.

## Cutoffs and weighting

Each team is weighted by the probability that its player's true rating is above the cutoff, from their Glicko rating
and deviation: `P = (1 + erf((rating - cutoff) / (sqrt(2) * deviation))) / 2`. So a cutoff isn't a hard filter: a
new player (1500 ± 350) still counts a little.

| Cutoff | Meaning                                            |
| ------ | -------------------------------------------------- |
| `0`    | Unweighted: every team counts the same.            |
| `1500` | The average player (everyone starts at 1500).      |
| `1630` | Good players; the usual cutoff for non-OU formats. |
| `1760` | Top players; the stricter one.                     |

Battles shorter than 6 turns are left out. Above 1500, players with a deviation over 100 are excluded. At 1760 the
average weight per team is tiny (0.004 for Reg M-C) but the battle count is the same (1,631,943): the cutoff
reweights the same battles.

## The files

| Path                    | Format | Content                                                                                   |
| ----------------------- | ------ | ----------------------------------------------------------------------------------------- |
| `<format>-<cutoff>.txt` | Table  | Usage per Pokémon: rank, Usage %, Raw, Raw %, Real, Real %.                               |
| `moveset/<…>.txt`       | Text   | Per Pokémon: abilities, items, spreads, moves, teammates, checks (%).                     |
| `chaos/<…>.json`        | JSON   | The data behind `moveset/`, complete and as weights. **Build from it.**                   |
| `leads/<…>.txt`         | Table  | Lead usage (Usage %, Raw). VGC files exist.                                               |
| `metagame/<…>.txt`      | Text   | Team styles (rain, sun, trick room, "stall"…): singles heuristics, little meaning in VGC. |
| `monotype/`             | —      | The Monotype format by type. Nothing for Champions.                                       |

### Usage columns

- **Usage %**: weighted by the cutoff. The number to show.
- **Raw**: plain count of teams with the Pokémon.
- **Real**: only counting Pokémon that actually appeared in battle. In VGC (bring 6, pick 4) that's "brought".
- **Raw and Real are unweighted**: the same counts at every cutoff (Rillaboom: 1,261,126 teams, 641,413 appearances,
  at 0 and at 1760). Only Usage % follows the cutoff. So our `brought` (Real / Raw: the share of its games a Pokémon
  appears in, 51% for Rillaboom) covers every player, and is labeled so (`unweighted`).
- "Real" counts appearing, not bringing: one brought but never sent in doesn't count. Megas look low (Salamence-Mega
  38%), maybe as one that never Mega Evolves appears as its base forme. Unchecked.

Reg M-C, 1760: Rillaboom 46.6% (Raw 38.6%, Real 42.7%), Sneasler 37.1%, Incineroar 31.7%.

### `chaos` JSON

```jsonc
{
  "info": {
    "metagame": "gen9championsvgc2026regmc",
    "cutoff": 1760,
    "cutoff deviation": 0,
    "team type": null,
    "number of battles": 1631943
  },
  "data": {
    "Rillaboom": {
      "usage": 0.4659939,               // = Usage % in the .txt
      "Raw count": 1410840,             // differs from the .txt's Raw (1261126); unclear why
      "Viability Ceiling": [58135, 84, 74, 62],
      "Abilities": { "grassysurge": 5995.33, "overgrow": 14.53 },
      "Items": { "miracleseed": …, … },
      "Moves": { "fakeout": 5928.63, "woodhammer": 5122.26, … },
      "Spreads": { "Adamant:32/32/0/0/2/0": 265.09, … },
      "Teammates": { "Incineroar": 2463.56, … },
      "Checks and Counters": { "Sneasler": { "n": 34.1, "p": 0.45, "d": 0.085 }, … },
      "Tera Types": { "nothing": 6009.85 },   // always "nothing" in Champions
      "Happiness": { "255": 6009.85 }
    }
    // 277 Pokémon in Reg M-C 1760
  }
}
```

- **Values are weights, not percentages.** A Pokémon's total weight is the sum of its `Abilities` (one per set):
  6009.85 for Rillaboom. Divide by it for the moveset file's %: Grassy Surge 5995.33 / 6009.85 = 99.76%,
  Incineroar as a teammate 2463.56 / 6009.85 = 40.99%. `Moves` add up to 4× the total (four moves per set).
- **Keys**: moves, items and abilities by Showdown ID (match our IDs). Pokémon and teammates by Showdown's display
  name (`Golisopod-Mega`, `Raichu-Mega-Y`, `Indeedee-F`): `toID` them to match ours.
- **Spreads**: `Nature:HP/Atk/Def/SpA/SpD/Spe`, in Champions' stat points (max 32 per stat), not EVs. Very long tail
  (17,460 for Rillaboom; the moveset file shows the top 6 and "Other" at 84%): keep the top few.
- **Complete lists**: the moveset file cuts each section and adds "Other"; chaos has everything (65 moves and 65
  items for Rillaboom, 340 teammates). Trim when generating.
- **Viability Ceiling**: `[players using it, top GXE, 99th percentile GXE, 95th percentile GXE]` among those
  players (GXE: a player's estimated chance to beat a random player on the ladder).
- **Checks and Counters**: `n` matchups observed, `p` the chance the checked Pokémon got KOed or forced out, `d` its
  standard deviation. Sparse at high cutoffs (4 entries for Rillaboom at 1760): singles-minded, little use in VGC.
- Sizes (Reg M-C, before gzip): 3.5 MB (`0`), 7.3 MB (`1500`), 6.3 MB (`1630`), 5.9 MB (`1760`). Fine at build time;
  the app should load a trimmed, generated file per format and month, on demand like the learnsets.

## For us

- One cutoff to start: 1760 (or 1630 for more data), the regulation's format, the latest month, `bo3` aside.
- What the Meta panel needs is all in chaos: usage, moves, items, abilities, teammates, top spreads. Leads from
  `leads/` if wanted.
- Label every number with source, format, month and cutoff (see [competitive](competitive.md)).

## In-game Battle Data

Pokémon Champions shows its own ranked usage in a Battle Data menu, per season, Singles and Doubles: each Pokémon's
**rank** (no usage %), and per Pokémon its top 10 moves, items and abilities with %, natures, stat point spreads and
teammates. Real battles in the game, unlike Showdown's. There is **no official API or download**: every source below
reads it off the game's screens. Seasons, not regulations: M6 (from 11 Sep 2026) is Reg M-C.

### Who collects it (checked 2026-10-05)

Only two collectors say how, and both read the screens themselves:

- **[MunchStats](https://munchstats.com/about)**: "an automated system runs the game and reads the in-game Battle Data
  screens directly, one Pokémon at a time", every night, each page dated. The clearest statement of any of them. Its
  Showdown formats come from Smogon's monthly stats; it also has RK9 tournament data and VGCPastes teams.
- **[championsbattledata.com](https://championsbattledata.com/)** (repo
  [Gheist23/pokemonbattledata](https://github.com/Gheist23/pokemonbattledata)): "rebuilt daily from ladder
  snapshots". **How it captures them isn't stated anywhere** (README, API guide, site). Likely its own screen reading:
  its paid desktop app (Companion Pro) reads the game "as a video feed" during play, and the repo gets ~30-minute
  "Update battle data <date>" commits through the day, as a capture going through the Pokémon would. Inference, not
  stated.

Others show the same kind of data without saying where it comes from: [Pokémon Zone](https://www.pokemon-zone.com/champions/ranked-seasons/doubles/)
(blocks fetching), [GameWith](https://gamewith.ai/pokemon-champions/en/usage-ranking) (ranks only, dated),
[Pikalytics](https://www.pikalytics.com/champions) (per-season "Ranked Battle Data", M-B S3 so far, none for M-C),
[Champions Lab](https://championslab.xyz/meta) (ladder plus 560 community tournaments, source of the ladder part not
stated). Japanese sites (e.g. pokelog_jp on note.com) post season summaries.

Everything else on GitHub consumes one of these: `jcreek/PokemonChampionsUsageBrowser` and `hamtaro626/pokefilter`
(weekly snapshots) read championsbattledata; `eurekaffeine/pokemon-champions-scraper` scrapes Pikalytics and
MunchStats; Mernhil's team builder (below) reads Gheist23's repo.

### championsbattledata / Gheist23

- **Files**: `pokemon_champions_assets/battle_data/<season>/<DD_MM_YYYY>/<Doubles|Singles>/<Pokemon>.csv`, one row per
  ranked entry:
  ```
  pokemon,column_position,category,rank,name,percentage,stat_up,stat_down,hp_points,attack_points,defense_points,sp_atk_points,sp_def_points,speed_points
  Garchomp,7,move,1,Protect,81.2%,,,,,,,,
  Garchomp,7,held_item,1,Garchompite Z,50.6%,,,,,,,,
  ```
  `data/meta/index.json` lists the seasons and their dates (M6: daily since 11 Sep; M1–M5 one snapshot each), and
  `data/meta/<season>/<date>/<format>.json` the daily usage snapshots.
- **API** (Cloudflare Pages, CORS on), by Showdown ID: `/api/pokemon/garchomp?format=Doubles`,
  `/api/battle/Doubles/garchomp?season=M6&days=7`, `/api/metadata/garchomp`. Finished seasons' CSVs are archived but
  stay in the JSON API.
- **Terms** ([API Usage Rules](https://championsbattledata.com/api-rules/)): personal, community and commercial use
  allowed; **attribution required** ("Battle data provided by Pokémon Champions Battle Data", with a link); no
  reselling or redistributing it as a data service, dump or bulk download, no presenting it as your own source;
  caching allowed but **not as a permanent mirror or archive**. Unofficial, "as is". The repo's `LICENSING.md` is
  about Companion Pro's licence keys, not the data.
- For us: derived numbers on our pages, credited, look fine. Committing every daily snapshot to keep a history is
  close to the "archive" they forbid: keep the latest snapshot per regulation.

### Mernhil/pokemon-team-builder PR #24 (merged 2026-10-04)

[The PR](https://github.com/Mernhil/pokemon-team-builder/pull/24) reads Gheist23's `data/meta/index.json` from
raw.githubusercontent.com at build time (`npm run meta`). Worth copying:

- A season is filed under the regulation live on its dates, once it has 3 days of snapshots, and only if at least 98%
  of its Pokémon are legal in that regulation (M6: 261/261 in Reg M-C, 235 in M-B): a check, not a hand-kept map.
- Entries carry `usageRank` instead of `usagePct`, since the game gives no %.
- In-game data ranks above Smogon; Smogon covers ended regulations and is the fallback.
- It says the mirror "states no licence for the data": wrong, see the terms above.

### Pikalytics' M-C numbers differ from Smogon's (checked 2026-10-05)

Pikalytics' Reg M-C page (`/pokedex/gen9championsvgc2026regmc`) has Rillaboom at 35.2%; Smogon's September file has
46.6% at 1760, 46.0% at 1630, 43.0% at 1500 and 38.6% unweighted (0). Its top 10 matches none of the cutoffs either.
It isn't Smogon's monthly file: its AI endpoint (`/ai/pokedex/gen9championsvgc2026regmc/Rillaboom`) gives a **win rate
and a record** (51.5%, 20,726–19,513: about 40k games), which Smogon doesn't publish, and its cores count **~11k teams**
("Rillaboom, Sneasler: 2,607 teams, 23.8%") against Smogon's 3.26M. So its own, much smaller sample of Showdown
battles ("thousands of high-level ranked battles"), over a period it doesn't give ("Data Date: 2026-05", impossible for
M-C, which started 9 Sep), counted its own way (teams deduplicated, maybe). It also merges Megas into their base in
its headline list ("Salamence", "Golisopod") while its cores keep "Salamence-Mega". Neither number is wrong; they
measure different things, which is why every number we show names its source.

### Comparison

|               | In-game (MunchStats, championsbattledata)                             | Smogon                                |
| ------------- | --------------------------------------------------------------------- | ------------------------------------- |
| Battles       | Real Champions ranked                                                 | Showdown's simulator ladder           |
| Freshness     | Daily                                                                 | Monthly                               |
| Pokémon usage | Rank only                                                             | % (weighted, raw, real)               |
| Sets          | Top 10 per section, with %                                            | Complete, weighted, per rating cutoff |
| Method        | Screen reading; documented only by MunchStats                         | Documented, MIT code                  |
| Terms         | championsbattledata: attribution, no archive; MunchStats: not checked | None stated                           |

### Reported by a second research pass (2026-10-05, not verified here)

Another research session (GitHub and project pages; Reddit couldn't be searched) found:

- **championsbattledata is the most used source of real ladder data.** Besides Mernhil's PR:
  [brothabear77/poke-web](https://github.com/brothabear77/poke-web/pull/31) refreshes from it with a GitHub Actions bot
  (PRs "Automated refresh of competitive usage data from championsbattledata.com", last merged 6 Sep); ChoiceBuds and
  [RehanA242/Pok-mon-Champions-Counter-Picker](https://github.com/RehanA242/Pok-mon-Champions-Counter-Picker) call its
  `/api/*` live. Lag of about 2 days.
- **Pikalytics' ranked feed has win rates and sample sizes**: its list API (~208 ranked Pokémon, Doubles) plus an "AI
  markdown" API per Pokémon, which [wngi2da](https://github.com/wngi2da/pokemon-champions-scraper) /
  [eurekaffeine](https://eurekaffeine.github.io/pokemon-champions-scraper/)'s scraper reads. Labeled "Regulation Set
  M-B S3 Ranked Battle Data", published **monthly** (the scraper polls daily for the rollover): check its `data_date`
  before taking it for M-C. The only real-play numbers beyond rank order found anywhere. Where Pikalytics gets them
  isn't stated; its terms not checked.
- **Tournaments**: Pokémon Zone uses Limitless online tournaments (217 events, ~32k battles) and
  [pokedata.ovh](https://pokedata.ovh/) for official VGC events, no public API. Limitless, RK9 and pokedata.ovh have
  full team sheets and results, per event. Pikalytics' tournament views and
  [MetaLensVGC](https://github.com/vincentwesley/MetaLensVGC) are in this group.

| Source                       | Data                                         | Cadence            | Play             |
| ---------------------------- | -------------------------------------------- | ------------------ | ---------------- |
| championsbattledata          | In-game Battle Data: ranks, per-Pokémon sets | Daily (~2-day lag) | Ladder           |
| Pikalytics ranked feed       | Usage, **win rate, sample size**             | Monthly            | Ladder (Doubles) |
| Limitless, pokedata.ovh, RK9 | Full team sheets, results                    | Per event          | Tournaments      |

Plan: both, each number labeled with its source. Open: MunchStats' terms and whether it offers data at all (no API
seen); Smogon's terms.

## Limitless (checked 2026-10-17)

[play.limitlesstcg.com](https://play.limitlesstcg.com/tournaments?game=VGC) hosts community online tournaments,
Champions among them (54 VGC events in one week of October 2026). Each player's team list is a page
(`/tournament/<id>/player/<player>/teamlist`, with a "Copy to Clipboard") and in the API, no key needed:
`GET https://play.limitlesstcg.com/api/tournaments/<id>/standings` gives each player's name, country, placing,
record, drop and `decklist`, six Pokémon each:

```
{ id: "garchomp", name, item, ability, attacks: [4 moves], nature, tera: null }
```

- **Nature: yes**, on every Pokémon (786 of 786 in Friday Fight Night 77, 131 players, Reg M-C). **Stat points:
  no**, in the API or the page. Tera always null (Champions has none).
- So whole sets (nature, item, ability, moves together) with results, but no spread.
- IDs look like Showdown's (`indeedee-f`); names have symbols ("Indeedee ♀").
- Docs: [docs.limitlesstcg.com/developer](https://docs.limitlesstcg.com/developer/tournaments) (the decklist format
  "differs by game", not documented for VGC). **Terms not checked**, nor whether every event collects lists.

Other sites compose their builds from several sources: champdex's Pokémon pages take moves, items and ability from
Pikalytics and the spread from VGCPastes (Pokepastes, which have points), so their "build" isn't one players run.

### Terms (checked 2026-10-19)

- **RK9** ([terms](https://rk9.gg/terms), updated 23 Oct 2025): **no.** §5.3(3) forbids "use of any automated system
  or software to extract data from the Services ("screen scraping"), for commercial or non-commercial purposes";
  §3.1 grants access only for browsing and events. Its team lists (official events, "Stat Alignment" = nature, no
  points, all public: 1,092 at Indianapolis M-A) are off limits for the generator.
- **Limitless' platform** ([tos](https://play.limitlesstcg.com/tos), Schulz & Hombach GbR, Germany): no clause
  against automated access or reuse; posted content is licensed to Limitless and "other users of the Service, who may
  also use Your Content subject to these Terms". The API is public, no key needed (rate limits in the response
  headers); keys, for a higher limit, are given to "public-facing projects that have a legitimate use-case". No
  attribution requirement stated. Fine to use; asking for a key is the courteous route.
- **[Limitless VGC](https://limitlessvgc.com/)** (same people): covers the **official events** (Regionals: Nice
  17 Oct 2026, 862 players, Reg M-C; Louisville, Frankfurt, Recife), with team pages (`/teams/<id>`) showing item,
  ability, **nature** and moves, no points. Only part of each event (~125 team links for Nice's 862: the top
  placings, it seems). No API seen, no terms of its own seen (its footer's Site Notice is limitlesstcg.com/legal);
  its data source isn't stated (RK9's published lists, presumably). Using it means scraping or asking them.

## Published tournament datasets (checked 2026-10-19)

No official or Smogon-like publisher of tournament data. The one dataset found:

- **[MetaLensVGC](https://github.com/vincentwesley/MetaLensVGC)** (site metalensvgc.pages.dev; MIT code, "the data
  belongs to its sources"; 0 stars, default branch `claude/pokemon-vgc-metagame-dashboard-9whe1a`). A weekly job
  (Mondays) commits `public/data/teams-<REG>.json`: events (tier `worlds | international | regional | online`,
  source `limitless` or `limitlessvgc`, players, cut, rounds), team rows (placing, W-L-T, six sets: species, item,
  ability, moves, nature, sp), and matches between them; `public/data/SCHEMA.md` documents it. Online events: 16+
  players, open lists, 48 h old. Official: scraped from limitlessvgc.com (RK9 skipped for its robots.txt).
- Its M-C file (2.9 MB): 185 events (179 online, 6 Regionals), 10,726 teams, every set with a nature, **none with
  points**. The Regionals' teams are partial: Baltimore 155 of 1,081, Frankfurt 163 of 1,129, Louisville 145 of
  1,013, Nice 125 of 862, Brisbane 47 of 327, Recife 31 of 222: Limitless VGC's coverage, not the field.
- Using it means depending on a one-person repo with no stated data licence, its data being Limitless'. Better to
  go to Limitless ourselves, the way it does; its pipeline and schema are worth reading first.

Others: [mikewVGC/vgc-standings](https://github.com/mikewVGC/vgc-standings) reads pokedata.ovh's standings JSON for
official events (no documented API; "every 7 minutes, any higher can get you temporarily IP blocked"); Pokémon Zone
and Pikalytics show tournament stats (Limitless, pokedata.ovh) with no download.

## Limitless VGC, for scraping (checked 2026-10-19)

Decided: scrape it for official events, weekly. `robots.txt` allows everything (`Disallow:` empty).

- **Events**: `/tournaments?time=modern&type=all&format=m-c&region=all` lists the regulation's (6 Regionals so far,
  Baltimore to Nice); each row carries `data-name`, `data-format`, `data-players`, `data-winner`. Types: Regional,
  International, Worlds, Special Event, Players Cup.
- **Standings**: `/tournaments/<n>` has a row per listed player (`<tr data-rank data-name data-country>`), with its
  six Pokémon (`/pokemon/<id>`, Limitless' IDs: `basculegion-f`) and a link to its team, `/teams/<id>`. Only the
  players with a team are listed: 125 of Nice's 862. No records (W-L) on the page.
- **Teams are shared**: a team page is one team list, "Team used by" every player who brought it, at any event
  (`/teams/7211`: 10th at Louisville, 5th, 7th and 44th at Nice). Nice's 125 rows link 110 teams. Each set: item,
  ability, "<Nature> Nature", four moves; no points. Count a team once per player who used it.

## Limitless VGC's standings API (checked 2026-10-19): the source now

standings.limitlessvgc.com (Limitless, its robots.txt disallowing nothing) loads undocumented JSON from
`https://mew.limitlesstcg.com/labs/data/vgc/`: `tournaments` (every event: id, season, type, city, date; no format),
`tournament?id=41&division=MA` (its RK9 id, rounds, players, `completed`), `standings?tournamentId=41&division=MA` (the
whole field: placement, wins, losses, day2, topcut, dropped, drop_round, opponents' win %, `teamlist`, the six as
Limitless IDs), `teamlist?tournamentId=41&playerId=755` (one player's whole sets: item, ability, nature, moves; the
same shape as the play API's) and `pairings?…&round=N` (every match, both teams' six). No bulk team lists: a request
per player (~1,000 a Regional). Louisville: 1,013 players, every one with a team list (even 520th place); Day 2 145,
exactly the teams limitlessvgc.com lists. limitlessvgc.com's event pages link their standings
(`standings.limitlessvgc.com/0042/standings`): its lists still say each event's regulation and type.

### Banked (2026-10-19), then taken up again the same day: the source now

Update: the user decided to gather everything after all (whole field, team lists, rounds): the generator is rewritten
around this API on `feat/tournaments` (`bf5783d`, one request a second, committed files as the record). Status and next
steps: [tournaments](../archived/2026/10/tournaments.md). The rest of this section is the first, banked try.

#### The first try

Tried as the source on branch `wip/standings-api` (commit b4f68a2: the scraper rewritten around it, a players choice
of all / Day 2 / top cut as the tournaments' subsets, records and Day 1 / Day 2 / top cut parts on the standings page).
Stopped before its first full run: **a request per player's team list** is ~1,000 per Regional, ~8,000 for the 10
events (35+ minutes at a 250 ms pace), hammering an undocumented API. Dropped for now; `feat/tournaments` keeps
limitlessvgc.com's team pages (Day 2 only: Louisville's 145 listed teams are exactly its Day 2).

What we learned:

- Fine-grained only: no bulk team lists (`teamlists`, `decklists`, `teamlist` without a player all fail).
- **No CORS headers** (and OPTIONS 404s): a browser on our site can't call it. Anything "on demand" needs a proxy.
- Its `standings` call alone is cheap and rich (one request, the whole field: records, Day 2, top cut, drops, the six
  as species): worth taking even without the team lists.
- Team lists carry the same "Held Item:" label for no item as the HTML did: treat a value that's only a label ending
  in ":" as empty. Megas still come from the item (`mega(pokemon, item)`).
- Caching: a finished event never changes (`completed` in `tournament`), so a run only needs new events; but CI's
  `node_modules/.cache` is evicted after 7 days unused, so the committed generated files should be the record of
  finished events, not the cache.

Ideas for later:

- **On demand, on first visit**, rather than everything ahead: a small proxy (e.g. a Cloudflare Worker) in front of
  the API, caching each response forever once its event is over, so a team list is fetched the first time anyone
  opens it and never again. Needs the proxy (no CORS) and a word with Limitless.
- **Mixed**: generate the whole field's standings ahead (one request per event: records, Day 2, top cut, species) and
  keep Day 2's sets from limitlessvgc.com as now; fetch a Day 1 player's sets only when their row is unfolded,
  through the proxy.
- **Ask Limitless** for a bulk endpoint or an export: they give API keys to public projects (play API's docs).
