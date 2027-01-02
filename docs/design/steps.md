# Redesign: the steps

Each step of the redesign in detail. Their order and status: [handoff.md](handoff.md#the-steps).

## Bringing `main` in

`main` has redone parts of pages this redesign will reach: a Pokémon's meta page, the rankings' trends, and the finds of the
speed, bulk and power tiers. It comes in once they're all done, by the owner's decision (2026-12-26), so
expect to carry its changes to those pages over by hand.

```sh
git fetch origin
git merge origin/main
```

Tried on 2026-12-25 without keeping it: the code merges by itself and two docs conflict.

- `docs/design/visual-changes.md` (`docs/visual-changes.md` on `main`): both added an entry 30. Keep both, `main`'s as 30 and
  this branch's as 33 (`main`'s last is 32).
- `docs/features/tools-calc.md`: keep the paragraph "The damage tab's look" from this branch and, under it, `main`'s version
  of the "**Tools**" paragraph.

`CalcView.vue` and `en.ts` changed on both sides, so build and look at the calculator after merging.

## Step 0: make it shareable, changing nothing on screen

Done 2026-12-26, the calculator's three tabs compared pixel for pixel.

- [x] The new tokens in `main.css`, both dark blocks included, `--ko` and `--tag` too. The changed ones (`--hover`, `--sel`, `--good`,
      `--bad`, `--warn`, `--muted`) are under `.look` until step 2, with those worked out from them; `--sel-text` is the text's color
      outside it.
- [x] The parts a second page needed, in `look.css`: the plate, the heading strip (`.part-strip`), a band's result tag
      (`.result-tag`), the tabs (`.page-tabs`), the page's setting boxes (`.setting`). The rest move as a page needs them.
- [x] The opt-in class, `.look`. Its rules start with `:root` four times only to win over the old look; as pages move, they go down into
      the components and that goes.

## Step 1: the pages

Groups in the order below, the closest to the Damage tab first, as they share its components. Each page is a commit of its
own, and goes through [its phases](doing-a-page.md), the owner asked before each next one.

## Step 2: the colors, everywhere

After the pages, which have them already through `.look`: the changed tokens switched for the whole site in one change, then every area looked at in light and dark. It's the step that
touches most, and is easiest to undo while it's alone.

