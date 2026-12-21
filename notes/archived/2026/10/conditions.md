# Conditions category: research and plan

Internal notes, untracked (excluded through `.git/info/exclude`). Written 2026-10-02, when the Conditions category was
designed and then **paused** in favor of another category. Nothing here exists in the code yet.

What applies to every category (architecture, Showdown's Champions mod and its pitfalls, `@pkmn/dex`, the
generation script, regulation updates, build order) is in [dex-data](../../../reference/dex-data.md). Read it first.

## Status

**Built** (2026-10-03, autopilot, commit 8e39280): see [autopilot-log](autopilot-log.md#conditions-commit-8e39280).
The plan below is kept for reference.

## What a condition is

Whatever a move, ability or item leaves behind on a Pokémon, its side, a slot, or the field. There's no official
list. Subkinds (agreed taxonomy, one category with subkinds since they share a page layout):

| Subkind  | Applied as (Showdown)            | Examples                                              |
| -------- | -------------------------------- | ----------------------------------------------------- |
| status   | `status` (effectType `Status`)   | BRN, PAR, PSN, TOX, SLP, FRZ                          |
| volatile | `volatileStatus`                 | confusion, flinch, Taunt, Encore, Leech Seed, Yawn    |
| side     | `sideCondition`                  | hazards, Reflect, Light Screen, Aurora Veil, Tailwind |
| slot     | `slotCondition`                  | Wish, Healing Wish, Lunar Dance, Future Sight         |
| field    | `pseudoWeather`                  | Trick Room, Gravity, Magic Room, Wonder Room          |
| weather  | `weather` (effectType `Weather`) | sun, rain, sandstorm, snow, primal weathers           |
| terrain  | `terrain`                        | the four terrains                                     |

Doubles matters (see memory "competitive-is-doubles"): side and field effects (Tailwind, Trick Room, screens,
redirection, Wide Guard) are first-class, not an afterthought.

## Sources

The **availability** of conditions is derived; their **definitions** come from Showdown (its conditions table, or
the `condition` block inside the move that creates them: Tailwind, Reflect); their **text** is ours.

A condition's sources are:

1. **Moves**: declarative, so reliable. `status`, `volatileStatus`, `sideCondition`, `slotCondition`,
   `pseudoWeather`, `weather`, `terrain`, including **secondary effects** (Scald's burn, Fake Out's flinch) and
   **self effects** (Outrage's lock-in).
2. **Abilities**: imperative code (Static paralyzes, Drizzle sets rain). Found by scanning handler source for
   `trySetStatus('x')`, `setStatus`, `addVolatile('x')`, `setWeather('x')`, `setTerrain`, `addSideCondition`,
   `addPseudoWeather`. Less exact: the script prints its findings for review.
3. **Items**: same as abilities (Flame Orb burns, Toxic Orb poisons).
4. **Other conditions** (second-level sources, chains): Toxic Spikes poisons on switch-in, Yawn puts to sleep. The
   script must follow these: Toxic Spikes counts as a source of PSN/TOX, Yawn of SLP. (Sticky Web lowers Speed, a
   stat change, not a condition.)

## Availability

Derived from the regulation roster (see [dex-data](../../../reference/dex-data.md#availability-derived-from-the-regulation-roster)):

```
available moves, abilities and items
  → conditions they cause
  + conditions caused by those conditions (chains)
```

A condition exists in Champions if at least one source is available (if Perish Song and Perish Body were both gone,
the perish count would be too). Engine internals with no source of their own (stall counter, `gem`,
`twoturnmove`, `rolloutstorage`, `dynamax`...) drop out automatically.

## Champions changes to conditions

From the mod's `conditions.ts`. Condition pages must show these, not main-game values:

- **PAR**: a 1-in-8 chance of being unable to move (main games: 1 in 4).
- **SLP**: lasts 2 or 3 turns (`sample([2, 3, 3])`: a 1-in-3 chance of waking on the second turn).
- **FRZ**: a 25% chance to thaw each turn, and it always thaws by the third turn.

## Conditions in `@pkmn/dex`

All resolve (statuses `effectType: 'Status'`, weather `'Weather'`, volatiles, terrains, Trick Room, Gravity,
Tailwind, Reflect, hazards, Follow Me, Helping Hand, Substitute), but:

- **Descriptions are empty** (`desc`, `shortDesc` = `""`); the text lives on the move that causes the condition
  (Reflect's move `desc` is a full paragraph).
- **Statuses have no display names** (`par` is named `"par"`, `confusion` is `"confusion"`).
- **The subkind isn't labeled**, only inferable from hooks like `onSideResidualOrder`, `onFieldResidualOrder`.
- **Engine internals** are mixed in (`choicelock`, `stall`, `rolloutstorage`, `dynamax`).

So it's a cross-check (does the ID exist, which move sets it), not a content source.

## Which conditions get a page

Rule (proposed): **a condition gets its own page when more than one source causes it or interacts with it, or when
it lasts across turns in a way you'd want to look up.** Otherwise it's explained on its move's page.

- Pages: confusion (many moves; Own Tempo, Persim Berry), trapping (many moves and abilities; Ghost immune),
  Tailwind (Wind Rider), the weathers.
- No page: Perish Song, Stockpile, Destiny Bond (each is just its move).

Neither Smogon's nor Showdown's dex has a conditions category: they explain these on move pages.

Size: the hand-picked first cut was ~30; with the rule, ~40–50; the complete catalog is ~130. The final list should
come from the generated data, then the rule applied.

**First cut (~30, hand-picked, doubles-weighted)**:

- Status: BRN, PAR, PSN, TOX, SLP, FRZ (TOX isn't a separate entry in `dex.ts` yet: `psn` covers both today)
- Volatile: confusion, flinch, Taunt, Encore, Leech Seed, Yawn, Substitute, Follow Me's redirection, Helping Hand
- Weather/terrain: sun, rain, sandstorm, snow, the four terrains
- Field: Trick Room, Gravity
- Side: the four hazards, Reflect, Light Screen, Aurora Veil, Tailwind, Safeguard, Wide Guard

**Likely additions under the rule**: partial trapping, infatuation, Heal Block, Disable, Torment, Magic Room,
Wonder Room, Quick Guard, the primal weathers (all filtered by Champions availability).

**The rest (~100), for reference**:

- Volatile, move restrictions: Disable, Torment, Heal Block, Embargo, Throat Chop, Imprison
- Volatile, countdowns and curses: Perish Song, Curse, Nightmare, Salt Cure, Syrup Bomb
- Volatile, healing: Ingrain, Aqua Ring
- Volatile, boosts and self-effects: Focus Energy, Laser Focus, Charge, Stockpile, Minimize, Defense Curl, No Retreat
- Volatile, grounding/airborne: Magnet Rise, Telekinesis, Smack Down's grounding
- Volatile, trapping: the trap, partial traps (Bind, Wrap, Fire Spin...), Octolock
- Volatile, redirection/protection: Rage Powder, Spotlight, the Protect family, Destiny Bond, Grudge, Magic Coat
- Volatile, locked in/charging: Outrage-style lock-in, Choice lock, Uproar, Rollout, recharging, two-turn moves
- Volatile, mechanics: infatuation, Transform, Tar Shot, Glaive Rush, Electrify, Powder, Gastro Acid, Commander
- Field: Magic Room, Wonder Room, Fairy Lock, Ion Deluge, Mud Sport, Water Sport, primal weathers, hail (older games)
- Side: Mist, Lucky Chant, Quick Guard, Mat Block, Crafty Shield, Pledge combos (Rainbow, Sea of Fire, Swamp)
- Slot: Wish, Healing Wish, Lunar Dance, Future Sight, Doom Desire

## Kinds already assigned in `dex.ts` (judgment calls)

- **Conditions**: the terrains, Gravity, the hazards. `field: electricterrain 1.3×` is the active terrain; Flying
  being immune to `spikes` means the hazard.
- **Moves**: Leech Seed (Grass is immune to the move), Salt Cure, Magnet Rise. Salt Cure and Magnet Rise could
  become volatile conditions once the category exists: a one-word change per entry in `typeinfo.ts`.

## Generation script: the conditions steps

On top of the shared steps in [dex-data](../../../reference/dex-data.md#the-generation-script-planned), which produce the roster and
the availability of moves, abilities and items:

1. **Collect conditions** with an available source (the four kinds above), following chains.
2. **Subkind** from how each is applied (the table above).
3. **Sources** listed per condition, with their availability.
4. **Champions flags**: compare each condition's code with and without the mod (today: PAR, SLP, FRZ). The new
   numbers are read by hand into the curated data.

## Build order

The generation script first, because conditions are derived from moves, abilities and items. Those categories only
need to exist as minimal generated data, not as full categories.

1. **Generation script**: roster → moves, abilities, items (availability + condition links) → conditions.
2. **Conditions** (the shared build order in [dex-data](../../../reference/dex-data.md#build-order-for-any-category)):
   1. **Data**: `src/data/conditions.ts` (moved out of `dex.ts`), curated over the generated data: subkind,
      duration, numbers (burn: 1/16 HP and halved Attack; Champions values for PAR, SLP, FRZ), sources as refs.
   2. **Text**: `src/i18n/en/conditions.ts` and `es`, lazy-loaded. Conditions would be the first category with
      text, so this is where i18n lazy loading gets designed.
   3. **Pages**: `/conditions` (grouped by subkind) and `/conditions/:id` (description, numbers, sources).
      Register `PAGES.condition`: every condition mention on the type and matchup pages becomes a link.
   4. **Links in the other direction**, derived from `typeinfo.ts`: who's immune ("Fire types can't be burned"),
      what gets past it (Corrosion), type interactions.
   5. **Navigation**.
3. **Moves, abilities, items**, one at a time, extending the generated data.

## Open questions

- Confirm the first-cut list, or the inclusion rule, against the generated data.
- Salt Cure and Magnet Rise: move or volatile condition?
