# Regulation change checklist

The steps to follow are in [maintenance.md](maintenance.md); this is the detail behind them, by part of the site.

Written 2026-10-11. Run through this every time a regulation starts (or a patch changes
one). Most of the dex follows the data; what's below is what doesn't, or what needs a human eye. The weekly upstream
check (`.github/workflows/upstream-check.yml`) opens an issue when Showdown has a new regulation or changed the
Champions mod since the pin; close it once done here.

## 1. Repin and regenerate

- [ ] `.env`: `VITE_REGULATION` to the new one; update the dates in its comment.
- [ ] `npm run gen-data -- --update` (Showdown, PokéAPI, client, the damage calc, sprites, HOME renders, Smogon month).
- [ ] Stops on "no VGC format for Regulation X": Showdown hasn't added it yet. Wait, or repin later.
- [ ] Stops on "No Mega limit for Regulation X": add the most Megas a team takes to `scripts/teamRules.ts` (the
      format's other team rules, Species and Item Clause, come from Showdown on their own).
- [ ] Stops on "No start date for Regulation X": add the day it started, as announced, to `src/data/regulationDates.ts`
      (the changelog's date for it).
- [ ] Stops on "Names missing": add them to `scripts/overrides.ts` (official names; Bulbapedia only to check).
- [ ] Warns "sources agree with overrides": delete those overrides.
- [ ] Read every other warning; each one is a task below.

## 2. Speed (hand-kept, `src/lib/speed.ts` + `speedBuild.ts` + `SpeedTiersView.vue`)

The speed warning: gen-data prints "What changes Speed in the regulation, missing from src/lib/speed.ts: …" for any
item or ability the regulation has whose Showdown code changes Speed (`onModifySpe`) and `speed.ts` lacks. For each:

- [ ] `SPEED_ITEMS` / `SPEED_ABILITIES`: factor, `when`, `mod`.
- [ ] New condition (weather, terrain, other)? Add to `SpeedWhen`, and to `FIELDS` in `SpeedTiersView.vue`.
- [ ] New multiplier kind? Add a `mod` to `SpeedEffect`, a flag to `SpeedMods`, its factor in `inBattle()`.
- [ ] Order of operations still Showdown's? Check `inBattle()` against Showdown's `getActionSpeed`/`modifySpe`.
- [ ] Can't stack with something? `withEffect()` and `CLASHES` (`speedBuild.ts`).
- [ ] Should the reader toggle it? `BUILD_TOGGLES`, `MY_TOGGLES`, `TOGGLES`, `modButtons`, `modsOf`, `MOD_ITEMS`.
- [ ] Labels: `speed.mod.*`, `speed.modTip.*`, `speed.when.*` in `en.ts` (and any other locale's).
- [ ] A Pokémon with 3+ doubling abilities? `doubled`/`doubled2` assume at most two.

**Blind spots** (gen-data does not warn; check the regulation's new entries by hand):

- [ ] Effects that live in a condition, not the ability/item (Protosynthesis, Quark Drive). Slow Start's is in the
      ability itself, so gen-data sees it (modeled since M-D: ×0.5, `slowStart`).
- [ ] Stage changers (Speed Boost, Steam Engine, Weak Armor, Icy Wind…): not modeled, just the stage control.
- [ ] Turn order without Speed (priority: Prankster, Gale Wings, Quick Claw, Quash, Room Service): not on the speed
      pages; the damage calculator has the priorities (2b).
- [ ] New field moves like Tailwind / Trick Room.

## 2b. The damage calculator (hand-kept, `src/lib/battleRules.ts` + `damage.ts` + `duel.ts`)

gen-data checks everything the regulation has by its Showdown code, against the lists in `battleRules.ts`. It prints
"What changes … in the regulation, missing from src/lib/battleRules.ts: …" for what's in none of them; work it out where
the table says, or not, and list it either way.

| What it changes                        | Worked out in                                                           | Listed in                                          |
| -------------------------------------- | ----------------------------------------------------------------------- | -------------------------------------------------- |
| Damage (it stops, not a warning)       | Smogon's calc (`--update-calc`), or `damage.ts` (`patchOf`, `fixedHit`) | `POWER_HANDLED`, `DAMAGE_FIXED`, `DAMAGE_HANDLED`  |
| Priority                               | `priorityOf` (`damage.ts`)                                              | `PRIORITY_HANDLED`, `PRIORITY_UNMODELLED`          |
| Accuracy                               | `accuracyOf` (`damage.ts`)                                              | `ACCURACY_HANDLED`, `ACCURACY_UNMODELLED`          |
| Targets                                | `spreadIn` (`damage.ts`)                                                | `TARGET_HANDLED`                                   |
| A one on one (HP, stats, items, turns) | `duel.ts`                                                               | `DUEL_HANDLED`, `DUEL_LEFT_OUT`, `DUEL_UNAFFECTED` |

- [ ] The battle simulator rebuilt: `npm run battle-sim` (`docs/features/tools-simulator.md`), then checked: `npm run sim-check`.
- [ ] A new berry that heals: `BERRIES` in `duel.ts`. A new end of turn effect: the calc counts it on its own, but its
      name in the turn by turn goes in `sourcesOf`.
- [ ] A new ability changing its own stats when hit: `reaction` in `duel.ts`; doing anything else then: `react`.
- [ ] A new move that charges out of reach: `AWAY` in `duel.ts`. Stat changes of a move's own user, recharging, charging
      and first turn moves come from the data (`moves.battle.json`): nothing to do.
- [ ] `DUEL_LEFT_OUT` is what would change a one on one and isn't worked out: a look at whether something in it is now
      common.

**Blind spots** (gen-data does not warn; check the regulation's new entries by hand):

- [ ] What changes what those lists' code does without an event of its own (Klutz, Unnerve, Ripen, Long Reach, Shield
      Dust, Contrary, Cloud Nine, Protective Pads): `duel.ts` and `accuracyOf` name the ones there are. Not written, as
      M-D doesn't have them: Simple, Power Herb, Covert Cloak, Protective Pads, Punching Glove.
- [ ] Moves' changes to the other's stats (Icy Wind, Snarl): not modeled.

## 3. Mechanics (`src/lib/stats.ts`, `speed.ts`)

- [ ] Stat formula still base + points + 20 (HP + 75)? `MAX_POINTS` still 32?
- [ ] Natures: `FAST` / `SLOW` unchanged?
- [ ] Type chart changed? `src/data/types.ts`.

## 4. Hand-curated dex content

- [ ] Descriptions: gen-data lists new, changed (source hash) and gone entries per category. Write/revise in
      `src/i18n/en/<category>.ts`, then translations in `src/i18n/<locale>/…`, if any.
- [ ] Conditions: a new weather/terrain/side/field effect? Add to `CONDITIONS` (`src/data/conditions.ts`), its
      `names` in every locale, a description; `scripts/conditions.ts` patterns if Showdown sets it a new way.
- [ ] Type interactions: new abilities/items/moves that touch types, weather, immunities → `src/data/typeinfo.ts`
      (and `MAJOR` if common). Removed ones hide themselves.
- [ ] Groups (`GROUPS` in `dex.ts`: powder, trapping, terrains): new members?
- [ ] New item kind (beyond held / berry / mega)? `ITEM_KINDS` in `src/data/items.ts`.
- [ ] `npm run check-text`: markers naming entries the regulation dropped. Rewrite or unlink them.

## 5. Sprites

- [ ] gen-data warns "No gen5 sprite yet": nothing to do, the page shows the icon, or the HOME render if picked in Settings. Recheck next repin.
- [ ] gen-data warns "No HOME render known for these legal Pokémon": find each one's file in PokéAPI's sprites repo
      (`sprites/pokemon/other/home/`) and add it to `BY_HAND` in `scripts/homeRenders.ts` (`null` if it has none).
- [ ] "No Champions menu icon for these legal Pokémon": nothing to do, their pixel icon stands in. Recheck next repin.
- [ ] "No HOME render for these legal Pokémon": nothing to do, the page shows the sprite. Recheck next repin.

## 6. Usage stats

- [ ] Nothing to add: `gen-data` adds the new regulation to `smogon` in `scripts/sources.json` on its own, with
      every month Smogon has of it (none at first: the previous regulation's latest month stands in for it on its
      roster, `standIns`, labeled as such, with a banner on the meta's pages, until its first month; its new Pokémon are among the most used by their share of its tournaments' teams on the tiers, the calculator's Meta tab, the pickers and the speed quiz (`useNewShares`); the damage solver's and the threats' items are the new regulation's tournaments' until then,
      `useGapItems`; a new Pokémon's meta page is drawn from its tournaments until it has usage data, from 50 sets up,
      `tournamentMeta.ts`).
- [ ] `news.json`: gen-data writes what's new to it and gone since the regulation before, from the archive of what that
      one had (`src/data/generated/regulations/<reg>.json`, committed). Check the counts it prints ("Since Regulation
      M-C: …") look right; the meta's "New in M-D" panels, tags and home line come from it, for the regulation's first
      two months of data. To see them before then: `just dev-mock gap` (or `first`, `tagged`).
- [ ] `past.json`: gen-data writes the spreads the new Pokémon ran in past games, from the months pinned by hand as
      `past` in `scripts/sources.json` (month: Smogon's format). Read again only when the new Pokémon or those months
      change (delete the file to force it), a download of about 150 MB. It prints the new Pokémon with none, which get an
      estimate from similar Pokémon (`src/lib/spreadEstimate.ts`).
- [ ] The changelog (`/changelog`, linked from the footer and the settings): gen-data writes the regulation's entry,
      `changelog/<reg>.json` (what's new, gone and changed, with the names of all it mentions; kept once it's a past
      one). What changed for what both regulations have: gen-data compares the regulation's facts with the one before's
      (`regulations/<reg>.facts.json`, written with each archive). It warns "Showdown's text changed since Regulation
      …" for each move, ability or item whose effect changed: say how in `src/i18n/en/changes.ts`, under the new
      regulation. A regulation archived before its facts were kept gets them from a commit of ours while it was the
      current one: `node scripts/archiveFacts.ts M-C fbae4b4`.
- [ ] Pick the new Pokémon the home page's strip and the "New" button show first: `FEATURED` in
      `src/data/regulationNews.ts` (else the first five by ID).
- [ ] Each regulation's months added up (`smogon-<reg>-all-*`) and each family's (`smogon-<family>-all-*`) are
      generated with the months: nothing to do.
      `usage-stats.yml` adds each new month once published.
- [ ] Past regulations stay in `sources.json` and keep being generated (every month, every cutoff), as their
      history; the reader picks regulation → dataset → players. Removing one from `sources.json` drops it.
- [ ] Their stats aren't held to the dex: what the dex no longer has is left out, with a warning. A past
      regulation's roster (`meta/rosters.json`, for "every Pokémon" on the speed tiers) is its Showdown format's,
      or, once Showdown drops the format, the Pokémon its stats name.
- [ ] `VITE_META_SETS` uses patterns (`smogon-*-1760`…): nothing to change.

## 7. Text and pages

- [ ] Regulation-specific copy is `{reg}`-parametrized; grep the locales' messages (`en.ts`...) for anything hard-coded ("M-C").
- [ ] SEO pages, sitemap, availability, learnsets, pickers: automatic from the data.

## 8. Verify

- [ ] `npm run build`, `npm run lint`.
- [ ] Browser: a new Pokémon's page, a removed one 404s, speed tiers with boosts on, the comparison, usage.
- [ ] Update `CLAUDE.md` / notes if anything structural moved.
