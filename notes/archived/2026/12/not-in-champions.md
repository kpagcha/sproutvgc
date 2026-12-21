# Not legal entries in the dex (handoff)

Branch: `not-in-champions`. Started 2026-12-19. **Status (2026-12-20, end of day): step 2, each generation's own data,
committed (`e959c636` generator and data, `3fcedb06` app and docs), with the owner's review changes since (games
drop-down, Not legal card, search subsections, per-generation tags and flags, "New in this generation" filter). Not
checked in the browser by Claude (the owner checked pages by hand). Not merged into main. Next: "Left to do".**

## Pinned (owner, 2026-12-20): generation tabs replace the switch

- **Available, not introduced.** An entry belongs to every generation whose games have it (Showdown's `gen1`…`gen8`
  mods, each tagging what it lacks as nonstandard; Gen 9 = Scarlet/Violet, `gen9`). The "introduced" Generation filter
  goes away.
- **The dex lists get tabs:** Champions (the default, the regulation's entries, exactly as the lists are today), then
  one per generation, named by number with two of its games (owner, so the row fits): "9 Scarlet/Violet",
  "8 Sword/Shield", "7 Sun/Moon", "6 X/Y", "5 Black/White", "4 Diamond/Pearl", "3 Ruby/Sapphire", "2 Gold/Silver",
  "1 Red/Blue". Each tab a path of its own (owner): `/dex/gen4/pokemon`, Champions' bare.
- **A generation tab shows Champions' data** (what we have now) for the entries that generation has. Each generation's
  own data (stats, types, moves, learnsets as they were) is a later project, "step 2", with links per generation on
  the entry pages.
- **Gone:** the "Show entries not in the regulation" switch, the Legality filter, the "Not legal" chip in rows.
- **Entry pages:** a quiet badge "Not legal in Champions" on Not legal ones (in place of the banner), and a line with
  the generations the entry is in, each linking to that generation's tab for now.
- **Fix:** a Not legal Pokémon's evolutions: the label's alignment with the chips, and the whole evolution family with
  its branching shape, as legal pages show it.

## Resume here

- **Git state (2026-12-20):** branch `not-in-champions`, all committed: step 1 `1917ce1a`, 2–3 `73a94fa5`,
  4 `882fdc39`, 5 `da14197c`, 6 `ac73ba3b`, 7 `5606743d`, 8 `d256c4fc`, then the generation tabs in two commits,
  `59cc1ce6` (the generator and data) and `11143fff` (the app and docs); then `4f6fde31` (the site's search,
  the dex row keeping the generation, the tab shown, Meta links in Champions' tab alone). Not merged into main; ask the owner whether to merge before step 2 or to build
  step 2 on this branch.
- **Not yet checked in the browser** (ask first; the owner's rule): see "Left to do" 1. The tab row's fit is
  untested: the owner wants it to fit the panel at a laptop width (their screenshot: about 1600px of panel), the
  tabs stretched to fill the row. Tried 0.85em/7px padding/6px gap (one tab too long), 0.8em/5px/4px (too small,
  "reduced too much"), now 0.82em/6px/5px with `flex: 1 0 auto`. Calibrate the font size there, measuring.
- **Regenerate** without network requests for tournaments: `npm run gen-data -- --offline-tournaments`. It prints
  `… N more in the dex as Not legal` per category. It also bumps "checked" dates in
  `tournaments/online/skipped.json`: `git checkout` that file after.
- **Check after every generator change:** `git status` shows changes only under `outside/` and in the script.
  Every existing generated file must stay byte-for-byte the same.
- **Verify** with lint plus `npx tsc --noEmit -p tsconfig.node.json` for the script. Use `npm run build` once app code
  is touched.
- **Ask first:** before any browser check (owner's rule). On "commit", just commit.

## After the two commits (committed 2026-12-20, a third commit)

- **The site's search finds the Not legal entries** (owner): in the home page's and the area pages' dex panels (both
  `HomeView` and `AreaView` pass `outside: true`; the home page has its own `useSearch` call, missed at first), one result per
  entry, tagged with the latest generation that has it ("8 Sword/Shield"), leading to its dex page.
  `src/components/outside/outsideSearch.ts`, loaded on demand by `useSearch`'s `outside` option (AreaView alone; the
  filters' term picker doesn't ask); the hits carry their icon style, short text and tag, so the search knows nothing
  of where they're from. A second exception to the fence (`eslint-disable` where it loads). Opening one isn't kept
  among the recent searches (`Found.outside`). The "Goal and the one hard rule" below no longer holds for the search.
- **The header's dex row keeps the generation** (`AreaNav`, `paramsOf`): `/dex/gen5/pokemon` → `/dex/gen5/moves`; the
  abilities from Gen 1/2 to Champions'. The area's menu (main nav) doesn't, for now (owner).
- **The tab shown stands out:** filled with `--sel` and a hard shadow; no bold (it shifted the row).
- **"Meta ›" beside the lists' headings** only in the Champions tab.

## Whole families on legal pages too (committed 2026-12-20, `876d8aae`)

- Owner: Vileplume's (legal) page showed no family, its relatives all Not legal. Now every Pokémon page shows the
  whole family across both sets, from a small `outside/families.json` (generator: each Pokémon in a family, its
  `prevo`, and a Not legal one's `name` and `icon` cell; 917 Pokémon, 11.6 KB gzipped), loaded by the router before
  any Pokémon page (`loadFamilies`, `familyMembers`). `evolutionTree(current)` builds from it (no `legal` flag any
  more), and `EvolutionBranch` draws a Not legal member by the name and icon it comes with, so a legal page loads none
  of the Not legal records. The earlier "legal pages show legal relatives alone" no longer holds for the family.

## Step 2: built (committed 2026-12-20, `3fcedb06` and before), decisions taken alone, for the owner to review

- **Routes:** an entry per generation, `/dex/gen4/pokemon/garchomp` (the lists' optional `:gen(gen[1-9])?` segment on
  the four entry routes, same route names), Champions' bare. Not among the pages meant to be found.
- **What a generation's page shows:** the Not legal page's layout (the `o…` branch of each view), for legal and Not
  legal entries alike, from the records as that generation had them; title badge "Gen 4 · Diamond/Pearl" in place of
  "Not legal in Champions"; no meta link, star or recent visit. Stats: **plain base stats** (no + 20, no "in the game"
  hover), Gen 1 one "Spc" row. Abilities none before Gen 3. Formes, family tree (`evolutionTree(id, has)`: members the
  generation lacks skipped, Pichu out in Gen 1, a lone one no tree), moves, learners, holders, Megas/users: that
  generation's only, links to that generation's pages (`OutsideRef`/`OutsideChips`/`EvolutionTree` `gen`, `MoveTable`
  and `ItemList` `gen` as a path part). An entry not in that generation: name, "Not in {games}." and its Generations
  line.
- **Text:** ours where Showdown's for that generation equals Champions'; else Showdown's for that generation, as it
  is. The "— From Showdown" label is gone everywhere, Not legal pages too (owner, 2026-12-20); `ShowdownText` removed. `DexText` markers in ours still link to Champions' pages.
- **Generations line → drop-down (owner, 2026-12-20):** `GenLinks` is gone. Tried the lists' tab row atop the page
  (in the panel, then above it): unbalanced, three rows of navigation. Now `GenMenu`, a drop-down after Favorites in
  the back row (`back-after-<route>` slot in `App.vue`, teleported): button "6 X/Y" / "Champions", options Champions
  then the entry's generations newest first, current marked. Nothing for an entry in no generation. The title's
  generation badge dropped (owner: redundant); "Not legal in Champions" stays on Not legal entries' Champions pages.
- **Lists' tabs:** switched to that generation's data (types, abilities, base stats as they are, move numbers and
  text); Gen 1's Pokédex shows "Spc" in SpA's column and drops SpD's (`--stats` grid count; the phone stat picker still
  offers SpD, same value). Filtering Pokémon by move reads that generation's learnsets. The moves' tabs drop the
  "Pokémon" filter (it reads Champions' learnsets); the abilities' "Pokémon" filter reads that generation's abilities.
  Rare tags (Signature/Exclusive) per generation too (owner asked): `genTags.ts` (`genMoveTag` from the generation's
  learnsets, `genAbilityTag` from its Pokémon's abilities, species-grouped as the generator's `fewLearners`/
  `fewHolders`; a signature one's Pokémon the data's own first, Palkia not Arceus for Spacial Rend), drawn by
  `RareTag` given `icon` and `tip`; on Not legal Champions pages the signature tag alone.
- **Data:** `outside/gen<N>.json` = differences from the Champions records (a Pokémon's types/stats/abilities, a move's
  type/category/power/accuracy/PP (game's, before PP Ups)/priority/target, text where it differs);
  `outside/gen<N>.learnsets.json` = each Pokémon's moves with a source tagged that generation (not "V"), prevos' and
  base forme's included, as positions in the generation's sorted move list. Sizes: data 28–137 KB, learnsets 24–371 KB
  raw (gen 7's 65 KB gzipped), a chunk each, loaded on demand (`loadGeneration`, `loadGenLearnsets`). Every existing
  generated file byte-for-byte the same.
- **Not legal badge → notice (owner, 2026-12-20):** the title's "Not legal in Champions" badge is gone; a Not legal
  entry's Champions page has a quiet line above its panels (`OutsideNote`): "**Not legal in Champions** · Last in
  Sword/Shield" (Pokémon; the others the lead alone), a small dashed card as wide as its text, muted, as the old badge (a full-width bar on `--panel-alt` tried first). A warning-colored callout
  was rejected (too loud), and "Its moves are from…" too (verbose, and the page is more than its moves). A Pokémon's
  "Moves" heading adds " · Sword/Shield". `OutsideTitle` is the name alone now.
- **Not legal Pokémon's Champions-page moves fixed (owner, 2026-12-20):** `lastGameMoves` read the Champions dex's
  learnset chain, which drops pre-evolutions it lacks (355 of 1002: Togekiss lost Togepi's 6 egg moves), and took
  "last" from the move tags (Meltan's Gen 9 event made it Gen 9; Gigantamax/Mega formes took their species' last game).
  Now: Gen 9's dex chain, last = latest generation whose games have it (as `genMasks`). All 994 comparable Not legal
  Pokémon list exactly their last generation page's moves. Changed `outside/pokemon.learnsets.json` and, through
  their learners, `outside/moves.data.json`.
- **"New in this generation" filter (owner, 2026-12-20):** a `debut` term kind (`searchTerms.ts`, one id `new`,
  kind label "Debut"), offered in the four lists' generation tabs alone; passes when the entry's first generation is
  the tab's (`debutsIn` in `outside.ts`, the lowest bit of `generations.json`; formes count on their own). `MoveTable`'s
  extra rows carry `debut`.
- **Flags and targets (owner, 2026-12-20):** a move's flags in a generation are those whose mechanic it had
  (`FLAG_FROM` in `outside.ts`, applied by `genMove`); targets (and the spread note, and the moves tab's "reach"
  filter) hidden in Gens 1–2 (singles only; Showdown gives them doubles targets anyway). Gen 3's are real (Surf hit
  foes only).
- **Left as is:** Curse's "???" type (Gens 2–4) kept as Ghost; weight not per generation; type links go to the
  Champions (Gen 6+) type pages, no per-generation type chart; Pokédex numbers dropped (owner).

**Dex search (owner, 2026-12-20):** the Not legal results are no longer among the regulation's, tagged "8 Sword/
Shield": they're a subsection of each category's panel, after its own results, under a smaller heading "Not legal in
Champions", all of them shown, no "N more" (no list has them alone) (`sections[].outside` in `useSearch`). Tried and
rejected first: panels of their own after every other one, as the meta's. Still open, to
review with the owner: a Not legal result leads to its Champions page; it could lead to its latest generation's.

National Pokédex numbers back (owner, 2026-12-20): `num` on every Pokémon record, a sortable `#` column on the
Pokémon list (Champions tab by name at first, generation tabs by number) and `#445` by the weight on entry pages.
Regional numbers still out: Showdown has the National number alone (`num`); PokéAPI's pinned CSVs
(already read for names) have regional dex numbers per game's Pokédex (several per generation in places: Kalos'
three, the DLC dexes; Platinum renumbers Diamond/Pearl's).

**Generation tabs' filter terms (2026-12-20):** a generation's tab offers and keeps its games' entries as terms, legal
or Not legal (`TermScope` in `searchTerms.ts`, injected as `TERM_SCOPE`; `provideGenTerms` in
`src/components/outside/termScope.ts`, from `PokedexView` and `AbilitiesView`). `FilterSearch`, `FilterAdder`,
`FilterGroups`, `TermOptions` and `useTermPicker` read it when given: names, icons from either sheet, chips linking to
the generation's pages. Moves' tabs have no Pokémon term, items' no entry terms, so nothing there.

## Left to do (besides step 2)

1. **Later stage (owner, 2026-12-20): item kinds (done 2026-12-20), and Z-Moves' and Max Moves' pages (done 2026-12-20).** (a) ✅ Item kinds (Not legal items: held 124, berry 49, Mega 7, Z-Crystal 35, evolution 42 with the 7 Sweets, fossil 15, Poké Ball 28, TR 100, other 6; legal items unchanged): Today an item's kind is `mega`, `berry` or `held`
   (`items.kind1.*`, the items list's groups), and all 415 others the dex shows are "Held item". Decided (Claude's
   suggestion, owner agreed): add kinds **Z-Crystal** (35, Showdown's `zMove`), **Poké Ball** (28, `isPokeball`),
   **TR** (100, TR00–TR99), **Evolution item** (stones, trade items such as Up-Grade/Dubious Disc/Protector/Reaper
   Cloth, Sweets, apples, Galarica items, teacups/pots, Black Augurite, Peat Block: from Showdown's evolution data,
   `evoItem`; those that are battle items too, Metal Coat, King's Rock, Razor Claw, stay held), **Fossil** (16) and
   **Other** (no battle use: Bottle Caps, Big Nugget, Rare Bone, Pretty Feather, Mail). Plates, Memories, Drives and
   Gems stay held. The generator's item `kind` (`details` in `gen-data.ts`), `ITEM_KINDS` and the messages; legal
   items unaffected (all battle items), so it shows in the generation tabs and those items' pages. Rejected
   alternative: dropping the non-battle items (~180) from the dex. The items list's groups by kind get the row of
   section links stuck to the top (`SectionNav`, as on a Pokémon's page and the meta pages), one link per kind the tab
   has, so a long generation tab (Gen 8's TRs, Gen 7's Z-Crystals) can be moved through by kind (owner, 2026-12-20).
   (b) ✅ Z-Moves' and Max Moves' pages (owner, decided; 87 moves, `zCrystal`/`zFrom`/`zUsers`/`max`/`gmax` on the move, `zMove` on the crystal): nobody learns them, so their Pokémon lists are empty. Each says
   how it's had instead, from Showdown's data (item `zMove`, `zMoveFrom`, `zMoveType`, `itemUser`; species
   `canGigantamax`): a signature Z-Move "Z-Move of Thunderbolt, with Pikashunium Z" and the Pokémon that can use it
   (the cap Pikachus); a type Z-Move "Z-Move of Electric moves, with Electrium Z", no Pokémon list; a Max Move
   "Electric moves become it when Dynamaxed", no list; a G-Max Move "Gigantamax Pikachu's Electric moves become it"
   and that Pokémon. The Z-Move links to its crystal (a Z-Crystal by (a)), and the crystal's page to its Z-Move.
2. Merge into main (ask).

## Generation tabs: what's done (committed 2026-12-20)

- **Generator:** `ModdedDex.mod` is back; `genMasks(key)` reads `Dex.mod('gen1')` … `gen9`, an entry in a generation
  when standard there (`num > 0`, `exists !== false`, `!isNonstandard`), plus Gen 8's `Gmax`-tagged moves (the G-Max
  moves). Written as `outside/generations.json`, `{ pokemon: { id: mask }, moves, abilities, items }`, bit `g - 1` per
  generation, for legal and Not legal entries alike (69 KB, loaded on demand). The "introduced" `gen` is gone from
  the data, and so is `generations.json` at the top level. Per generation, Pokémon 151 / 251 / 392 / 530 / 701 / 858 /
  1014 / 814 / 911; moves 165 … 685; items 9 … 249; abilities from Gen 3 (76 … 310).
- **In no generation** (open only by link): the Not legal Z-A Megas Champions lacks (Future), Let's Go's partners and
  their 13 moves (LGPE), Eternamax, the Starmobile torques and Light of Ruin (Unobtainable/Future), Legends: Arceus
  items, a few unobtainable items; and legal Champions-new entries (Z-A Megas, their stones and abilities), which are
  in the Champions tab.
- **App:** `outside.ts`: `GENERATIONS` (9 … 1), `parseGeneration`, `loadGenerations`, `inGeneration`, `generationsOf`.
  `useGenTab()` (the route's optional `:gen(gen[1-9])?` segment, `/dex/gen4/pokemon`, followed only while the page is
  shown, as `useActiveQuery`; loads the Not legal entries and the generations; `ready`; a link back to Champions passes
  `gen: ''`, as `undefined` keeps the current one) and `GenTabs` (a `ScrollRow` of `.tactile` links stretched to fill
  the row, Champions then 9 … 1, `from` for abilities' 3) in `src/components/outside/`. A list's tabs share one page
  (`pageKey` is the route's pattern), switching in place; the generation pages aren't among the pages meant to be
  found. The four lists:
  Champions tab = the legal entries exactly as before; a generation's = the entries its games have, legal or not, no
  tag, no muting; their intros name the games (`*.introGen`). Gone: `OutsideSwitch`, `useOutsideSwitch`,
  `LegalityTag`, `LegalityBanner`, the Legality term kind, the Generation term kind, `MoveTable`'s `searchEnd` slot,
  `sproutvgc.dex.outside`, `?all=`.
- **Entry pages:** `OutsideTitle` = h1 + a dashed muted badge "Not legal in Champions". `GenLinks` (every entry page,
  legal or not): "Generations" and a `.tactile` number per generation, linking to the list's tab, games on hover. The
  router's `beforeResolve` now loads the generations for every dex entry page (and the Not legal entries for a Not
  legal one).
- **Evolutions:** `evolutionTree(current, legal)` (`src/components/outside/evolutions.ts`) builds the whole family
  from both sides' links (a legal record lists legal relatives alone, a Not legal one both sets), and
  `EvolutionTree`/`EvolutionBranch` draw it: stages left to right, lines branching to several evolutions. On every
  Pokémon page (legal ones: legal members only), one "Evolutions" row in place of "Evolves from"/"Evolves into"
  (keys removed). The family panel's labels are centered on their chips/tree now (was `baseline`, which sat the label
  low beside the chips).
- **Docs:** `docs/features/dex.md` (the "Generations and Not legal entries" paragraph), `docs/architecture.md` (the
  `outside/` part), `CLAUDE.md`'s line.

## Scope widened (owner, 2026-12-20): all 9 generations, and a Generation filter

The owner's intent was all 9 generations plus Champions, not Scarlet/Violet alone. Decided:

- **The set:** every entry the regulation doesn't have with `num > 0`, whatever Showdown's tag, but `CAP` and
  `Custom` (Xerneas-Neutral). So Past (gens 1–8 entries since dropped), Future (the Z-A Megas Champions lacks), Gmax
  moves, LGPE, and every gimmick: Z-Moves and Z-Crystals, Gigantamax and Max Moves, Primal/Ultra/Ash/Eternamax, Totems,
  the Megas not in Champions. Counts in the Champions dex: Pokémon Past 985, Future 5, LGPE 2; moves Past 379, Gmax 33,
  LGPE 13, Future 1; items Past 397, Legends 4, Future 4, Unobtainable 1; abilities Future 1.
- **A Not legal Pokémon's moves: as of the last game it was in.** Showdown's Gen 9 `getMovePool` keeps only moves
  with a Gen 9 source (Zubat would have none); `getMovePool(id, true)` is every move ever. We take the full learnset's
  sources and keep the moves with a source from its latest generation. Scarlet/Violet ones keep exactly what they had.
- **Split by generation = a Generation filter** (Gen 1 … Gen 9), a term kind like Legality, on every list, legal
  entries too, whatever the switch. Showdown's `gen` per entry; Champions' and Z-A's additions are Gen 9 (Showdown has
  no Champions generation). Legal entries' gens in a file of their own (`generations.json`), read by the dex lists
  alone; Not legal ones' in their `outside/` data (`gen`).
- The single "Not legal" tag stays.

## Goal and the one hard rule

The **dex alone** shows the Pokémon, moves, abilities and items that the current regulation doesn't have, tagged
"Not legal", so players can look ahead when additions are announced.

**Nothing outside the dex knows these entries exist.** That covers:

- meta;
- the tools (calc, team builder, speed);
- quizzes;
- the site-wide search;
- favorites and recent views;
- the changelog, news and newcomers;
- type interactions and `DexText`.

Concretely:

- The shared records are never written to. That means `POKEMON`, `MOVES`, `ITEMS`, `ABILITIES`, the learnsets and
  `refName`'s names.
- `available()`, `availableIds()`, `available.json` and every existing generated file are unchanged.
- The Not legal data lives in its own records (`src/data/outside.ts`), read only by the dex views.
- An ESLint `no-restricted-imports` rule allows `@/data/outside` and the dex-only components only in the listed dex
  views, so a leak fails lint and blocks the commit.

Out of scope: the tools offering these entries, and generation history.

## Decisions (owner, 2026-12-19)

- **One tag, "Not legal".** There's one set, with no tiers in the data or the UI.
- **Gen5 sprites for every Not legal Pokémon**, about +3 MB in the repo and deploy. They're loaded by URL, so there's
  no bundle cost.
- **The switch lives in the dex lists**, not on the Settings page.
- **Regulation history** ("legal in Reg X"): nothing to show yet. Every regulation so far only added entries (M-B 355
  legal Pokémon, M-C 390, M-D 422). Revisit when one first drops something. The data for it would come from our
  archives (`regulations/`, from M-C on) and Showdown's frozen mods for recent regulations (`championsregmb`).
  Future regulations have no source until Showdown adds the format.

## What's Not legal (step 1, done)

The rule: **not available in the regulation, and standard (`!isNonstandard`, `num > 0`) in either Gen 9 (Scarlet and
Violet, `Dex.mod('gen9')`) or the Champions dex.** That leaves out Z-moves, Gems, Gigantamax, LGPE and CAP entries.

|                       | Legal | Not legal |
| --------------------- | ----- | --------- |
| Pokémon (with formes) | 414   | 645       |
| Moves                 | 521   | 175       |
| Items                 | 178   | 157       |
| Abilities             | 228   | 90        |

Spot checks:

- In the set: Flutter Mane, Bulbasaur, Tackle and Swift (Champions dropped them), Booster Energy, Arceus' formes.
- Correctly out: Incineroar, Choice Specs (legal), Hidden Power, Z-Crystals, Gems.
- Also out: Anchor Shot and Kangaskhanite, which are standard in neither game.
- Meloetta-Pirouette and Terapagos' battle formes are in the set with their base formes. Neither Meloetta nor
  Terapagos is in Champions; Showdown just doesn't mark their battle formes.

**Data comes from the Champions dex, not Gen 9's.** The Champions dex keeps the entries it drops, with Champions' rules
applied: PP capped at 20, and some values already changed (Fishious Rend, Bolt Beak and others differ from Gen 9). It
also has their learnsets (`getMovePool('fluttermane')` gives 49). Gen 9's dex is only part of the filter. The banner
says the data may change if an entry is added.

Code (line numbers as of the pause):

- `scripts/gen-data.ts:702`: `scarletViolet` and `inScarletViolet`, Gen 9's standard IDs per category.
- `:938`: `outsideIds[c.key]`, in the categories loop.
- `:1075`: writes `outside/outside.json`, shaped `{ abilities: [ids], moves: […], items: […], pokemon: […] }` and
  sorted.
- `ModdedDex` got `mod(name)`.

## Generator: the files (steps 2 and 3, done)

The builders take a `Scope` (`scripts/gen-data.ts`, `interface Scope`; `scope(pokemon, moves, cells)` in `main`): the
Pokémon that count, the moves a learnset keeps, the icon cells. `legalScope` (the roster, the regulation's moves, the
legal sheets) builds every existing file exactly as before; `outsideScope` (legal plus Not legal Pokémon, legal plus
Not legal moves, the Not legal sheets) builds `outside/`. `notLegal(key, e)` is the step 1 rule, used before the
categories loop for the Pokémon, moves and items (sprites, cells, learnsets) and in it for every category.

`src/data/generated/outside/`, same field shapes as the legal files:

```
outside.json                 the IDs, per category
<category>.data.json         abilities, moves, items, pokemon; `icon` is a cell on the Not legal sheet
abilities.holders.json       across both sets
pokemon.learnsets.json       each Not legal Pokémon's moves, legal and Not legal
<category>.names.en.json     Showdown's names (Pokémon composed as the legal ones: "Raichu (Alola)")
<category>.text.json         Showdown's shortDesc and desc as { short, long }, uncurated (no Pokémon file)
```

- `pokemon.learnsets.json` would also hold a legal Pokémon's Not legal moves, for a Not legal move's learners, but
  there are none: Champions' learnsets of legal Pokémon list none of the 175 Not legal moves. So a Not legal move's
  learners are Not legal Pokémon only (Tackle: 201).
- Not legal Pokémon's `prevo`/`evos`, items' `megas`/`users`, moves' `learners` and abilities' `holders` span both
  sets. Item `category` is set when the categorizer has one; nothing throws for Not legal items.
- Sprites: gen5 for 644 of 645 (Rockruff Dusk has none: `noSprite`), in `public/sprites/pokemon/` with the rest
  (+1.7 MB). Sheets: `public/sprites/outside-pokemon.webp` (120 KB) and `outside-items.webp` (28 KB), the legal
  sheets' layout (`sprites.json`), loaded by URL.
- Every existing generated file and sheet came out byte-for-byte the same.

## `outside.ts` and the fence (step 4, done)

- `src/data/outside.ts`: `loadOutside()` (one `Promise.all` of the `outside/` files but the learnsets, into a
  `shallowRef`, so computeds reading it update on load), `outsideLoaded()`, `isOutside(kind, id)` (a type guard),
  `outsideIds(kind)`, `outsideName`, `outsideText` (`{ short, long }`), `outsideHolders`, `loadOutsideLearnsets()`,
  `outsideSpriteUrl`, `OUTSIDE_SHEETS` (the two sheet URLs). Kinds are singular: `pokemon`, `move`, `ability`, `item`.
- Types: `OutsideId<K>` is a branded string; `DexId<K>` = the shared ID | `OutsideId<K>`. `DexPokemon`, `DexMove`,
  `DexAbility`, `DexItem` are the shared shapes with their references widened to `DexId` (and `DexItem.category`
  optional). Accessors `dexPokemon(id)`, `dexMove`, `dexAbility`, `dexItem`: the legal record, else the Not legal one.
- `eslint.config.ts`: `DEX_ONLY` (`src/components/outside/**` and the eight dex views). Everywhere else in `src/`,
  `no-restricted-imports` bans `**/data/outside`, `**/components/outside/*`, `**/generated/outside/*`, and
  `no-restricted-syntax` bans a dynamic `import()` of them. In `DEX_ONLY` files, the raw `generated/outside/*` files
  are banned too (go through `outside.ts`). Tested with throwaway files. A component a dex view uses that needs the Not
  legal data goes in `src/components/outside/`, or `DEX_ONLY` grows.
- Lint `src scripts eslint.config.ts`, not `.`: `notes/scratch/` has untracked files that fail lint.
- **Decided (owner, 2026-12-19):** a Not legal move's learners are the Not legal Pokémon alone (no Scarlet/Violet
  learners among legal Pokémon, which would contradict their own pages). Step 6: give that list a heading that says
  so, such as "Pokémon not in the regulation that learn it".

## What was built (steps 5 to 8)

Where it differs from the plan below:

- **Components.** `src/components/outside/`: `OutsideIcon` and `OutsideRef` take legal _or_ Not legal IDs (`kind` +
  `id`), drawing or naming a legal one as `PokemonIcon`/`DexRef` would; `OutsideChips` (`PokemonChips` for either
  set), `OutsideTitle` (h1 + `LegalityBanner`, no star, no recent visit), `ShowdownText` (text + "— From Showdown"),
  `OutsideSwitch` + `useOutsideSwitch(query)` (`?all=1`/`?all=0`, else `sproutvgc.dex.outside`; loads on; `ready`).
  Props are plain strings at the boundary: Vue's prop inference fails on the `DexId` union (TS2590).
- **`LegalityTag` is in `src/components/`, not fenced**: a label alone, so the shared `MoveTable` and `ItemList` can
  show it. They take caller-given rows (`MoveTable` `extra: ExtraMove[]`, `ItemList` items' `extra: ExtraItem`), muted
  (`opacity: 0.7`) and tagged; `MoveTable` also matches the Legality term on them and has a `searchEnd` slot passed to
  `FilterSearch`'s `#end`. `cellStyle` got an optional sheet `url`.
- **Legality filter** is a new non-entry term kind in `searchTerms.ts` (`legality`: `legal`, `notLegal`), offered by
  a list's `kinds` only while its switch is on. Labels `filter.kind.legality`, `filter.by.legality`.
- **Entry pages**: each of the four views keeps its legal template as is and adds a `v-else-if` Not legal branch
  reusing its scoped classes. The router waits in a global `beforeResolve` (not `beforeEnter`, which entry-to-entry
  moves skip), its `import('@/data/outside')` the one `eslint-disable` (no-restricted-syntax). Not legal move pages:
  no category link, flags not links. No `RefInteractions` on Not legal pages.
- **Pokédex list**: rows carry `outside`; a Not legal ID passes as `PokemonId` there (cast, guarded by `r.outside`).
  Its own `matches` replaces `pokemonFilters.passes` (same logic for legal rows), with the Not legal learnsets loaded
  for move terms when the switch is on. Formes group under a parent in either set while it's on. Intro counts stay
  legal.
- **SEO**: nothing to change (`seoPages.ts` builds from `availableIds`); a comment says so. Credits: Showdown is
  already credited (MIT) as the data source.
- **Docs**: `docs/features/dex.md` (a "Not legal entries" paragraph), `docs/architecture.md` (the `outside/` files
  and the fence), a sentence in `CLAUDE.md`. Not `visual-changes.md`: the tag is the existing caveat-tag style.
- **Build check** (step 9): `npm run build` passes; no `dist/dex/pokemon/fluttermane/`, nothing Not legal in the
  sitemap; only the dex views and outside components import the `outside` chunk statically. "Flutter Mane" also
  appears in the damage calc's own species table (`useStepBack` chunk), already there before.

## The plan (steps 5 to 8, as written before)

**`src/data/outside.ts`** (new, dex-only):

- `loadOutside()` loads once: a dynamic `import()` of the files above into its own records.
- `isOutside(kind, id)`, `outsideIds(kind)` and `outsideName(kind, id)`.
- Its own ID types, so a Not legal ID can't go where a shared `PokemonId` is expected without a cast.
- Dex-only accessors over both sets (`dexPokemon(id)`, `dexMove(id)`, …): the legal record first, then the Not legal
  one.
- The ESLint restriction is added **in the same step**, before anything imports it.

**Dex-only components:**

- `OutsideIcon`: draws from the Not legal sheets. `PokemonIcon` and `ItemIcon` stay untouched.
- `OutsideRef`: the name plus a link to the dex page. `DexRef` stays untouched, and keeps rendering unavailable
  entries as plain text.
- `LegalityTag`: the "Not legal" chip in rows. `LegalityBanner`: under an entry page's title.

**Pages** (dex views only: `PokedexView`, `MovesView`, `AbilitiesView`, `ItemsView`, `PokemonView`, `MoveView`,
`AbilityView`, `ItemView`):

- **The switch:** a toggle in the lists' `FilterSearch`, "Show entries not in the regulation". It's kept in the URL
  (`?all=1`) and remembered in `sproutvgc.dex.outside` (try/catch, off by default). When it's on, the list awaits
  `loadOutside()`.
- **Lists:**
  - With the switch on, Not legal rows are sorted in with the rest, showing `OutsideIcon` and `LegalityTag`, muted
    like the gone entries in `RegulationNews`.
  - A "Legality" filter (Legal / Not legal) narrows them.
  - With the switch off, each list is exactly as today.
  - Include the switch and the load state in the `v-memo` keys. A kept (KeepAlive) list must re-render when the
    switch flips.
- **Entry pages:**
  - For an ID that isn't legal, the route guard awaits `loadOutside()` whatever the switch, so shared links work.
  - An ID unknown everywhere is still not found.
  - A Not legal page shows the banner, the data, Showdown's text labeled "From Showdown", and the family, evolutions,
    learners and holders across both sets.
  - Not on these pages: meta links or panels, the favorite star, a recent-views entry, links into the tools.
  - Legal pages don't change: their learners and holders stay legal-only.
  - Today, `exists = available(ref)` at `PokemonView.vue:38` and `MoveView.vue:29`, and `PokemonView`'s family uses
    `availableIds('pokemon')`.
- **SEO** (`scripts/seoPages.ts`): Not legal pages get no `index.html` and aren't in the sitemap. They're still
  served through `404.html`.

**Copy** (`en.ts`):

- `legality.notLegal`: "Not legal"
- `legality.note`: "Not in the regulation. As in Scarlet/Violet, may change if added." (Trim it if it reads long.)
- `legality.filter`: "Legality"
- `dex.showOutside`: "Show entries not in the regulation"
- `text.fromShowdown`: "From Showdown"

Credit Showdown's text on the credits page if it isn't there already (MIT).

## Order of work (each step builds and runs)

1. ✅ Generator: the Not legal set, `outside/outside.json`.
2. ✅ Generator: the data, learnsets, names and text files.
3. ✅ Generator: the Not legal icon sheets and sprites.
4. ✅ `outside.ts` (records, accessors, types) plus the ESLint restriction.
5. ✅ `OutsideIcon`, `OutsideRef`, `LegalityTag`, `LegalityBanner`.
6. ✅ Entry pages: the route guard, then open `/dex/pokemon/fluttermane`.
7. ✅ Lists: the switch, the rows, the filter.
8. ✅ SEO exclusion and credits. Docs: `docs/features/dex.md`, `docs/architecture.md` (the `outside/` files and the
   isolation rule), and `docs/visual-changes.md` if the tag or banner becomes a pattern.
9. `npm run build`, then the browser (ask first):
   - the switch off: every list as today;
   - the switch on: lists and filter;
   - a direct link to a Not legal page;
   - the site-wide search, calc and team builder: no Not legal entries;
   - phone width.

## Watch-outs

- **Leaks:** the ESLint rule guards against them. Also grep that no shared module reads anything under `outside/`.
- **A regulation change:** a regen moves entries between legal and Not legal. Check that the changelog and
  `regulations/<reg>.json` still read only `available`.
- **Battle-only formes in the Not legal set** (Terapagos', Meloetta's, Palafin's): show them on their base forme's
  page the way legal battle formes are.
