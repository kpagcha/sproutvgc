# Speed tiers: redesign

The Speed tiers (`/meta/tiers/speed`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-26.

Done, called so by the owner on 2026-12-27, after its three phases.
What stands out: **where your Pokémon stands**. Strong color is for three things: yours' row and share, who moves first (blue
yours, red theirs), and what's switched on.

## The audit

2026-12-26, from the code and from screenshots of its states.

1. The answer had no weight: a paragraph of three shares, under a button with the largest number on the card.
2. On the ladder, yours was told by an outline round its name, its row tinted as the others are.
3. "You first" was blue whatever it said, 0.0% as much as 100%.
4. Every control at 2px, bold, most with a hard shadow, in panels with their own.
5. Yours' modifiers folded behind a button, though they change the answer.
6. Three bands over the ladder, one dark gray, before the opponents' red one.
7. The numbers under the marks at about 9px and half the contrast needed, yours' line through them.
8. In dark, the sides' colors as text about 2:1 on the panel; what's on with light text on its gold.
9. By base Speed, a filled box behind every number.
10. Yellow for a Pokémon found, by base Speed.
11. A heavy dotted rule over the first row when it's one with no sets: `border-top-style` gave it back its border.
12. Yours' label past the panel's edge on phones, at the end of the axis.
13. With more than three found, the filters' button apart from the search on phones.

Found then, done in phase 2: 14, the whole ladder fades once one is found, yours' answer with it; 15, two modifiers' names take two lines beside
the ladder; 16, yours' line crosses names and sentences on phones.

## Phase 1: what was built

- Yours' card is the comparison's `SpeedEditor` (`no-head`), so its build, points and modifiers are drawn and work alike. It gained two
  things only this page uses: `settled`, its points let go (a drag is a draft here, the ladder following it and the URL not), and `tips`.
- Its modifiers are always in view; their fold is gone, for everyone's as it was.
- Its Speed is in the band's black tag. "Moves first against" is a part of its own: the share, over a bar of first, tie and after.
- Reset is always there, greyed out with nothing to reset, so the card doesn't change height as it's set.
- The options are joined tiles, the modifiers for everyone, opened, one block with them. Megas, on from the start, in the quiet gold.
- "You first" in the color of whoever moves first against more of a row's sets.
- A row's numbers lie on its own color (`--under`), over yours' line.
- A Speed picked by its link: its number in yellow, not its whole row, which lost its text in dark.
- The empty picker is left as on the rest of the site.

## Phase 2: the review

2026-12-26, from screenshots of its states. Built the same day, by the owner's word to go on without stopping.

