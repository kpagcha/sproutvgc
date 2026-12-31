# A new Pokémon's usage, from the tournaments

Written and built 2026-12-31; not looked at in a browser yet. How it works now: `docs/features/meta-pokemon.md`. Below,
the plan as it was. Settled while building:

- The minimum is 50 sets, with none on different players: every new Pokémon with as many has at least 46 behind them.
- Builds go behind the minimum too.
- Official and unofficial tournaments count together, before and after the first official one.
- Only Pokémon new to the regulation, for as long as the dataset shown doesn't have them.
- Speeds aren't estimated at full points: on the ladder, sets with a neutral nature other than Adamant or Modest mostly
  put none in Speed. Each nature goes by the points the ladder's sets of it have. Under the minimum, no Speed panel.
- `gen-data` counts the official events' sets too (`tournaments/sets/`), so no standings are loaded.
- Links to a new Pokémon's page say nothing of it.

Builds on `notes/archived/2026/11/regulation-gap.md` (the first weeks of a
regulation) and `notes/archived/2026/12/tournament-pokemon.md`.

## Goal

A Pokémon new to a regulation (Regieleki, new in M-D) gets on its meta page the same panels as one with usage data
(Sneasler), or as many as can be done, from the regulation's tournaments until it has usage data.

## Decided

- Tournament data stands in for the usage data, and a clear note on the page says so.
- It takes a minimum of tournament usage. A niche Pokémon played a couple of times, or a regulation too new to have had
  tournaments, would give misleading "meta" data.
- Under the minimum, a message says the data is missing.
- Perhaps, under it, an action to show the data anyway, which can be undone. Its consequences have to be thought
  through first (below).

## Where it stands

With no entry in the dataset shown (`noData` in `MetaPokemonView`), the page has its stats, usage chart (from the
tournaments), abilities and moves with no shares, builds, tournaments and type matchups. It has no items, Speed, natures,
spreads or teammates. Its builds show however few sets they're from: there's no minimum today.

M-D's data on 2026-12-31: 236 unofficial tournaments, 8,211 teams, no official one. Of its 32 new Pokémon, 28 have been
brought:

| Sets       | Pokémon                                                                  |
| ---------- | ------------------------------------------------------------------------ |
| 1,000+     | Heatran (1,958), Regidrago (1,470), Regieleki (1,099)                    |
| 100 to 999 | 11, from Tatsugiri Curly Mega (443) to Registeel (100)                   |
| 50 to 99   | Cobalion (86), Latios Mega (72), Regirock (66), Tatsugiri (56)           |
| 10 to 49   | 8, from Regigigas (49) to Cryogonal (10)                                 |
| Under 10   | Grumpig (8), Kecleon (6)                                                 |
| None       | Greninja (Battle Bond), Seviper, Tatsugiri Droopy Mega and Stretchy Mega |

## What each panel can have

| Panel                   | From the tournaments                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------- |
| Heading                 | Share of teams. Its rank only among the tournaments' Pokémon, never the ladder's      |
| Usage, Tournaments      | There already                                                                         |
| Abilities, Moves, Items | Yes, with shares: `loadOnlineSets` has the counts                                     |
| Builds                  | There already                                                                         |
| Natures                 | Yes, but `online/sets/<reg>.json` doesn't count them: `gen-data` has to add them      |
| Teammates               | Yes, the same                                                                         |
| Speed                   | Estimated: team lists give natures but no stat points (`estimate` in `metaSpeeds.ts`) |
| Common spreads          | No: no stat points. Left out, its natures kept                                        |
| Stats, Type matchups    | Need none                                                                             |

- `addUp` (`src/data/tournaments.ts`) already turns official events' teams into the page's own shape (`PokemonMeta`),
  so the panels could take the tournaments' entry as they take a snapshot's. The online ones need an equivalent from
  the counts, never by loading every event.
- A Mega's ability in team lists is its base forme's: leave out those it can't have, as `newcomers.ts` does.
- A base forme's items count its Megas' teams too (`itemShares`): keep to that with tournament counts.
- The Speed panel sets it against the ladder's meta: its own side is then the tournaments' and the other the ladder's.
  The panel has to say so.

## The note

Under the heading, in view with no hover, on phones too. Something like "From 236 unofficial tournaments of Regulation
M-D: 1,099 sets. No usage data yet." Each panel that's estimated (Speed) says so itself.

## The minimum

To decide. Proposed: 50 sets, counted on the Pokémon's own sets rather than its share of teams, as what matters is how
much its lists rest on.

- A share of 50% is give or take about 14 points on 50 sets, 10 on 100 and 31 on 10, were every set independent.
- They aren't: one player brings the same set to event after event. So also consider a minimum of different players, or
  of events; check how the counts change with each player counted once.
- On today's data 50 lets 18 of the 32 in, and 100 lets 14.
- `newcomers.ts` asks for 10 sets (`MIN_SETS`), but only to say that something is played, with no shares. It's too low
  for this.

Under it, two cases, worded apart: too few sets ("Only 8 sets at tournaments so far"), and none at all (no action to
offer then).

## Showing it anyway

Proposed, to settle before building:

- The note turns into a warning that stays for as long as the data shows, with the number of sets and the action to
  hide it again.
- Counts beside or instead of percentages: "3 of 8 sets", not "38%".
- For that Pokémon and that visit only: not a setting, not remembered.
- Not in the URL: a shared link would show thin data to someone who never chose to see it.
- It changes that page alone. The rankings, tiers, damage solver, threats and Speed comparisons never take from it.
- Decide whether the builds, shown today with no minimum, go behind it too. The page would contradict itself if they
  didn't: "not enough data" over a list of builds with shares.

## Open questions

- Which events count: the unofficial ones until the first official, then official alone or both? Both is what builds do
  for a Pokémon with no data (`eventsPicked`). Official alone could drop a Pokémon back under the minimum.
- Only Pokémon new to the regulation, or any with no entry in the dataset shown (a rare one)? The request is for the new
  ones.
- When the regulation's first month comes in, usage data takes over. What of a new Pokémon that's still missing from it,
  or barely in it?
- Whether links to a new Pokémon's meta page (rankings, teammates) say anything of it.

## Timing

M-D's first month of usage data (December) is due in early January 2027, and most of its new Pokémon will have usage data
then. Unless it's built in days, what it's really for is Regulation M-E, from 2027-03-03. Until then it can be tried
with `just dev-mock gap`.
