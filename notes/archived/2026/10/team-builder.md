# Team builder

`/tools/team-builder` (a `soon` route in `src/router.ts` and `src/lib/areas.ts` until now).

## Version 1: setting up a team

### Layout

- Six slots laid out like a tournament team's sets (`TeamSets`: sprite + name + types + item in the head band, then
  ability · nature, then four moves two by two). An empty slot is the same card with placeholders: a blank sprite,
  "Pokémon", "Item", "Ability", "Nature", "Move" ×4, each a button.
- Tapping a placeholder (or a filled field, to change it) opens the picker for that category: the same search the meta
  pages have, with usage shares where the meta has them. On wide screens a drawer from the side the slot leaves free,
  over a backdrop dimming all but the slot; on phones a dialog (`ModalDialog`).
  - Pokémon: the rankings' list (`FilterSearch` with type / ability / move / item terms, by usage), then every other
    legal Pokémon of the regulation.
  - Moves: the Pokémon's movepool as its meta page's `MoveTable` (shares, its whole movepool, search and filters).
  - Items: the meta page's item list by share, then every other item (any Pokémon can hold any), by category.
  - Abilities: the ones it can have, by share.
  - Nature: by share for the Pokémon (as `ShareSplit`), then all 25, with what each raises/lowers.
- Stats and stat points: folded at the slot's foot, folded at first; folded, a line saying how many points are left to
  spend while any are. Unfolded, the meta page's "Most common spreads" card made interactive: a row per stat (its
  points, the stat they give, the nature's ↑/↓), 32 per stat at most, 66 in all (Showdown's Champions mod: `evLimit =
66`, `MAX_POINTS = 32`), its common spreads in a drop-down.
  - Why 66 and not 65: a mainline 252/252/4 spread comes over from HOME as 32/32/1 (the first point of a stat 4 EVs,
    the rest 8 each), 65; Champions' 66 leaves a 32/32 spread 2 points, not 1.
  - Nature rounding: a stat is floor((base + points + 20) × 1.1 or 0.9). The raised stat's point taking base + 20 +
    points from …9 to …0 adds 2; the lowered stat's point taking it from …0 to …1 adds nothing. Every tenth point,
    3 or 4 of the 32 each: marked on the bars (`pointGains`).

### Import / export

- Export: `teamPaste` (`src/lib/pokepaste.ts`), extended with an `EVs:` line (Showdown's Champions sets keep stat
  points in `evs`: `EVs: 2 HP / 32 Atk / 32 Spe`) and a Mega as the Pokémon holding its stone. Copied with `CopyPaste`.
- Import: parse a Showdown paste (species, `@ item`, `Ability:`, `EVs:`, `Nature`, `- move`), names matched against the
  dex in English; what doesn't match is reported, not silently dropped. EVs over 32 (a paste from a mainline game)
  reported too.

### Saving

- Teams saved in this browser as they're edited (`sproutvgc.teams.v1`), a list on the builder's page: name, its six
  icons, open / rename / duplicate / delete. Starring one pins it to the top of that list; not among the site's
  favorites (no `FavoritesPanel` / `FavoritesMenu`).
- No URL sharing in v1 (see below). Since built with accounts: `notes/archived/2026/12/accounts.md`.

## Future ideas

- **Defensive profile**: the team's weaknesses and resistances by type, a grid of the six against the 18 types (the
  matchups page's defending side, per member, with totals: how manyo weak / resist / immune per type). Abilities that
  change it (Levitate, Flash Fire, Thick Fat…) and Tera-less, Mega forms.
- **Offensive coverage**: which types the team's attacking moves hit super-effectively, and which none of them do;
  STAB vs. coverage moves.
- **Physical / special leaning**: attackers by category (moves and the stat points / natures behind them), and the
  defensive side: is the team bulkier physically or specially.
- **Speed**: the team on the speed tiers (each member as "yours"), Trick Room / Tailwind modes, how many outspeed the
  meta's top 50.
- **Meta matchups**: the top Pokémon of the meta shown and how the team handles them (their common moves' damage, who
  checks them); threats list.
- **Teammate suggestions**: from the meta's teammates data, Pokémon often paired with those on the team.
- **Field support**: what the team sets (weather, terrain, Tailwind, Trick Room, screens, redirection, Fake Out, Wide
  Guard) and who benefits.
- **Validation**: Item Clause (no two of one item), Species Clause, one Mega per battle, legal moves / abilities;
  shown on the team, not blocking.
- **Damage calc** hand-off: a member against a meta Pokémon's common set, once the calculator exists.
- **Sharing**: the team in the URL, so a link opens it; pokepast.es upload.
- **Compare** a team against a tournament team or one of its builds.
