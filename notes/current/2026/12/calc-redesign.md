# Damage calculator redesign: handoff

Where the redesign of the damage calculator's Damage tab (`/tools/calc`) stands, for picking it up on another machine.
Written 2026-12-24.

## In short

- Branch `redesign` (it was `calc-redesign`, and `claude/gallant-darwin-1cnvmg`). Nothing is merged or deployed, and there's no pull
  request.
- Three additions were asked for, built one at a time. The first, what would make a move an OHKO, is done and approved,
  with an Undo. The second, the danger ladder, is done. **Next: the battle log** ([Next up](#next-up)).
- It covers the Damage tab only. The Solver and Meta tabs share its components and must keep looking as they do on `main`.
- `main` has moved on; merging it in conflicts in two docs only ([Bringing `main` in](#bringing-main-in)).

The design system for the rest of the site, drawn from this tab, is `docs/design-system.md`.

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

To see one again: `git switch --detach <commit>`. The milestone is also recorded in `docs/visual-changes.md`; update it
there when it moves.

## The rules of the design

In full in `docs/visual-changes.md` ("The damage tab as a game interface") and `docs/features/tools-calc.md` ("The damage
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
- "All builds", not "Likely builds", in the Threats and the Solver.
- The build unfolds under its move from its top edge down. Tried and dropped: sliding out like a drawer.

## Where things are

| File                                   | What it holds                                                                                  |
| -------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `src/styles/calc.css`                  | The whole look, scoped to `.calc.arcade`: colors at the top, phones at the end                 |
| `src/views/CalcView.vue`               | `arcade` (the Damage tab alone), the conditions' row, the sticky bars' hardest hit (`hardest`) |
| `src/components/CalcSide.vue`          | A side's panel. Passes `arcade` on, and each move's `before`                                   |
| `src/composables/useSetFold.ts`        | Each side's set in short or in full, and when it folds by itself                               |
| `src/components/SolverSet.vue`         | Item, ability, nature, stat points. `card` for this tab                                        |
| `src/components/DamageRow.vue`         | A move. `card` is this tab's; the other template is the other tabs'                            |
| `src/components/KoHelp.vue`            | What would make a move an OHKO (`src/lib/koHelp.ts`)                                           |
| `src/composables/useBefore.ts`         | What each move dealt before the last change                                                    |
| `src/components/calcChanges.ts`        | What that change was, in words                                                                 |
| `src/components/calcKo.ts`             | Knockouts in short: `koShort` (moves), `koBand` (sticky bars)                                  |
| `src/components/CalcFieldRow.vue`      | Weather, terrain and the common conditions, over the two sides                                 |
| `src/components/CalcSideTiles.vue`     | This side's conditions, as tiles                                                               |
| `src/composables/useConditionsMore.ts` | Whether each More is unfolded, remembered                                                      |
| `src/components/CalcBattle.vue`        | In battle: HP, status, stages                                                                  |
| `src/components/CalcVerdict.vue`       | One on one                                                                                     |
| `src/components/CalcThreats.vue`       | Threats                                                                                        |
| `src/components/CalcLadder.vue`        | The danger ladder, the threats' default view                                                   |
| `src/components/SolverBands.vue`       | The sticky bars, shared with the solver. Its `end` slot holds the hardest hit                  |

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
  loads or after an Undo. Its `from` is the setup before the change: what `changesText` names and Undo goes back to.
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

Not checked: Firefox, Safari, a real phone, and the Solver and Meta tabs in dark.

## Bringing `main` in

```sh
git fetch origin
git merge origin/main
```

As of 2026-12-24 the code merges by itself and two docs conflict:

- `docs/visual-changes.md`: both added an entry 30. Keep both, `main`'s as 30 and this one as 33 (`main`'s
  last is 32).
- `docs/features/tools-calc.md`: keep the paragraph "The damage tab's look" from this branch and, under it, `main`'s
  version of the "**Tools**" paragraph.

`CalcView.vue` and `en.ts` changed on both sides, so build and look at the page after merging.

## Next up

Asked for by the owner, one at a time and in this order, a commit each. After each, stop, show it and wait. Only the
Damage tab changes, the page's order stays, changing a setting must not feel slower (work out only what's open or on
screen), text is short, no new icons. Check each in the browser in light and dark, desktop and phone, by using it, and a
few results by hand. Update the docs and this note in the same change. Don't merge, deploy or open a pull request.

1. ~~What would make it a KO?~~ Done (`KoHelp`).
2. ~~Danger ladder for Threats.~~ Done (`CalcLadder`), much changed with the owner while trying it: the panel's default
   view, with a switch to the list; labels up to ten moves; a mark to pin on the line; the build behind the most damage.
   What it does is in `docs/features/tools-calc.md`.
3. **Battle log.** Under the verdict, the one on one turn by turn, in short lines: who moves first, which move, the HP
   left as a range, until one faints. The same moves, order and field as the verdict (`oneOnOne` in `damage.ts`), never
   contradicting it. Left out when neither side can KO; a few turns at most. Tell the owner what it leaves out (healing
   items, damage at the end of a turn) rather than getting it wrong quietly.

## The set in short

Added 2026-12-25, to declutter the panels so the moves lead: a complete set folds to a row of chips under the plate, by
itself, and unfolds with its arrow. What it does is in `docs/features/tools-calc.md`. Its arrow is one button for both
forms, so it stays in the same exact place.

## What's left

### Once the redesign and its features are done

- **The calculator's tour** probably needs updating (`tour.calc.*` in `en.ts`): it was written for the page before the
  redesign. So far only its wording for "All builds" has changed; it says nothing of the ladder, the KO suggestions or
  Undo.

### To decide

- Whether a set with no item should fold by itself too. It doesn't: no item can't be told from one not picked yet.
- Which commit becomes the milestone.
- Whether to merge. After it, this note moves to `notes/archived/2026/12/`.

### Known, not fixed

- **Focus Sash and Sturdy:** a move's OHKO chance doesn't count them, so neither do the KO suggestions. The Threats table
  does.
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

For the whole site's redesign (`docs/design-system.md`), 2026-12-25. The first three ended in today's colors kept, the last in two yellows:

- [Panel heading colors](https://claude.ai/artifact/QcDFaUp6oTEx6yzyomVFTw), on a tournament's page
- [Your side in other colors](https://claude.ai/artifact/5kaswM3BCnUJZZvbuCkWEi), on the Damage tab
- [Usage bar colors](https://claude.ai/artifact/SphJHBC8FiYbpp1Qre9bts), on the rankings and a Pokémon's meta page
- [Dark mode yellow](https://claude.ai/artifact/MyqboF4T86S6zH1VV17EnT), on the solver, the speed tiers and a tournament's page
