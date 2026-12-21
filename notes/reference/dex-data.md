# Dex data: architecture, sources and generation

Written 2026-10-02. Applies to every category
(Pokémon, moves, abilities, items, conditions...). Category-specific notes: [conditions](../archived/2026/10/conditions.md). Deferred
features: [ability quiz](../ideas/2026/10/ability-quiz.md).

## Status

- **Done** (commit `4ccd9df`): every mention of a status, move, ability or item is a `Ref` (`src/data/dex.ts`),
  rendered by `<DexRef :to>`; registering a category in `PAGES` turns all its mentions into links.
- **Built** (merged into `main` as 04fcda6 and 2218c60, 2026-10-02): `scripts/gen-data.ts` (`npm run gen-data`), generating
  **abilities, moves and items** (`src/data/generated/`: `<category>.json` with every entry and its availability,
  `<category>.names.<locale>.json` with names of available entries only, `source.json` with the commits, Bulbapedia
  pages and format). IDs, names and availability of all three come from it. **`MISSING` is gone** (and with it
  `GAMES`/`GAME`/`Game` and `typeInfo`'s `game` parameter): nothing about availability is maintained by hand. See
  "Generation script: as built".
- **Built on autopilot** (2026-10-03, branch `feat/dex-categories`, see [autopilot-log](../archived/2026/10/autopilot-log.md)): Pokémon,
  moves, items and conditions as full categories (data files, sprites, pages, English descriptions, conditions'
  sources). **Planned**: the regulation changelog; Spanish descriptions of moves, items and conditions; proper forme
  names.

## Architecture decisions (agreed)

- **No database**, embedded (sql.js/SQLite-wasm: ~1 MB wasm, untyped queries, poor diffs) or hosted (latency,
  outages, free-tier churn, keys). The whole game's data is a few hundred KB. Data stays as typed modules in the
  repo, split by Vite per route.
- **Integrity** comes from TypeScript (ID unions; a missing locale name is a compile error) plus, later, a build-time
  validation script for what types can't express (references resolve, no orphans).
- **History**: git is the internal history (one record per entity, so patches diff cleanly; commit messages like
  `data(champions): Fake Out 40 → 30 power`). History shown to users is a separate, explicit changelog (see
  "Regulation updates").
- **Generate bulk data, curate the rest.** Mechanics and availability are generated from Showdown; sproutvgc-specific
  things (relevance, notes, text, Spanish) are curated by hand.
- **Refs carry a kind** because IDs are only unique within a category: `electricterrain` is a move and a terrain,
  `psychic` a type and a move, `sun` a weather whose move is `sunnyday`. We use Showdown's IDs (lowercase,
  alphanumeric) for interop.
- **One file per category, created when the category gets real data** (not before: moving bare ID lists twice is
  churn). `dex.ts` stays the small core (kinds, `Ref`, constructors, `PAGES`, availability). For example:
  ```ts
  // src/data/conditions.ts
  export const CONDITIONS = { brn: { sub: 'status', ... }, sun: { sub: 'weather', ... } } satisfies Record<string, Condition>
  export type ConditionId = keyof typeof CONDITIONS
  ```
  The ID type is derived from the data, so the list can't drift from it. Other code uses `import type`, which is
  erased from the bundle: a page can reference a category without downloading its data. `GROUPS` stays in `dex.ts`
  (groups never get pages).
- **Names vs details**: `DexRef` only needs names, so names stay small and shared; descriptions and details load
  only with the entity's page. Locale `names` can move to per-category files once moves (~900) arrive.
- **Text** (descriptions) goes in per-locale, per-category files (`src/i18n/en/<category>.ts`), lazy-loaded with
  that category's pages. The first category with text adds lazy loading to the i18n module; design it once, every
  category reuses it.

## Sources

### Showdown's Champions mod: the source of truth for mechanics and availability

`smogon/pokemon-showdown`, `data/mods/champions` (MIT). Checked 2026-10-02. Files and sizes:

