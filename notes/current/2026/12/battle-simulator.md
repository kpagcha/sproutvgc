# Battle simulator: play out your own turns

Written 2026-12-25. Asked for by the owner: build your own turns and see how they go, turn by turn, up to 4 Pokémon a
side, with switches, faints, misses, crits and what each turn's end takes.

## The plan

- **A page of its own in Tools**, doubles with 4 a side from the start. Teams come from the team builder, and the damage
  calculator links to it to play its matchup out. The calculator's turn by turn (`src/lib/duel.ts`) stays for quick one on
  one odds.
- **Showdown's simulator does the battle**, not an engine of ours. Extending `duel.ts` instead would mean rewriting much of
  Showdown: it's one on one, and leaves out misses and most of what a move does to the other side.
- **You choose each outcome** (hit or miss, crit, damage, secondary effects, speed ties, sleep), per move and target, and can
  go back or branch: "what if this had missed?".

## What a test showed

Showdown's code from the `gen-data` cache (commit `6b6a5c7b17`), run in Node on one Regulation M-D doubles turn:

- Champions' stats, spread damage, Protect, Sitrus Berry, Life Orb and Parting Shot's switch worked. Status, weather,
  faints and Megas weren't tested.
- The same turn was replayed as normal, with a crit and with a miss, by overriding `Battle#randomChance`.
- A battle serializes (`State.serializeBattle`) to about 27 KB in 3 ms, and plays on once restored, so undo and branches are
  cheap.
- A turn takes 6 to 20 ms, after about half a second to start.
- Bundled and minified: the data 244 KB gzipped, the simulator at most 423 KB, before leaving out what it doesn't need.
  Only measured, not run in a browser.

## The work

1. The simulator in the browser: it reads its data from disk (`require` and `fs` in `sim/dex.ts`), so its build needs the
   data it uses put in. Pinned to a commit, as the calc is (`scripts/damageCalc.ts`).
2. Each roll named, so the page can offer it and set it. The rolls are bare calls (`randomChance`, `random`), with nothing
   saying what each is for.
3. Its log (`|move|`, `|-damage|`) turned into our own turn by turn.
4. The page: 4 choices a turn, targets, switches, replacements, outcomes, the turns so far, phones. The largest part.

First a bare prototype: two teams, pick moves, force a hit, miss or crit, read the log, undo. It settles whether the
simulator runs well in the browser before the page is designed.

## To watch

- It plays one line; the odds are of one turn, by playing it many times. A chance to win would need moves chosen well for both
  sides: held off.
- Its damage code isn't the calculator's, so the two can disagree.
- Repinning Showdown or a new regulation means checking it again (`docs/regulation-change.md`).

## Handoff (2026-12-26)

**Start here.** Branch `battle-simulator`, from `redesign`, in its worktree (`.claude/worktrees/battle-simulator`). Everything is
committed. It works and is in the menus of the branch; nothing is merged. What comes next is the rest of its look, below.

Read first: `docs/features/tools-simulator.md` (what it does, and which file does it), then the design system. To run it:
`npm run dev`, `/tools/simulator` (5173 is often taken, so look at the port it prints). Teams kept in the browser are per port.

### Where it stands

- Teams (saved, paste, one by one; a tournament's by either, from the tournaments' pages), the battle as the game asks it, the turn played out, the log with each roll's
  outcomes, sets changed mid-battle, turn odds, rolls set beforehand, links, stars, Play it out from the calculator.
- Audited twice in Chrome on 2026-12-25, before most of its look was redone, the normal flow and the rarer states, at 360, 390 and 1280px in light and dark (920px, the normal
  flow alone). Never tried on a real phone, in Firefox or in Safari.
- The simulator itself: hundreds of random battles without an error, each coming out the same when played again. The damage
  expected falls within what it deals about 97% of the time.

### What the owner decided

- **Never past 960px.** A wider battle, the log beside the field, was turned down.
- **As close to the game as possible, and streamlined as the drawers' steps are:** your choices, the opponent's, then the turn
  in the order it's worked out.
