# Item tags: future idea

Written 2026-10-03. Not built; the items list groups by kind (and, if built, subcategories).

Tags on top of an item's kind: several per item, about what it does, so players can find items by the question
they're asking ("what boosts damage?", "what helps me survive?").

## Tags (~15)

| Tag                      | Examples                                                                  |
| ------------------------ | ------------------------------------------------------------------------- |
| Damage boost             | Life Orb, Expert Belt, Muscle Band, Wise Glasses, Normal Gem              |
| Type boost _(by type)_   | Charcoal, Mystic Water…                                                   |
| Choice                   | Choice Scarf (Band/Specs if a regulation adds them)                       |
| Speed                    | Choice Scarf, Quick Claw; Iron Ball lowers it                             |
| Survive a hit            | Focus Sash, Focus Band, resist berries                                    |
| Resist berry _(by type)_ | Occa, Passho, Chilan…                                                     |
| Healing                  | Leftovers, Shell Bell, Sitrus, Oran                                       |
| Cures status             | Lum, Cheri, Chesto, Rawst, Pecha, Aspear, Persim, Mental Herb, White Herb |
| Triggered boost          | the four terrain Seeds                                                    |
| Field duration           | the four weather rocks, Light Clay, Terrain Extender                      |
| Switching                | Eject Button, Red Card, Shed Shell                                        |
| Accuracy & crits         | Wide Lens, Zoom Lens, Scope Lens, Bright Powder, King's Rock              |
| Punishes contact         | Rocky Helmet                                                              |
| Single use               | every consumable: berries, Focus Sash, Eject Button, Seeds…               |
| Pokémon-specific         | Light Ball, Leek, Mega Stones                                             |

## UI

- Chips above the list, multi-select with AND (Resist berry + Fire → Occa Berry); a type filter appears for the typed
  tags; a count on each chip.
- The search box matches tag names too ("berry", "speed").
- In the URL (`/items?tag=resist&type=fire`), so filtered lists are shareable; an item's page shows its tags as
  links to the filtered list.
- Tag labels translated (en/es).

## Data

- Hand-written in `src/data/items.ts`, typed by `ItemId`, with an optional type (~125 items besides Mega Stones).
- Derivable from the generated data: berry, Mega Stone, Pokémon-specific (`itemUser`).
- `gen-data` (or check-text) warns about available items without a tag, like missing descriptions.

## Later

The same chips component suits moves: spread, priority, protection, pivot, speed control, setup, redirection.