| File              | Size   | Contents                                                                      |
| ----------------- | ------ | ----------------------------------------------------------------------------- |
| `abilities.ts`    | 2.5 KB | re-added (Dragonize, Eelevate, Fire Mane...), behavior fixes                  |
| `conditions.ts`   | 1.8 KB | PAR, SLP, FRZ overrides (see [conditions](../archived/2026/10/conditions.md)) |
| `formats-data.ts` | 73 KB  | which Pokémon are legal (the roster)                                          |
| `items.ts`        | 16 KB  | `isNonstandard: "Past"` removals, Mega Stones re-added                        |
| `learnsets.ts`    | 348 KB | who learns what                                                               |
| `moves.ts`        | 19 KB  | "Past" removals, power/PP changes                                             |
| `rulesets.ts`     | 2.5 KB | format rules                                                                  |
| `scripts.ts`      | 22 KB  | stat formula, PP cap at 20, Trick Room underflow, Megas                       |

Examples of Champions changes seen: Anchor Shot and Apple Acid 90 BP, Beak Blast 120 BP and 5 PP, Baneful Bunker
5 PP, Belch without its berry requirement, PP capped at 20 for every move, Mega Evolutions not reverting on fainting,
Champions' own stat formula.

Mod files list only differences (`inherit: true` = Gen 9 plus changes). Load them merged through Showdown's own
loader, `Dex.mod('champions')`, rather than parsing them.

#### Which regulation each mod tracks

`data/mods/championsregmb` (`formats-data.ts` 74 KB, small `items`/`learnsets`/`moves`/`scripts`) is a frozen
**Regulation M-B snapshot**. `champions` tracks the **current** regulation (M-C). Evidence (2026-10-02),
Garchomp-Mega-Z, legal in M-C:

| Dataset          | `formats-data.ts`                            |
| ---------------- | -------------------------------------------- |
| base Gen 9 (SV)  | `isNonstandard: "Future"`, `tier: "Illegal"` |
| `champions`      | `tier: "OU"`, no `isNonstandard` (legal)     |
| `championsregmb` | `isNonstandard: "Past"`, `tier: "Illegal"`   |

So the Reg M-C data is the `champions` mod merged over base Gen 9, which is what `Dex.mod('champions')` returns. The
mod has no `pokedex.ts`: a Pokémon's stats, types and abilities come from the base `data/pokedex.ts`
(Garchomp-Mega-Z is defined there, `num: 445`, `baseSpecies: "Garchomp"`). Only its legality comes from the mod's
`formats-data.ts`. The same goes for everything the mod doesn't override.

#### Dataset pitfall

dex.pokemonshowdown.com shows the **base Gen 9 (Scarlet/Violet)** data, where Garchomp-Mega-Z is "Future",
displayed as "Unreleased". Smogon's dex has a separate Champions section (`/dex/champions/...`) that reads the
Champions mod. Both are right for their game. So:

- Always load through `Dex.mod('champions')`, never the base Gen 9 data.
- Read flags in the mod's terms: base "Future" = not yet released; Champions "Past" = not in this game/regulation.
- When checking something by hand, use Smogon's Champions dex, not dex.pokemonshowdown.com.
- Timing risk: after a regulation change, Showdown may lag. The script records its Showdown commit; on a regulation
  change, confirm the mod was updated (a new `championsreg…` snapshot of the previous regulation is a good sign)
  before regenerating.

### The `@pkmn` packages: `@pkmn/dex`, `@pkmn/data`, `@pkmn/mods` (npm, v0.10.11, MIT)

- **Types**: complete (18 + Stellar), `damageTaken` chart, `getEffectiveness`/`totalEffectiveness`. Duplicates our
  `types.ts`: keep ours, at most cross-check in a validation script.
