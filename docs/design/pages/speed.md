# Speed comparison: redesign

The Speed comparison (`/tools/compare-speeds`). The whole site's redesign is in [handoff.md](../handoff.md). Written 2026-12-26.

Done, called so by the owner on 2026-12-26, after its three phases; merged into `redesign` the same day. Taken up again and
done the same day: the race and the Speed map were one chart too many. What stands
out: **who moves first**.

The audit covers yours against the opponents only, not the Speed order nor the Solver. They share `SpeedEditor`, so what's
said of it is theirs too.

## Decided by the owner

2026-12-26:

- **One conclusion, under the setup.** It takes the place of both the verdict over the two panels and the badge under the
  Speed map.
- **The conclusion is a race** (phase 3, below), and the pair's only chart: the Speed map under it said the same, and was merged in.
- **"Every set" is a switch of its own,** not a chip among the common builds.
- **"Add another" stays a dashed slot in its side's color, under that side.** As small boxes in the toolbar it was turned down.
- **No suggested Pokémon to pick.** An empty side offered the twelve most used, each with how often yours moves first; built and
  taken out (2026-12-26). An empty side is its picker alone.

## The plan, built

The owner's two decisions are above; the rest is proposed. Numbers in brackets are [the audit's](#the-audit). A commit a step,
each shown before the next.

Built as planned, in one go. What came out differently:

- The conclusion names whoever moves first more often ("Whimsicott outspeeds Incineroar 100.0% of the time"), not always yours.
- The editor has two strips, Build and Modifiers. Nature and Speed points are cells under Build, their names inside.
- With both at one build the map has a stamp only while a Speed is read: the conclusion says the rest.
- Modifiers' points in "Outspeed the other side" lost their yellow, which is for what's on alone.
- On phones a band with the tag may leave the Pokémon's name out, its icon standing for it.

First, the handoff's step 0: the calculator's tokens and parts out of `calc.css`, nothing changing on screen. Its steps 1 and 2
(the colors everywhere, the shared controls) wait until after this page, which takes the new colors on its own, as the
calculator does. It gets a second look when the whole site switches.

1. **The editor** (`SpeedEditor`, so Speed order and the Solver change too).
   - Outlines of 1px, the modifiers as joined tiles, the points bar flat and softened, not green (4).
   - A Build or Every set switch at its top. At every set, Nature and Speed points stay in place, dashed, so the height
     doesn't change; a tap on either goes back to Build (5). Not on the Solver, which has no Every set.
   - Heading strips (6).
   - `--sel-text` on what's on. Gold for Build or Every set and the nature; bright for the modifiers, a stage not at 0 and Trick
     Room (12).
2. **The conclusion:** one face-off under the setup, as the calculator's (`CalcVerdict`), with the share and its bar, for what's
   set. The verdict, its outline and the badge go. The map's stamp stays, for the Speed read (1, 2).
3. **The sticky bar:** both Speeds, who moves first in the black tag, once the panels are scrolled past. On phones, the tag in
   the bands (3).
4. **The map and the tickets:** the map after the conclusion, then "To outspeed" as result rows on `--cell`, what's needed in
   bold, no perforated edge (8). The hint shorter, larger, in plain `--muted` (9). No colored edges on the build rows (7).
5. **Past a pair:** no colored edges on the lanes, the matchups or "Outspeed the other side"; the icon and the side's text color
   say whose it is (7). The matchups' tiles take a hover color instead of growing, with darker numbers on the pale green (11).
6. **The toolbar and the finish:** the fold arrow without its box, its target as big (10). Clear teams goes and Reset all stays,
   which also turns Trick Room off; Speed order keeps Clear list (13). Trick Room and Swap as setting boxes. Then the
   handoff's checklist, and the docs.

Kept as they are: the sides' plates, what the Speed map, the lanes and the matchups' grid show, and nothing moving while a Speed
is read.

## The audit

2026-12-26, from the code alone, not looked at in a browser. Contrasts worked out from the tokens of today.

Main:

1. With the opponent at every set, the share of first moves is said four times: the verdict's sentence, its split bar's legend
   (`SpeedShare`), the map's stamp, the badge (`SpeedDuel`). None leads.
2. On desktop the verdict is over the setup, an order that was dropped, and has a 3px colored outline round its panel's own edge.
3. The result doesn't stay in reach. Desktop has no sticky bar here, though the Solver does; the phones' bands stick, but say
   each one's Speed, not who moves first.
4. Every control in `SpeedEditor` is as loud: 2px ink and bold on the builds, nature, points, stage and modifiers. The points
   bar's green reads as a result.
5. "Every set", the opponent's default, looks like one more common build. On, it takes away Nature and Speed points, so the
   panel changes height.

Smaller:

6. Parts are headed by small capitals under a rule, not heading strips.
7. Colored left edges, dropped from the system: the build rows, tickets, matchups' heads and verdict, "Outspeed the other side",
   the lanes.
8. The tickets are buttons on a fill of about 1.13:1 in light, under the 1.2 a cell needs. Their perforated edge is decoration.
9. The hint under the tickets: about 3.4:1 in both themes, at about 10px.
10. The plate's fold arrow has a box round it.
11. The matchups' tiles grow on hover. Muted numbers on the pale green are about 4.0:1 in dark.
12. In dark, what's on keeps light text: it needs `--sel-text` once `--sel` turns bright (step 1).
13. Clear teams and Reset all overlap.

## Links to look at

After the dev server's address (`just dev-hosted`: `http://localhost:5174`). For the empty page, Reset all.

```
Your build against every set
/tools/compare-speeds?a=garchomp&anat=neutral&apts=32&b=basculegion&bsets=1

One build each
/tools/compare-speeds?a=garchomp&anat=neutral&apts=32&b=basculegion&bnat=neutral&bpts=32

Speed tie
/tools/compare-speeds?a=garchomp&anat=neutral&apts=32&b=sneasler&bnat=neutral&bpts=14

Out of reach
/tools/compare-speeds?a=incineroar&anat=neutral&apts=0&b=whimsicott&bsets=1

Everything on
/tools/compare-speeds?a=garchomp&anat=up&apts=32&amods=tailwind,scarf&astage=1&b=basculegion&bnat=up&bpts=32&bmods=paralysis&bstage=-1&trickroom=1

Two against three
/tools/compare-speeds?a=garchomp&anat=neutral&apts=32&a2=incineroar&a2nat=neutral&a2pts=0&b=basculegion&bsets=1&b2=whimsicott&b2sets=1&b3=kingambit&b3sets=1
```

## Where things are

- `src/views/SpeedCompareView.vue`: the page, its verdict (`DefineVerdict`), the sides' panels and the phones' bands.
- `src/components/SpeedEditor.vue`: a side's settings, on all three tabs.
- `src/components/SpeedDuel.vue`: a pair's Speed map, badge, build rows and tickets.
- `src/components/SpeedMatchups.vue`, `SpeedLanes.vue`, `SpeedLineup.vue`: past a pair.

## Phase 2: the review

2026-12-26, from screenshots of its states at 1100×900 and 390×800. All of it built the same day, by the
owner's word, but for 3, which became [phase 3](#phase-3-the-race).

1. The answer is off the first screen on desktop: the setup is about 620px tall. With both panels folded, everything to the map fits.
2. What it needs isn't where it's set: the points bar could carry a mark at the points that outspeed the opponent.
3. The map's diamonds could be the Pokémon themselves, standing at their Speed.
4. With one Pokémon picked, half the page is empty: the opponents most used, to pick in a tap.
5. A folded panel repeats its plate's name and Speed.
6. The builds under the map repeat the conclusion's until a Speed is read.
7. The two "Add another" rows, wide and dashed, part the setup from its answer.
8. "To outspeed" is a wide row mostly empty, a loud yellow slab once pinned.
9. Matchups takes a third of its panel, and a small share's number sits over its small square.
10. A matchup tapped still names yours when the opponent leads ("Garchomp outspeeds Whimsicott 8.4%…"), unlike the conclusion: a miss
    of phase 1.

How each came out:

- **1, 7:** the switch at the end of Build's strip, nature beside points, modifiers three to a row. "Add another" went to the
  toolbar too, and came back.
- **2:** a line on the points bar and "22+ outspeeds 143" by its name, a tap setting it (`markOf`). Against the opponent's most common
  Speed when it's at every set.
- **4:** built, then taken out by the owner.
- **5, 6:** a folded panel is its build as chips; under the map, how to read it, in the room of what a Speed read says.
- **8:** "To outspeed" as wide as its words, outlined when pinned, not yellow.
- **9, 10:** matchups' tiles one size, as deep a green as the chance; the two tapped beside them as the page's conclusion
  (`SpeedVerdict`, `bare`), named for whoever leads (`firstOf`).

## Phase 3: the race

Asked for "for funsies" once phase 2 was settled, and built 2026-12-26 from the mockup. Kept by the owner the same day.

- `SpeedRace` took the conclusion's place, the Speed map kept under it. Wrong, as the owner saw at once: two charts on one axis with the
  same bars and line, and dragging set points on one and only read a Speed on the other. Merged the same day: the track took the
  map's ranges, numbers, wash and reading, and "To outspeed" its place under it. About 240px less.
- Dragged from every set, a Pokémon goes to one build, with a way back to what it was, by the owner's wish. Dragging, tapping, going back
  and scrolling over a Pokémon tried with touch events in Chrome, not on a phone.
- The crowd at one build is an option, off to start with, by the owner's wish: gray, as it isn't counted, the runner on a post over it.
- No dash in: on a reload it read as odd, by the owner's word. They're at their places at once.
- A block picks its build at one build: shown and not pickable, they read as disabled.
- Lost with the map: trying a Speed of yours, at one build, without setting it.
- The runner stands on its crowd's block, so it covers none. The mockup's hid them.
- Never gray while standing ahead: at 138 against Basculegion, yours moves first 67% of the time but the most common, 143, is ahead of it.
- The track's axis is every Speed either could have, so dragging one never rescales it. Under Trick Room it runs the other way, so
  further right always moves first.
- Lanes as tall with a crowd or without.

## Checked, and not checked

2026-12-26, in headless Chrome: 1100, 920, 390 and 360px with no sideways scroll; light and dark; one build, every set, a tie,
out of reach, everything on, two against three; the picker's Speed step; Every set and back, the panel as tall; the sticky bar;
a Speed pinned; Trick Room and Swap. The calculator's three tabs pixel for pixel as before step 0.

Not checked: the modern artwork, by keyboard, reduced motion's opposite (the shots had it reduced), the tour's steps, a real
phone, Firefox, Safari, a screen reader, contrast measured on the page.

## What's left

- The Speed order and the Solver as pages of their own: they took the editor, the tabs, the boxes and the colors. The Solver's
  lines, its Head to head and its steps still have colored edges and the old look.
- A wide sprite (Basculegion) touches its name on the plate, as on the calculator.
