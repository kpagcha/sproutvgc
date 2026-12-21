# Damage calculator: battle-state mechanics (priority, targets)

Where things stand (2026-10-28) and what's left. Resume from "Next" below.

## Done (uncommitted as of writing; commit before continuing)

- `priorityOf(f, move, field)` in `src/lib/damage.ts`: a move's priority in the battle, hand-written from Showdown's
  `onModifyPriority` handlers (read in the cached checkout, `node_modules/.cache/showdown/<commit>/data/*.ts`):
  - Grassy Glide +1 in Grassy Terrain from a grounded user (`moves.ts`, `grassyglide.onModifyPriority`).
  - Gale Wings +1 to Flying moves at full HP; Prankster +1 to status moves; Triage +3 to `heal`-flagged moves
    (`abilities.ts`).
  - `grounded()` mirrors `Pokemon.isGrounded` (`sim/pokemon.ts:2148`): Gravity or Iron Ball → grounded; else not if
    Flying-type, Levitate, Air Balloon (items ignored under Magic Room). Magnet Rise / Telekinesis / Smack Down /
    Ingrain left out: the calc can't set them.
  - Used by: `orderOf` (Payback / Bolt Beak / Analytic order), `oneOnOne` (who moves first), `Hit.priority` (set in
    `hit()`), shown by `DamageRow`'s tag and `CalcVerdict`'s lines (both read `hit.priority` now, not the move data's).
  - The Champions mod (`data/mods/champions/`) changes none of these handlers.
- The move picker (`TeamPicker` → `MoveTable`, `current` prop): the move being replaced is highlighted (accent tint) and scrolled to once its row is drawn.

## Findings (Smogon's calc, `node_modules/@smogon/calc/dist/mechanics/champions.js`)

- Damage-side conditions (~140 moves in Showdown with `basePowerCallback` / `onBasePower` / `onModifyMove` /
  `onModifyType`) are the calc's job and it already does them; don't copy those.
- The calc only changes priority for Triage and Gale Wings (`gen789.js:426`, same in `champions.js`), only to decide
  Psychic Terrain / Armor Tail / Queenly Majesty / Dazzling blocking. It has no Grassy Glide priority.
- Expanding Force in Psychic Terrain from a grounded user: the calc sets `move.target = 'allAdjacentFoes'` and pushes
  the ×1.5 (`champions.js:435`), so the spread ×0.75 applies (`champions.js:704`). **Its damage is already right.**
- Spread check is `field.gameType !== 'Singles' && ['allAdjacent','allAdjacentFoes'].includes(move.target)`. Switching
  to `gameType: 'Singles'` to drop the spread reduction is wrong: it also changes screens from 2732/4096 to 2048/4096.
- `calculate()` calls `move.clone()` (`calc.js:24`), and `Move.prototype.clone` rebuilds from `originalName` plus
  `overrides` (`move.js:124`).
- Showdown's target changes in `data/moves.ts`: only Expanding Force (Psychic Terrain), Tera Starstorm
  (Terapagos-Stellar), Curse (Ghost; status). Priority changers: `onModifyPriority` (Grassy Glide, Gale Wings,
  Prankster, Triage) and `onFractionalPriority` (Quick Draw, Stall, Mycelium Might; Quick Claw, Custap Berry, Lagging
  Tail, Full Incense) — the fractional ones are chance-based or within a bracket; not modelled.

## Next

1. **Done (2026-10-31): `spreadIn`, `Hit.spread`, `pinnedSingle`, checked by hand (Indeedee into Garchomp, 105–124
   one foe, 78–93 both).** Was: **Expanding Force's Single target toggle** (`DamageRow`'s toggle shows only for `isSpread(m)`, the static target):
   - Add a hand-written `spreadIn(move, f, field)` in `damage.ts` (static spread, or Expanding Force with Psychic
     Terrain and a grounded user), put `spread: boolean` on `Hit`, and have `DamageRow` show the toggle on
     `hit?.spread ?? isSpread(m)`.
   - Make `single` survive the calc: today `opts.single` passes `overrides: { target: 'normal' }`, which the calc's
     Expanding Force branch overwrites. Idea: give the calc a Move whose `clone` returns a copy with `target` pinned
     (`Object.defineProperty(copy, 'target', { get: () => 'normal', set() {} })`, and the same `clone` on the copy), so
     the ×1.5 still applies but the spread ×0.75 doesn't. Fragile to calc internals: comment it, and check the result
     against a by-hand number once (Expanding Force in Psychic Terrain, single: 80 × 1.5 × 1.3 terrain, no ×0.75).
   - Probably apply the same pinned-target Move for every `single`, replacing the `overrides` route.
2. **Done (2026-10-31).** `src/lib/battleRules.ts` (no imports) lists what's handled; `gen-data` warns on priority
   (`onModifyPriority`/`onFractionalPriority`), target (`move.target =`) and damaging moves' `basePowerCallback`/
   `onBasePower`/`onModifyType` not named in the calc's `champions.js` nor listed. Was: **A `gen-data` check** (as the Speed one, `scripts/gen-data.ts:739`, `changesSpeed`): list every move, ability and
   item the regulation has whose Showdown code has `onModifyPriority`, `onFractionalPriority`, or assigns
   `move.target =` (scan the handler's `toString()`), and warn about those not in hand-kept sets in the app (export
   `PRIORITY_HANDLED` / `TARGET_HANDLED` from `damage.ts`, or a small `src/lib/battleRules.ts` gen-data can import
   with jiti like `SPEED_ABILITIES`). Fractional-priority ones listed as known and not modelled.
3. CLAUDE.md: the damage calculator paragraph already mentions `priorityOf`; add the Expanding Force / single-target
   handling and the gen-data check once done.