- **Conditions**: present but thin (see [conditions](../archived/2026/10/conditions.md)).
- **Champions: in `@pkmn/mods`, but a regulation behind** (checked 2026-10-02). `@pkmn/dex` alone only has format
  labels (`"[Gen 9 Champions] VGC 2026 Reg M-A"`); `@pkmn/mods` does ship a `champions` mod, but all three packages'
  latest release (v0.10.11) is from 2026-06-18: its snapshot mod is `championsregma`, and its `champions` mod marks
  Garchomp-Mega-Z `"Past"` / `"Illegal"`, i.e. Regulation M-B data (it's legal in M-C). Same lag as the npm
  `pokemon-showdown` package. `@pkmn/data` wraps `@pkmn/dex` with the same data.
- **No format rules**: availability depends on the format's rules (Flat Rules bans Mythical and Restricted
  Legendary Pokémon), which come from Showdown's rule tables; in the `@pkmn` family those are in `@pkmn/sim`, on the
  same release schedule. So the Champions data comes from Showdown's GitHub repo. Worth revisiting only if the `@pkmn`
  releases ever keep pace with regulations: they'd make the script simpler (a typed, versioned dependency instead of
  a sparse checkout run through jiti).
- 1.8 MB minified: dev dependency for a script at most, never imported by the app.

### Other sources

- **Spanish names**: Showdown is English-only. Official Spanish names of Pokémon, moves, abilities and items from
  **PokéAPI**. Its `es` is **Spain's** Spanish (Flash Fire: "Absorbe Fuego"), which is what our `es` locale is.
- **(Removed, see "Bulbapedia removed") Bulbapedia** filled PokéAPI's gaps (it lags every release: three Champions abilities were missing). It's
  MediaWiki, so it has the standard API, no key needed:
  `https://bulbapedia.bulbagarden.net/w/api.php?action=parse&page=Eelevate_(Ability)&prop=wikitext&format=json`.
  The "In other languages" section is a `{{Langtable ...}}` template with one field per language: **`es_eu`
  (Spain)** and **`es_la` (Latin America)**, which can differ (Fire Mane: "Crin de Fuego" vs "Melena de Fuego").
  Older pages annotate fields (Flash Fire's `es_la = Absorbefuego (games, [[JNS02]]–present...`), so parsing needs
  care; newer pages are clean. Text is CC BY-NC-SA (official names are facts). Proposed: an automatic fallback in
  `gen-data.ts` for names PokéAPI lacks, cached by page revision ID so reruns are reproducible, with
  `overrides.ts` only for corrections. A Latin American locale: PokéAPI has it too (`es-419`, coverage unchecked), Bulbapedia as `es_la`.
- **Text**: write our own, short and doubles-focused, in both languages. Showdown's descriptions are MIT but terse and
  English-only; Bulbapedia is CC BY-NC-SA (reference only, careful with reuse).
- **Smogon's Champions dex**: what `MISSING` in `dex.ts` was checked against (2026-10-01). Superseded by the generated
  availability once the script exists.

## Availability: derived from the regulation roster

Stricter than Showdown's "Past" flags alone:

```
regulation roster (legal Pokémon, formats-data.ts)
  → available abilities (some legal Pokémon can have it)
  → available moves (some legal Pokémon learns it, learnsets.ts)
  + available items (not "Past"; items don't depend on Pokémon)
  → derived categories (conditions: see conditions.md)
```

A new regulation that adds or removes Pokémon updates everything downstream with no manual edits.

## Generation script: as built

- **Runs on Node 24's type stripping** (`node scripts/gen-data.ts`), so it's TypeScript with erasable syntax only,
  type-checked through `tsconfig.node.json` (`scripts/**/*`).
- **Showdown via jiti** (already a dev dependency, for ESLint's config): `jiti.import('<checkout>/sim/dex.ts')` runs
  Showdown's own TypeScript, no build step. Loading takes ~9 s.
- **Sparse checkout** of `/data/ /sim/ /lib/ /config/ /package.json` (~38 MB) at the pinned commit, with
  `--depth 1 --filter=blob:none`, cached in `node_modules/.cache/showdown/<sha>/`. Git is called from Node
  (`execFileSync`): from Git Bash, MSYS rewrites the leading slashes of sparse patterns into Windows paths.
- **Pins** in `scripts/sources.json` (Showdown and PokéAPI commits); `--update` repins both to `master`.
- **Format, not just the mod**: the regulation's format is found by name (`[Gen 9 Champions] VGC <year> Reg <reg>`,
  from `VITE_REGULATION`), then `Dex.forFormat(format)` and `getRuleTable(format)`. `config/formats.ts` confirms each
  regulation's mod: Reg M-C uses `champions`, Reg M-B `championsregmb`. Reg M-C runs Flat Rules (`-Mythical`,
  `-Restricted Legendary`), so the roster is `species.filter(s => s.exists && !rules.isBannedSpecies(s))`: **390
  Pokémon, 97 of them Megas** (Showdown commit `de9d7f9`, 2026-10-02).
