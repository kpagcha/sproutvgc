# Team builder: redesign

The team builder (`/tools/team-builder`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-27.

In progress, on branch `redesign-team-builder`: phase 1 settled by the owner on 2026-12-27, phase 2 on 2026-12-29, phase 3 built and committed the same day, for the owner to call the page done. What stands out: **the team panel**, its six slots, then its
type gaps, a panel of their own; Tournaments next; Speed, then Bulk & Power after them. Strong color: red and green for
the types' weaknesses and resists, the win rate and a broken rule; yellow for the Pokémon that Mega Evolves, gold for the open team and
the charts' views; orange for points left to spend; blue for the panels' bands, the team on the charts, and links.

Every phase, side by side: [its artifact](https://claude.ai/artifact/EHQEHmbHAW9U7kg3EGqDUt), private to the owner. Before, Phase 1, Phase 2 and Phase 3 so far. What
makes it is in `notes/scratch/team-builder-phases/` (untracked, in the main checkout): `shots.mjs` takes a phase's screenshots, `webp.cjs` converts them.

## Start here: where it stands

2026-12-29. Work is in the worktree `.claude/worktrees/team-builder`, branch `redesign-team-builder`; the dev server runs from there.

**How the page groups its content** (the owner, 2026-12-29), as it's panel after panel. The review, the nine
mockups and what was picked are in [grouping.md](../grouping.md): read it first. **Built the same day**: Notes in the team's panel after the six, Type gaps a drawer under it, Tournaments and Speed
slanted panels, Bulk and Power a pair facing each other. Kept by the owner, and part of the design system. Merged into `redesign` the same day; the page is done but for whether it goes wider than 960px,
looked into after the Pokémon rankings ([wider-layouts.md](../../../notes/ideas/2026/12/wider-layouts.md)).

**The rest of phase 3 is built.** Its other ideas (a Pokémon set up against a target, threats, game plans, the last slot tried on, a poster) are **for after the whole redesign** (the owner,
2026-12-29): don't start on them, nor propose them, before it's done. They're in [team-builder-ideas.md](../../../notes/ideas/2026/12/team-builder-ideas.md).

What it built:

- **Built 2026-12-29, from [a mockup](https://claude.ai/artifact/95Gg1UoUR2UUxsi3Q4C5GG): the team strip and the team tabs.** Committed the same day.
  - **The strip** (`TeamStrip`): the four brought picked beside the links, and the whole page following, in place of Type gaps' Bringing row. On phones a row of its own under the links, with no count nor ×: they
    sat on the links' row in the mockup, and tapping a Pokémon off is enough (the owner). The slots left out dim too (the owner), less than on the charts, and come back whole to be edited.
  - The strip stands apart from the links (the owner), with no line under the two (`SectionNav`'s `endBar`): "Bring 0/4", the six alone in a box, and Mega a button of its own, the word alone, icons only with two or more.
    One box round Bring, the six, "up to 4" with an × and Mega's icon was tried and turned down: five things of one weight, a hole, the Mega's icon twice.
    Turned down too, from [mockups](https://claude.ai/artifact/GDsTMEPqtKsNiZwchNPy2v): the picked ones on their types' colors, numbered in the order picked, and both. It stays as it is.
  - **Picking who's brought, easier to notice** (the owner, 2026-12-29: it was easy to miss), from [a mockup](https://claude.ai/artifact/F8wj9b7uEsWGwrgViRdXi5): a box to tick on each of the strip's Pokémon, "All 6" in
    place of "Bring 0/4", and a button on Type gaps and Speed saying who they count, which opens into the six. On those two alone, the owner's pick over all four panels. In the mockup it dropped a menu, over the verdict; built, it opens in its own place.
  - **The tabs** (`TeamTabs`): the saved teams standing on the team panel, in place of their own box, with their Pokémon, not names alone (the owner). Those that don't fit are behind "6 more": nothing limits
    how many are saved. The team's name, once the panel's title, is the open tab's.
  - Claude's calls, for the owner to confirm: Tournaments stays the whole team's; the strip shows from two Pokémon; tabs keep their order while the page is open.
- Turned down for now: an animation as a Pokémon lands in its slot.

**Committed 2026-12-29**: everything so far, phases 2 and 3 whole. Ask the owner before committing, as always here.

**The slots: the portrait in islands** (`TeamSlot`), the owner's final pick, 2026-12-29, "all the way". The Pokémon is the back layer: the corner in its types' colors, its sprite,
name and types on the card's gray (`--cell`). Over it three islands on the panel's color: item and ability, nature and stat points, moves; hairlines between an island's own parts. Two to a
row, 180px tall. **The slots are settled** (the owner, 2026-12-29: "slots are good"): don't reopen them. That morning the slots were started over from the live site's layout, both phases run again, and that turned down for this.

**Kept in `src/dev/`**, picked in Settings or by `?slots=cards`: the trading cards (`TeamCard`), **not to be deleted** (the owner: a cool design, kept in the back). The other looks
were taken out on 2026-12-29, all in git at `e77f2212`, `src/dev/`: `TeamSlotChips` and `TeamSlotSheet` (the portraits before the islands), `TeamSlotProd` and `TeamSlotNext` (the
live site's layout, plain and with the corner), `TeamSlotPlain` (the slots before the portraits).

- The owner decides from mockups of a real team, side by side, in dark first (what they use): show two or three before building.
- Turned down for the slots, besides those kept: a line under each part, a wash of the type on its parts or its whole card, lines, gaps or a band between groups.

**A slot's menu is on the card**, in its top right corner, the item and ability's island ending short of it (the owner, 2026-12-29): on the island it read as the item's own. A
notch in the item's part alone, and the menu by the name, were mocked up and turned down.

**The charts' settings** (the owner, 2026-12-29): Power has none, always counting each one's best move, as the switch by stats alone gave one team two headlines; Speed's are two buttons,
Tailwind and Trick Room, either or both on. The headings' tooltips on how the numbers are counted are gone from all three.

**The panels' layout** (the owner, 2026-12-29): the type gaps are a panel of their own, linked in the row at the top, with every type folded at its foot as the charts Bulk and Power had (a grid of the Pokémon
against the types was mocked up and turned down). Two columns, kept: Bulk and Power, joined in one panel, their rows level. Under 760px of panel, one column; on phones Bulk and Power are a panel each (the owner).
`col.mjs` takes their screenshots.

**Tournaments, reviewed again** (the owner, 2026-12-29): one sentence, then the teams, picked over a list grouped by swap and over repairing the two columns, from [a mockup](https://claude.ai/artifact/324SR7VScGtBF1CsyKsnzk), built the same day in
place of the two columns. `tour.mjs` takes its screenshots, by case and width.

- **The words** (the owner): "2 teams have your 6 Pokémon. 30 more have 5 of them." Not "brought" nor "bring", not "these six", not "one Pokémon off".

- The sentence says how many teams have the six, and how many five of them (four or fewer, when none has). Top cut and win rate only from 5 teams up, each beside all teams' own; the win rate colored only 2 points or more from 50%.
- The rows are the panel's width: the team in its own order, the Pokémon left out grayed, then who they ran instead, by name. At most two teams with the same six, then the variations. A core's rows show who was added.
- A row ends in a blue "›", as the site's links do, its player underlined under the pointer: the name's blue alone didn't show that the row is a link (the owner). For the tournament pages' rows that lead to a page too.
- Over them, the most common change, when 3 or more teams made it.
- Open in Teams opens the part of the team that teams have: with a team nobody has, it opened all six, which found nothing.
- Waiting for the tournament pages (handoff.md, "7. Tournaments"): the player's row (`StandingRow`: medals, flags, its sets in place) and how a core's numbers look on the Teams page.

**No panel folds** (the owner, 2026-12-29): Tournaments, Speed, Bulk and Power are always open, on phones too. Only All types folds, at the foot of the type gaps.

**The Bulk and Power charts: one line** (`BalanceRows`), the owner's pick over bars, 2026-12-29, built: a row a Pokémon, both sides on one line, joined, each side's number after it.
The verdict names who's frail or hits hard, "Your average" is gone, the move counted is under its Pokémon. The curves hid the one that mattered: a team
"bulkier than most of the meta on both sides" with Torkoal at 19% on the special side. The pinned slot's dock has it too, an icon a row (Claude's call, for the owner to confirm).
The tiers pages keep the curves (`BalanceLanes`).

**Speed's chart: a ladder** (`SpeedLadder`), the owner's pick over bars, 2026-12-29, built: the meta's 30 most used at their most common Speed (20 where it's narrow), the team under them, a line from
each up through the meta, its Speed and the share of the meta it moves first against. The verdict names who's fast and who's slow; the average is gone. The pinned slot's dock has it too. The bars (Speed in ranges
of one size, the Pokémon that make each up drawn in it, the team standing on theirs) are kept, dev only: `?speed=bars`, `src/dev/SpeedTrialBars.vue`. `spd2.mjs` takes the ladder's screenshots.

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

- **Type gaps** (`TeamGaps`), the owner's idea: at the foot of the team panel (its own panel since 2026-12-29), the types more of the team are weak to than resist, and those none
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

These came before the islands; of them only the trading cards are kept in `src/dev/`.

2026-12-28. **The portrait is the site's** (`TeamSlot`), the owner's pick between two in-betweens (the other a banner across the whole head, with the name on a
black bar): from the trading cards it takes the types' colors behind the Pokémon, in one corner, a bigger sprite, the slant and the moves' blocks of color; from
the plain slots, everything else. Its second color has as much room as the first, and the one that Mega Evolves no frame nor rays of its own (the owner). Reviewed with the owner: one clean cut between the colors was tried for the bands and turned down; the nature's effect beside it; with no points spent, the box itself the warning, "66 points left".

The trading cards (`TeamCard.vue`, `cardArt.ts`) are dev only, picked in Settings, built and gone over the same day from Pokémon, Digimon, One Piece and Lorcana cards. A change to
`TeamSlot`'s props or events goes to them too. Tags: `team-cards-v1` (the plain slots with the Pokémon standing over their tops), `team-cards-v2` (the first cards), `team-cards-v3` (the last).

A team's Pokémon as a trading card: a 5px frame in `--cell` with ink round it and `--hard-sm`, yellow (`--sel`) for the one that Mega Evolves. From the top: its art, 60px, on its types' colors, flat, one stepping into the other in two bands on the card's slant (the Mega's smoothly, with rays from behind the middle of its body), the sprite first, at 70px, its head over the card's top, then a slanted black plate to the art's edge with its name and its types, its forme on a small one over it; its ability and item, each after a small slanted tag, quieter than it, the item's icon after its name; its moves two by two, a hairline between, each headed by its type on a block of its color cut on the same slant; and at the foot, on `--cell`, its nature and stat points under the same tags. Each part is a button, its name included, a dashed box until it's picked; an empty slot is one dashed box, as tall as the cards beside it. No pencils: six cards of nine parts would be all pencils. Several lie on the page's own color (`--bg`) across the panel, 14px apart: on the panel's, dark's black outline is 1.4:1 and they run together. The slant is the card's alone. _`TeamSlot`, `cardArt`; the team builder's._

Turned
down on the way: move power, a print of dots, pixels between the types, an outline on the sprites, ink behind the types, a light over the art as it's
pointed at, the name's plate floating beside the Pokémon.

Advised against: finished slots folding on phones.

## Where things are

- `look.css`: `.cells-switch` (a choice inside a panel) is new, for any page.
- `SpeedLadder` is Speed's chart, `BalanceRows` Bulk's and Power's, `BalanceLanes` the bulk and power tiers'.

## Checked, and not checked

Looked at in Chrome on 2026-12-27, from screenshots at 1100 and 1280px, light and dark, and 390px: the slots, an empty one, a broken rule,
points left, Tournaments, Speed, Bulk, the pinned slot's column and dialog, the types folded. No sideways scroll and no console errors.
They found four flaws, fixed: strips side by side of two heights, the hairline between parts stopping short, the team's name in the
browser's own border, and room left under the folded types.

Not checked: 920 and 360px, the modern artwork, the types unfolded on a phone, hover and the part being picked, more teams than fit a
row, the keyboard, a real phone, Firefox, Safari, a screen reader. `npm run lint` and `npm run build` not run.

2026-12-28, the same way: an empty team, picking a Pokémon into one, Notes typed in, the type gaps, at 1100, 920, 800, 600, 390 and 360px,
the slots in dark. `npm run lint`'s ESLint on the files changed and the type-check; not the build.

2026-12-29, phase 3, the same way: 1280, 1100, 1000, 960, 900, 800, 760, 390 and 360px in dark, 1000px in light: the strip picked and cleared, the charts and
verdicts following (a team with two Drought setters left out too), a pinned slot, a picker open on one left out, 3 and 9 teams, a long name, an empty team, a tab opened, renamed and starred, the trading cards.
ESLint on the files changed and the type-check; not the build. Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, signed in (the sync notes).

Tournaments, 2026-12-29, the same way: 1000, 760, 390 and 360px in dark, 1000px in light; teams few, many and none have, three, five and one Pokémon; Open in Teams followed. ESLint on the files changed and the type-check; not the build. Not checked: official events' teams, the keyboard, a real phone, Firefox, Safari, a screen reader.

## What's left

- The grouping, and the smaller things its review found: [grouping.md](../grouping.md).
- Whether the trading cards or a portrait come elsewhere (Share's image, the shared team).
- The pickers, menus and dialogs wait for step 3.
