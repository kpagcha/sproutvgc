# Speed quiz

Plan agreed 2026-10-13; built the same day (`src/lib/speedQuiz.ts`, `SpeedQuizView`, `SpeedQuizCard`). The numbers below
are the constants there, which the page's "How it works" card reads.

The quiz is about speed tiers: who moves first, or a tie. It never asks for a number.

## The question

Two Pokémon and three answers: **A first**, **B first**, **Tie**. Tapping a Pokémon answers for it, and the Tie
button sits between the two. Numbers show only in the feedback.

What's compared depends on the build stage:

- **Base**: no build, each at no points and a neutral nature (base + 20 in Champions):
  real stats, not the base stat (2026-10-13: the numbers shown should be the game's; still called Base). "Gholdengo or Garchomp?" is 104 vs 122. The same order as base Speed, no rounding, so ties are exactly equal base Speeds; only the gaps (the levels)
  differ.
- **Most used set**: each Pokémon at its most common build in the meta snapshot (`speedBuilds`), the build shown on
  the card as the speed tiers tag it.
- **Top sets (from x%)**: each Pokémon at one of its builds with at least x% of its sets, shown on the card. x is
  the player's pick among 3% (the default, the speed tiers' threshold for a build of its own), 5%, 10% and 20%; a
  higher x keeps only the main builds.

From sets on, the answer always comes from the actual Speeds (`speedStat`).

## Settings

| Setting     | Options                                                         |
| ----------- | --------------------------------------------------------------- |
| **Builds**  | Base · Most used set · Top sets (from x%) · Progressive         |
| **Pairs**   | Only close pairs · Progressive                                  |
| **Pokémon** | Top 50 · Top 100 · Every Pokémon (top ones by usage, from meta) |
| **Megas**   | On / off                                                        |

- "Only base Pokémon" = Builds at Base. "Only close pairs" = Pairs not progressive (level 5 only).
- Progressive builds go Base → Most used set → Top sets, up to the ceiling picked (Progressive up to most used
  set, or up to top sets from x%).
- With no meta snapshot: Base only, the regulation's Pokémon.

## Difficulty: the gap

The gap is the ratio of the faster Speed to the slower one. A ratio means the same thing whatever the pool, so the
level survives changing the Pokémon setting, and modifiers (Tailwind, Scarf), being multipliers, would fit later.

| Level | Gap                                   |
| ----- | ------------------------------------- |
| 1     | ≥ 1.5× (Garchomp vs Torkoal)          |
| 2     | 1.25–1.5×                             |
| 3     | 1.1–1.25×                             |
| 4     | 1.03–1.1×                             |
| 5     | < 1.03×, ties included: "close pairs" |

Each question is drawn from the current level's band, with an occasional pair from an easier one. Pairs with
Pokémon often missed are weighted up. Pairs where both Pokémon are common come first (usage multiplied).

## Progression

- **Up**: 5 right in a row. Quick answers (under 3 s, the page shown all along) count double; 3 quick in a row move
  up two levels. Slow answers are never penalized. (A "90% of the last 10" rule would be redundant: 9 of 10 always
  holds a run of 5.)
- **Down**: 4 misses among the last 10 answers at the level.
- **Easier**: one question in 5 is from an easier level and doesn't count.
- **Build stage**: 8 right of the last 10 at level 5 unlocks the next stage, starting at level 3. Earlier stages stay
  in the mix (one question in 3), each with its own level.
- **Ties**: at level 5, one question in 3 is a tie (uninvested Speeds tie so often that most would be otherwise).
- Pokémon come up by the square root of their usage, and up to 4× as often when missed lately.

The level and stage are shown on the page ("Level 3 · Most used set") with a reset, which puts them back at the
start. The reset clears only the level and stage, never the deck of missed pairs.

## Spaced repetition

Questions are generated; `srs.ts` keeps what the player has shown they don't know, as a deck of its own
(`sproutvgc.speedQuiz.v1`):

- A **missed** pair becomes a card and comes back on schedule, ahead of new questions when due.
- **Close pairs** answered at level 5 become cards too.
- Easy pairs answered right never become cards.

Card IDs carry the builds (`base:garchomp>gholdengo`, `sets:garchomp@jolly32>gholdengo@timid32`). When the meta's
common builds shift, the old card retires (state kept, not shown) and the new pair stands on its own.

## Where

One quiz page with tabs, Types and Speed (`/tools/quiz`, the type quiz becoming its first tab).

## Feedback

The two Pokémon as rows of the speed tiers' ladder, with their Speeds, and the Pokémon just above and below them: a
miss also shows what sits between the two.

## Later

- Modifiers (Tailwind, Scarf, Icy Wind, paralysis): only pairs whose order the modifier flips.
- Trick Room adds nothing on its own (it only reverses the order); it would come in with Min− builds.
- "Order these four": an untimed practice round, graded per adjacent pair.

## Open

- Thresholds (window size, streaks, what counts as fast) to tune once it can be played.
- Saved reviews come first when due; a large backlog of close pairs could fill whole sessions.