- **Abilities**: available = a legal Pokémon has it (any slot) && not `isNonstandard` && not banned. Only 5 of 321
  abilities are "Past" in the mod, so the roster does the real work. **222 of 317 available** (219 of 314 while
  Embody Aspect was merged).
  - `num <= 0` is skipped: "No Ability" (0) and Showdown's fan-made CAP abilities (negative).
  - **Embody Aspect stays split** (decided 2026-10-02, after first merging it): Showdown has four abilities, one
    per Ogerpon mask ("Embody Aspect (Teal)", "(Hearthflame)", "(Wellspring)", "(Cornerstone)"); the games and
    PokéAPI show one name ("Evocarrecuerdos"). We keep Showdown's four, so each mask's effect is its own entry and
    Showdown's species data (Ogerpon-Wellspring has "Embody Aspect (Wellspring)") maps one to one. No official names
    per variant exist: the Spanish ones are overrides built like Showdown's English labels, from the masks' official
    names (PokéAPI items) minus "Máscara": "Evocarrecuerdos (Turquesa / Horno / Fuente / Cimiento)". All four are
    available in Reg M-C. As One (Glastrier/Spectrier) is split in PokéAPI too (both "Unidad Ecuestre" in Spanish,
    so would need the same treatment if Calyrex, restricted, ever became legal).
- **Validation done**: derived availability matches the hand-written `MISSING` exactly (all 17 missing abilities
  unavailable, all 40 shown available), and the generated names match all 57 hand-written names in both languages.
  The interaction rows rendered identically before and after (686 cases: every single and dual type, both sides,
  both languages).
- **Spanish names** from PokéAPI's CSVs (`languages.csv` for the `es` id, `abilities.csv` for identifiers →
  Showdown IDs by removing non-alphanumerics, `ability_names.csv`), cached in `node_modules/.cache/pokeapi/<sha>/`.
  PokéAPI lacks Eelevate, Fire Mane and Aura Guard in Spanish: they come from the **Bulbapedia fallback** ("Impulso
  Anguila", "Crin de Fuego", "Aura Protectora"). The script fails on an available ability with no Spanish name.
- **(Removed, see "Bulbapedia removed") Bulbapedia fallback** (built 2026-10-02): for names PokéAPI lacks, the script queries Bulbapedia's API
  (`action=query&prop=revisions&rvprop=ids|content`, up to 50 titles per request, `redirects=1`), pins each page's
  revision in `scripts/sources.json` (`bulbapedia: { "Eelevate (Ability)": 4624187 }`) and caches it in
  `node_modules/.cache/bulbapedia/<revid>.wikitext`, so reruns fetch nothing. Pins no longer needed drop out;
  `--update` repins everything. Source order: `overrides.ts` (corrections) > PokéAPI > Bulbapedia.
  - **Cloudflare**: Node's `fetch` gets a bot challenge (403) on most requests whatever the headers (1 of 6 got
    through with `Accept: application/json`); `node:https` and curl get 6 of 6. The script uses `node:https`.
  - **Parser**: `es_eu`, else `es` (pages where Spain and Latin America share the name); first variant before
    `<br>` (the current name; older ones follow with `<sup>{{gen|III}}–{{gen|V}}</sup>`); `{{tt|Elec.|Electricidad}}`
    is an in-game abbreviation with its full form as tooltip: take the full form (matches PokéAPI); `{{tt|*|...}}`
    is a footnote marker: drop it.
  - **Validated** on all 219 available abilities against PokéAPI: 218 identical. The one difference was a **real
    rename PokéAPI missed**: Liquid Ooze is "Viscosecreción" from Generation IX ("Lodo Líquido" in III–VIII), now
    an override. **So PokéAPI can be stale for renamed entries, not only missing new ones.** Re-run this kind of
    check (Bulbapedia vs PokéAPI for every available entry) for each new category, or build it into the script as a
    `--check-names` mode.
