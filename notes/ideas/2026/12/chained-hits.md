# Damage solver: chained hits

Written 2026-12-05. An idea to build later, not started.

## The problem

The solver reads every hit on its own, from the HP in its "from" box (`HitSeen.before`, full unless set). So two hits
in a row can't be said. Example:

- Rillaboom's High Horsepower on Kingambit: **Survived**, from 100%.
- Rillaboom's Wood Hammer on Kingambit: **KO**, from 100%.

What was meant: Wood Hammer knocked it out from **whatever High Horsepower left**, a 2HKO with two different moves.
What the solver reads: Wood Hammer knocked it out from full HP, which no Kingambit build allows, so "No spread of the
opponent's gives what you entered". The only workaround is setting Wood Hammer's "from" to the HP left after High
Horsepower, which you'd only know if you saw the exact percentage.

`2 hits` already exists, but only for the same move twice.

## The idea

A hit's "from" gets a second choice: **after the hit above**, chaining it to the hit before it on the same Pokémon. It's
the default when a hit is added on a Pokémon that already has one above it; a number can still be typed as now.

Worked out per build, over the two hits' damage rolls together:

- **Fit:** the share of roll pairs (16 × 16) for which what was entered happens, e.g. for Survived then KO: the first
  roll leaves it standing, and the two together knock it out.
- **Numbers too:** "Survived" or a percentage after the chain ("it was at 12% after both") work the same way, the HP
  after the second hit being HP − first − second.
- **Longer chains:** three hits in a row chain the same way (16³ roll triples, or the first two folded into a
  distribution of HP left before the third: cheaper, and what a chain of any length should do).

In the example, that answers "which Kingambit builds survive High Horsepower but go down to Wood Hammer after it": the
2HKO question.

## What it touches

- **The hit's UI** (`CalcHits`, `HitSeen`): the "from" control gets "after the hit above" (only offered when there's a
  hit above on the same Pokémon); the row shows it's chained, e.g. a small link mark to the hit above.
- **The URL** (`encodeHits`, `calcState.ts`): a code for "after the hit above", next to `b<n>` (e.g. `a` for after).
- **The fit** (`fitOf` in `damageReverse.ts`): today per hit and roll list; chained hits need the previous hit's rolls
  at the same build, so a chain is fitted as one unit: the distribution of HP left after the first, then the second's
  rolls against each.
- **The fit tables** (`fitTables`, per hit and per value of the stats the calc reads): a chain's table is over the
  union of both hits' stats (usually the same: HP and Def, or HP, Def and SpD for a physical then a special hit, which
  ties the grid's two defenses together; the grid (`FitGrid`) would need a third axis or its two grids to stop being
  independent through HP alone).
- **Your spread** (`damageGoal.ts`): the same for outcomes wanted, e.g. "my Rillaboom survives Kowtow Cleave then
  Sucker Punch".

## Open questions

- **What happens between the two hits.** Same turn (a partner's hit, then yours) or the next turn (Leftovers, Grassy
  Terrain's healing, Salt Cure's damage, a Sitrus Berry already used)? Probably a choice on the chain: same turn by
  default, "next turn" adding the end-of-turn effects the calc knows.
- **Sitrus Berry and Focus Sash.** Sitrus Berry triggers at half HP or less after the first hit, healing a quarter
  before the second; Focus Sash only saves from full, so only on the first. The chain has to apply them between hits,
  per roll pair, which the calc won't do for us (`calc.ts`'s single-hit `defendedOf` today).
- **Attackers.** A chain from two attackers (your Pokémon then your partner) should work the same; check the partners'
  hits (`with`) chain as yours do.
- **Speed.** A chain doesn't say which moved first; "who moved first" stays its own observation.