- [ ] The tokens switched.
- [ ] The Threats' two switches gold.
- [ ] The contrasts [measured below target](system.md#accessibility) fixed.

## Step 3: the shared controls and the shell

After the pages. A page called done can still open a dialog or a menu not looked at yet: its row says nothing of them, these do. A change
here shows on every page, so the ones done are looked at again. In the order below: dialogs, menus, selects and tooltips, then the rest.

Their rules go in [components.md](components.md) as each is settled: it has two lines on pickers, drawers and dialogs, and nothing yet on
menus, selects or tooltips.

Views: how many of the site's use each, counting through other components.

| Component                                                                | Views     | To do                                                                                                                                                               | Status |
| ------------------------------------------------------------------------ | --------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `ModalDialog`, `SideDrawer`, `ChoiceDialog`                              | 28, 4, 4  | Their lists take the field, row and state rules (proposed)                                                                                                          | To do  |
| `ConfirmDialog`                                                          | All       | Its buttons, the one that deletes told apart                                                                                                                        | To do  |
| `PasteSetDialog`, `ShareLinkDialog`                                      | 4, 1      | Their fields and buttons, in `ModalDialog`                                                                                                                          | To do  |
| `MetaDialog`, `MetaCard`                                                 | 11 each   | The data picker: gold for the one picked                                                                                                                            | To do  |
| `TeamPicker`, `PointsEditor`                                             | 4 each    | The pickers' lists; the points as the Damage tab has them                                                                                                           | To do  |
| `PokemonPicker` (`PokemonSearchPanel`)                                   | 2         | Its list as the other pickers'                                                                                                                                      | To do  |
| `OptionsMenu`, `ListOptions`                                             | 8, 1      | Option rows, hover and picked states                                                                                                                                | To do  |
| `GenMenu`                                                                | 4         | As `OptionsMenu`                                                                                                                                                    | To do  |
| Native `<select>`s                                                       | 23        | One look for the closed field; the list stays the browser's. In `FilterAdder`, `StatPickHeader`, `TeamsWindowFields`, `CalcBattle`, `MetaBuildView`, `TypeQuizView` | To do  |
| Tooltips (`v-tip`)                                                       | All       | Edge, type and colors, in light and dark; those with content of their own (`SpeedOddsTip`, `TierMarkTip`)                                                           | To do  |
| The tours (`useTour`, `TourToggle`)                                      | 3         | The steps' cards and their buttons                                                                                                                                  | To do  |
| `SearchBox`, `FilterSearch` (`FilterAdder`, `TermOptions`, `DetailMenu`) | 22, 20    | Option rows, hover and picked states                                                                                                                                | To do  |
| `SortHeader`, `MoveTable`, `SkeletonRows`                                | 15, 7, 11 | The table rules                                                                                                                                                     | To do  |
| `SegmentedControl`                                                       | 14        | Joined cells without a shadow inside panels                                                                                                                         | To do  |
| `SectionNav`, `BandTabs`, `FolderTabs`                                   | 14, 6, 3  | As they are, checked against the new colors                                                                                                                         | To do  |
| `MoreToggle`, `ScrollRow`                                                | 13, 10    | States, arrows unboxed                                                                                                                                              | To do  |
| `EntryTitle`, `FavoriteStar`, `SetupStar`                                | 6, 9, 4   | Tokens                                                                                                                                                              | To do  |
| `TeamSets`, `TeamActions`, `StandingRow`                                 | 8, 7, 4   | A team's sets and a result's row, the same wherever they show                                                                                                       | To do  |
| `PointsBar`, `StageStepper`                                              | 6, 3      | As the Damage tab already draws them                                                                                                                                | To do  |

The shell, on every page (`src/App.vue`):

| Part            | Components                       | To do                                                                                   | Status |
| --------------- | -------------------------------- | --------------------------------------------------------------------------------------- | ------ |
| Header          | `AreaNav`, `NavPill`             | Tokens, the current area's mark                                                         | To do  |
| Areas' menu     | `AreaMenu`                       | As the other menus                                                                      | To do  |
| Phones' menu    | `NavDrawer`                      | Its rows and their states                                                               | To do  |
| Site search     | `HeaderSearch`, `RecentSearches` | Result rows, hover and picked states; the home and Dex pages' (`SearchResults`) with it | To do  |
| Account's menu  | `AccountMenu`                    | As the other menus                                                                      | To do  |
| Favorites' menu | `FavoritesMenu`                  | As the other menus                                                                      | To do  |
| Breadcrumbs     | `BreadCrumbs`                    | Tokens                                                                                  | To do  |
| Loading bar     | `NavProgress`                    | Its color                                                                               | To do  |
| Footer          | In `App.vue`                     | Tokens                                                                                  | To do  |

## New icons, and perhaps new type

Asked for by the owner on 2026-12-28, to explore, not started. Lucide is good, but so many sites use it that this one ends up looking
like them. When it's done is still open; before the last pass, as it touches every page.

- [ ] Icon packs to replace Lucide, compared on the site's own pages. The owner picks. Pixelarticons was turned down twice already.
- [ ] Whether Flaticon's icons (battle conditions, Trick Room) stay beside the new pack, or it covers them too.
- [ ] Perhaps the fonts: Verdana for text, JetBrains Mono.
- [ ] Until something is picked, pages keep to the icons and fonts there are. Then the rules in [foundations.md](foundations.md),
      `CLAUDE.md` and the credits page are updated.

## Step 4: a last pass, then ship

- [ ] Every row of [the tracker](tracker.md), and of step 3's two tables, Done.
- [ ] Every area in light and dark, in both artworks, on desktop and a real phone.
- [ ] Firefox, Safari, a screen reader: none tried yet on any page.
- [ ] How pages link to each other, a pass over the whole site: links to clean up, update or add (the owner, 2026-12-27).
- [ ] A performance check of every page, at the very end, once nothing else changes (the owner, 2026-12-27): on the production build
      (`just preview`), as the dev server is slower.
- [ ] No leftovers: rules for the old look, the opt-in class, `arcade` props. The calculator's old branches (`v-if="arcade"`'s
      else, `CalcView`'s folding conditions bar, `SolverSet` and `DamageRow` without `card`) are on no page since 2026-12-26.
- [ ] Docs: the feature docs, `CLAUDE.md`, the changelog if it's to say so. `handoff.md`, `tracker.md`, `doing-a-page.md`, this file and `pages/` move to
      `notes/archived/2026/12/`; the other files stay.
- [ ] Merged into `main`, by the owner's word.

## Ideas for after it

Noted by the owner on 2026-12-29, the last on 2026-12-31. Not explored, for after the redesign, every page done.

- [Customizable battle simulator](../../notes/ideas/2026/12/customizable-simulator.md)
- [Full-page animated logo while loading](../../notes/ideas/2026/12/animated-logo-loading.md)
- [Opponent predictor](../../notes/ideas/2026/12/opponent-predictor.md)
- [Advanced team builder](../../notes/ideas/2026/12/advanced-team-builder.md)
- [Battle simulator: a turn under conditions of your own](../../notes/ideas/2026/12/simulator-set-conditions.md)