1. The page's answer was off the first screen: yours' row nine rows down or more. It sticks to the end of the screen it's past, at its
   place otherwise (`position: sticky`, from 1100px; narrower, yours' bar already says it).
2. With yours picked, finding an opponent faded the ladder it's measured against. It fades only without yours now.
3. "You first" was a column of numbers to read one by one: a thin bar under each, filled by yours' share. Tried split in blue and red
   first: ten red lines down the top of the ladder were the loudest thing on the page.
4. What it takes wasn't where it's set: the comparison's mark on the points' bar, for the one last tapped, a tap setting it.
5. Two modifiers' names on two lines: columns as wide as their names.
6. On phones, yours' line crossed names and sentences: they lie on their row's color. Compare beside the verdict, rows a little lower.

Left alone: the empty side column (no suggested Pokémon, as on the comparison); the phones' options, though the ladder starts about 600px
down; the panel of those tapped, folded until unfolded.

To know: a stuck row isn't where it belongs, so it's scrolled to by the row beside it (`centerMine`), and the floating way to the one found
stands over it.

## To carry over from `main`

`main` changed this page after this branch left it (its `visual-changes.md`, entry 30). By hand, once the whole redesign is done:

- Yours and the find are `PickField`s opening `SpeedPickDrawer`, with a paste and the reader's teams (`many`, `add-all`, `news`), in place
  of `PokemonPicker`. The rules on `.search` in `SpeedTiersView` (`.find`, `.yours-picker`) go then, and the field takes 1px.
- `pickMine` takes a build. Its `myModsOpen.value = true` goes: the modifiers no longer fold.
- A new regulation's new Pokémon placed by their share of its tournaments' teams (`useNewShares`, `placeByUsage`, `waiting`).
- `SpeedPickDrawer` and `PickField` changed there too, and the comparison uses both.

## Links to look at

After the dev server's address.

```
Yours picked
/meta/tiers/speed?show=top50&mine=garchomp&mynat=neutral&mypts=32

Two opponents found
/meta/tiers/speed?show=top50&mine=garchomp&mynat=neutral&mypts=32&find=basculegion,whimsicott

Only those found
/meta/tiers/speed?mine=garchomp&mynat=neutral&mypts=32&find=basculegion,whimsicott,incineroar,sneasler,kingambit&findmode=only

By base Speed
/meta/tiers/speed?view=base&show=top50&mine=garchomp&mynat=neutral&mypts=32&find=basculegion

Everything on
/meta/tiers/speed?mine=basculegion&mynat=up&mypts=32&mymods=doubled,tailwind&mystage=1&trickroom=1&boosts=1&tailwind=1&stage=-1&f=type:water
```

## Where things are

- `src/views/SpeedTiersView.vue`: the page, its settings, yours' card and bar.
- `src/components/SpeedOdds.vue`, `SpeedOddsRow.vue`: the ladder at the sets. `SpeedRanges.vue`: by base Speed.
- `src/components/LadderDivide.vue`, `LadderShelf.vue`: yours' band and the shelves, shared with the Bulk and Power tiers. `src/lib/speedOdds.ts`: how yours does against a row, and whether it's settled.
- `src/components/VersusPanel.vue`, `VersusLine.vue`: yours against those tapped, beside the ladder or under their rows.

## Checked, and not checked

Phase 1, 2026-12-26, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll; light and dark; yours' points dragged, stepped
and by the End key, its nature, modifiers, stage and reset; the field's cross; a Pokémon tapped; by touch, the card's sheet, its
points dragged and a Pokémon tapped; contrast measured on the page.

Phase 2, the same: the row stuck and brought to the middle, the mark tapped, phase 1's again, the comparison opened and its points set.

Phase 3, the same: shelves unfolded, folded by keyboard, remembered on a reload and for another Pokémon, one of theirs tapped by mouse, touch
and keyboard, Trick Room, boosts, every Pokémon, the fastest and the slowest as yours, the other views, long names at 390 and 360px, the tour's steps on desktop.

Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, motion turned on, the tour on a phone, the rest by
keyboard, how it scrolls with every Pokémon on a slow computer.

Under 4.5:1, for the colors' step: white on `--accent` in dark (4.1), the data button's "New" (3.6).

## Phase 3: ideas

2026-12-27, mocked up with the page's real data, for the owner to pick from. Neither is in the app. The mockups weren't kept.

The first two, turned down by the owner on 2026-12-27: with your Pokémon picked, the ladder already says where it is and whether it moves first.

- **The crowd:** the top 50 standing at their most common Speed, larger the more they're used, yours dragged through them. In place of the
  card's "Moves first against" and Show on the ladder. About 340px over the ladder; each stands at one Speed, though it has many.
- **The worth of each point:** a column per Speed point, as tall as the share it adds over none, the Pokémon passed standing on the steps
  that climb most. In place of the points' bar, its mark and "Moves first against". The one to build first. Drawn from zero at first, the
  whole share: nearly flat, as the points add 20.8% to Garchomp's 45.3%.

The page looked at again the same day, at the owner's wish, for another idea. The weak spots found:

1. Most rows say the same: with Garchomp, 29 of the top 50 at 95% or more, 8 at 5% or less, 13 in doubt, all as tall.
2. The ladder starts 390px down on desktop, about 490px on a phone.
3. "+<0.1% tie" on most rows: noise under 1%. A small fix, proposed whatever is picked.
4. Show on the ladder has little left to do since yours' row sticks. The same.

- **The fold and the divide** (third idea): picked by the owner on 2026-12-27 and built the same day, with 3 and 4.

What was built:

- Yours is a row of the ladder filled in its color (`LadderDivide`), at the sets whatever the view, in the rows' own columns: its Speed, its
  name and build, its mark on the axis, and under "You first" the share it moves first against. In place of the red band (kept by base
  Speed), and, beside the ladder, of the card's "Moves first against" and Show on the ladder. Narrower, the card covers the ladder, so it
  keeps both. It sticks as the row did.
- By Pokémon, those settled at 95% of their sets or more stand on a shelf at each end (`settledOf`). Those found, measured against or at the
  Speed picked keep their rows, and none folds while only those found show.
- A tap on one of a shelf measures yours against it, as on a row's Pokémon: it gets its row, brought into view, with the focus.
- Each shelf folded or not is remembered (`sproutvgc.speedTiers.shelf.before`, `.after`), whatever is looked at next, by the owner's wish.
- "Tap one to compare" is in the ladder's head, in an empty cell. Swap is by those found. Reset is on the card's band.
- By the owner, 2026-12-27: a shelf's arrow is right after its heading. Far at the end it was missed; with words (Show rows) or in a box
  there it was too much.
- The band was first a banner, its picture over its edge, its Speed in a tag and three lines of words: out of line with the rows. A wash of
  the accent in place of the solid fill was turned down: it stood out less.
- A Speed's number follows along its rows (`.rail`, sticky in a group of the rows at one Speed), under the pinned bar and yours: past ten
  at 178 it was gone (the owner, 2026-12-27). `--bar-h` and `--pin-h` say how much is stuck over the ladder.
- Ties under 1% aren't said on a row, nor on the band.
