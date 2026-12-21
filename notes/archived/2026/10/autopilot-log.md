# Autopilot log (2026-10-03)

Decisions made on my own while the user was away, for review. Branch `feat/dex-categories`, local commits only.

## Generator (commit 38c476b)

- **PP** is shown as Champions computes it (`calculatePP` in the mod's scripts: PP capped at 20, then PP Ups always
  applied: 10 → 12, 5 → 8, 20 → 20). If the game shows something else, change `pp` in `gen-data.ts`.
- **Sheets as lossless WebP via `sharp`** (dev dependency). pngjs wrote RGBA PNGs bigger than Showdown's whole sheet
  (415 KB for 390 icons); WebP lossless: 91 KB (Pokémon), 21 KB (items). Exact pixels.
- **Sprite pinning**: Showdown's sprites aren't versioned. `sources.json` gets `sprites` (fetch date, keys the cache
  in `node_modules/.cache/sprites/<date>/`) and `client` (commit of pokemon-showdown-client whose
  `BattlePokemonIconIndexes` table places formes on the sheet; read as data with a regex, not executed).
- **11 new Megas have no gen5 sprite** on Showdown (any set: gen5, dex, home, ani all 404): Raichu X/Y, Staraptor,
  Scolipede, Scrafty, Eelektross, Pyroar, Malamar, Barbaracle, Dragalge, Falinks. They get `noSprite: true` and their
  page shows the (correct) icon scaled up instead of the base species' sprite, which would be misleading.
- **gen5 sprites** go to `public/sprites/pokemon/<id>.png` (1.8 MB, 379 files), loaded by URL. Not hashed by Vite.
- **Prevo/evos** keep only legal Pokémon (unavailable ones have no name or page).
- **Cosmetic formes** (Vivillon patterns, Alcremie, Florges colours, Furfrou...) are legal entries in Showdown's
  roster; flagged `cosmetic: true`.

## Pages (commit 66b0480)

- **Not checked in a browser** (standing rule: ask first; you were away). Verified by `npm run build` (check-text,
  vue-tsc, vite) and lint only. First thing to do on return: `just dev` and click through /pokemon, /moves, /items.
- **Route names**: lists `pokedex`, `moves`, `items`; entries `pokemon`, `move`, `item` (PAGES uses the entry ones).
- **Nav**: Pokémon · Moves · Abilities · Items · Types · Settings. Quiz highlights Types; no quiz link in the header
  any more (it's in Types' quick links and the home card).
- **Pokémon list hides cosmetic formes** (Vivillon patterns etc.); they're under "N other looks" (collapsed) on the
  species' page. Megas and other formes are listed.
- **Learnsets**: battle-only formes (Megas, Aegislash-Blade) show their base forme's moves if they have none of their
  own. A move's "Pokémon that learn it" leaves out battle-only and cosmetic formes (they'd repeat their species).
- **Abilities shown with Showdown's slots**, the hidden one marked "(hidden)". I don't know whether Champions still
  distinguishes hidden abilities; drop the tag if not.
