# Redesign: doing a page

Where the redesign stands: [handoff.md](handoff.md).

## Working in few tokens

Every step of a session sends all of it again, so a long one costs more than anything it reads (the owner, 2027-01-02).

- **A session a phase, or a piece of one:** the mockup in one, building the pick in another. Before ending one, the page's note says where to
  pick it up, so the next needs nothing else. Say so when it's a good place to stop.
- **Read the part needed:** a page's row, the log's index and then an entry, a section of a long file. Not again what's still in context.
- **Quiet commands:** failures, counts and the lines that matter. Long output goes to a file, then is searched. Of a merge's conflicts, where they
  are first, then each one's two sides.
- **Screenshots while building:** only the state being changed, in one theme at one width, several on one sheet where they're read well at that size. A script
  finds what can be measured (sideways scroll, text cut short, contrast) and prints only what fails.
- **Before the owner sees it, the check is whole:** every state, width and theme [the artifact](#a-pages-artifact) has, each looked at zoomed in. No saving there.
- **Ideas:** two or three at most, each clean, in one theme at one width. Phones, the other theme and the remaining states are for the one picked.

## The order

1. Read what [the folder](handoff.md#the-folder) says to, the page's feature doc, and its row in [tracker.md](tracker.md). Mark the row In progress.
2. Go through Before in the checklist, and tell the owner the page's answer and what gets strong color.
3. Build it, by While. A rule that doesn't fit the page: ask, then change the rule where it's written.
4. Start a note in `pages/` if there's something to remember: the owner's decisions, what was tried and dropped, what's left. A page
   that only took tokens needs none.
5. Show it, in [its artifact](#a-pages-artifact), and stop. Once the owner says it's settled, **ask: phase 2, or happy with it as it is?**
6. [Phase 2](#phase-2-judging-the-page), if they want it: look, suggest, build what they pick, show it. Then **ask: phase 3, or happy with
   phase 2?**
7. [Phase 3](#phase-3-creativity), if they want it.
8. Go through After, update the docs, and mark the row Done, saying which phase it stopped at. Say which checks weren't done: browser
   ones are only on the owner's word.

## A page's artifact

Every page has one artifact, "<Page>, every phase", and it grows: Before and Phase 1 when phase 1 is shown, then Phase 2, then Phase 3, each
added to the same artifact as it's built, never a new one a phase (the owner, 2026-12-27). A page isn't shown without it.

- **Real screenshots, the same setup in every phase**: the same Pokémon, settings, windows and scroll. Before is the page as it was before
  phase 1, shot from a worktree of that commit; it can't be shot later without one, so it's kept.
- A switch stuck to the top flips every desktop screenshot in place; phones' stand side by side. Under each, what changed in that phase, in a
  few short lines.
- The states that matter: the first screen, each main panel, dark, phones, and whatever the phase changed most.
- Look at every screenshot before it goes up, zoomed in, and fix the page where they show something wrong. Taking them is part of the
  phase: it needs no asking, unlike other browser checks.
- A phase changed after it was shown: its screenshots are taken again.
- Its link goes in the page's note. What makes it (the script, the shots, the page) stays in `notes/scratch/<page>-phases/`, untracked, for the
  next phase. The models: [Bulk tiers](https://claude.ai/artifact/J6Eero21NYJbnE6v6tKUHD) and
  [Team builder](https://claude.ai/artifact/EHQEHmbHAW9U7kg3EGqDUt).

## Phase 2: judging the page

Applying the system isn't the end of a page: it can follow every rule and still be dull, long or empty in places. Once phase 1
is settled, look at the page itself, not its code, and at every state it has: empty, half set, usual, everything on, the most it
takes, folded, on phones, in dark. Judge how it looks, its layout, its widgets and components.

- Every redesigned page is offered the review. It doesn't have to end in changes: "nothing worth changing" is an answer.
- Suggest, don't build: the owner picks. Say what's weak, what would be better, and which matter most.
- What was found, picked and turned down goes in the page's note.

The speed comparison's was called an excellent understanding of it, so it's the model ([pages/speed.md](pages/speed.md)). What it did:

- Asked where the answer lands on the first screen, and packed the setup until it fit, without folding or hiding anything.
- Put what's needed where it's set (a mark on the points bar, a tap applying it), not in a panel further down.
- Took out what's said twice: a folded panel repeating its plate, builds repeating the conclusion.
- Used the room a panel has: a result beside its grid, not under it with two thirds empty.
- Fixed what reads wrong: tiny tiles under their numbers, a loud pinned row, a headline naming the loser.
- Showed it before and after, with real screenshots, a crop a change and a line on why.

What it got wrong: moving "Add another" from where the new one goes, and filling an empty side with suggested picks. Improve what's
there; don't move what's liked, nor add content nobody asked for.

## Phase 3: creativity

Where phase 2 improves what's there, phase 3 asks what the page could be: a widget of its own, a bolder way to show its answer,
something found on no other page. Never started without asking, and most pages may not need it.

- One or two ideas, not a list, each with what it gains, what it risks and whether you'd do it.
- A mockup to play with first, with real data, apart from the app. Build it only on the owner's word.
- It may go past the system. If it's kept, the system is updated.
- What it adds takes the place of what says the same, or it isn't worth adding: the speed comparison's race first sat over a map with
  the same bars, and had to be merged with it.

## Checklist

**Before**

- [ ] Its feature doc read, and in `visual-changes.md` the index, then the entries on patterns it has.
- [ ] Its answer named in a sentence, and its short list of what gets strong color.
- [ ] Each control sorted: main input, common setting, rare setting, optional extra.

**While**

- [ ] Shadows on the panels alone; no box inside a box inside a box.
- [ ] Outlined is set, filled is given; yellow only for on or picked.
- [ ] Pencils open, arrows fold, in one column, unboxed.
- [ ] Numbers after bars, in `tabular-nums` columns.
- [ ] Tokens only, no colors written out. No new icons, fonts or breakpoints.
- [ ] Nothing shifts on hover, on selecting or while loading.

**After**

- [ ] Light and dark; both artworks; 1280, 920, 390 and 360px, with no sideways scroll.
- [ ] The longest names, an empty state, and everything on at once.
- [ ] By keyboard, and with reduced motion.
- [ ] Every other page using a component that changed.
- [ ] Contrast on `--cell` and `--hover`.
- [ ] Its artifact has this phase, its screenshots looked at.
- [ ] `npm run lint` and `npm run build`; the docs updated in the same change.

## A page's note

```md
# <Page>: redesign

Status, what stands out on it, and the link to its artifact.

## Decided by the owner

## Tried and dropped

## Phase 2: the review

## Phase 3: ideas

## Where things are

## Checked, and not checked

## What's left
```
