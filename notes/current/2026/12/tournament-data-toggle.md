# Tournament data in the data dialog, and spreads for new Pokémon

Written 2026-12-31. Steps 1 and 2 of its Order, the data and the pickers, are built (Handoff, below). Follows
[A new Pokémon's usage, from the tournaments](../../../archived/2026/12/new-pokemon-usage.md), built the same day.

## Handoff

Step 1, the data, built 2026-12-31 on the branch `worktree-past-spreads`. Not looked at in a browser.

- `scripts/pastSpreads.ts` writes `src/data/generated/past.json`: ten months, 2021 to 2025, one for each set of rules
  (`past` in `sources.json`), at the 1500 cutoff. It has every new Pokémon that isn't a Mega but Kecleon. A forme the old
  stats count with its species has the species' (Tatsugiri's; Greninja's for Battle Bond).
- `src/lib/spreadEstimate.ts` is the estimate; `withSpreads` (`tournamentMeta.ts`) puts it on a tournament entry, with
  `spreadsFrom` by nature, as one Pokémon can have a past at one nature and not at another. A third source, `base`: a new
  Mega's, from the Pokémon it changes from. None in M-D uses it, their bases being new too.
- The Speed panel is on it, and the other new Pokémon in its chart. The page doesn't show the spreads yet, though the
  entry can have them: its Common spreads panel would need its source named.

Step 2, the pickers, built 2027-01-02, not looked at in a browser. How they work:
`docs/features/tools-team-builder.md`. Settled with the owner: three spreads, and the source said in a quiet callout
("No usage data yet. These stat points are a guess from similar Pokémon."). Left for step 3: the solver, the average build (`pooled`), the
threats, the Meta tab (new Pokémon there are still at max/max, `usualPoints`) and the bulk and power tiers' yours.

The three spreads are different ideas, each shown by its most common real spread. Close to one of three: 71% from the
Pokémon's own past, against 67% for its three most common ones, and 75% by role. Other ways of picking them went from 66%
to 78%, so these differences are mostly noise.

Checked again on M-C's November data, on 59 Pokémon with a past. The measure was written anew, so these don't compare
exactly with the tables below. Max/max is 32 points in the two likeliest stats for each nature, Speed over HP from base
Speed 60 up (the best of five cut-offs tried, on these same Pokémon).

|                                   | By nature only | Max/max | By role | Own past |
| --------------------------------- | -------------- | ------- | ------- | -------- |
| Speed off by                      | 5.9            | 5.6     | 2.7     | 2.1      |
| Most common Speed right           | 46%            | 66%     | 78%     | 76%      |
| Close to the first suggestion     | 49%            | 52%     | 53%     | 57%      |
| Close to one of three suggestions |                |         | 75%     | 71%      |

For the 31 Megas, max/max has Speed off by 7.8 against 5.1 by role, but the most common Speed right 62% against 43%.

The role weights were tuned on half of the 90 Pokémon; on the other half, 48% close against 42% by nature only. Megas are
still the weakest: Speed off by 5.5 from their base's data or by role, against 5.8 by nature only.

## Goal

1. The data dialog switches between usage data and tournament data, on every page that has the dialog.
2. A Pokémon with no usage data (new to the regulation) gets spreads all the same: from its own past, else from similar
   Pokémon. The tools and the pickers use them.

## Decided

- **Where a Pokémon's spreads come from**, the first it has:
  1. Its own usage data.
  2. Its own spreads from past games (Sword and Shield, Scarlet and Violet), at the natures it runs at tournaments.
  3. Whole spreads borrowed from Pokémon with a similar role, at those natures. An estimate.
- **A spread is a nature and its points together**, as someone ran it. Tournament natures are never paired with a
  Pokémon's usage data, and points are never averaged stat by stat.
- **Said where it shows**: spreads that aren't the Pokémon's own from this game name their source, and an estimate is
  marked ("~", or "Estimated spreads"), bulk, power and damage included.
- **Pickers**: builds, natures and spreads use tournament data when there's no usage data, else the past or the
  estimate.
- **Moves and abilities are never estimated.** They're suggested from tournaments with 50 sets or more, else left to the
  player.
- **The 50-set minimum holds in the pickers too**, builds included: a build has moves and abilities in it.
- **The tiers show a new Pokémon at these spreads** while usage data is on too, marked as not its own, in place of the
  hollow marks they have now.
- **The button shows a state of its own** with tournament data on: the blue accent and a trophy. The warning color stays
  for old data.
- Usage data stays the default. Tournament data covers a whole regulation, with no months, official and unofficial
  tournaments added up.
- The 50-set minimum of a new Pokémon's meta page applies to every Pokémon's while tournament data is on. The rankings
  list everyone.

## What the tests say

On M-C's November data (1760), the 90 Pokémon on 0.5% of teams or more, each one's points guessed without its own data
and compared with what it runs, weighted by usage. The role weights were tuned on half the Pokémon and scored on the
other half. Past data: a few months of 2022 to 2025.

Means per stat, points off by (of 32), on the 57 with a past:

|                         | By nature only | By role | Own past |
| ----------------------- | -------------- | ------- | -------- |
| Speed                   | 5.9            | 2.9     | 2.0      |
| HP                      | 6.3            | 3.8     | 2.8      |
| Defense                 | 4.6            | 3.3     | 2.1      |
| Most common Speed right | 80%            | 79%     | 92%      |

Whole spreads, one suggested: how much of what it really runs at that nature is within 8 points moved.

|                          | Pokémon | Close to the suggestion |
| ------------------------ | ------- | ----------------------- |
| By nature only           | 90      | 36%                     |
| By role                  | 90      | 41%                     |
| By role, those with past | 57      | 45%                     |
| Own past                 | 57      | 51%                     |

Megas, their base forme's spreads against the estimate by role:

|                         | Megas | Close to the suggestion | HP off by |
| ----------------------- | ----- | ----------------------- | --------- |
| Base's past             | 26    | 28%                     | 9.3       |
| By role, same Megas     | 26    | 35%                     | 10.7      |
| Base's usage data       | 21    | 46%                     | 9.3       |
| By role, about the same | 24    | 32%                     | 10.9      |

What to take from it:

- Own past is clearly the best. By role is a modest gain over nature alone, for whole spreads above all.
- **A suggested spread is a starting point**: about half of the real ones are close to it at best. The averages are better
  than any one spread.
- **A new Mega**: its base's usage data when there is some, else by role. Not its base's past, which did worse than by
  role. Megas are the weakest case: about 10 HP points off either way.
- The tests used the six spreads the app keeps of each Pokémon (27 to 59% of the sets of the most used). Smogon's raw
  files have them all, so gen-data could do better.
- 90 Pokémon is a small test: don't tune the weights much further.

Role weights to start from, the distance between two Pokémon in base Speed (most), items and moves (most), bulk, and
usage. Offense and natures added little.

Superseded for coverage by the Handoff. Of the new Pokémon on M-D's tournament teams, 81% have a past in those months (Heatran, Regidrago, Regieleki, Dondozo).
Without: the new Megas, Zangoose, Virizion, Flygon, Kecleon, some Tatsugiri formes. New Pokémon are 15% of those teams'
slots, so about 3% need the estimate.

## Design

### Data

- [x] `gen-data`: past spreads for the regulation's new Pokémon alone, from Smogon's stats of past VGC formats (the same
      source and files as now, `scripts/smogon.ts`). The months pinned in `scripts/sources.json`; read once per
      regulation. Per nature, its spreads and shares, those of under 200 uses in all left out.
- [x] EVs to stat points: `floor((EV + 4) / 8)`, 32 at most. Check each spread comes to 66 points at most.
- [x] The role estimate, once, in one module, for the app and any check to share. Whole spreads of the most similar
      Pokémon, by nature. It replaces `estimatedSpeeds` (`tournamentMeta.ts`), and `estimate` in `metaSpeeds.ts`.
- [x] Each entry says where its spreads are from (`spreadsFrom`: its own, `past`, `similar`), so any page can label them.
- [ ] `loadTournamentMeta` with spreads added is the tournament dataset; a snapshot of kind `tournament` per regulation,
      never the default.

**Mind**: many places read "it's in the data" as "it has usage data" (`noData` and `newWithout`, `useNewShares`,
`mostUsed`, `newcomers.ts`, the rankings, the meta's averages). In usage data, a new Pokémon's filled-in entry stays
apart from the data, asked for by name, rather than put in it.

### The dialog

- [ ] `MetaCard`: Usage data or Tournaments, over the regulations; no months with tournaments, and a line on where the
      spreads are from. Families ("All") have no tournament data.
- [ ] `MetaDialog`'s button: the accent and a trophy for tournaments, the warning color kept for old data. An old regulation's tournaments: both have to read.
- [ ] `?meta=` and the pick remembered, as any dataset. In October this left the speed comparison without its spreads and
      put the parameter on every page: check every page with it on, and that links from tournaments stay as they are.

### Pages

- [ ] Rankings and meta pages: brought, trends and monthly changes hidden. A meta page's minimum, "Show the data anyway"
      and note, for every Pokémon.
- [ ] Speed tiers, comparison and quiz; bulk and power tiers (new Pokémon at their
      filled-in spreads, marked, with usage data on too); calculator, its solver, threats and Meta tab; team builder.
      The calculator's average build (`pooled`) worked out from the spreads.
- [ ] `useGapItems` and `useNewShares` patch usage data for a new regulation. With tournament data on they have nothing
      to do.

### Pickers

For a Pokémon with no usage data, whichever data is picked (`TeamPicker`, `PointsPicker`, `SpreadPresets`, the speed
pages' `SpeedPickDrawer`; the calculator's and team builder's `spreads`):

| Step      | From                                                                                 |
| --------- | ------------------------------------------------------------------------------------ |
| Builds    | Tournaments, from 50 sets (`commonSets`; today with any number). Points as below     |
| Nature    | Tournaments from 50 sets; else its past; else none suggested                         |
| Spreads   | Its past; else similar Pokémon                                                       |
| Item      | Tournaments from 50 sets; else none suggested                                        |
| Moves     | Tournaments from 50 sets; else its whole movepool, none suggested                    |
| Abilities | Tournaments from 50 sets; else its abilities, none suggested. Its only one filled in |

- `memberOf` (`commonSet.ts`) already takes a build's points from the spreads at its nature, so a new Pokémon's builds
  get points once it has spreads. Today they load with none.
- `commonMember` picks a Pokémon's first ability when nothing says which: not here.
- An estimated spread in the list is marked. Loading a build whose points are estimated says so too.

## Open questions

- A Pokémon with no tournament sets and no past (Seviper): spreads by base stats alone, with no natures to go by? Not
  tested. None until it is.
- The words: "Tournaments" or "Tournament data", "Estimated spreads". Settled: "before Champions", not "past games" nor
  "earlier regulations" (the Speed panel's line has it).

## Order

1. Data: past spreads, the role estimate, the Speed panel on it.
2. Pickers: useful on their own, so they can ship first.
3. The dialog, with the rankings and meta pages, then the tools. Shipped together, as the pick follows from page to page.

Whoever builds it does step 3 a page at a time, each checked with tournament data on for M-D, for a past regulation, and
for a Pokémon of each source.

## Timing

M-D's first month of usage data is due in a few days, and most of its new Pokémon will have data of their own then. The
spreads for new Pokémon are for Regulation M-E, from 2027-03-03, and for whichever are too rare on the ladder. The
dialog's switch is useful from the day it ships.
