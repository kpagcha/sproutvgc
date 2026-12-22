# Damage solver: chained hits

Written 2026-12-05, planned and built 2026-12-22.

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

## Scope

In:

- Chains of any length on the same Pokémon, in the same turn, in Opponent build and Your spread.
- A chain started or continued by your partner ("my partner hits it, then I knock it out").
- What the first hit uses up or changes for the next: Focus Sash, Sturdy, Sitrus Berry, resist berries, Multiscale and
  the like, an item Knock Off removed.

Out, for now:

- The next turn's effects (Leftovers, Grassy Terrain, Salt Cure): the HP is typed, as today.
- Stat changes between hits (Stamina, Weak Armor, a move lowering a defense): the stages set apply to every hit.
- Moves whose damage hangs on the target's HP (`ON_TARGET_HP`: Hard Press, Super Fang) after another hit: not offered.
  They can start a chain.
- Your Pokémon's bulk against a physical and a special hit: HP, Def and SpD, over `MAX_OURS`. Refused today too.
- The opponent's partner hitting yours: the hits can't say it today.

## Design

**Data.** `HitSeen` and `HitDraft` get `after?: true`, in place of `before`: from what the hit above on the same defender
left. Hits on others in between don't break it. A shared function in `damageReverse.ts` groups the hits into chains, for
both solvers and the UI. A hit can't follow a KO or 2 hits. One whose hit above has no result yet waits, left out.

**Fit.** `fitOf` becomes a one-hit case of a new `chainFit`:

- It holds the possible states: HP left, whether it has its item, and their probability. It starts with one.
- Each hit takes every state through its 16 rolls, keeps those giving what was entered, and merges equal states.
- The answer is the probability left at the end. So a chain's fit is that of all its hits together, not their product.
- A percentage is read against what the screen showed before the hit: the hit above's own number where it has one.

**Damage per state.** A hit after another is asked of the calc at up to three states, not per HP: full HP (the first did
nothing), hurt with its item, hurt without it. That covers Multiscale, resist berries and Knock Off. The state's own HP
only matters to the fit.

**Opponent build** (`reverseDamage`). A chain is one entry of `plans`, its `calc` and `used` those of its hits together,
its item key theirs joined. The ranges, rows, strips and likelihoods read only `used` and the tables, so they stay as
they are. Rolls stay memoized per hit, by the values that hit reads; the chain's table is filled from them.

- Same category: HP and one defense, the grid as today.
- Mixed: HP, Def and SpD, 33³ cells a table. The two defenses are one group in `components`, so `fitGrids` returns null
  and the strips show. The fill has to yield as it goes, and be memoized by stat values.

**Your spread** (`goalDamage`). The same grouping, each hit's rolls asked as today, then `chainFit` for the table. It
needs `partners` passed in: a partner's hit is kept when it's in a chain with one of yours, and left out otherwise, as
today.

**UI** (`CalcHits`). In "from", a toggle for "after the hit above", shown only where there's one to follow. On, it
replaces the HP bar and number. Removing, or setting to KO or 2 hits, the hit above, and taking a partner off, unchain
what followed. A text button for now.

**URL** (`calcState.ts`). `a` for after, next to `b<n>`. Old links read as before.

## Default

In Opponent build, a hit added under one it can follow is chained: what's entered is what happened, in order. This
replaces `add()` filling in the HP left. In Your spread it isn't: two hits there are often two separate goals (survive
this, and survive that), and chaining them would ask for much more without saying so.

## Steps

1. `chainFit`, the grouping and the states between hits, with `fitOf` going through it: single hits must give the same
   answers as before.
2. Chains in `reverseDamage`.
3. Chains in `goalDamage`, with the partners passed in.
4. The toggle, unchaining, the default and the URL.
5. `docs/features/tools-calc.md`, and this note archived.

## Checks

- Rillaboom's High Horsepower (Survived) then Wood Hammer (KO) on Kingambit has builds that fit, and keeps the grid.
- The same move twice, Survived then KO, gives what `2 hits` gives.
- One hit alone gives the same answers as before the change.
- Focus Sash, a resist berry, Sitrus Berry and Multiscale each change the second hit as they should.
- A mixed chain with the opponent's item and nature both worked out: how long it takes. If it's slow, coarser HP steps.

## Decided (2026-12-22)

- The default above: chained in Opponent build, from full HP in Your spread.
- The toggle is a text button, "after the hit above", for now; the user may pick an icon once it's on the page.

## As built

- The toggle is the "from" label itself, between the HP bar with its box and "remaining HP": a button after
  the label didn't read as a choice, and pushed the HP onto a second line.
- `fitOf` stays for a hit on its own, sharing the percent check with `chainFit`, so single hits answer exactly as before.
- Brine can't follow a hit either: its power hangs on the HP left.
- Checked against every roll worked out one by one, the calc asked at the real HP and item each time: chains of two and
  three hits, with a partner's, with each item above and Multiscale, in both solvers. Unchained hits, against the code
  before.
- A mixed chain with the opponent's nature and item (eight of them) worked out took 2.4 s, a slice at a time; no coarser
  HP steps.
- `2 hits` is worked out as the same move twice in a row (`inChain`), so Multiscale and resist berries count for its
  second hit: before, both hits did the same damage.
