# Speed tiers: redesign

The Speed tiers (`/meta/tiers/speed`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-26.

In progress: phase 1 built, with the owner. All three phases were asked for from the start; each is shown before the next.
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

Left for phase 2: 14, the whole ladder fades once one is found, yours' answer with it; 15, two modifiers' names take two lines beside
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
- `src/components/VersusPanel.vue`, `VersusLine.vue`: yours against those tapped, beside the ladder or under their rows.

## Checked, and not checked

Phase 1, 2026-12-26, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll; light and dark; yours' points dragged, stepped
and by the End key, its nature, modifiers, stage and reset; the field's cross; a Pokémon tapped; by touch, the card's sheet, its
points dragged and a Pokémon tapped; contrast measured on the page.

Not checked: a real phone, Firefox, Safari, a screen reader, the modern artwork, motion turned on, the tour's steps, the rest by
keyboard, the comparison looked at again after its editor's two additions.

Under 4.5:1, for the colors' step: white on `--accent` in dark (4.1), the data button's "New" (3.6).