- **Bundle cost**: all 314 abilities' names in both languages put the main bundle from 112.0 to 118.2 KB gzipped.
  Unavailable abilities' names are never shown; per-category name loading (or names for available ones only) would
  claw this back.

- **Moves** (added the same day): available = learned by a legal Pokémon (`dex.species.getMovePool(id)`, which
  includes pre-evolutions' and base formes' learnsets) && not `isNonstandard` && not banned. **510 of 951.** Both
  checks matter: 19 moves are learnable but "Past" in Champions (Tackle, Swift, Take Down...); a few are standard
  but nobody legal learns them (Pound, Spore, Soft-Boiled). Derived availability matches the old `MISSING` exactly
  (4 missing moves unavailable, the 22 shown available).
- **Items**: available = not `isNonstandard` && not banned (`num > 0`, which drops CAP items). **166 of 580.**
  Matches `MISSING` exactly (5 missing unavailable, the 39 shown available). Bulbapedia item pages are titled
  "X (item)" when ambiguous ("Metronome (item)"), else "X": the script tries both, in that order.
- **Locale-agnostic** (2026-10-02, branch `feat/gen-data`): nothing in the script is specific to Spanish anymore.
  `src/i18n/locales.ts` (the app's `LOCALES`, no imports) is read by both the app and the script;
  `scripts/languages.ts` maps each non-English locale to PokéAPI's language identifier and Bulbapedia's fields
  (`es: { pokeapi: 'es', bulbapedia: ['es_eu', 'es'] }`), typed `Record<Exclude<Locale, 'en'>, Language>`;
  overrides are `NAMES[locale][category]`. Each Bulbapedia page is fetched once and read for every locale that
  needs it. `refName.ts` finds name files with `import.meta.glob`, so the app has no per-locale code either.
  - PokéAPI languages: `ja-hrkt`, `ja-roma`, `ja`, `ko`, `zh-hant`, `zh-hans`, `fr`, `de`, `es`, `es-419`, `it`,
    `en`, `cs`, `pt-br`. Bulbapedia language fields seen: `fr`, `de`, `it`, `ko`, `zh_cmn`, `zh_yue`, `pt_br`,
    `es_eu`, `es_la` (plus `es` when Spain and Latin America share the name).
  - **Tested by adding French** (then reverted): the type-check flags the missing config; with one line in
    `languages.ts` the script reads French from the already pinned pages (Eelevate: "Lévitaboost") and stops at the
    per-mask Embody Aspects, asking for `NAMES.fr.abilities` names, as designed.
- **(Moot since the removal) Wikitext parsing was regex-based and brittle** (each new template needed a rule). Bulbapedia has no structured
  data API (59 extensions; no Cargo, Semantic MediaWiki or Wikibase; TemplateData and Scribunto don't help), so
  markup must be parsed. Options to prototype: render with `action=parse` and read the HTML with cheerio (MIT,
  v1.2.0; Bulbapedia expands its own templates, but the language table's row must be found in the HTML), or a
  wikitext parser (wikiparser-node, GPL-3.0, very active; wtf_wikipedia, MIT, Wikipedia-focused). Test against
  Flash Fire, Static, Liquid Ooze, Expert Belt, Reflect Type and a berry page (berry pages have no `Langtable`).
- **Bulbapedia removed** (2026-10-02, branch `feat/gen-data`): the fallback (~180 lines: batched API queries,
  revision pins and cache, a wikitext parser, page-title candidates, `node:https` to get past its Cloudflare)
  supplied three names. Its text is **CC BY-NC-SA**: an automated source is a liability if the site ever takes
  donations. Those names (Eelevate, Fire Mane, Leek) are now overrides; `gen-data` stops and lists every missing
  `NAMES.<locale>.<category>.<id>`, so gaps are never silent. Bulbapedia stays a place to **check** names by hand
  (override comments link the page checked), never a source. Downloads went back to `fetch` (GitHub is fine with it),
  keeping the retries. A cheerio prototype (Bulbapedia's `action=parse` HTML) had read all 15 hard cases right,
  berries included (their name is in a "European Spanish" row of a name-origin table), before this was dropped.
  Outdated PokéAPI names (Liquid Ooze, Expert Belt) stay a manual review, fixed with overrides.
- **Robustness** (2026-10-02): downloads retry server errors and dropped connections (4 attempts, 2/4/6 s apart;
  Bulbapedia answered a 504 once). An entry whose Bulbapedia page is pinned only uses that page, so a fully pinned
  run makes no Bulbapedia requests (before, "Leek (item)", a page that doesn't exist, was looked up on every run).
- **Names only for available entries**: unavailable ones are never shown, so their names are left out (895 names
  per locale instead of ~1,850). The availability files keep every ID, so `typeinfo.ts` can still mention entries a
  regulation lacks. `refName` falls back to the ID for a nameless entry (never shown). The Bulbapedia fallback only
  runs for available entries too, so Aura Guard (unavailable) no longer needs a page.
- **Stale and renamed Spanish names** (checked every available entry against Bulbapedia, 2026-10-02):
  - Abilities 219/219 and moves 510/510 agree (after the Liquid Ooze override).
  - Items: **Expert Belt** renamed with Legends: Z-A ("Cinturón de Experto"; PokéAPI has "Cinta Experto", X/Y to
    SV), now an override. Note Z-A renamed several names (Facade: "Imagen" → "Fachada"), and PokéAPI has some
    (Facade) but not others. **Leek**: PokéAPI's identifier is still `stick`, so it doesn't match Showdown's `leek`;
    the Bulbapedia fallback gives "Puerro". **Metal Coat**: the only abbreviated name ("Revest. Metálico", as in the
    games and PokéAPI); overridden to the full "Revestimiento Metálico", consistent with PokéAPI's full forms
    elsewhere ("Electricidad Estática"). That changed the Steel type page's Spanish text (18 cases, intended).
  - **Berries unchecked**: their Bulbapedia pages have no language table the parser reads (28 pages).
  - Parser additions: strip HTML comments, `{{sup/9|ZA}}`-style templates, and a trailing `}}` when the field
    closes the table.
- **Bundle** (reworked 2026-10-02): the type pages' chunk had grown from 4.4 to 31.2 KB gz. Measured parts (gz):
  names in both locales 19.3 KB, availability as `{ "available": bool }` for ~1,850 entries 10.7 KB (4.7 KB as a
  list of available IDs). Fixes:
  - **Names per locale, on demand**: `refName.ts` loads a locale's three names files with dynamic imports
    (`loadDexNames`), cached; routes with `meta.dexNames` (types, matchups) await it in `router.beforeResolve`, so
    pages render with names in place; `refName` also starts the load itself if a page shows entries first. The
    language can only change on Settings, which shows no entries.
  - **`available.json`**: the generator writes the available IDs per category; `dex.ts` uses it for `available()`
    and imports the full `<category>.json` files with `import type` only (IDs for typing, no bundle cost).
  - **Vite JSON**: by default (Vite 8, Rolldown) every JSON key becomes a named export, roughly doubling a JSON
    chunk. `json: { stringify: true, namedExports: false }`; `namedExports: false` is what does it (`stringify`
    alone changed nothing, not even the hashes).
  - Result: main bundle 109.65 KB gz (unchanged); `SideInteractions` 31.2 → 9.0 KB gz; names per locale load as
    separate chunks: English 1.7 + 2.4 + 5.1 = 9.2 KB gz, Spanish 1.9 + 2.8 + 5.9 = 10.6 KB gz.
  - **Verified in the production build** with headless Chrome driven over the DevTools protocol (Node 24's
    `WebSocket`; `--dump-dom` snapshots before lazy routes render, so it's useless here): `/types/ground` shows its
    names in both languages, and each loads only its own locale's three names chunks.

## The generation script (plan)

Dev-only, writes `src/data/generated/` (committed). Pins a Showdown version or commit and records it (and
`VITE_REGULATION`) in the output.

1. **Load** Gen 9 with the Champions mod applied (`Dex.mod('champions')`) from Showdown's **GitHub repo at a pinned
   commit**, not npm. The npm `pokemon-showdown` package does ship `dist/data/mods/champions`, but lags a regulation:
   v0.11.11 (published 2026-07-28, checked 2026-10-02) has `championsregma` as its snapshot and marks
   Garchomp-Mega-Z `"Past"`/`"Illegal"` in `champions`, i.e. it's M-B data.
2. **Roster**: legal Pokémon from `formats-data.ts`.
3. **Moves, abilities, items**: availability (roster-based for moves and abilities, "Past" for items), plus links
   to what they cause. Minimal at first: ID, name, availability, links. Each category's details (power, accuracy,
   effects) are added when that category is built.
4. **Derived categories**, such as conditions (steps in [conditions](../archived/2026/10/conditions.md)).
5. **Change flags**: compare data with and without the mod and flag what Champions changed. The script can tell
   _that_ something changed, not always the new numbers (those can live in code): we read them and write them into
   the curated data.
6. **Spanish names** from PokéAPI.

Output: `src/data/generated/` (one JSON per category, or one file): availability of every Pokémon, move, ability
and item, plus derived data. **Replaces the hand-written `MISSING`** list in `dex.ts`.

## Regulation updates

- No per-entry regulation flags (`available: ['M-A', 'M-B', 'M-C']`): they grow every regulation and almost always
  repeat the previous one.
- The generated data always holds the **current** state. New regulation: bump `VITE_REGULATION` in `.env`, confirm
  Showdown's mod was updated, rerun the script, commit. The git diff is the exact internal record.
- The script also appends to a **changelog** (`src/data/changes.ts`, append-only), by diffing its new output against
  the committed one:
  ```ts
  { regulation: 'M-D', ref: move('perishsong'), change: 'removed' }
  { regulation: 'M-D', ref: condition('par'), change: 'changed', note: '...' }
  ```
  This powers user-visible history ("Removed in M-D", a "What changed" page) and works the same for every category.
- Something removed disappears from the interactions automatically (like `MISSING` today). Whether its page stays up
  with a "not in M-D" note is undecided.
- **Caveat**: regulations mostly change the legal roster; new moves, items and mechanics come with game updates.
  Showdown's mod follows both; the changelog labels a change with the regulation current at the time.

## Build order for any category

1. **Data**: `src/data/<category>.ts`, curated over the generated data.
2. **Text**: per-locale description files, lazy-loaded with the category's pages.
3. **Pages**: a list (`/<category>`) and an entry page (`/<category>/:id`). Register the category in `PAGES`: every
   mention becomes a link. A bare entry page can ship early so links switch on before the text is done.
4. **Links in the other direction**, derived from data we already have rather than written twice.
5. **Navigation**: nav entry, home quick link, titles and meta descriptions.

## Open questions

- Removed entries: keep their page with a "not in this regulation" note, or hide it?
- Text: our own in both languages (proposed), Showdown/Bulbapedia as references only.
