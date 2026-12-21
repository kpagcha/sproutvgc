# Hit map: damage solver experiment

Dec 4, 2026 · @Pablo

## Summary

The damage solver now has a **Hit map**: the speed solver's Speed map read for damage. It lives on the branch `hit-map` as commit `e25e86b`; `main` is untouched.

For each pair of stats the hits are about (an attacker's Atk or SpA against a defender's HP and Def or SpD), it draws the attacker's stat on one axis and one lane per defender build, lit green where what you entered happens. It's an experiment: it type-checks, lints and passes the text check, and was looked at in Chrome.

## What it shows

The map sits at the top of the solver's What fits, above the answers, whenever one side of a hit has something worked out.

| Part            | What it is                                                                                                                                                                                                            |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tabs            | One map per stat pair, e.g. "\[icon\] Atk → \[icon\] Def" and "\[icon\] SpA → \[icon\] SpD" when hits go both ways. One pair, no tabs.                                                                                |
| Top rail        | The attacker's stat, Min− to Max+. A known attacker is a diamond with its value; one worked out has its builds as bars, taller the more common.                                                                       |
| Lanes           | One per defender build, frailest first, labelled with its HP and Def (or SpD) points and the nature's chevron. Green where what you entered happens, brighter the more damage rolls fit.                              |
| Lane end        | That build's chance against the attacker's builds.                                                                                                                                                                    |
| Guides          | Faint dashed lines down the lanes at the attacker's most common builds (solid for a known attacker).                                                                                                                  |
| Reading a value | Hover, tap, drag or use the arrow keys: a line runs down every lane, each lane end shows its chance at that value, and a line under the map gives the points reaching it at each nature, e.g. "165 Atk ⏷✕ · 20 · ⏶5". |

The lit part of each lane moves right as the defender gets bulkier, so the map reads as "how much Atk this much bulk takes". Several hits on the same stat pair count together on one map.

On phones the label and percentage columns narrow, the tabs slide sideways on one row, and a tap reads a value.

## How it's worked out

The maps are computed after the solver's answer is in, a slice at a time like the rest of the solver, so the page never freezes.

1. **Group the hits.** Each hit by your Pokémon or the opponent (no partners, no move order) is grouped by attacker, attacking stat and defending stat. Moves using an odd stat (Foul Play, Body Press, Gyro Ball, Eruption and the like) are left out.
2. **Build the axis.** Every value the attacking stat can take: each point from 0 to 32 at a lowering, neutral and raising nature, about 70 to 99 distinct values.
3. **Pick each side's builds.**
   - Known side: its own set.
   - Opponent worked out, with meta data (its own or its base forme's): the answer table's spreads, weighted by share.
   - No data, or your Pokémon worked out: the benchmarks (HP 0 or 32; the other stat at Min−, 0, Max, Max+), counted alike.
   - Defender builds alike in HP, the defending stat and its nature effect are merged.
4. **Ask the calc.** For each lane and each axis value, the calc's damage rolls give the share fitting what you entered, multiplied across the pair's hits. The defender's HP before the hit is respected (yours in HP, the opponent's in percent).
5. **Chances.** A lane's chance is its fit averaged over the attacker's builds by weight; each attacker bar is shaded by its fit averaged over the lanes.

If the opponent's item is worked out, the map uses its most-run item.

## Files changed

| File                             | Change                                                                                                                                       |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/hitMap.ts`              | New. Groups the hits by stat pair, builds the axis and lanes, asks the calc, works out the chances (`hitMaps`, a generator for `runSliced`). |
| `src/components/HitMap.vue`      | New. Draws the map: tabs, rail and marks, lanes as hard-edged gradients, the read line, the points-per-nature line; phone layout.            |
| `src/components/CalcReverse.vue` | Starts the map job once the answer is in, picks each side's builds, shows the map above the answers.                                         |
| `src/i18n/en.ts`                 | One string: "Hit map".                                                                                                                       |

Your own uncommitted edits to `src/App.vue` and `src/components/MetaCard.vue` were left out of the commit.

## How it was checked

Type-check, lint and the text check pass. In Chrome, on the dev server:

| Case                                                                          | Result                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Rillaboom's High Horsepower KOs Mega Heatran, Heatran worked out (wide)       | One map. 0 HP / 0 Def is lit across the whole Atk range; bulkier lanes start later and paler; 32 / 32 at +Def never fits. Hovering 165 Atk gave 100%, 100%, 100%, 69%, 44%, 0%, 0%, 0% down the lanes. |
| The same plus Heatran's Heat Wave taking 120 HP, both sides worked out (wide) | Two maps, tabs "Atk → Def" and "SpA → SpD". The SpA map shows the exact 120 HP fitting only a few Rillaboom SpD builds.                                                                                |
| Phone width, 390px                                                            | Checked through the page's layout: no sideways scroll (374px content in 389px), the read surface lines up with the lanes, the tabs slide, a tap reads a value.                                         |
| Dark theme                                                                    | Checked through the page's layout: its colors apply.                                                                                                                                                   |

Partway through, Chrome throttled the window (every page, Credits included, ran at 2 frames a second), so screenshots timed out. The phone and dark checks were done by measuring the page rather than by eye; they're worth a look on a real phone.

## Limits and next steps

- **Each map uses only its own hits.** The other maps' hits don't yet narrow its builds; the nature ties a side's maps together, which is the hard part.
- **Not mapped:** hits with a partner, the move order, and moves using odd stats.
- **Your worked-out stats** show as the eight benchmark builds, not every build.
- **A worked-out opponent item** uses its most-run item rather than each likely one.
- **Not on main.** Merge `hit-map` once it's been looked at, or ask for changes first.
