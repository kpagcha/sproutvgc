# Bulk tiers: redesign

The Bulk tiers (`/meta/tiers/bulk`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-26.

Phases 1 and 2 built, phase 3 a mockup, with the owner. What stands out: **where your Pokémon stands**. Strong color is for that alone: yours' line, its row
and value, and each mark's side of it. What's switched on is yellow.

It shares its view, `BalanceTiersView`, with the Power tiers, whose own session comes after this one: its switches and its phases 2 and
3 are left to it.

## Decided by the owner

2026-12-26:

- All three phases, said from the start.
- **The yours card is the Speed tiers' to lead** (branch `redesign-speed-tiers`): both pages end up with the same one. Here it has only the
  basics, the colors, field cells, chips and tiles already built, in the order it had. It's out of this page's phases 2 and 3.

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

## Phase 3: ideas

A mockup of each with the meta's data, not built: the owner picks.

- **Both sides at once** (the one suggested): physical bulk across, special up, every Pokémon on it, yours' two lines cutting the meta in four.
  In the Chart view's place.
- **The climb:** the meta as a skyline by usage, yours dragged along it, saying the fewest points that get it there. In the place of the Chart view
  too.

## Where things are

- `src/views/BalanceTiersView.vue`: the page, its settings and the yours card.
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

Not checked: a real phone, Firefox, Safari, a screen reader, the page gone through by keyboard, contrast measured on the page.

## What's left

- **The yours card, once the Speed tiers are merged into `redesign`:** bring `redesign` in, read their note in this folder, and match
  their card, reusing its component if there's one. Then check the Bulk and the Power tiers again and update the artifact. This branch isn't to be
  merged, nor its merge asked for, before that.
- **To carry over from `main`** when it comes in, after the whole redesign: it changed this view's finds. Yours and the find open the full
  picker (`PickField` and `SpeedPickDrawer`, with Load from paste and from teams: `loadMine`, `modsOf`, `addAllFound`), and a new regulation's
  new Pokémon are ranked by their share of its tournaments' teams (`useNewShares`, `mostUsed`, `waiting`). Their styling here is
  for `PokemonPicker`'s search box (`.finder`, `.yours-pick`), which goes with it.
