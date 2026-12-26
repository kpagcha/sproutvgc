# Speed order: redesign

The Speed order (`/tools/compare-speeds/order`). The whole site's redesign is in [handoff.md](../handoff.md); the page it's a tab
of, in [speed.md](speed.md). Written 2026-12-26.

Phase 1 built, with the owner. What stands out: **the order they move in**, so the place in it is the row's largest type. Strong color:
only what's switched on (Trick Room, the picks in an open editor).

`SpeedLineup`, `SpeedLanes` and `SpeedAddSecond` are also on the Speed comparison with more than two Pokémon, so what's
changed here changes there.

## Decided by the owner

2026-12-26: all three phases, each shown before the next.

## The audit

From the code and screenshots. What phase 1 did about each:

1. The list was five outlined boxes with a 2px outlined badge in each, and no shadow though it's the page's main panel. One panel now, a
   hairline between rows; the place a large number without a box.
2. The Speeds started wherever the name ended, and a tie's wider badge pushed its row along. Speeds are a column on wide screens, the
   place too.
3. "Add a Pokémon" was a dashed field in a panel of its own. It's the Add slot, right under the list.
4. At 20, adding looked possible: a raised button that answered with a red message. The slot now says the list is full.
5. The line at the bottom ("Any Pokémon, each with its build…") said what the page shows, and on an empty page said it twice. Gone.
6. Rows had no hover, and the lanes' focus ring was in a side's color. Both by the states' table now.
7. The lanes' hint led with how to point ("Hover, drag or tap"). It's "Select a Speed on any lane…".

Left for phase 2, as they're about the looks and layout:

8. The Speed map repeats the list: the same Pokémon, in the same order, with the same Speeds, a screen further down.
9. The lanes' diamonds aren't the comparison's race; under Trick Room they run the other way from it, first at the left.
10. On phones a lane is about 75px tall, most of it empty.
11. At 360px a name goes, and with several modifiers on the last ones are cut to an ellipsis.
12. An open row says its name and Speed twice, in the row and again in the editor.
13. Up to five rows pile up at the top of the screen, and at the bottom, with none of them open.
14. Taking one out is three steps: open it, its menu, Clear.

## Links to look at

After the dev server's address.

```
Empty (after Reset all)
/tools/compare-speeds/order

Five
/tools/compare-speeds/order?list=garchomp.up.32,whimsicott.up.32,incineroar.neutral.0,basculegion.neutral.32,kingambit.neutral.4

Ties
/tools/compare-speeds/order?list=garchomp.up.32,garchomp.up.32,incineroar.neutral.0,basculegion.neutral.32,sneasler.neutral.14,whimsicott.up.32

Modifiers and Trick Room
/tools/compare-speeds/order?list=garchomp.up.32.tailwind_scarf.1,whimsicott.up.32,incineroar.down.0.paralysis_ironball.-2,basculegion.neutral.32.tailwind,kingambit.neutral.0,sneasler.up.32&trickroom=1

Full, 20
/tools/compare-speeds/order?list=garchomp.up.32,whimsicott.up.32,incineroar.neutral.0,basculegion.neutral.32,kingambit.neutral.0,sneasler.up.32,dragonite.neutral.32,sylveon.neutral.0,farigiraf.down.0,archaludon.neutral.16,charizard.up.32,venusaur.neutral.32,tyranitar.neutral.8,excadrill.up.32,pelipper.neutral.0,sinistcha.down.0,gengar.up.32,aerodactyl.up.32,milotic.neutral.10,hatterene.down.0

The comparison, two against three
/tools/compare-speeds?a=garchomp&anat=neutral&apts=32&a2=incineroar&a2nat=neutral&a2pts=0&b=basculegion&bsets=1&b2=whimsicott&b2sets=1&b3=kingambit&b3sets=1
```

## Checked, and not checked

Phase 1, 2026-12-26, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll; light and dark at 1100 and 390; simulated
touch; empty, one, five, ties, modifiers with Trick Room, 20; an editor open and stuck; a Speed read; opening by keyboard; reordering
once folded; the picker opened from the slot. The comparison with two against three.

Not checked: a Pokémon picked from the slot to the end, the rows' slide (the shots had motion reduced), the modern artwork, the
longest names, a real phone, Firefox, Safari, a screen reader, contrast measured on the page.
