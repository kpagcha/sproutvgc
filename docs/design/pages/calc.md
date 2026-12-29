# Damage calculator: redesign

The redesign of the damage calculator (`/tools/calc`, its Solver and its Meta tab): what's decided, where things are and what's
left. The whole site's is in [handoff.md](../handoff.md).
Written 2026-12-24, updated 2026-12-25.

## In short

- Branch `redesign` (it was `calc-redesign`, and `claude/gallant-darwin-1cnvmg`). Nothing is merged or deployed, and there's no pull
  request.
- The three additions asked for are done and merged in: what would make a move an OHKO, with an Undo; the danger ladder;
  the battle log ([The additions](#the-additions)). The tab was reviewed after them, and the tour updated.
- The Damage tab is considered done for now (2026-12-25), and the Solver has the look too: a first pass, then fixed
  after an audit (contrast in dark, phones' targets, builds confirmed, shorter notes), the owner trying it as it goes. The Known or Work out switch
  on its sets is gone. Its answers were audited in every form
  (2026-12-25). In, and seen by the owner: one green and one grid for both sides, the goals' names outside it (on it, they
  covered the green). The rest of the audit is in too (2026-12-25), looked at in dark
  on desktop and in part on phones, with the owner to see. Its steps
  are stuck to the top from the start (`StepBar`; `notes/archived/2026/12/solver-first-steps.md`, built).
- The Meta tab is done (2026-12-26, called so by the owner). Yours in its narrow
  column: item and ability side by side, the ability on a row of its own where they don't fit, the nature under them. Its
  list (`CalcMeta`, its look in its own styles): a gray band, as it's neither side's; one line an opponent, who wins its
  only strong color, the knockouts plain text by a type badge, who moves first left to it unfolded (a mark by the hits wrapped, a column was turned down), the rest on unfolding it. The first
  take had a meter, a verdict, two knockout chips, ranges, move names and usage in every row: a jumble, by the owner's
  word, where nothing led. A list by Wins, Close and Losses was offered, to try if the one by usage isn't enough.
  Its order is a drop-down over it, not its headings: they read as columns they weren't, by the owner's word. Two lines in a
  narrow panel. Looked at in the browser at 1100, 910, 390 and 360px, light and dark.
  Your moves (2026-12-26): a block per move with the Pokémon it knocks out as icons, in place of a table of an opponent a
  row and a move a column, a wall of like words nothing stood out of.
  Who wins one on one is by its real chance there too, since 2026-12-25.

The design system for the rest of the site, drawn from this tab, starts at [system.md](../system.md).

## Picking it up

```sh
git fetch origin
git switch redesign
npm install
just dev-hosted   # http://localhost:5174, no Docker; or `npm run dev`
```

`just dev-hosted` is on the real Supabase project, so an account signed in there is a real one. The calculator needs none.

A setup to look at, both Pokémon filled in (add it to the dev server's address):

```
/tools/calc?a=garchomp~lifeorb~roughskin~jolly~dragonclaw.rockslide.stompingtantrum.protect~2.32.0.0.0.32&b=incineroar~sitrusberry~intimidate~careful~fakeout.partingshot.flareblitz.throatchop~32.0.6.0.3.25
```

### Parts that only show at certain moments

- **Hardest hit in the sticky bars:** window 900px or wider, scrolled past the two plates. The black tag at the right end
  of each bar.
- **Before and after marks:** change something that affects damage (Helping Hand, an item, a stage). A thin mark on the
  bar where it ended before, and the difference over it. Gone on a reload or with another Pokémon.
- **Rolls as blocks:** unfold a move with its arrow. Stomping Tantrum above shows 2 of 16 filled.
- **Points left warning:** a set with fewer than 66 stat points spent.
- **Pickers:** Reset all, or open the page with no setup. "Pick your Pokémon" glows.

- **KO suggestions:** unfold a move that isn't a sure OHKO. Stomping Tantrum above offers Adamant, Helping Hand and +1 Atk.
- **Turn by turn:** its button in the One on one panel, when one can faint within four turns.
- **What changed, and Undo:** after a change that moves the damage, at the end of the "Moves against" heading.

## Milestones

| Commit    | What it is                                                                    |
| --------- | ----------------------------------------------------------------------------- |
| `bf4e9e0` | The bold version: outlines and shadows on everything. Judged hard on the eyes |
| `3ab8059` | The calm version, first milestone                                             |
| `ea56c95` | **The current milestone:** the calm version after its audit                   |
| `06aae4f` | Shorter setup, sticky results, marks, blocks. Not yet called a milestone      |
| `5fb6762` | The site's own Pokémon pickers back, without the gap under them               |
| `718f4e2` | Outlined set, Mega on the plate, KO chips, changes named                      |
| `42d80fa` | What would make a move an OHKO                                                |

To see one again: `git switch --detach <commit>`. The milestone is also recorded in `docs/design/visual-changes.md`; update it
there when it moves.

## The rules of the design

In full in `docs/design/visual-changes.md` ("The damage tab as a game interface") and `docs/features/tools-calc.md` ("The damage
tab's look"). The ones to hold every change against:

- **Loud outside, quiet inside.** Ink outlines and hard shadows are for the panels and the plates. In a panel: a faint
  fill for what can be pressed, space or a hairline between parts.
- **Strong color for three things:** damage, a knockout, what's switched on. Yellow only means on or picked.
- **A set's parts are outlined thin,** as Weather and Terrain are: outlined is what you set, filled is what it deals.
- **Pencil opens an editor, arrow folds or drops.** No box round either.
- **The order stays:** set up, moves, battle, verdict, threats.

## Decided by the owner

Don't bring these back without asking:

- The plates' HP bar is the Pokémon's own HP. It doesn't show damage or the HP left.
- The plates and the sides' blue and red are the site's. No brighter versions.
- No verdict or results over the setup: there's nothing to compare before setting up.
- In battle isn't folded to one line; its settings stay in view.
- "Possible 9HKO" and the like stay.
- The empty Pokémon pickers look as on the rest of the site, glow included, without the strip under them.
- "Status", not "Healthy". Its control isn't the full width.
- The bold verdict stays, in the calm version too.
- No strips down the left of moves or the verdict's boxes, no hard shadows on moves, no squares behind sprites, no black
  divider in the bars, no labeled groups of buttons for sorting.
- The bars keep the heights they have on the site.
- Item, ability and nature have a pencil, not an arrow.
- Every move's knockout is a chip, not the one-hit ones alone.
- KO suggestions are smallest change first, even with a surer one under it, those from 50% shown too, under the rolls. A
  nature is its name alone, without the word "nature".
- Fairy Aura is under More, however common, and in the row only while on.
- Mega is a small switch in the plate's top corner (on phones, on the Pokémon's box), not by the stat points nor a row of
  its own.
- Stat points are compact, their bars and the nature's numbers in softened colors (on trial; gray was tried first).
- No new icons: Lucide and the site's own (see `CLAUDE.md`).
- On the ladder, a badge is at the most a move deals, not the middle. No flag-shaped labels, no gray ranges along its
  rows. Phones show the damage beside each name, never its OHKO chance there: it has to mean what it does on desktop.
- "All builds", not "Likely builds", in the Threats. The solver's own All builds and Known build went (2026-12-27): what's unknown of the
  opponent is ticked alone, none for a known build, as on the Speed solver.
- The build unfolds under its move from its top edge down. Tried and dropped: sliding out like a drawer.

## Where things are

| File                                   | What it holds                                                                                           |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `src/styles/calc.css`                  | The whole look, scoped to `.calc.arcade`: colors at the top, phones at the end                          |
| `src/views/CalcView.vue`               | `arcade` (the Damage tab and the Solver), the conditions' row, the sticky bars' hardest hit (`hardest`) |
| `src/components/CalcSide.vue`          | A side's panel. Passes `arcade` on, and each move's `before`                                            |
| `src/composables/useSetFold.ts`        | Each side's set in short or in full, and when it folds by itself                                        |
| `src/components/SolverSet.vue`         | Item, ability, nature, stat points. `card` for this tab                                                 |
| `src/components/DamageRow.vue`         | A move. `card` is this tab's; the other template is the other tabs'                                     |
| `src/components/KoHelp.vue`            | What would make a move an OHKO (`src/lib/koHelp.ts`)                                                    |
| `src/composables/useBefore.ts`         | What each move dealt before the last change                                                             |
| `src/components/calcChanges.ts`        | What that change was, in words                                                                          |
| `src/components/calcKo.ts`             | Knockouts in short: `koShort`, `koBand` (sticky bars); every chance and percent's rounding              |
| `src/components/CalcFieldRow.vue`      | Weather, terrain and the common conditions, over the two sides                                          |
| `src/components/CalcSideTiles.vue`     | This side's conditions, as tiles                                                                        |
| `src/composables/useConditionsMore.ts` | Whether each More is unfolded, remembered                                                               |
| `src/components/CalcBattle.vue`        | In battle: HP, status, stages                                                                           |
| `src/components/CalcVerdict.vue`       | One on one, a face-off                                                                                  |
| `src/components/CalcLog.vue`           | The one on one turn by turn (`src/lib/duel.ts`)                                                         |
| `src/components/CalcThreats.vue`       | Threats                                                                                                 |
| `src/components/CalcLadder.vue`        | The danger ladder, the threats' default view                                                            |
| `src/components/SolverBands.vue`       | The sticky bars, shared with the solver. Its `end` slot holds the hardest hit                           |

### Things to know before editing

- `calc.css` starts every rule with `:root` four times, to win over `retro.css` and the components' scoped styles. Keep
  new rules inside its nested block, and never edit `retro.css` or `main.css` for this page.
- The dark colors are written twice: once for the system's dark, once for `[data-theme='dark']`. Change both.
- Adding a `:not()` or `:has()` to a rule makes it stronger, so it can beat the phones' rule for the same thing. Give the
  phones' rule the same selector.
- The cells' fill (`--cell`) is at least 1.2:1 against the panel. Changing it means checking the text, the empty bars
  (`--groove`) and the lines (`--line`) on it again.
- Pass boolean props to template pieces as `:quiet="true"`: a bare attribute arrives as an empty string.
- `useBefore` counts changes within 1.2 seconds as one, and starts over with another Pokémon, when the data
  loads, after an Undo, or while a set is still being put together (`built`, from `useSetFold`: complete once, its picker
  closed). Its `from` is the setup before the change: what `changesText` names and Undo goes back to.
- Undo goes back one change, the two Pokémon and the field together (`undo` in `CalcView`). A change that moves no damage
  shows no mark, so it has no Undo.

## Checking a change

There are no tests, by choice. For a small visual change: look at it in light and dark, on desktop and at a phone's
width, then `npm run lint` and `npm run build`. For one in a shared component, also open the Solver and Meta tabs beside
`main`'s: they should look the same.

In the IDE's browser, clicks miss when a window size is set, unless its scale is set to 100 too, and while a smooth
scroll is still going: hover first, then click.

The KO suggestions were checked in light and dark at 360px and in dark on desktop, and over 1,500 random matchups: each
chance matched a fresh calculation, the points legal and the fewest that do. The rest since `5fb6762` (the outlined set,
the Mega switch on phones and with long names, the chips in light) hasn't had a full pass.

Last full check, on `5fb6762`: lint and build pass; no sideways scroll at 1280, 920, 390 and 360px. The Solver and Meta tabs
matched the untouched page pixel for pixel while `06aae4f` was made, in light mode only.

`npm run lint` also reads the untracked `notes/scratch/`, whose files may fail it: only errors elsewhere count.

The review of 2026-12-25 (`6ed906a5`) and the tour's new text were checked by lint, types and the calc's own numbers, not in
the browser.

The face-off, the quiet In battle, the sprites over their plates and yours on the ladder (2026-12-25) were checked by lint
and types only.

Not checked: Firefox, Safari, a real phone, and the Solver in dark.

## The additions

Asked for by the owner, one at a time and in this order, a commit each. After each, stop, show it and wait. Only the
Damage tab changes, the page's order stays, changing a setting must not feel slower (work out only what's open or on
screen), text is short, no new icons. Check each in the browser in light and dark, desktop and phone, by using it, and a
few results by hand. Update the docs and this note in the same change. Don't merge, deploy or open a pull request.

1. ~~What would make it a KO?~~ Done (`KoHelp`).
2. ~~Danger ladder for Threats.~~ Done (`CalcLadder`), much changed with the owner while trying it: the panel's default
   view, with a switch to the list; labels up to ten moves; a mark to pin on the line; the build behind the most damage.
   What it does is in `docs/features/tools-calc.md`.
3. ~~Battle log.~~ Done (`CalcLog`, `src/lib/duel.ts`), a bar a turn. Folded behind its button, by the
   owner's wish. The one on one is played out over every roll, the one source of the verdict, its chance, the log and the
   Meta tab's threat. What it leaves out is being closed in steps:
   1. ~~Focus Sash, Sturdy, healing berries, recoil, Life Orb, draining.~~ Done. Checked against a simulator written
      apart and against the calc's own chances.
   2. ~~A move's own stat changes (Draco Meteor, Close Combat), and moves that can't be used every turn (Fake Out, then
      its next best move; recharging, charging).~~ Done, from `moves.battle.json`, which `gen-data` writes.
   3. ~~Accuracy shown beside the move when it's under 100%.~~ Done (`accuracyOf`). The verdict and the log stay as if
      every move hits, by the owner's choice.
   4. ~~What contact costs: Rough Skin, Rocky Helmet.~~ Done.
   5. ~~Damage that changes after the first hit: Multiscale, a Chople Berry, Blaze, Eruption, Rage Fist, an item knocked
      off.~~ Done.
   6. ~~What `DUEL_LEFT_OUT` listed (`src/lib/battleRules.ts`): Unburden, Stamina, Speed Boost, Spicy Spray, Disguise,
      Weakness Policy, Weak Armor and more.~~ Done but for what no team or nearly none has (Harvest, Moody, Pickpocket,
      Magician, Color Change, Eject Button, Red Card, Metronome, Flame and Toxic Orbs, Thief, Covet).

   `gen-data` warns about anything new that would change a one on one and is in none of its lists
   (`docs/regulation-change.md`, 2b).

## The set in short

Added 2026-12-25, to declutter the panels so the moves lead: a complete set folds to a row of chips under the plate, by
itself, and unfolds with its arrow. What it does is in `docs/features/tools-calc.md`. Its arrow is one button for both
forms, so it stays in the same exact place.

## What's left

### To decide

- Whether a set with no item should fold by itself too. It doesn't: no item can't be told from one not picked yet.
- Which commit becomes the milestone.

### Known, not fixed

- **Focus Sash and Sturdy:** a move's OHKO chance doesn't count them, so neither do the KO suggestions. The Threats table
  and the one on one do.
- **A suggested nature may cost Speed** (Adamant for Jolly), which the suggestion doesn't say.
- **Marks past 100%:** when a move dealt over 100% before and still does, its mark sits at the bar's end. The number over
  it still says how far it moved.
- **Long names:** in windows just over 900px, a few items and abilities ("Supreme Overlord") take two lines, their row
  growing as one.
- **A short black line beside the sticky row of links,** on desktop. It's on the live site too, so it was left alone.

### Ideas, none agreed

- **The ladder's build over the row below,** rather than pushing it down: nothing moves, but it covers that row's text.
  A maybe, if the unfolding feels jittery.
- **The 2HKO chance on the ladder** where there's no chance of an OHKO.
- **Drag the sticky bars taller:** a drag on the sides' pinned bars, so a side's summary fits in two rows rather than one
  that scrolls sideways.

From before:

1. What's behind a number: small tags in an open move (Life Orb, same-type bonus, super effective, rain). May need new
   calculation work.

## Comparison pages

Screenshots of each round beside the live site. Private to the owner's Claude account:

- [Bold](https://claude.ai/artifact/X9fqGY6BWaTcctZZPEuohM)
- [The calmer pass](https://claude.ai/artifact/1EKybuXcpMVDcvG6UAveUS)
- [After the audit](https://claude.ai/artifact/42NZKqyZWaNGDz2RcjaPR9)
- [Results within reach](https://claude.ai/artifact/7w4FEW3XSgbFmHTmj84Y4s), the latest; from before the pickers were
  put back

For the whole site's redesign, 2026-12-25. The first three ended in today's colors kept, the last in two yellows:

- [Panel heading colors](https://claude.ai/artifact/QcDFaUp6oTEx6yzyomVFTw), on a tournament's page
- [Your side in other colors](https://claude.ai/artifact/5kaswM3BCnUJZZvbuCkWEi), on the Damage tab
- [Usage bar colors](https://claude.ai/artifact/SphJHBC8FiYbpp1Qre9bts), on the rankings and a Pokémon's meta page
- [Dark mode yellow](https://claude.ai/artifact/MyqboF4T86S6zH1VV17EnT), on the solver, the speed tiers and a tournament's page
