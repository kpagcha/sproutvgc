# Redesign: the brief

Written 2026-12-22, from an interview with the owner and a look at twelve live pages at 1440px and 390px (light theme
only). Approved the same day; the three directions were drawn, and the owner picked A, the
character select, with C's rank lines. The prototype is on `/meta/pokemon`, `/meta/pokemon/:id` and `/tools/calc`,
awaiting the owner's go-ahead (below).

## The job

Replace the site's look and its structure: layout, navigation, hierarchy. This isn't a polish of the current one.
`retro.css`, the look `CLAUDE.md` describes and `docs/visual-changes.md` are evidence of what was tried, not rules.

- **Stays:** the content and features, the URLs, speed, accessibility, light and dark, English through the i18n.
- **May go:** everything else, the logo, the sprites' treatment and the colors included.
- **Lessons kept:** no layout shift, words before charts, a thing said once, a color means one thing, a border means a
  control, no icons drawn or traced by Claude.

## Who it's for

Competitive VGC players, in three moments that all matter. Each leads where it lives rather than one winning overall:

| Moment            | Where it leads                             | What it asks for                                               |
| ----------------- | ------------------------------------------ | -------------------------------------------------------------- |
| Quick lookup      | Search, and the first screen of every page | The answer without scrolling, on a phone, one-handed           |
| Studying the meta | Meta, the dex                              | Scanning and comparing, moving from one Pokémon to the next    |
| Building a team   | Tools                                      | A workspace that uses a wide screen, the reader's team at hand |

Phone and desktop are both drawn from the start, each with a layout of its own, neither a squeezed version of the other.

## What it should be

- **Bold frame, calm data.** The personality is in the navigation, the page heads and the Pokémon; tables and tools are
  quiet, precise and fast to read.
- **The same data, in a better order.** About as many rows on screen as now (15 of the rankings at 1440 × 900), with
  one thing on each page clearly first.
- **From four worlds, none copied:** games' own interfaces (character, how a pick feels), sports and esports
  (matchups, standings, rankings as stories), pro tools (density, speed, the keyboard), print and collectibles (type,
  page composition, a Pokémon worth looking at).

## What gets in the way now

| Page                  | Seen first should be                     | In the way                                                               |
| --------------------- | ---------------------------------------- | ------------------------------------------------------------------------ |
| Home                  | Search, and what's happening in the meta | A menu of boxed links; the meta itself starts at the fold                |
| Rankings              | The top Pokémon and their usage          | Four rows of navigation, then a panel of controls; half a phone's screen |
| A Pokémon's meta page | How good it is and how it's run          | Its rank and usage are small text under the forms; base stats lead       |
| Speed tiers           | The ladder                               | Up to five bands of controls above it on a phone                         |
| Tournaments           | The latest results                       | Boxes in boxes; every event weighs the same                              |
| Teams                 | Teams that did well                      | An empty core builder comes first on phones                              |
| Damage calculator     | The two Pokémon, then the damage         | Two rows of tabs and a mostly empty page before a pick                   |
| Team builder          | The six                                  | Six dashed forms, some twelve empty fields each                          |

Across all: nearly every block has the same outline and shadow, so nothing leads; wide screens leave a third of the
width empty; text comes in at least 40 declared sizes.

## How past attempts failed, and the test for each

| Failed as           | This time it passes if                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------------- |
| Barely changed      | In grayscale, with the text blurred, the page's structure is plainly not today's                     |
| Unoriginal, generic | With the logo hidden it still couldn't be another stats site                                         |
| Worse to use        | The top 15 in view on a desktop; no key answer further away, in taps or scrolling, than today        |
| Sloppy              | One type scale, one spacing scale; no overlap or cut-off text at 390, 768 and 1440px, light and dark |

## Not this

Cream or off-white grounds, an outlined box around every section, hard shadows, stacked rows of tabs, all-caps or
monospace labels, purple gradients, identical rounded cards, near-black with one neon accent, decorative motion.

## The three directions

Drawn 2026-12-22 on [a canvas](https://claude.ai/artifact/MmDbCSUZqwpqM1wHVZxePG), private to the owner: the rankings
on desktop and phone, with November's M-C data for strong players.

| Direction           | Idea                                                       | Navigation                                        | Type              | Biggest risk                                            |
| ------------------- | ---------------------------------------------------------- | ------------------------------------------------- | ----------------- | ------------------------------------------------------- |
| A. Character select | Pick one from the roster; the page takes its types' colors | One tree at the side; tabs at a phone's foot      | Saira             | So much color, on long sessions                         |
| B. Territory        | The meta as a map, area as usage, the table beside it      | The title is a sentence whose words are the menus | Schibsted Grotesk | Suits usage; other pages need a picture of their own    |
| C. The climb        | A season's race, each line running into its row            | One green bar; a headline from the data           | Sofia Sans        | Needs months of data: a new regulation starts with none |

## Next

1. **Directions:** `/meta/pokemon` in three directions, with real data, on desktop and phone. They differ in structure,
   navigation and hierarchy, not only in color; each with its idea in a sentence, its colors, its type scale and its
   biggest risk. The owner picks one, or parts.
2. **Prototype:** `/meta/pokemon`, `/meta/pokemon/garchomp` and `/tools/calc`, with their empty, loading and longest
   states.
3. **System:** `DESIGN.md`; the rules it replaces taken out of `CLAUDE.md` and `docs/visual-changes.md`.
4. **Rollout:** an area at a time, with before and after screenshots.

## The prototype

- **Redone:** the navigation everywhere, the rankings, a Pokémon's meta page, the calculator's Damage tab. The rest of
  the site has the new colors, type and navigation over its old layout: usable, but half dressed (the home page's cards
  keep a shadow).
- **Once approved:** a `DESIGN.md`; `look.css` folded into `main.css` and `retro.css` retired; then the areas in turn,
  each with its phone layout: Meta, Tools, Dex, Quizzes, home.
- **No longer used**, to delete then: `AreaMenu.vue`, `AreaNav.vue`, `NavPill.vue`.
- **The calculator**, redone after the owner found it lacking beside the other two: a stage across the page rather than
  the old form recolored.
- **To settle:** on phones, the calculator's tour tells the set before the damage, which is over it there.
