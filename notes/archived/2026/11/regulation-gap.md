# Plan: whole-regulation datasets, and the new regulation's first weeks

Written 2026-11-29, ahead of M-D (M-C runs to 2 December 2026). Two parts, in this order: the aggregates first (they
stand alone and the gap work builds on the dialog they change), then the gap.

## Status (2026-11-29)

Implemented, both parts, on the dev branch. What's left or differs from the plan below:

- The aggregates' generator code (`RawTotal`, `build` in `scripts/smogon.ts`) was checked on synthetic months (one month
  added up gives back that month exactly; sums as expected), not on Smogon's real files: smogon.com wasn't reachable
  from where it was written. The first `gen-data` run with network writes the `smogon-*-all-*` files; until then the
  dialog shows no All months / All of M (the app only lists what's generated). Check that run's output.
- `regulations/M-C.json` was written by hand from `available.json`, as gen-data would; `news.json` appears with M-D.
- New moves in a new Pokémon's movepool aren't tagged New there (MoveTable is shared); the rankings and pages are.
- The family's usage isn't renormalized per legal months (decided: tags), and the stand-in's numbers are M-C's.
- `just dev-mock gap|first|tagged|aggregates` shows every scenario on the dev server (`src/dev/mockMeta.ts`; its
  aggregates are approximated from the months' shares, not exact as gen-data's).

Decisions taken (with the user):

- Aggregates are made in `gen-data`, snapshots of their own, from Smogon's raw counts: exact, no page changes.
- Both a whole regulation ("All of M-C") and a whole family ("All of Regulation M": M-A, M-B, M-C…) are offered.
  No arbitrary slices (no month checkboxes).
- The family is labeled "All of Regulation M" (no official name for the "M" grouping known; the code says family).
- A family's Pokémon not legal throughout carry a legality tag ("legal in 1 of 3").
- Trends: a whole regulation against the whole regulation before it in its family (whole M-C vs whole M-B); a family
  has none (no rank-change marks, no trends panels).
- During the gap the stand-in for the new regulation is the previous regulation's latest month, not its whole.
- The gap's opt-out is picking the previous regulation explicitly in the dialog, not a toggle.

---

## Part 1: whole-regulation and whole-family datasets

### 1.1 Generator (`scripts/smogon.ts`, `scripts/gen-data.ts`)

- [ ] Read how `Smogon.snapshots(month, …)` turns a month's chaos JSON into `MetaEntry`s: which weighted counts it
      reads (Smogon's `Raw count`, the weighted usage, each list's weighted counts), where it rounds (`round`) and
      cuts lists at their floors. The aggregate has to sum _before_ any rounding and floor, so factor the month's
      parsing into a step returning raw weighted counts per Pokémon and per list entry, and the existing
      snapshot-building into a step over those counts. A month's snapshot is then build(parse(month)), an aggregate
      build(sum(parse(m) for m in months)).
- [ ] Brought (unweighted, from the `.txt`/leads?): check how it's computed per month; sum its numerator and
      denominator across months, never average percentages.
- [ ] Spreads, Speeds, natures, teammates: sum their weighted counts the same way; floors and top-N cuts applied once,
      after summing.
- [ ] `battles`: the sum.
- [ ] Ranks: recomputed from the summed usage.
- [ ] Aggregate per cutoff (`1760`, `1630`, `1500`, `0`), as months are.
- [ ] IDs: `smogon-<reg>-all-<cutoff>` (`smogon-mc-all-1760`) and `smogon-<family>-all-<cutoff>` (`smogon-m-all-1760`;
      `family()` already exists in `smogon.ts`). Check nothing parses snapshot IDs in a way these break
      (`findSnapshot`, the old `smogon-1630` migration in `meta.ts`, `VITE_META_SETS`'s `smogon-*-1760` pattern, which
      should match them: confirm).
- [ ] `Snapshot.period`: add `'regulation'` and `'family'` (`src/data/meta.ts`'s `MetaSnapshot.period` too).
      `regulation` on a family snapshot: the family's ID ("M")? Or keep `regulation` the latest one's and add
      `family: true`? Decide by what `metaDatasets`, `datasetKey`, `latestSnapshots`, `regulationSnapshot` and
      `pastRoster` need; prefer a new `regulations: string[]` (the ones it covers) plus `period: 'family'`, keeping
      `regulation` the family's label, and make sure `latestSnapshots`' `s.regulation === REGULATION` never picks a
      family or whole-regulation snapshot as the default (filter `period === 'month'` there).
- [ ] `from`/`to`: first month's start, last month's end.
- [ ] Live (current) regulation: its aggregate covers every month so far, regenerated with each new month
      (`--update-smogon` and the monthly workflow: check `usage-stats.yml`'s diff check still auto-merges, since the
      aggregate's files change each month too: it's still only data).
- [ ] `withPrevious`: whole M-C's `previous` is whole M-B (same family, the regulation before); M-A's whole has none;
      a family snapshot none. Months unchanged.
- [ ] `histories` / `seriesOf`: leave the aggregates out of the month series.
- [ ] Legality for the family: for each Pokémon in a family snapshot, the regulations of the family it was legal in
      (from each regulation's roster: the current one's from the format, past ones' `meta/rosters.json`). Store on the
      entry only when not all: `legalIn?: string[]` (regulation IDs). Whole regulations need none.
- [ ] Usage in a family snapshot: over all its battles, as summed (the honest pooled number). The tag explains the
      dilution; no per-legal-months renormalizing (decided: tags, not adjusted numbers).
- [ ] Size: check the added JSON (4 cutoffs × (regs + families)); fine if each is about a month's size.

### 1.2 App data (`src/data/meta.ts`)

- [ ] Types: `period` values, `legalIn` on the entry type, `regulations` on the snapshot if added.
- [ ] `metaDatasets` / `datasetKey`: an aggregate is a dataset of its own, grouped under its regulation (whole
      regulation) or above the regulations (family).
- [ ] `periodLabel`: "All of M-C" ("Sep–Dec 2026"), "All of Regulation M"; the live one "so far" ("Oct–Dec 2026, so
      far"). `metaLabel`, `sinceLabel` read sensibly for them ("since all of M-B").
- [ ] `regulationSnapshot` and the default stay months.
- [ ] `pastRoster` for a family: the union of its regulations' rosters (the speed tiers' "every Pokémon").

### 1.3 Dialog (`MetaCard`, `MetaDialog`)

- [ ] Each regulation: a "Whole regulation" choice first, then its months.
- [ ] Above the regulations of a family: "All of Regulation M".
- [ ] Picking one works as any pick (`selectSnapshot`, `?meta=`, `sproutvgc.metaSet`); the cutoff setting applies.
- [ ] The data button names it ("All of M-C", "All of Regulation M").

### 1.4 Pages

- [ ] Rankings and the other three lists: work as is; the rank-change mark and trends hide where `previous` is none
      (check they already do).
- [ ] Legality tag: on a family snapshot, a Pokémon with `legalIn` shows a small tag after its name in the rankings,
      on its meta page under its name, and on the speed/bulk/power ladders' rows ("Legal in M-B, M-C"; short form
      "2 of 3" where narrow, the full list on hover). A shared component (`LegalTag`?).
- [ ] Speed, bulk, power tiers on a family snapshot: a note at the ladder's top that builds pool regulations whose
      mechanics may differ.
- [ ] Meta page's history: unaffected (months only).
- [ ] Credits, SEO pages: aggregates aren't the default, so nothing to add.
- [ ] `en.ts` keys for every label above.

### 1.5 Verify

- [ ] Sum check: a whole regulation's usage for a few Pokémon by hand against the months' raw counts.
- [ ] A single-month regulation's aggregate equals its month (up to labels).
- [ ] `npm run build`, lint; the dialog, rankings, a meta page, the three tiers on a month, a whole regulation and the
      family, on desktop and phone width.
- [ ] Update CLAUDE.md (meta section, dialog) and `docs/regulation-change.md` §6.

---

## Part 2: the new regulation's first weeks (the gap)

The gap: `VITE_REGULATION` is the new regulation (M-D) and it has no month of data yet (about five weeks: M-D starts
about 3 December, Smogon publishes December about 2 January). Everything here keys off "the current regulation has no
month snapshot", never off dates, so it works for any regulation after.

### 2.1 The gap state (first: without it the site misleads)

- [ ] `meta.ts`: a computed `inGap` (current regulation has no month snapshot, another regulation does).
- [ ] The default in the gap: a stand-in, the previous regulation's latest month _viewed on the current roster_. Model
      it as a snapshot of its own in the dialog, the current regulation's ("M-D · no data yet, using M-C November"),
      distinct from picking M-C November itself. Its ID: bare URL (it's the default); its data the M-C month's, with:
  - [ ] Pokémon the current regulation no longer has left out (ranks recomputed over those left? No: keep M-C's
        numbers, just leave the rows out; decided: no renormalizing).
  - [ ] The current regulation's newcomers as rows marked "New, no data yet", at the end of the rankings (no usage).
- [ ] Picking M-C November (or anything of M-C) explicitly: plain M-C, its own roster, no newcomers, dropped Pokémon
      kept, as past regulations already are. This is the opt-out.
- [ ] Data button in the gap: its warning style (not the current regulation's data), the dialog's line "M-D usage
      arrives with its first month, early January".
- [ ] A banner on Meta's pages saying the same, short, until the first month.
- [ ] Trends in the gap: the stand-in's are M-C November vs October; keep them but say they're M-C's.
- [ ] Once the first M-D month is generated, nothing to do: the default becomes it, `withPrevious` already makes M-C's
      last its previous, so newcomers show as "new" in the trends.

### 2.2 What's new and what's gone (`gen-data` + a panel)

- [ ] `gen-data`: when the current regulation has a previous one in its family (or before it in `sources.json`), write
      `src/data/generated/regulationDiff.json`: Pokémon, moves, abilities and items new to it, and those gone, against
      the previous regulation. Pokémon from the rosters; moves, items and abilities need the previous regulation's
      availability: compute it the same way the current one's is (Showdown at the pin, the previous format's rules,
      the Champions mod as pinned: if the mod changed what the game has, that's the point), or, simpler, keep the
      previous `available.json` as `available.<reg>.json` when the regulation changes. Pick the one that doesn't need
      the old mod state to still exist upstream.
- [ ] Panel "New in M-D" (`RegulationNews`?), one per rankings page, of that page's category alone: new Pokémon on
      the Pokémon rankings, new moves on the moves', new abilities on the abilities', new items on the items' (one
      component, its `kind` a prop, as `UsageRankingsView`'s `list`). Each entry a `DexRef` to its meta page, what's
      gone of that category folded under it. Compact (a row of icons/names, unfolding), so the table isn't pushed far
      down. The home page: a slim strip of all four together.
- [ ] Its life: shown in the gap; with the first M-D month it becomes "How the newcomers are doing": each new entry's
      rank and usage in that month, and for moves, abilities and items also the Pokémon whose sets run them most
      (as their rankings' rows have them). From the second month on, gone, the new entries carrying a "New in M-D"
      tag on their rows (below) for that one more month, then nothing. Key it off the count of the regulation's
      months.
- [ ] Rows tagged "New in M-D" on all four rankings (Pokémon, moves, abilities, items) and on their meta pages' headings,
      in the gap and the first two months. In the gap, the Pokémon rankings list new Pokémon as rows with no data
      (2.1); the items', moves' and abilities' rankings list only what sets run, so new items, moves and abilities
      appear there as rows with no data too, at the end, the same way (a new item no returning Pokémon can use yet is
      still listed: it's new to the regulation).
- [ ] Their meta pages in the gap (`MetaEntryView`, moves', abilities' and items'): with no usage, what it does, its
      heading's tags and numbers, and the Pokémon that can have or learn it (for an ability its holders, a move its
      learners from the learnsets, an item any Pokémon), the usage parts one line "With M-D's first month of data",
      as 2.3 does for Pokémon.

### 2.3 Meta pages without the Pokémon's data (`MetaPokemonView`)

- [ ] Today `v-if="!m && data"` shows one line and nothing else. Instead, with no entry, show everything that doesn't
      need its sets, against the meta shown:
  - [ ] Stats against the meta (`percentiles`, already the meta's): check it runs without `m`.
  - [ ] Speed: how often it moves first at its four benchmarks (`SpeedSpread` with benchmarks, as the ladder's hollow
        marks), the ways to the speed pages.
  - [ ] Bulk and power: the ways to the tiers with it as yours at a neutral build.
  - [ ] Abilities (every one it can have, no shares) and its whole movepool (`MoveTable`, no shares), with
        descriptions.
  - [ ] Type matchups.
  - [ ] The set-dependent sections (shares, natures, spreads, builds, teammates, history): one line each, "With M-D's
        first month of data" in the gap, else "Not in this dataset".
- [ ] Applies to any Pokémon not in the dataset shown (also a rare one at 1760), not only newcomers.
- [ ] The SEO page list: newcomers' meta pages go in once the default dataset has them (unchanged rule); in the gap
      add the current regulation's newcomers too, since their pages are now worth finding.

### 2.4 Tiers in the gap (speed, bulk, power)

- [ ] Default `?show=` to every Pokémon of the current regulation while in the gap (the stand-in's sets for returning
      Pokémon, newcomers at their hollow benchmarks, which the ladders already draw).
- [ ] A filter term / find shortcut "New in M-D" to show the newcomers alone.
- [ ] Back to the usual default once the first month is in.
- [ ] The ladders' note: "Sets from M-C November".

### 2.5 Verify

- [ ] Simulate the gap: set `VITE_REGULATION` to the new regulation once Showdown has it (or fake it locally with a
      regulation that has no Smogon month in `.env.local`) and walk through the rankings, a newcomer's and a
      returning Pokémon's meta page, the three tiers, the dialog (stand-in vs plain M-C), the home page.
- [ ] `npm run build`, lint, phone width.
- [ ] CLAUDE.md and `docs/regulation-change.md` (§6: the gap's behaviour; §1: the diff file).
