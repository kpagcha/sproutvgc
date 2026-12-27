# Team builder: redesign

The team builder (`/tools/team-builder`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-27.

In progress, on branch `redesign-team-builder`: phase 1 settled by the owner on 2026-12-27. What stands out: **the team's gaps**, each panel's verdict. Strong color: red and green for
the types' weaknesses and resists, the win rate and a broken rule; yellow for the Pokémon that Mega Evolves, gold for the open team and
the charts' views; orange for points left to spend; blue for the panels' bands, the team on the charts, and links.

Every phase, side by side: [its artifact](https://claude.ai/artifact/EHQEHmbHAW9U7kg3EGqDUt), private to the owner. Before and Phase 1 so far. What
makes it is in `notes/scratch/team-builder-phases/` (untracked, in the main checkout): `shots.mjs` takes a phase's screenshots, `webp.cjs` converts them.

## Decided by the owner

2026-12-27:

- The gaps are the page's answer.
- **Slots outlined, with no pencils**: a part shows it's a button under the pointer, and is a dashed box until picked. Not a compact set
  of chips, which looks less like a team sheet.

## Phase 1: what changed

- Slots: parts in the text's color rather than a link's, moves on cells, hairlines between parts, stat bars in a softened blue.
- Speed, Bulk and Power: the outlined cards are parts under heading strips; the verdict is a bold line, with no box or colored edge.
- Their charts: the meta gray in every lane, the team's average blue, as on the tiers (entry 41). They were orange and violet, each
  category's own color.
- Tournaments: its numbers unboxed, the closest teams rows with a hairline between.
- Saved teams on cells, the open one gold. Share and Most common are quiet buttons.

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

## What's left

- Phase 2 to offer.
- The pickers, menus and dialogs wait for step 3.
