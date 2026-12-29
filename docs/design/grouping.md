# Grouping: past panel after panel

How a page groups and presents its content, so that it isn't one panel after another. **Being worked on now** (the owner, 2026-12-29), on the
team builder first, branch `redesign-team-builder`. It may reach most of the site, pages already done included.

**Built on the team builder, Proposed for the rest of the site** until the owner has seen it there. Until then [system.md](system.md) and [foundations.md](foundations.md)
stand as they are, and no other page takes this. Once settled, the rules move there and this file keeps the reasons and the pages left.

## Where it stands

- [x] The team builder reviewed, 2026-12-29, from screenshots: a full team, 1100px in light and dark, 390px.
- [x] [A mockup](https://claude.ai/artifact/8dSWCrBoGnamz2Kum1ncEi) of the whole team builder, 2026-12-29, private to the owner: today's, A and B, in dark, light and on a phone.
      Styles laid over the real page, nothing in `src/`; `mock.css`, `bold.css` and `shots.mjs` in `notes/scratch/team-builder-phases/grouping-mock/` (untracked, main checkout).
  - **A, open:** the proposal below.
  - **B, blue Speed:** the same, with Speed on a flat field of `--accent`, the page's one block of color, in place of four blue bands.
- [x] **Both turned down** (the owner, 2026-12-29). A: without panels it "looks like random text floating on the screen". B: the blue Speed is "horrendous".
      So content stays on a surface, and no section is a block of solid color.
- [x] **Third mockup: three panels** (2026-12-29), at the same link, in place of A and B: `sheet.css`. The team, with Notes at its foot; Tournaments; and a **Team report**,
      one panel under one blue band, its sections cells of different sizes joined by ink lines: Weak to beside No super effective move against, Speed across, Bulk beside Power.
      Each cell's verdict is its heading, its name a small label over it. Weak to is a type a row, its columns level. It would move the type gaps after Tournaments and put their two
      answers side by side, both settled otherwise by the owner before.
      **A maybe** (the owner, 2026-12-29), who hoped for something more original.
- [x] **Fourth mockup, scrapped** (the owner, 2026-12-29): one board with the six Pokémon as its columns. It changed what the panels hold, not how they're laid out.
      **So what's in a panel stays as it is:** its charts, rows, words and controls. Only how panels are framed, sized, joined and placed is open.
      The third bends this too, its Weak to a type a row and Speed control under the chart: to be put back if it's picked.
- [x] **Fifth mockup: a frame each, the contents untouched** (2026-12-29), at the same link: `frames.css`. In today's order:
  - Type gaps a **drawer**, narrower, coming out from under the team's panel, its name a heading strip.
  - Tournaments a **sheet**, on a stack of paper, its name a tab over it.
  - Speed a **screen**, set into a thick bezel with one corner cut, as the plates'.
  - Bulk and Power a **pair** of cards with the blue band, in place of one panel cut in two.
    **Could be considered,** at least original (the owner, 2026-12-29). But the stack of paper read as tabs, the gray screen didn't look good, and Speed shouldn't differ from
    Bulk and Power: all three set the team against the meta.
- [x] **Sixth mockup: three groups** (2026-12-29), at the same link: `groups.css`. A shape says what belongs together, with more room between groups than in them:
  - The team: its panel, Notes in it, and Type gaps as the drawer under it.
  - Tournaments, a plain panel.
  - The team against the meta: Speed across, Bulk and Power under it, one outline round the three, a blue band each.
    **"Back to plain panels"** (the owner, 2026-12-29): the ones before at least had original corners.
- [x] **Seventh mockup: slanted** (2026-12-29), at the same link: `slant.css`. The sixth's groups, with every shape drawn from one thing, the slots' slant (`SLANT`, 1 across, 2 up):
  - A title is raised over its panel's top edge, as wide as itself, its blue stepping out in the slots' two bands and its end cut on the slant. No band across.
  - The lower right corner cut on it; the drawer's two lower ones. One ink outline and shadow follow the whole shape.
  - Bulk and Power, inside the last shape, have the same title on their strip, not raised.
    **"Interesting approach, let's evolve it"** (the owner, 2026-12-29): the slanted corners and the headings are liked; Type gaps isn't to be slanted; not sure about Speed, Bulk
    and Power joined, a new panel design wanted for them.
- [x] **Eighth mockup: slanted 2** (2026-12-29), at the same link: `facing.css`. The seventh, with:
  - Type gaps a square drawer. Tournaments as it was, on the ink shadow.
  - Speed, Bulk and Power three panels, each on a thin plate of `--accent` with an ink edge in place of the ink shadow, which follows the cut corners and the headings.
  - Bulk and Power facing: Power's heading is at its right end and its upper left corner cut, Bulk's at its left and its lower right.
    **Kept as a variant** (the owner, 2026-12-29), but its three panels on blue draw too much attention: the page's secondary ones outshine the team.
- [x] **Ninth mockup: slanted 2, quiet** (2026-12-29), at the same link: `quiet.css`. The eighth's shapes on the ink shadow, with no blue plates; Speed's, Bulk's and Power's headings on
      `--cell`, blue only in their two slanted bands. Tournaments' heading alone is all blue.
- [x] **The ninth picked and built** (the owner, 2026-12-29) on the team builder. The shapes are shared, in `look.css`: `slanted` (`quiet`, `end`) and `drawer`,
      in [components.md](components.md). Looked at in Chrome: 1280, 1100, 920, 760, 390 and 360px, light and dark, a pinned slot, All types unfolded, an empty team and one of two, long notes,
      four brought, the last row under the pointer, the section links.
- [ ] **Next: the owner's word on it built**, then the smaller things and the other pages, below.

**Decided** (the owner, 2026-12-29): Notes goes in the team's panel, after the six, not in a panel of its own.

- [ ] The rules into `system.md`, `foundations.md` and `components.md`.
- [ ] The other pages, [below](#the-other-pages).

## The problem

The owner, 2026-12-29: the page works, and they're very content with it, but "it's just panel after panel after panel", there and on the entire site.
"There is no variety in how we group and present content. It works, but it's very flat and boring."

What the review found on the team builder:

1. **Everything under the team has the same frame.** Type gaps, Tournaments, Speed and Bulk & Power each have the ink outline, the hard shadow, a blue
   band across and about 24px between them. A warning, a list of results, a chart and a comparison look like the same thing.
2. **Our own rule leads there.** "Loud outside, quiet inside" gives the character to the panels. With the insides calmed over the phases, the frame is
   the loudest thing on the page, repeated. Blue on every heading no longer says anything.
3. **Headings outrank answers.** "Basculegion and Whimsicott are fast" is the useful line; it's under a bright "Speed" and over a strip saying "Speed
   against the meta", beside one saying "Speed control".
4. **The team doesn't stand out enough.** It's the most important thing on the page by far (the owner, 2026-12-27). Its slots show it; its frame is
   everything else's.
5. **Phones have it worst:** 5,500px of one column, five blue bands after the slots.

## The first proposal, turned down

Kept for its reasons; don't build it.

What holds a piece of content is picked by what the content is:

| Kind       | Looks like                                                  | For                          |
| ---------- | ----------------------------------------------------------- | ---------------------------- |
| **Object** | Today's panel: ink outline, hard shadow                     | What the reader works on     |
| **Open**   | No box: straight on the page, its answer as a large heading | An answer, a chart           |
| **Ledger** | Rows between two ink rules, with no sides nor shadow        | Lists and results            |
| **Tint**   | A flat block of `--panel`, with no outline, shadow or band  | A dense comparison, set back |

- An object is rare: one on most pages, so that it means something.
- The answer is the heading. The section's name is a small label over it, not a blue band.
- The space is uneven: more between subjects, less within one. Without boxes it's what keeps sections apart.
- Still true: 960px at most, square corners, no box inside a box, phones get everything, nothing that was
  [dropped](system.md#what-was-tried-and-dropped).

### On the team builder

| Section      | Today                           | Proposed                                                                                                    |
| ------------ | ------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Team         | Panel                           | Object, the only one                                                                                        |
| Notes        | A box of its own                | The foot of the team's panel, as they're saved with it                                                      |
| Type gaps    | Panel, blue band                | Open, right under the team                                                                                  |
| Tournaments  | Panel, blue band                | Ledger, as a results sheet                                                                                  |
| Speed        | Panel, blue band, a side column | Open, its chart across the page; Speed control a line under the verdict, as its column often holds one chip |
| Bulk & Power | Panel, blue band                | Tint, still side by side                                                                                    |

What the owner settled stays: the slots, the charts, the words, the order, the strip and the tabs, and no panel folding.

### What to watch

- Sections running together once the boxes go, on phones above all.
- In light, `--cell` is nearly the page's color: chips and rows on the open page need `--panel`, or another fill.
- `--muted` and the links' blue are to be measured on `--bg`.
- The row of links at the top marks the section being read: it needs each one's start to be plain.
- Four kinds used at random would be as bad as one. If a section's kind needs explaining, it's the wrong one.

What the mockup showed:

- A ledger's rules are in `--text`: `--ink` is lost on the page in dark.
- What lies on the open page is on `--panel`, Speed's chart too: `--cell` was faint in light.
- Tailwind and Trick Room go at the right of the chart: under the verdict, the button sat right under the chip of the same name. On phones it still does.
- It isn't shorter: about as tall as today's, 4% less on phones.
- B: small text on dark's `--accent` is under 4.5:1 (white alone is 4.1), so it needs a deeper blue there. And blue is the reader's side: to be weighed.

## Smaller things the review found

Apart from the grouping, on the team builder. None fixed.

- Tournaments: four of the five closest teams make the change "Most common change" has just said.
- Boosts: a strip and a block of room to say there are none.
- Type gaps: "4×" touches its Pokémon's sprite, and chips of uneven width make the types hard to scan.
- Bulk & Power: a mark near 0 goes past the end of its track (Whimsicott).

## What it says so far

- **What's in a panel stays.** Only how panels are framed, sized, joined and placed changes.
- **A shape comes from the site,** not from an object it imitates: paper, a console's screen and a drawer each on their own were a costume a section. The slots' slant is the one source.
- **What belongs to a panel comes out from under it** (the drawer), and what's written about it goes in it (Notes).
- **Two that answer each other face each other** (Bulk and Power).
- **The strong color by rank:** all of a title for the first section after the page's own object, the two bands alone for the rest. A bright edge round secondary panels outshone the team.

## The other pages

To be judged one by one, once it's settled on the team builder. A first guess, not a review: only the four pages marked were looked at, in one
screenshot each.

| Pages                                          | Expected                                                                                                                                      |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| A Pokémon's meta page                          | The most: 11 sections in near-identical boxes (looked at). Moves', items' and abilities' meta pages after it                                  |
| Rankings                                       | A lot: tabs, search, table, three more panels (looked at, on this branch). Being redone on `redesign-rankings`: to be squared with this there |
| Tournaments, the dex's entries                 | Likely a lot: long pages of sections. Not started, so they can begin this way                                                                 |
| Home                                           | Its lower half, New to the meta and Top of the meta (looked at). Its cards are in [pages/home.md](pages/home.md)                              |
| Speed, bulk and power tiers (done)             | To be looked at again                                                                                                                         |
| The other tools (done, but for the type tools) | Perhaps little (the owner, 2026-12-29): their layouts are their own, two sides and a result. The calculator's was looked at empty only        |
| Quizzes, settings, credits, privacy, changelog | Likely little                                                                                                                                 |

A page already done is reopened only for its grouping, and only on the owner's word.
