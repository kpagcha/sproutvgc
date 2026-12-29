# Bulk tiers: redesign

The Bulk tiers (`/meta/tiers/bulk`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-26.

Done, called so by the owner on 2026-12-27, after its three phases. What stands out: **where your Pokémon stands**. Strong color is for that alone: yours' band and
line, and each mark's side of it. What's switched on is yellow.

It shares its view, `BalanceTiersView`, with the Power tiers, which has all of this; its own switches: [The Power tiers' pass](#the-power-tiers-pass).

## Decided by the owner

2026-12-26:

- All three phases, said from the start.
- **The yours card is the Speed tiers' to lead**: both pages end up with the same one. Matched on 2026-12-27, below.
- **The lines may cross the names** on phones, faint (after phase 1, which kept them out).

## The audit

2026-12-26, from the code and from screenshots at 1100, 920, 390 and 360px, light and dark. Links under
[Links to look at](#links-to-look-at).

Main:

1. The answer isn't what stands out: a dark gray slab of settings, a red Opponents band and yellow blocks do. (Yours)
2. Yours' row on the ladder is a box in a wash, its build on a third line that didn't fit, cutting its name. (Yours, Show on the ladder)
3. On phones yours' line and the median ran through the names and builds. (By build, 390px)
4. In dark, what's on was olive under light text, and the marks of those above yours about 2.5:1 on the panel. (Yours, dark)
5. The chart's strongest thing was the meta's curve and its median, in the Physical badge's orange, the opponents' red on
   every other view; yours was a small black diamond. (Chart)

Smaller:

6. Every control 2px ink, bold and shadowed, in a panel.
7. Finding a Pokémon faded the rows yours is measured against, too. (Found)
8. Yours' label covered the axis' end word: "Hits sof". (Power)
9. A forme ran into the ability or build after it: "Mega Neutral". (By build)
10. The card's Against rows took three lines, their cross on the last. (Against three)
11. About 700 lines of the view's stylesheet were the speed tiers', for parts this page doesn't have.
12. The card's common builds: one of four in sight on desktop. Left to the Speed tiers' card.

## Phase 1

- The settings are a quiet head of the ladder's panel, `--panel-alt`, thin boxes in it. Opponents is a heading strip.
- Megas is the quiet yellow, not the bright one: it's on as the page comes, so at rest the page has gold alone.
- Yours: a wash across its row, its value in the black tag, on the line's label too.
- The lines are drawn in each row's axis rather than over the list. On phones yours' goes on over each name, at 30% and behind it.
- The chart's meta is gray, yours a blue line with its diamond. Only without lane labels (`noLabel`), so the team builder's are as they were.

## Phase 2: the review

2026-12-26, from phase 1's screenshots in every state. All built the same day, the owner having said to go on. The yours card left out.

1. A list of over two hundred rows lost its heading, and with it yours' value, at the first scroll. It sticks now (from 721px, under yours' bar
   where there's one).
2. The dashed line said nothing of what it is. It's labeled, its label and yours' hanging away from each other, so they never meet.
3. Tapping an opponent on a phone only tinted its row: how yours does was in the folded card. The row says it, "Yours is 25% bulkier".
4. The top of the list was Pokémon no one runs, at the bulkiest they could be, as bold as those with sets, and "25.0%" was a share of four
   benchmarks. Their value is quieter, and Above says Always, Depends or Never, as the speed tiers'.
5. The Opponents strip and an empty column heading said one thing between them: the heading says "Tap one to compare".
6. The settings took three rows on desktop with half of the last two empty: the find is beside the side.
7. The names had room for a build in every view, and the charts were narrow: they have it only by build, the axis over a quarter wider.
8. The chart: icons piled up in four rows, now six. Yours was a small diamond, now itself and its value on a tag at its line. Those it's measured
   against are marked on it.
9. A Pokémon outside the meta's range was drawn off the chart (Pikachu). It counts in the axis.

Looked at and left: the title's panel, the filters, the note at the end, the fading while finding.

## Phase 3: the Speed tiers' card, band and shelves

2026-12-27, picked by the owner in place of the two ideas below, so the three tier pages read as one. The Power tiers have it too.

- Yours is a band among the rows (`LadderDivide`, the Speed tiers' own, now shared), with the share it's above; beside its card it sticks to
  the end of the screen it's past. In place of its washed row, and of the card's sentence and big Show on the ladder.
- By Pokémon, those yours is above or under on 95% of their sets stand on a shelf at each end (`LadderShelf`, shared too); one with no sets
  only when all it could be is. Found or measured against, they keep their rows. Each page remembers its own shelves.
- The card: its value and Reset on its band, its parts under strips. Narrower, or by Chart, where no band is beside it, it says the share.
- Those tapped are in a panel under the card. Narrower, that shows only while the card is open: their rows say it.
- The settings are joined tiles. With yours, a find no longer fades the ladder.
- Reset compares with the build it was picked at: an always-on ability (Huge Power) counted as a change.
- Left out: the value following along its rows, as few share one.

## The Power tiers' pass

Done, called so by the owner on 2026-12-27. Its own switches and states: Stats and moves, Boosts, both sides, no attack on the side, an always-on ability, every view. Found and fixed,
for both pages:

- On phones its settings ran off the panel, Boosts, Megas and Reset out of reach: they take as many rows as they need. The check for sideways
  scroll missed it, the page cutting off what's past it: measure each control against its panel.
- The axis' end words ran into the lines' labels: they give way by their own length.
- Yours' band left its item and ability out of what it could reach, its mark then outside it.
- On narrow phones, how yours does ran under the share, and by build a row took four lines.

## Phase 3: the first ideas

A mockup of each with the meta's data, not built. The first is still open, for the Chart view; the second is close to one turned down on
the Speed tiers.

- **Both sides at once** (the one suggested): physical bulk across, special up, every Pokémon on it, yours' two lines cutting the meta in four.
  In the Chart view's place.
- **The climb:** the meta as a skyline by usage, yours dragged along it, saying the fewest points that get it there. In the place of the Chart view
  too.

## Where things are

- `src/views/BalanceTiersView.vue`: the page, its settings and the yours card.
- `src/components/LadderDivide.vue`, `LadderShelf.vue`: yours' band and the shelves, also the Speed tiers'. `settledTier`
  (`src/lib/balanceTiers.ts`): whether one folds.
- `src/components/TierLadder.vue`: the ladder; `TierMarkTip.vue`, its marks' tooltip.
- `src/components/BalanceLanes.vue`: the chart, also the team builder's (`TeamBalance`, `TeamSpeed`).

## Links to look at

```
Nothing picked        /meta/tiers/bulk   (after Reset all)
Yours                 /meta/tiers/bulk?mine=kingambit&mynat=neutral&myhp=32&mypts=2
Against three         /meta/tiers/bulk?mine=kingambit&mynat=neutral&myhp=32&mypts=2&vs=garchomp,incineroar,sneasler
Found                 /meta/tiers/bulk?mine=kingambit&mynat=neutral&myhp=32&mypts=2&find=garchomp&vs=incineroar
By build              /meta/tiers/bulk?mine=kingambit&mynat=neutral&myhp=32&mypts=2&view=ladder
Chart                 /meta/tiers/bulk?mine=kingambit&mynat=neutral&myhp=32&mypts=2&view=chart
Special, boosts       /meta/tiers/bulk?side=special&boosts=1&mine=incineroar
Power                 /meta/tiers/power?by=moves&boosts=1&mine=garchomp&vs=kingambit
```

## Checked, and not checked

Phases 1 and 2, 2026-12-26, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll, light and dark, mouse and simulated touch; every
view, filters, finds, boosts, a doubling ability, a mark's tooltip, the points by keyboard; the Power tiers in the same states; the team
builder's charts pixel for pixel as before, light and dark. Lint, type check and build.

Phase 3, 2026-12-27, the same widths: the band stuck at both ends and tapped, a shelf's Pokémon tapped, its row taking the focus, a shelf
unfolded and kept on a reload, points, Reset, the narrow card, By build, Chart, boosts, the Power tiers; the Speed tiers pixel for pixel
as before the band was shared, light, dark and 390px.

Not checked: a real phone, Firefox, Safari, a screen reader, the page gone through by keyboard, contrast measured on the page.

## What's left

- Open, not needed for the page to be done: whether Both sides at once takes the Chart view's place.
- **To carry over from `main`** when it comes in, after the whole redesign: it changed this view's finds. Yours and the find open the full
  picker (`PickField` and `SpeedPickDrawer`, with Load from paste and from teams: `loadMine`, `modsOf`, `addAllFound`), and a new regulation's
  new Pokémon are ranked by their share of its tournaments' teams (`useNewShares`, `mostUsed`, `waiting`). Their styling here is
  for `PokemonPicker`'s search box (`.finder`, `.yours-pick`), which goes with it.
