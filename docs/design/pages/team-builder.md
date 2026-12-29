# Team builder: redesign

The team builder (`/tools/team-builder`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-27.

In progress, on branch `redesign-team-builder`: phase 1 settled by the owner on 2026-12-27. What stands out: **the team panel**, its six slots, then its
type gaps at its foot; Tournaments next; Speed, Bulk and Power after them. Strong color: red and green for
the types' weaknesses and resists, the win rate and a broken rule; yellow for the Pokémon that Mega Evolves, gold for the open team and
the charts' views; orange for points left to spend; blue for the panels' bands, the team on the charts, and links.

Every phase, side by side: [its artifact](https://claude.ai/artifact/EHQEHmbHAW9U7kg3EGqDUt), private to the owner. Before, Phase 1 and Phase 2 so far. What
makes it is in `notes/scratch/team-builder-phases/` (untracked, in the main checkout): `shots.mjs` takes a phase's screenshots, `webp.cjs` converts them.

## Start here: where it stands

2026-12-29. Work is in the worktree `.claude/worktrees/team-builder`, branch `redesign-team-builder`; the dev server runs from there.

**Committed 2026-12-29**: the portrait islands as the slots, the looks kept in `src/dev/`, and the Bulk and Power mockups, dev only. ESLint and the type-check pass; the full
build hasn't been run on them. Ask the owner before committing, as always here.

**The slots: the portrait in islands** (`TeamSlot`), the owner's final pick, 2026-12-29, "all the way". The Pokémon is the back layer: the corner in its types' colors, its sprite,
name and types on the card's gray (`--cell`). Over it three islands on the panel's color: item and ability, nature and stat points, moves; hairlines between an island's own parts. Two to a
row, 180px tall. Don't reopen it. That morning the slots were started over from the live site's layout, both phases run again, and that turned down for this.

**Kept in `src/dev/`**, picked in Settings or by `?slots=`:

- **The trading cards, not to be deleted** (the owner: a cool design, kept in the back): `TeamCard`, `cards`.
- The portraits before the islands: `TeamSlotChips` (`chips`), `TeamSlotSheet` (`sheet`).
- The live site's layout, with the spread for its bars, plain and with the corner: `TeamSlotProd` (`prod`), `TeamSlotNext` (`next`). The plain slots: `TeamSlotPlain` (`plain`).

- The owner decides from mockups of a real team, side by side, in dark first (what they use): show two or three before building.
- Turned down for the slots, besides those kept: a line under each part, a wash of the type on its parts or its whole card, lines, gaps or a band between groups.

**Open: the Bulk and Power charts**, the last piece of phase 2, mocked up 2026-12-29, waiting for the owner's pick. What's wrong with the curves: no Pokémon has a number, and the
verdict and "Your average" hide the one that matters (a team "bulkier than most of the meta on both sides" with Torkoal at 19% on the special side). Two ways, dev only
(`src/dev/BalanceRows.vue`), in Settings or by `?balance=`: `bars` (a row a Pokémon, a bar and a number a side, Claude's pick) and `line` (both sides on one line, joined);
`curves` is the site's. Both: the share of the meta it's bulkier (or hits harder) than, a line at the meta's middle, red for the frailest quarter, the verdict naming who's
frail or hits hard, "Your average" gone, and with Stats and moves the move under its bar (`bars` alone so far). In the team builder only: `BalanceLanes` stays the tiers' chart, and
the pinned slot's. `bal.mjs` shoots them. The one picked needs its words in `en.ts`, and the pinned slot's chart decided.

**Checking it**, from `notes/scratch/team-builder-phases/` in the main checkout, with `BASE=http://localhost:5173`:

- `node shots.mjs 5 x main,slots,dark,pinned,phone,phoneslots,phonegaps`, then `node webp.cjs 5`: the artifact's last tab ("Phase 2 now"); publish `art/*-5.webp` and `index.html` to it.
- `sheet.mjs`: the slots' states (unset parts, hover, focus, being picked, the menu, pinned, phones). `edit-looks.mjs` with `edit.mjs`: the three mockups.
- `cut.mjs`: every move's name at seven widths, none to be cut. `cards.mjs` has the owner's team in `T`. `pair.cjs` puts shots side by side.
- **Scales between whole pixels need `cdpr.mjs`** (`DSF=1.75`, about the owner's), not `cdp.mjs`, which fakes them and hid uneven lines.
- Lines drawn as 1px gaps come out 1 or 2 pixels thick there: use borders. A dozen other files of the site still have such gaps, to go through one day.

## Decided by the owner

2026-12-27:

- The gaps are the page's answer. Changed the same day, in phase 2: **the team panel is the most important thing on the page by far,
  Tournaments comes before the verdicts, and the rest is secondary**, kept but not put first.
- Changed 2026-12-29: **the slots are the portrait in islands**, whatever's edited a cell of an island over the card, with no pencil; its name has the slot's only one.
- **Slots outlined, with no pencils**: a part shows it's a button under the pointer, and is a dashed box until picked. Not a compact set
  of chips, which looks less like a team sheet.

## Phase 1: what changed

- Slots: parts in the text's color rather than a link's, moves on cells, hairlines between parts, stat bars in a softened blue.
- Speed, Bulk and Power: the outlined cards are parts under heading strips; the verdict is a bold line, with no box or colored edge.
- Their charts: the meta gray in every lane, the team's average blue, as on the tiers (entry 41). They were orange and violet, each
  category's own color.
- Tournaments: its numbers unboxed, the closest teams rows with a hairline between.
- Saved teams on cells, the open one gold. Share and Most common are quiet buttons.

## Phase 2: the review

2026-12-27, from screenshots of its states: empty, half set, six complete, many teams, the pickers, 920, 390 and 360px, dark.

Built, with the owner:

- **Type gaps** (`TeamGaps`), the owner's idea: at the foot of the team panel, the types more of the team are weak to than resist, and those none
  of its moves hit super effectively; the four brought to a battle picked there, the rest dimmed and left out.
- **An empty slot is one dashed box**, "Pokémon": as tall as the slots beside it, so picking one moves nothing under it; one to a row, a short row.
- **Type gaps says who resists**, by their icons with a quiet word after them ("resist", "immune") at the row's end, under it on phones, nothing where none
  does (the owner, 2026-12-28). Tried and turned down: a count, a column as loud as who's weak, their names.
- Its second answer reads "No super effective move against", then the types; with none, "Your team hits every type super effectively." in its
  place (the owner, 2026-12-28). It was "Not covered", which confused.
- **Its answers one over the other**, across the panel, each heading on its own row (the owner, 2026-12-28), both in chips as wide as what's in them, a weakness of one Pokémon alone with no fill, after those shared or 4×: side by side, two lists of
  unrelated lengths left a hole. With more than half of the types missing, it lists the few hit instead, "Super effective only against".
- **Notes a line** until written in, then as tall as its text.
- Item and move names whole at 920 and 360px; the data button beside the title on phones; room round a strip's heading over its switch.

Turned down: Tournaments under Power.

- The team panel reviewed (2026-12-28): slots in line with the panel's edge; only the names bold, the rest in one size; unset parts apart from each
  other; the slot's menu 38px to a finger; Bringing says "Pick up to 4"; and Weak to lists what two or more are weak to unless more resist it, as
  counting only the lopsided ones could leave it empty with real gaps.
- The team's name is the panel's title, written in place, a pencil after it, not a box.
- **The slots lie on the page's color**, their heads on `--cell`: the owner found them hard to tell apart in dark. More room between them alone, and the
  stronger heads alone, weren't enough.
- A slot is pinned beside the charts alone, Tournaments over them at its full width.
- **Slots two to a row, three rows** (the owner, 2026-12-28), for the moves to fit: no move's name is cut, from 360px up (on phones a long one takes two
  lines). In the moves' two columns: the head has its name over its types, and its item over its ability; the row under it its nature and
  its spread (the owner's split; all of it in the head was tried and turned down). So nothing wraps and the slots of a row stay level. Its forme is by its types: 37 names were too long with it. A slot is 159px tall, from 233.
- **A slot's stat points are its spread alone**, beside its nature and in its type: "2 HP / 32 Atk / 32 Spe" (the owner, 2026-12-28). The stats they give are in the picker, a tap
  away. It was six bars and twelve numbers.
- **Speed, Bulk and Power**: folded, the verdict on the band; the numbers behind the lightbulb in the side column, as "Your average", the lightbulb
  gone; Speed's chart across, with no label and the average a line, as on the tiers; the types chart only as tall as its bars.
- Two to a row (about 600px): a long item's name takes a line of its own, and points left to spend go under the stats.
- The picker's drawer closed from the keyboard gives the focus back to the slot (`SideDrawer`).

### The slots' looks: portrait, plain, trading cards

These came before the islands, and are kept in `src/dev/`.

2026-12-28. **The portrait is the site's** (`TeamSlot`), the owner's pick between two in-betweens (the other a banner across the whole head, with the name on a
black bar): from the trading cards it takes the types' colors behind the Pokémon, in one corner, a bigger sprite, the slant and the moves' blocks of color; from
the plain slots, everything else. Its second color has as much room as the first, and the one that Mega Evolves no frame nor rays of its own (the owner). Reviewed with the owner: one clean cut between the colors was tried for the bands and turned down; the nature's effect beside it; with no points spent, the box itself the warning, "66 points left".

The two others are dev only, to compare, picked in Settings (`src/dev/teamSlots.ts`): the plain slots before it (`TeamSlotPlain.vue`) and the trading cards
(`TeamCard.vue`, `cardArt.ts`), built and gone over the same day from Pokémon, Digimon, One Piece and Lorcana cards. A change to `TeamSlot`'s props or events
goes to both too. Tags: `team-cards-v1` (the plain slots with the Pokémon standing over their tops), `team-cards-v2` (the first cards), `team-cards-v3` (the last).

A team's Pokémon as a trading card: a 5px frame in `--cell` with ink round it and `--hard-sm`, yellow (`--sel`) for the one that Mega Evolves. From the top: its art, 60px, on its types' colors, flat, one stepping into the other in two bands on the card's slant (the Mega's smoothly, with rays from behind the middle of its body), the sprite first, at 70px, its head over the card's top, then a slanted black plate to the art's edge with its name and its types, its forme on a small one over it; its ability and item, each after a small slanted tag, quieter than it, the item's icon after its name; its moves two by two, a hairline between, each headed by its type on a block of its color cut on the same slant; and at the foot, on `--cell`, its nature and stat points under the same tags. Each part is a button, its name included, a dashed box until it's picked; an empty slot is one dashed box, as tall as the cards beside it. No pencils: six cards of nine parts would be all pencils. Several lie on the page's own color (`--bg`) across the panel, 14px apart: on the panel's, dark's black outline is 1.4:1 and they run together. The slant is the card's alone. _`TeamSlot`, `cardArt`; the team builder's._

Turned
down on the way: move power, a print of dots, pixels between the types, an outline on the sprites, ink behind the types, a light over the art as it's
pointed at, the name's plate floating beside the Pokémon.

To decide: what the Bulk and Power charts are for (reviewed 2026-12-28). The charts' `BalanceLanes` is also the bulk and
power tiers' Chart view. Advised against: finished slots
folding on phones.

## Where things are

- `look.css`: `.cells-switch` (a choice inside a panel) is new, for any page.
- `BalanceLanes` is also the bulk and power tiers' chart: its labeled lanes now take the same colors as theirs.

## Checked, and not checked

Looked at in Chrome on 2026-12-27, from screenshots at 1100 and 1280px, light and dark, and 390px: the slots, an empty one, a broken rule,
points left, Tournaments, Speed, Bulk, the pinned slot's column and dialog, the types folded. No sideways scroll and no console errors.
They found four flaws, fixed: strips side by side of two heights, the hairline between parts stopping short, the team's name in the
browser's own border, and room left under the folded types.

Not checked: 920 and 360px, the modern artwork, the types unfolded on a phone, hover and the part being picked, more teams than fit a
row, the keyboard, a real phone, Firefox, Safari, a screen reader. `npm run lint` and `npm run build` not run.

2026-12-28, the same way: an empty team, picking a Pokémon into one, Notes typed in, the type gaps, at 1100, 920, 800, 600, 390 and 360px,
the slots in dark. `npm run lint`'s ESLint on the files changed and the type-check; not the build.

## What's left

- The Bulk and Power charts, once decided.
- Whether the trading cards or a portrait come elsewhere (Share's image, the shared team).
- The pickers, menus and dialogs wait for step 3.
