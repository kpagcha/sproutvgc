# Speed quiz: a deck that stops growing

Written 2026-12-21. Agreed, nothing built. The quiz itself: `notes/archived/2026/10/speed-quiz.md`.

## The problem

The speed quiz saves a review card (`srs.ts`) for every miss and for every close pair (the closest level, ties
included), even one answered right (`onAnswered` in `SpeedQuizView.vue`). Pairs of Pokémon at sets hardly ever come up
twice, so cards are only ever added. A new study day only resets the count of new cards (`rollDay`); nothing removes a
card but resetting the quiz. Playing every day, the deck grows every day, with no ceiling.

Measured (simulated decks, the real card format, the 414 legal Pokémon): about 140 bytes a card as saved now. 100 cards
are 14 KB, 1,000 are 140 KB, 10,000 are 1.4 MB. Someone answering 100 questions a day could pass 10,000 cards within
a year. Why it matters:

- localStorage holds about 5 MB for the whole site, shared with teams, favorites and the type quiz. Once it's full,
  saving fails silently (`saveDeck` catches it), and the quiz stops keeping progress without a word.
- The whole deck is turned into JSON and saved after every answer, slower as it grows.
- Synced with accounts (`notes/open/2026/12/accounts.md`), each push sends it all, and the server caps a document
  at 1 MB.

## What a cap mustn't do

Throw away what the reader is still learning. The deck is the quiz's "weak spots to review"; the reader's progress
itself (levels, stages unlocked, each Pokémon's record) is in `Progress`, which stays small (about 30 KB with every
legal Pokémon answered) and isn't touched. A plain cap by count would drop cards still in learning for someone with a
lot of them, so the deck is trimmed by mastery instead, with a count cap only as a backstop.

## The plan

1. **Cards for misses only.** A close pair answered right no longer becomes a card; it only moves the learning steps'
   clock, like any other pair answered right. A card already in the deck is still graded either way. The deck grows
   with what the reader gets wrong, not with what they get right.
2. **Mastered cards retire.** A card whose interval reaches 90 days on a right answer is removed: by then SM-2 would
   rarely ask it again. If that pair comes up later and is missed, it's a new card again. The deck keeps a count of
   the cards retired (`retired`), so the page's counts (seen) don't go down as they leave.
3. **Cards saved compactly.** Each card as an array (`[ease, interval, reps, lapses, due, step, learnAt]`, `at` too
   once accounts add it) instead of an object with its field names: about 50 bytes a card instead of 140. A new deck
   version (`v: 2`), the old one read and converted on load. For both quizzes' decks, since they share `srs.ts`.
4. **A backstop of 10,000 cards** (about 500 KB once compact). Past it, the best-known go first: graduated, the
   longest interval. With 1 and 2, a deck shouldn't get near it.

## Open points

- 90 days to retire: maybe shorter (60) if decks still grow large in practice.
- Retiring the type quiz's mastered cards too: its deck is bounded (about 3,150 cards in all), so there's no need, and
  retired cards there would come back as new ones to learn. Leave it.
- Docs to update when it lands: `docs/features/quizzes.md`.
