# Speed order: redesign

The Speed order (`/tools/compare-speeds/order`). The whole site's redesign is in [handoff.md](../handoff.md); the page it's a tab
of, in [speed.md](speed.md). Written 2026-12-26.

Done, called so by the owner on 2026-12-27, after its three phases. What stands out: **the order they move in**, so the place in it is the row's largest type. Strong color:
only what's switched on (Trick Room, the picks in an open editor).

`SpeedLineup`, `SpeedLanes` and `SpeedAddSecond` are also on the Speed comparison with more than two Pokémon, so what's
changed here changes there.

## Decided by the owner

- 2026-12-26: all three phases, each shown before the next.
- 2026-12-27: the new list and Speed map stay on the Speed comparison past a pair too.
- 2026-12-27: a pencil on Change the Pokémon.
- 2026-12-27: a drag moves no row until it's let go.
- 2026-12-27: what's open told at once from the rest of the list, dark above all.
- 2026-12-27: the open one is one compact card, its modifiers tiles with the place each gives, in place of the modifiers between the rows, which
  made opening heavy and broke the list up.
- 2026-12-27: Clear list and Reset all both stay; Reset all, which clears the other tabs' teams too, asks first past 4 Pokémon.
- 2026-12-27: a button letting go of a Speed kept on a lane, by the owner's wish: "Deselect 149", as the hint says to select one; "Unpin" was on
  no part of the page.
- 2026-12-27: sprites in the line under the list, and nothing moving in it from one lane to the next.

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

## Phase 2: the review

Built 2026-12-27, by the owner's go-ahead for all three phases. By number of the audit:

- **8, 9, 10: the list and the Speed map are one.** Each row has its Pokémon's lane, all on one Speed axis, and the icon is the runner,
  standing at its Speed as in the comparison's race. In order, they make a staircase. Further right always moves first, under Trick Room
  too. With 20 the page is a panel shorter by half.
- **11:** on phones the lane is under the name and the build, so names, points and every modifier have room.
- **12, 14:** an open row says its uninvested Speed, Change the Pokémon and Clear over its build, and no longer its name and Speed again.
- **13:** only the open row sticks. The teams' bands on the comparison still pile up.
- A Speed read on a lane draws a line through every row, grays those that move after it, and says under them the builds giving it and
  the place it would move in.
- The comparison past a pair has the same track (`SpeedTrack`) for its Speed map, what it says beside each runner instead of in a column.
  Its list and its map stay apart: there the map has every set's Speeds, and a side's color on each band.

Considered and left: dragging a runner to set its points, as in the race. It reorders the list, so it's an idea for phase 3.

## Phase 3: two ideas

Shown as a mockup, then both built 2026-12-27, by the owner's word ("let's try both").

- **Drag to overtake.** A Pokémon dragged along its lane sets its points at its nature. The rows change places once it's let go (as it
  went, at first: turned down); meanwhile the others' Speeds are lines on its lane. Under them: its place, the points it still needs to pass the next one ahead, and the way back to what it was. It took the
  place of a finger moved along a lane to read a Speed; a tap still reads one.
- **What would move it.** First each modifier stood between the rows it would move the open one between. Audited by its looks and dropped the
  same day: the gaps were the strongest shapes on the page and mostly empty, most modifiers fell in one, a sentence had to explain them, opening
  added 375px and moved the whole page for up to 900ms. Now they're tiles in the open row's card (`SpeedOrderMods`), each with the Speed and the
  place it would give, green earlier, red later; on, yellow, with what it would be off. The stage is a tile with a step either way.
- The card is the row on a cell's fill and its controls under it, ink over and under the two, with no headings: about 190px. Changing its Pokémon and
  clearing it are quiet icons in the row, on phones with their words under the tiles. "Base" went: it's the Speed with no points, not the base stat.
- While one is open the pointer reads nothing on the lanes; a tap does.
- It fades in and what's under it slides once, 170ms, by `transform` alone. Sliding heights, and scrolling to hold the row still, were what made it
  heavy. The page keeps the scrollbar's room (`scrollbar-gutter`), or it all moved sideways as the scrollbar came.
- The open row keeps its place in the list while it's changed, as before, its number saying where it moves now; closed, it goes there.
- The Speed read has a place per nature effect, given or not, and is let go 180ms after the pointer leaves a lane, so going down the lanes blinks
  nothing.
- `SpeedEditor` is the solver session's, so its headings and tiles are hidden from `SpeedLineup`. Once that's merged, better a prop of its own.

## Where things are

- `src/composables/useSpeedLanes.ts`: several Pokémon on one axis, and the Speed read.
- `src/components/SpeedTrack.vue`: one lane. `SpeedReadout.vue`: the line saying the Speed read.
- `src/lib/speedOrder.ts`: what passes the next one ahead, and each modifier's build. `SpeedOrderMods.vue`: the open one's modifiers.
- `src/components/SpeedOrderRow.vue`: a row of the order, in `SpeedLineup.vue`. `SpeedLanes.vue`: the comparison's map.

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
once folded; a Pokémon picked from the slot, with the mouse and by touch. The comparison with two against three.

Phase 2, 2026-12-27, the same sizes and states, and: a Speed read by mouse, by touch and by the arrow keys, pinned and let go; a finger
moved up on a lane scrolling the page; a Pokémon changed, cleared; Trick Room; the comparison's lanes hovered and read.

Phase 3, 2026-12-27: dragged by mouse and simulated touch, and back; a swipe up over a Pokémon scrolling the page; modifiers and stages on
and off, the open row staying put and the focus kept; Trick Room; the same sizes. With
real scrollbars, frame by frame: opening, a modifier, closing; the line under the list over 120 places of the pointer.

Last round, 2026-12-27, with `redesign` in (nothing new on it): 1100, 920, 390 and 360px, light and dark each, with one open, modifiers under Trick
Room, 20, and the comparison with two against three; the longest names the regulation has; the modern artwork; by keyboard alone; contrast
measured on the page, all text over 4.5.

Not checked: a real phone, Firefox, Safari, a screen reader.

## What's left

- `SpeedEditor`'s headings and modifiers are hidden from `SpeedLineup` by their classes and `data-part`: a prop of its own once the solver's
  redesign is in. If that renames them, look at this page again.