- A Pokémon with nothing to choose (Tatsugiri in Dondozo's mouth) still shows in its place, disabled, with an edge.
- The moves stay in sight while a target's picked. Play, Turn odds and Set rolls are there from the start, grayed out.
- Tournament teams aren't picked on the page (2026-12-26, their drop-down removed): a link leads to the tournaments, whose teams
  open in the team builder or copy as a paste.
- The turn plays out at 1.1s a move and 0.75s an effect (`usePlayback.ts`): fine as it is.
- The start page is each team's six places, as the game's preview (2026-12-26). A Pokémon is
  picked in the team builder's picker (`SimSetDialog`), the opponent's drawer from the left, and needs a move at least. Both teams
  done, the page scrolls to Start. None of it audited yet: phones, light, the drawer in a battle.
- Once scrolled past, the field is a slim bar at the top, never the whole of it. Battle conditions show in the field's card only
  while there are any, their room left under the card meanwhile.
- Pressing what's picked unpicks it, and the open chip closes. While one's choosing, everyone else is dimmed; while aiming, the other
  moves too. A move aimed at the side it isn't for is dimmed and asked about.
- Mega Evolution looks special, not as another switch. Who's to do it shows its Mega and the rainbow edge on its chip.
- Both who's faster (on the field) and the turn's order (on the chips) are shown.
- The page doesn't jump as things change height: the view stays on the panel under the field.
- Its icon is `Gamepad2`; in the menus it's after the team builder.

### Its look: what to go through

Redone 2026-12-26 with the owner, page by page: the start page, the field, the choices, the turn playing out. Three parts still have
their first look. Suggested in this order, shown to the owner, not decided:

1. **Set rolls,** the longest thing on the page with two spread moves: each attack is a row for its hit, crit, damage and effects. One
   compact line a target instead ("Hits · No crit · Average", a pencil), opened with a tap onto its options as they are today, each
   with what it'd do ("Highest: 58%"). The attacks in the turn's order (`orderOf`), with type badges, one's targets grouped under it;
   what's changed in yellow, the rest quiet, how many in the heading.
2. **The log,** still plain text: a type badge on each move, HP as "100% → 58%" with a small bar, knockouts colored, so it reads as the
   turn just watched (`SimPlayback`, `partOf`).
3. **Turn odds:** a bar behind each percentage, to see who's in danger at a glance, and the Pokémon in the turn's order.

Known, for later:

- None of the redone parts has been looked at in a browser by Claude, only run in a simulated page, which has no layout: scrolling
  (`useHeldScroll`, `revealTop`), heights and phones are the owner's to judge.
- New colors to settle, marked proposed in the design system: a status on its type's, Mega Evolution's own.
- White on the accent in dark is 4.1:1, the site's own, to be fixed with the tokens.

### Left to build

- [ ] **Back to a turn** (asked for by the owner, 2026-12-26): from any turn, reset the battle to it and go on from there, the turns after it
      gone, once confirmed. The engine has it already: `{ do: 'back', steps }`, which Undo sends for the last step alone (`undo` in
      `SimulatorView`), keeping that step's choices to change one. Its place is likely each turn's heading in the log (`SimStep`), by
      Watch again; asked with `confirmDialog`, saying how many turns go. To settle: whether it goes to the turn's start, to choose again,
      or to its end; and whether it can be undone, as a dropped turn can (`putBack`).
- [ ] What decides the odds: a result opened to the rolls behind it, and that version played.
- [ ] The pages to be found (`scripts/seoPages.ts`, `head.` and `keywords.` keys) and the changelog, when it's to go live.
- [ ] Never tried on screen: the Undo by the message that later turns were removed (after a set or an outcome's changed), and a
      move ruled out by Taunt or with no PP left.

### Merging `redesign` in

It has moved on, and its design docs are now `docs/design/`. A trial merge conflicts in four places:

- `docs/design-system.md`, deleted there: the three rules added here go to `docs/design/` (Layout: no page past 960px; and in Color, both
  proposed, a status on its type's wash and Mega Evolution's own colors).
- This note: pages' notes are in `docs/design/pages/` there. The page also needs its row in `docs/design/handoff.md`'s tracker.
- `docs/features/tools-calc.md` and `notes/README.md`: a line of ours in each.

It merges by itself but needs a look: `CalcVerdict.vue`, redone there as a face-off, where the Play it out link is.

### Traps

- After changing `scripts/battleSim.ts` or repinning Showdown, `npm run battle-sim`, then test the **built** worker: a saved
  battle names its parts by class, which minifying renames (patched, in `PATCHES`), so it once worked in dev and broke in
  the build.
- `src/lib/sim/engine.ts` runs in Node as it is, handy to try things without a browser.
- The log names a Pokémon under Illusion as itself (`unmask`, in `engine.ts`): Showdown's own names who it looks like.
- The whole app can be loaded in a simulated page: `notes/scratch/battle-sim/dom/buildapp.mjs`, then the scripts beside it
  (`reloadapp.mjs` opens a link; `play-*.mjs`, `slip.mjs`, `order.mjs` go through a flow). It caught a page that broke on reload.
- `notes/scratch/battle-sim/` has the scripts that picture every state and check the engine, with a README. Not tracked: they
  go if the worktree does.
