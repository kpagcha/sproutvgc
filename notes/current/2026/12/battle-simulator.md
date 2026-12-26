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
committed. It works and is in the menus of the branch; nothing is merged. The work of 2026-12-26 is a branch and worktree a
step, each from the one before: `sim-merge-redesign`, `sim-back-to-turn`, `sim-set-rolls`, `sim-log`, `sim-turn-odds`, `sim-odds-reasons`, `sim-polish`, and
`sim-go-live` last. Merging `sim-polish` brings all of it but what's for going live.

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

Redone 2026-12-26 with the owner, page by page: the start page, the field, the choices, the turn playing out. The last three parts
were redone by Claude the same day, on its own; the owner hasn't seen them yet:

1. **Set rolls:** done 2026-12-26 (branch `sim-set-rolls`), a line a target under its attack, opened with an arrow (the design system's for what
   unfolds in place) rather than the pencil first suggested.
2. **The log:** done 2026-12-26 (branch `sim-log`): types, HP bars, KO tags, a strip a turn.
3. **Turn odds:** done 2026-12-26 (branch `sim-turn-odds`): a bar beside each chance, never under its number, and the turn's order.

Known, for later:

- None of the redone parts has been looked at in a browser by Claude, only run in a simulated page, which has no layout: scrolling
  (`useHeldScroll`, `revealTop`), heights and phones are the owner's to judge.
- New colors to settle, marked proposed in the design system: a status on its type's, Mega Evolution's own.
- White on the accent in dark is 4.1:1, the site's own, to be fixed with the tokens.

### Left to build

- [x] **Back to a turn** (2026-12-26, branch `sim-back-to-turn`): Go back on each turn of the log but the last. Claude's calls, for the owner to
      confirm: it goes to the turn's start, its choices kept, and can be undone until the battle goes on.
- [x] What decides the odds (2026-12-26, branch `sim-odds-reasons`): the deciding rolls of a result picked, and its likeliest way set. Checked over 134
      results of random battles: the rolls it set brought each about.
- [x] The pages to be found (branch `sim-go-live`, to merge when it's to go live): its title, keywords and sitemap entry. The changelog has nothing to
      take: it lists what changes between regulations alone.
- [x] Tried on screen 2026-12-26 for the first time: the Undo by the message that later turns were removed, and moves ruled out by Taunt or with
      no PP left.

### The polish (2026-12-26, branch `sim-polish`)

Every state pictured in headless Chrome at 1280 and 360px in light, 920 and 390px in dark, and gone through against the design system; by keyboard, with reduced motion
and with the modern artwork at 1280px. Fixed:

- The field: HP and Speed on a line of their own, which ran into each other; a side's name whole however much is on its side; an empty place without a
  fill, not to look like something to press; a status and stat changes readable in both themes.
- The log: the numbers level with the name always, how a hit landed under its bar.
- Phones: a choice's place in the turn on its icon's corner, targets on a line each at 360px, the bench's HP under its name, and Play, Turn odds and Set rolls in the same
  places before and after everyone has a move.

Not checked: a real phone, Firefox, Safari, a screen reader. Under 4.5:1 still, the site's own: white on the accent in dark (4.1).

### `redesign`, merged in

2026-12-26, on branch `sim-merge-redesign`: its design docs (`docs/design/`) are the ones to follow, the page has its row in
`docs/design/handoff.md`, and the two proposed colors (a status on its type's wash, Mega Evolution's own) are in `foundations.md`. Play it
out is in the calculator's face-off (`CalcVerdict.vue`), first of its links.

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