- **Stats**: base stats with bars (Showdown's hue scale, bar full at 200) and total. No level-50 stat ranges yet
  (Champions' formula: HP = base + SP + 75, others base + SP + 20, then nature; see the mod's `statModify`).
- **Move flags** shown as chips with an explanatory tooltip; the tooltips are plain messages (`move.flagTip.*`)
  naming abilities/items by hand, only ones the regulation has (Wind Rider, Dancer, Heal Block, Magic Coat, Safety
  Goggles aren't in M-C). These won't update themselves on a new regulation.
- **Targets** phrased for doubles (`move.target.*`): "normal" = "One adjacent Pokémon", "any" = "Any other Pokémon".
- **Spread moves** get a note about 0.75× damage.
- `ability.row.*`/`ability.interactions` renamed to `entry.row.*`/`entry.interactions` and the section extracted to
  `RefInteractions.vue`, now on ability, move and item pages.
- The ability page's Pokémon list now uses icon chips (`PokemonChips`).
- **Bundle**: the icon sheets are separate assets; `pokemon.data.json` (16 KB gz) loads with any page showing
  Pokémon icons; learnsets (27 KB gz) only on Pokémon and move pages.

## Move and item descriptions (commit 0ac8c30)

- **How they were made**: not prose rewritten one by one. `notes/scratch/draft-desc.mjs` drafts each entry from
  Showdown's text ("Pokémon" spelled out, markers for every entry the regulation has, matched on whole names against
  every name in the game so "Heal Block" doesn't become "Heal {move:block}"; names shared by two categories, like
  Metronome, stay plain; lists of entries drop the ones the regulation lacks; `long` dropped when it repeats `short`
  or is "No additional effect."). Then `notes/scratch/fix-desc.py` applies hand fixes (global removals of Gen 9-only
  mechanics, per-entry rewrites). `notes/scratch/redraft.sh <category>` reruns both. All in `notes/` (untracked):
  keep or bin them; they're not needed once the text is maintained by hand.
- **Champions-specific rewrites**: Belch (no Berry needed: the mod drops its `onDisableMove`), Milk Drink (targets
  the user or an ally), Trick Room (no underflow, per the mod's `getActionSpeed`), Eject Button (the mod no longer
  cancels the attacker's own switch), Night Shade/Seismic Toss (50 damage), OHKO moves (accuracy fixed at 30%/20% at
  level 50). Removed everywhere: Terastallization, Max/G-Max, Sky Drop, Utility Umbrella, Power Herb, Grip Claw,
  Loaded Dice, Strong Winds, primal weathers, Camouflage/Nature Power/Secret Power sentences, trade evolutions.
- **Mega Stones**: one uniform line, "Lets {pokemon:X} Mega Evolve into {pokemon:X-Mega}", built from items.data.
- **Not verified against the games**: only Showdown's mod code. Other mod changes (Encore's action override,
  Disable vs Gigaton Hammer, Stuff Cheeks selectable without a Berry) are not reflected in the text.
- Spanish: none (as decided); the app falls back to English.

## Conditions (commit 8e39280)

- **Generated sources** (`scripts/conditions.ts`, `conditions.json`): declared move fields plus a regex scan of the
  code of moves, abilities and items (and the conditions inside them, so Toxic Spikes counts for poison). 97
  conditions have a source in M-C. The code scan is heuristic; spot-check sources on the pages.
- **49 with a page** (`src/data/conditions.ts`): statuses (BRN, PAR, PSN, TOX, SLP, FRZ); volatile: confusion,
  flinch, infatuation, bound (partial trapping), can't escape (Mean Look etc.), Heal Block (Psychic Noise), locked
  into a move (Outrage etc.), recharging, Taunt, Encore, Disable, Torment, Leech Seed, Yawn, Substitute, Protect,
  Follow Me, Rage Powder, Helping Hand, Charge; side: Tailwind, Reflect, Light Screen, Aurora Veil, Safeguard, Wide
  Guard, Quick Guard, the four hazards; field: Trick Room, Gravity, Magic Room, Wonder Room; the four weathers and
  four terrains. Left out (explained on their moves): Perish Song, Destiny Bond, Stockpile, Ingrain, Aqua Ring,
  Focus Energy, Dragon Cheer, Magnet Rise, Salt Cure, Smack Down, two-turn moves, choice lock, slot conditions (Wish,
  Healing Wish, Future Sight), Fairy Lock...
- **IDs**: Showdown's, except the weathers keep ours (sun, rain, snow → `showdown: 'sunnyday'` etc.).
- **Names**: conditions named after a move take the move's generated name (`named: 'move'`); `names.condition` in
  en/es only has the rest, typed so a missing one is a compile error. **Status names changed from "BRN"/"QUE" to
  "Burn"/"Quemadura"** etc. (this shows on the type pages too). Spanish names I chose for non-move conditions:
  Quemadura, Parálisis, Envenenamiento, Envenenamiento grave, Sueño, Congelación, Confusión, Retroceso,
  Enamoramiento, Atrapado, Sin escapatoria, Anticura, Movimiento fijado, Recargando. English: Bound, Can't escape,
  Locked into a move, Recharging are mine too. Check against the games.
- **Text**: our own English (`src/i18n/en/conditions.ts`, no `source` hash: Showdown has no condition text, so no
  drift check). Champions numbers: PAR 1/8, SLP 1–2 turns (1/3 vs 2/3), FRZ thaw 1/4 per try and by the 3rd try,
  Trick Room without underflow, Unseen Fist through Protect at 0.25× (verified in the mod's code). No Spanish.
- **Availability**: `available.json` gains `conditions` (Showdown IDs); `available(condition(x))` is now real, so
  check-text checks condition markers against it.
- No nav link (as decided); home card and search include conditions; entry pages lead back to /conditions.
- Type page entries for conditions are now links (PAGES.condition).
