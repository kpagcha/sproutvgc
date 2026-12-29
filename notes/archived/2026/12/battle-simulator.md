# Battle simulator: play out your own turns

Written 2026-12-25. Asked for by the owner: build your own turns and see how they go, turn by turn, up to 4 Pokémon a
side, with switches, faints, misses, crits and what each turn's end takes.

**Done,** called so by the owner on 2026-12-29 and merged into `redesign`. Not checked: a real phone, Firefox, Safari, a screen reader. The handoff below is as it was then.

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

**Start here.** Branch `battle-simulator`, from `redesign`, in its worktree (`.claude/worktrees/battle-simulator`). What isn't
committed is under Left off. It works and is in the menus of the branch, which isn't merged into `redesign` yet. The work of 2026-12-26 was done on branches of its own (`sim-*`, a step
each), all merged here the same day by the owner's word, the search pages of `sim-go-live` too.

Read first: `docs/features/tools-simulator.md` (what it does, and which file does it), then the design system. To run it:
`npm run dev`, `/tools/simulator` (5173 is often taken, so look at the port it prints). Teams kept in the browser are per port.

### Left off (2026-12-28)

**View modes are built (2026-12-28), committed 2026-12-29.** Run in the simulated page alone (`dom/views.mjs`, in `notes/scratch/battle-sim/`, after `dom/buildapp.mjs`), the views, Custom and Hints, with a turn played; not looked at in a browser: heights,
narrow cells without types, and the menu on a phone. The owner has tried the first version, not the second, with Hints as a switch. The rest is committed.

**Keyboard shortcuts are built and committed (2026-12-29).** Run in the simulated page (`dom/keys.mjs`, `keys2.mjs`, after `dom/buildapp.mjs`, which needs `outapp/package.json` with `"type": "module"` put back) and pictured headless (`speed/keys.mjs <width> <theme>`, the dev server on 5195). "Switch to" is now a heading over the switches, the owner's: with a keycap a name had no room on its line. If it's to change, HP under the name was their second choice.

**Done this day,** each in its section below: its speed on a phone, its memory, the calculator's library trimmed, errors and hangs, the loading states, shorter links and the 100-turn limit, copying a hit's damage calc from the log, and "Switch to" whole on its line.
The owner had each of them committed, but hasn't said anything of the links, the limit's end screen or the damage calc's place in the log.

**`redesign` has moved on** since it was last merged in here (71 commits on 2026-12-28: the type tools, the tiers, the icons). The simulator doesn't have them. Merging this branch into `redesign` is the last step, once the owner calls the simulator done: not a pending item.

- **Decided this day:** 15 seconds before a job counts as hung (`JOB_LIMIT`, `client.ts`); Turn odds stays at 399 goes; a battle ends at 100 turns; fewer, larger files is an idea of its own, on `main`
  (`notes/ideas/2026/12/fewer-files.md`).
- **How errors look:** the owner turned down a panel, a raised Try again and an icon. They're a plain line in red, Try again as underlined text at its end (`SimFailed.vue`). "This is taking longer than usual…" is gray, under the buttons pressed.
- **The loading states, looked at by the owner 2026-12-28** (the page's frame, the bars for what's being worked out, the line under Turn odds' heading). Two things fixed after: a move's bar keeps the room its numbers will
  take, so nothing drops as they come in (a knockout's tag or a long "No effect" can still take one more line), and the bars are lighter in dark (`--bone`). Review turn
  is as tall as it'll be too: a priority, a Protect and moves that add up to a knockout are counted beforehand. Rarely it's still off by a line: a second Protect in a row, one asleep. `speed/bars.mjs <width> <theme> [link]` pictures and measures them,
  `speed/review.mjs <width> <theme> <link>` Review turn over random choices.
- **Not checked:** a real phone, Firefox, Safari; `gen-data` run with the trimmed calculator's library.
- **To check a change,** beside `npm run sim-check`: the scripts in `notes/scratch/battle-sim/speed/` (untracked). `npm run build`, then `serve.mjs` (the build as GitHub Pages serves it, on 4190; start it again after each build), then
  `limit.mjs` (turn 100, old and broken links), `copycalc.mjs` (a calc copied from the log), `switch.mjs`, `break.mjs <case>` (each error), `phone.mjs run <1|4|6> <flows>` (times), `first.mjs`, `memory.mjs <case>`. `same.sh check` and `calc-same.ts check`: the engine's and the calculator's answers as they were on 2026-12-28, to be saved again
  (`save`) before a change that means to alter them. Timing runs go one at a time, nothing else running.
  Without a browser: `sizes.ts <0-3>` and `worst.ts` (links' lengths, read back), `calcline.ts <0-3>` (the log's calcs against the damage dealt).
  Every error, pictured: https://claude.ai/artifact/KZuJLLzJaBhNAQw1Y9eetT. The loading states, before those two fixes: https://claude.ai/artifact/FqfibaLZWi1Dr7L9hAji3W.

### Before that (2026-12-27)

The audit's checks are done, its section below has what was checked and fixed, and all of it is committed (`d86a8710`, `202c0e50`, `7fe19b51`). The owner accepted Review turn and
the new wording on 2026-12-28.

- The numbers on the moves are asked of the worker (`expected`, `order`), no longer of the calculator. About 45 ms for a Pokémon's moves and 50 ms for Review turn on a computer, with
  several scripts running at once.
- Traced 2026-12-27: the few moves where Review turn had another than the one made (`turn.mjs`, `MOVE`) were the script's mistake. It took a move sent back by Magic Bounce for the Pokémon's own, made later
  in the turn as Review turn said. Fixed in the script: none left in over 20,000 moves. Sleep Talk and Snore, "asleep" and then made, were misread the same way.
- To check again after a change to the engine: `npm run sim-check` (2026-12-27, `scripts/sim-check/`, in the feature doc), the audit's scripts cleaned up. The originals and the one-off ones (pictures, the
  calculator's comparison) are still in `notes/scratch/battle-sim/`.
- The gaps it found are fixed (2026-12-27): Symbiosis's line names the item given, Lock-On and Minimize are on the field, and "No effect" names an Air Balloon, Magnet Rise or Telekinesis (a patch in `battleSim.ts`, so the log does too).
- Soak, Magic Powder, Trick-or-Treat, Forest's Curse, Conversion, Worry Seed, Simple Beam, Entrainment, Role Play and Doodle say it when the type or ability is already so (2026-12-27, `hasAlready` in `engine.ts`). Not Skill Swap, which works
  between two of the same ability, nor Reflect Type, which never fails for it. The wording, accepted by the owner: "Already Water type", "Already has Insomnia", "Same ability".
- A status move a substitute stops says "No effect (Substitute)" on its button and in Review turn, "It fails (Substitute)" in the log (2026-12-27, a patch in `battleSim.ts`).
- With Struggle alone left, the Pokémon's own moves stay in the choices, grayed out with why, and the log says it "has no moves left" (2026-12-27).
- Measured 2026-12-28: its speed on a simulated phone, under "Its speed on a phone", and its first two fixes made the same day.
- Its memory looked at (2026-12-28), under "Its speed on a phone": nothing to fix.

### Its speed on a phone (2026-12-28)

As measured before the fixes, under the tables. In a battle, all but Turn odds is fast enough; opening the page is slow, mostly not for the simulator.

In ms, the production build in headless Chrome at 390px, a battle with spread moves, two runs each (one for the first visit). The page is slowed by Chrome; its throttling doesn't reach workers
(checked with fixed work), so each of the worker's jobs is made to take 4 or 6 times as long: the 4x and 6x are simulated, not a phone's.

| Action                                          | This computer | 4x            | 6x            |
| ----------------------------------------------- | ------------- | ------------- | ------------- |
| Opening a link, first visit on 4G               | 4,570         | 5,910         | 6,660         |
| Opening a link again, new battle                | 340 – 420     | 1,700 – 3,340 | 2,370 – 3,150 |
| The same, 10 turns                              | 390 – 410     | 2,240 – 2,940 | 2,790 – 2,850 |
| The same, 30 turns                              | 490 – 600     | 2,390 – 3,260 | 3,580 – 3,630 |
| The same, 50 turns                              | 630 – 710     | 2,760 – 3,160 | 4,120 – 4,830 |
| A move picked, until the next one's numbers     | 12 – 28       | 42 – 65       | 65 – 84       |
| The last choice, until Review turn is filled in | 43 – 48       | 155 – 199     | 223 – 261     |
| Play, until the turn starts                     | 20 – 25       | 71 – 101      | 95 – 156      |
| Turn odds, first numbers                        | 129 – 160     | 570 – 670     | 737 – 1,091   |
| Turn odds, all in                               | 650 – 1,040   | 3,000 – 3,160 | 4,280 – 5,070 |
| Longest task on the main thread, opening        | 65 – 97       | 373 – 765     | 602 – 923     |
| Longest task on the main thread, in a turn      | under 50      | up to 64      | up to 85      |

The engine alone, in Node, over 17 random battles (not pinned to the fast cores, so its slowest may be the core's):

| Job                                      | Median | 95th  | Slowest |
| ---------------------------------------- | ------ | ----- | ------- |
| `expected`, one Pokémon                  | 20     | 52    | 252     |
| `expected`, all of them as a turn starts | 87     | 200   | 568     |
| `order` (Review turn)                    | 22     | 65    | 73      |
| `odds`, 57 goes                          | 221    | 518   | 554     |
| `odds`, all 399                          | 1,600  | 3,700 | 3,700   |
| `play`, a turn                           | 8      | 18    | 31      |
| `load`, a link of 10 turns               | 66     | 96    | 96      |
| `load`, 30 turns                         | 191    | 203   | 203     |
| `load`, 50 turns                         | 296    | 378   | 378     |

So the battle pictured is a light one for Turn odds: the usual one would take about 6 s at 4x and 10 s at 6x, a heavy one 15 to 22 s (estimated). The numbers of a turn's start are asked one
Pokémon after another: someone picking at once in a heavy battle could wait about 1 s at 6x (estimated).

The first visit on 4G is 115 files and about 1 MB before the simulator's own 360 KB: first paint at 1.8 s, the page's code and the usage stats (152 KB) until 4.1 s, and only then is the worker asked for.
Sent over HTTP/1.1, six files at a time; GitHub Pages' HTTP/2 should do better.

What it can't tell: memory, heat, Safari, a real phone's network and its slow cores.

Worth fixing, most useful first:

- [x] The worker started as the page is gone to, beside its code (2026-12-28), and the page shown at once as a frame. The meta's data no longer comes first on a battle's link.
- [x] Turn odds, 19 goes at a time (2026-12-28), and an event nothing in the game answers no longer looked for on every Pokémon (`handled`, a patch in `battleSim.ts`). 2,047 answers of random battles the same
      before and after (`same.sh`), and `sim-check` right.
- [x] Turn odds all in: 5 s at 6x still, nearly all of it the simulator's. The owner keeps the 399 goes (2026-12-28): give or take 5 points, and half that takes four times as many.
- [x] Opening, the main thread's long tasks (2026-12-28, `trace.mjs`), at 4x, opened again, in ms:
  - 145 to 180, the damage calculator's library building every generation's moves, items and Pokémon as it loads. Gone: the simulator and the team builder no longer load it (a side and the field are in
    `src/lib/fighter.ts`, what a chain of hits is in `hitChain.ts`), and it's packed with the data the site uses alone (`trimData`, `scripts/damageCalc.ts`), for the calculator too. The page's code, gzipped: the simulator's 596 KB to
    458, the team builder's 601 to 462, the calculator's 665 to 627. 10,647 answers of the calculator's the same before and after (`calc-same.ts`).
  - 120 to 280, the site starting: about half its own, the rest asking for the page's code, some 80 files one by one. An idea of its own, on `main`: `notes/ideas/2026/12/fewer-files.md`.
  - 70 to 100, the battle drawn. Left as it is.
- [x] The numbers of who's choosing asked for next, ahead of the others' (2026-12-28), its Mega's once Mega Evolve is on (`first.mjs`).
- [x] Memory (2026-12-28, `memory.mjs`): nothing to fix, nothing changed. In headless Chrome at 390px, garbage collected first, each page in a browser of its own, in MB; the whole tab is the system's figure and swings by 10 or so:

  |                                  | Page | Worker | Whole tab |
  | -------------------------------- | ---- | ------ | --------- |
  | A new battle                     | 11   | 6      | 70 to 73  |
  | A link of 50 turns               | 11   | 10     | 82        |
  | Played on, nine steps in the log | 12   | 7      | 98        |
  | Turn odds worked out seven times | 15   | 7      | 100       |
  | Left and come back to 24 times   | 13   | 9      | 96        |
  | For comparison: the calculator   | 12   | none   | 56        |
  | The rankings of Pokémon          | 31   | none   | 88        |

  A turn adds under 0.1 to the worker. Leaving lets go of the page's part; the worker keeps its 6 to 10, for the battle to be there on coming back. Coming and going levels off after some 12 times, so nothing leaks. Not
  measured: the highest it gets while loading, Safari, a real phone.

Old and new, one after the other (the computer slower by then than for the tables above, so only to be compared with each other):

| Action                             | Before        | After         |
| ---------------------------------- | ------------- | ------------- |
| First visit on 4G, page shown      | 4,130         | 1,980         |
| First visit on 4G, choices usable  | 4,860         | 4,100         |
| The same at 6x, page shown         | 5,640         | 2,920         |
| The same at 6x, choices usable     | 7,850         | 6,350         |
| Opened again at 6x, page shown     | 3,460         | 1,910         |
| Opened again at 6x, choices usable | 5,280         | 4,280         |
| Turn odds at 6x, first numbers     | 1,270 – 1,500 | 350 – 370     |
| Turn odds at 6x, all in            | 6,200 – 6,980 | 5,040 – 5,140 |

Scripts, untracked: `notes/scratch/battle-sim/speed/` (`engine.ts`; `long.ts` then `links.ts` for the battles; `serve.mjs`, the build gzipped; `reach.mjs`; `phone.mjs check|cold|look|odds|run <rate>`; `same.sh save|check`, the engine's answers before and after a change).

The owner's prompt for it, whole:

```text
Battle simulator: measure how fast it would be on a phone, simulated.

Work in the worktree .claude/worktrees/battle-simulator (branch battle-simulator). Read first: "Left off" in notes/archived/2026/12/battle-simulator.md, and docs/features/tools-simulator.md. Only measure and report: don't optimize anything until I've seen the numbers.

Why: the numbers on the move buttons (`expected`) and Review turn (`order`) now come from the simulator, which plays each move on a copy of the battle. On this computer that was about 45 ms for one Pokémon's moves and 50 ms for Review turn, but with several scripts running at once. Never measured on anything slower.

The engine (src/lib/sim/engine.ts) runs in a web worker (src/lib/sim/worker.ts), asked through src/composables/useBattleSim.ts.

1. The engine alone, in Node, with nothing else running: `load`, `play`, `expected`, `order`, and Turn odds (`odds`, at the number of runs the page asks for). Warm it up first, and give the median, the 95th percentile and the slowest. Use varied battles (the helpers in scripts/sim-check/lib.ts make random ones), including spread and multi-hit moves, and long battles: opening a link replays them from the start, so try 10, 30 and 50 turns.

2. The production build in headless Chrome, which is fine to use for this: npm run build, serve it with vite preview on a free port (not 5175, which is another worktree's), 390px wide with touch. Throttle the CPU 4x for a mid-range phone and 6x for a slow one. Chrome's CPU throttling may not reach web workers, where all this runs: check that first by timing the same work in the worker with and without it. If it doesn't, say so and scale the worker's unthrottled times by 4 and 6 instead, labeled as estimates.
   Measure what I'd feel:
   - opening a battle link until the choices can be used, cold and warm (the simulator's download is large: throttle the network to a typical 4G for the cold one)
   - picking a move for one Pokémon until the next one's damage numbers show
   - the last choice until Review turn is filled in
   - pressing Play until the turn starts playing out
   - opening Turn odds until the odds show
   - any long task on the main thread while these run
   notes/scratch/battle-sim/gaps/phone.mjs already drives headless Chrome at a phone's width, and gaps/links.ts builds battle links.

3. Report a table: each action on this computer, at 4x and at 6x, measured or estimated. Judge them: under 100 ms feels instant, up to 300 ms is fine, past 1 s needs fixing. Say which are worth fixing and what you'd do, most useful first. A simulated phone isn't a real one (memory, heat, Safari), so say what this can't tell us.

Put the scripts in notes/scratch/battle-sim/, untracked, and the results in the note. Stop any server or Chrome you start. Don't commit until I say so.
```

### Where it stands

- Teams (saved, paste, one by one; a tournament's by either, from the tournaments' pages), the battle as the game asks it, the turn played out, the log with each roll's
  outcomes, sets changed mid-battle, turn odds, rolls set beforehand, links, stars, Play it out from the calculator.
- Audited twice in Chrome on 2026-12-25, before most of its look was redone, the normal flow and the rarer states, at 360, 390 and 1280px in light and dark (920px, the normal
  flow alone). Never tried on a real phone, in Firefox or in Safari.
- The simulator itself: hundreds of random battles without an error, each coming out the same when played again. The damage
  expected is its own (2026-12-27), so it's what it then deals.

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
- The colors of a status, on its type's, and of Mega Evolution, its own: accepted by the owner, 2026-12-28.
- White on the accent in dark is 4.1:1, the site's own, to be fixed with the tokens.

### Left to build

- [x] **Back to a turn** (2026-12-26, branch `sim-back-to-turn`): Go back on each turn of the log but the last. Claude's calls, confirmed by
      the owner on 2026-12-28: it goes to the turn's start, its choices kept, and can be undone until the battle goes on.
- [x] What decides the odds (2026-12-26, branch `sim-odds-reasons`): the deciding rolls of a result picked, and its likeliest way set. Checked over 134
      results of random battles: the rolls it set brought each about.
- [x] The pages to be found (branch `sim-go-live`): its title, keywords and sitemap entry. The changelog has nothing to
      take: it lists what changes between regulations alone.
- [x] Tried on screen 2026-12-26 for the first time: the Undo by the message that later turns were removed, and moves ruled out by Taunt or with
      no PP left.

### Next: random rolls, a compact log, the field's speeds

Asked for by the owner, 2026-12-26. All done.

- [x] **Random rolls** (2026-12-27): a switch, Random or Most likely, Random the default, the owner's three calls: that default, a turn undone and played again
      keeping its luck, with Roll again for other luck, and the switch by Play rather than in Battle settings: since, first in the Rolls panel (Set rolls before), as Every roll over Except those you set, its button saying the mode, as on its own it floated. Each turn goes on in the mode of the one before; only the reader moves the switch (setting
      a roll turned it to Likeliest at first, dropped the same day: one roll set changed all the others). No result is kept: each comes from one seed a battle (`drawOf`), so links barely grow. Checked over some 1,900 random turns
      (`luck.mjs`: replays, undo, changes, and how often each outcome comes up) and in a simulated page (`dom/mode.mjs`), not in a browser.
- [x] **A compact turn in the log:** tried and banked (2026-12-26, branch `sim-compact-log`, not merged), the log left as it was. Each turn summed up by its
      moves, targets, knockouts and switches: on the strip, it was hard to tell which turn they were of; under it, an arrow that didn't hide it all misled,
      and Show details and Show less in its place didn't convince the owner either.
- [x] **The field's speeds** (2026-12-26): on a row of their own at the foot of each Pokémon's cell (`.speed`, `SimField.vue`): the number bold, its place
      filling the row's end, 1st in ink. Made shorter, its label a quiet "Spe.", at the owner's word.
- [x] **Turn odds and Set rolls** (2026-12-26): the odds a bar a Pokémon, not one for fainting and one for surviving, with a switch for the plan, whose chance is the panel's largest number; the rolls all in
      view, nothing to open to set one. Then gone through on
      screen with the owner's pictures: a damage roll a scale of its 16, the rest both outcomes joined, as the likeliest has to be settable too: the odds, and random rolls once built, leave to chance what isn't set. Pictured at 1280px dark and 360px light (`readyshots.mjs`).
- [x] **Switches and targets told apart** (2026-12-27, `SimChoices.vue`): the targets took the switches' place in the same cells. Of two mock-ups the owner
      picked "each in its own form": a switch a slim line saying "Switch to", a target a taller box on its side's color with its sprite larger, the ally on
      a line of its own. The other, the targets inside the picked move, moved the other moves about. Looked at by the owner.
- [x] **Garchomp badly poisoned by Toxic, in a link of the owner's:** right as it is. Only Poison and Steel types can't be poisoned; Ground takes half from
      Poison-type attacks, no more. Played again: Toxapex's Toxic hit it on turn 1, before any Protect.

### Next: view modes

Asked for by the owner, 2026-12-27; decided and built 2026-12-28.

- [x] **View modes:** the battle shows a lot at once, which is fine, but some would rather see less.

**Three views,** for two reasons to see less: Simple for a calmer battle, No hints to work the turn out oneself. Full is the default, on phones too.

|                                        | Full (as now)      | Simple                        | No hints           |
| -------------------------------------- | ------------------ | ----------------------------- | ------------------ |
| Damage and knockout chance on moves    | Yes                | Yes                           | No                 |
| "No effect" and why                    | Yes                | Yes                           | No                 |
| Accuracy, priority                     | Yes                | Only in Review turn's reasons | No                 |
| PP                                     | Yes                | No                            | Yes                |
| Speed and place on the field           | Yes                | Place only                    | No                 |
| Turn order on the choices, Review turn | Yes                | Review turn only              | No                 |
| Types on the field                     | Yes                | No                            | No                 |
| HP                                     | Number and percent | Percent                       | Number and percent |
| Turn odds                              | Yes                | Yes                           | No                 |
| Rolls                                  | Yes                | Yes                           | Without numbers    |

- **Changed 2026-12-28, the owner's, once tried:** the view is Full, Simple or Custom, and No hints isn't a view but a switch apart, Hints, on at first; off, it leaves out what No hints did, in any view. What's shown is listed on Custom alone, which starts as the view it's picked from. This replaces the next point. Those on the bench have no HP bar in any view, their percent alone.
- **Advanced:** one list of about ten switches under the views, grouped as Field, Moves and Turn. Picking a view sets them; changing one makes the view Custom.
- **Where:** in Battle settings, the gear by the heading. Kept in the browser (`useSimSettings`), never in the link: a shared battle opens in the reader's own view.
- **Never hidden:** names, sprites, HP bars with their percent, status, fainted, Mega; items, one used or taken included; weather, terrain and what's on each side, with turns left; why a move or a switch is ruled out;
  the count of stat changes and effects, whose arrow stays apart from the views; rolls set, and errors.
- **The log** is the same in every view.
- **Rolls in No hints** keeps its panel without the numbers (the owner's): no HP taken, no knockouts in color.
- **Claude's calls, to confirm:** there Rolls leaves out the chances too (they'd tell the accuracy) and lists the attacks by side, not in the order they're made (that'd tell who's faster). The numbers go by the switch "Damage and chances in Rolls", the order by Review turn's. "Turn order on the choices" and Review turn turned out to be the same
  thing, so one switch: eleven in all. Custom is kept while another view's picked.

### Next: the log's scrolling, and undoing an Undo

Asked for by the owner, 2026-12-27.

- [x] **The page scrolls over the log:** with the pointer on the battle log, the page doesn't scroll, even when the log is too short to scroll itself. It should whenever the log has nothing to scroll.
- [x] **A scrollbar of our own on the log,** vertical, in place of the browser's.
- [x] **Undo an Undo:** going back to a turn can be undone (Go back, then Undo); undoing the last turn can't. It should be the same.

### Next: keyboard shortcuts

Asked for by the owner, 2026-12-27; decided and built 2026-12-29.

- [x] **Shortcuts to choose a move and its target,** numbers that follow the step (over letters by place, and numbers for moves with letters for targets):

| Step         | Keys                                                                                                                               |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| A move       | `1` to `4` the moves, `5` `6` the switches (the same with fewer moves), `M` Mega Evolve, `Backspace` the previous Pokémon's choice |
| Its target   | `1` `2` the opponents, `3` the ally (`1` `2` for a move on its user or the ally), `Backspace` the moves                            |
| Who comes in | `1` to `3` in order, `Backspace` the previous choice                                                                               |
| The turn     | `Enter` Play turn or Continue; as it plays out, `Enter` the next part, `Esc` Skip                                                  |

- **None for** Undo a turn, Roll again, Rolls and Turn odds (the owner's).
- **The keycap** is at the start of the button, drawn as the search boxes' `/` (`.hotkey`): outlined, where a place in the turn is a solid square.
- **A control of its own beside Battle settings,** not in them: the switch, on at first, and the list of keys. Off, the keycaps go too.
- **The first time a key is used,** a dialog asks whether to leave them on or turn them off, as it may have been hit by accident. Once for the site, kept in this browser, not once a battle.
- **Phones and tablets** have none of it: no keys, keycaps, control nor dialog.
- **The first key** waits for the dialog's answer, then does what it was pressed for if they're left on (the owner's).
- **Claude's calls, to confirm:** the dialog closed without an answer (`Esc`, a click outside) does nothing and asks again next time; none for Review turn. Keys do nothing while typing, in a dialog, held down, or with Ctrl, Alt or Cmd. `Enter` on a focused button presses that button, and doesn't count as a shortcut.
  With the targets up, the moves have no keycap. One ruled out keeps its number, without a keycap; Struggle alone is `1`. A move that has its target already opens its targets again, where `pickMove` would unpick it.
- **The control's icon** is Lucide's `keyboard` (the owner's).

### An audit for gaps and wrong information (2026-12-27)

Asked for by the owner. Done in random battles, on the meta's sets and on anything a Pokémon learns, and on a list of interactions; the scripts are in
`notes/scratch/battle-sim/gaps/`. Its page was drawn in a simulated window, not looked at in a browser.

**The damage expected is the simulator's own now, no longer the damage calculator's** (`src/lib/sim/damage.ts` is gone). The calculator missed 3% of hits, as it only
knew part of the battle: Aegislash's Blade Forme and Palafin's Hero (half the damage or less), Rage Fist, Flash Fire's boost, Rivalry, Disguise, a Focus Sash still said to be a knockout, one-hit
knockout moves said to do nothing. Making the move on a copy of the battle costs as little (1.7 ms), and is right in every state.

| Checked                                                                                                                                                                                                                                  | How                                           | Result                                         |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---------------------------------------------- |
| Damage and knockouts said, against the turn's first move                                                                                                                                                                                 | `said.mjs`, 18 seeds                          | over 2,700 hits, all within what was said      |
| Moves said to do nothing                                                                                                                                                                                                                 | the same                                      | over 440, all right                            |
| The reasons given                                                                                                                                                                                                                        | `why.mjs`, tallied by ability, item, terrain  | read through                                   |
| 31 interactions: status immunities, Corrosion, powders, Safety Goggles, Prankster, Scrappy, Levitate, Mold Breaker, Lightning Rod, Storm Drain, Flash Fire, Psychic Terrain, Armor Tail, Good as Gold, Magic Bounce, Sturdy, Focus Sash… | `cases.mjs`                                   | all as said                                    |
| Turns left (weather, terrain, sides, Taunt, traps…), bad poison's next loss, why a move or a switch is ruled out                                                                                                                         | `left.mjs`                                    | over 11,000 counts and 117 poison losses right |
| Accuracy, priority, effects, replays, luck                                                                                                                                                                                               | the older scripts, their random numbers fixed | right                                          |

- [x] Fixed: status moves say when nothing comes of them; Taunt, Encore, Torment and Imprison ruled out by themselves name it; Effect Spore's roll can be set; Armor Tail's line in the log said its holder couldn't move; a battle was stuck on Revival Blessing, whose fainted Pokémon to bring back weren't offered.
- The older scripts' random numbers fell into short cycles, so their seeds played nearly the same battles over and over: what they had checked before was less than it seemed.
- **Every legal move, ability and item played** (`sweep.mjs`, over 4,000 battles built around them): Showdown's log and state compared with the page's words. Fixed: abilities swapped or
  passed on (Skill Swap, Wandering Spirit, Mummy) never said which each ended up with; Transform and Imposter said nothing; resist berries were logged as used twice; a Clear Body read as the
  move failing; Knock Off as "used up or lost"; Spite, Disable and Forewarn didn't name the move; what sets a weather or terrain wasn't said; Burn Up's lost type, Perish Song's count and Simple showed
  raw; one underground or in the air wasn't marked, and what's expected on it now counts whether it's back by then.
- **Review turn has what each move does as its time comes** (`doneInTurn`): Protect, Follow Me, Helping Hand, Counter, a flinch, a target gone or switched. `turn.mjs`: over 13,000 moves of
  3,800 turns against the turn then played, all four Pokémon's; `turncases.mjs`: the interactions one by one, with Intimidate and all it backfires on.
- **Phones:** the choices and Review turn pictured at 360px in light and dark (`phone.mjs`): nothing wider than the screen.
- Since: the stats Power Split, Guard Split and Power Trick change are on the field, and an item taken or given away is said of who lost it too ("loses Sitrus Berry (Thief)").
- **The damage calculator, four abilities fixed the same day** and compared with the simulator (`calc.mjs`): Flash Fire's switch boosts Fire moves, Slow Start leaves special moves as they
  are, Aegislash attacks in its Blade Forme, and Rivalry, with no gender known, changes nothing (it always boosted). In the one on one, Aegislash is hit in its
  Blade Forme from its first attack on (`blade.ts`, turn by turn against the simulator).

### Next: copy a damage calc from the log

Asked for by the owner, 2026-12-28. Built.

- [x] **Copy the damage calc of a hit in the log.** Done 2026-12-28, not looked at by the owner yet. In the line opened, under its outcomes, in the calculator's box: its words, its numbers held against the simulator's. Over 7,990 hits of
      random battles, 96% had the calculator's own numbers, and what each dealt was within its line's but for two hits of a move a Disguise took part of (`speed/calcline.ts`). In the build at 390 and 1280px: `speed/copycalc.mjs`.

### Next: shorter links and a turn limit

Asked for by the owner, 2026-12-26, with errors and hangs. All done.

**Shorter links.** GitHub Pages answers 414 to a URL past about 8,000 characters (8,000 of query load, 8,500 don't: tested on the
live site), so a link that long fails on opening or reloading, before the app can say anything. Discord cuts a message at 2,000.
`p` alone, estimated with made-up battles rather than real ones:

| Turns | No outcomes set | 4 a turn | 12 a turn |
| ----- | --------------- | -------- | --------- |
| 10    | 350             | 850      | 1,500     |
| 50    | 950             | 2,700    | 5,300     |
| 100   | 1,500           | 4,700    | 9,600     |

**Done 2026-12-28** (`src/lib/sim/pack.ts`): bytes in place of JSON, by places, marked `2.`; the first links still read. Measured over 373 random battles (`speed/sizes.ts`), each read back and played again the same, in both formats:

| Turns | Set a turn, up to | `p` before | `p` now |
| ----- | ----------------- | ---------- | ------- |
| 10    | 0                 | 297        | 93      |
| 10    | 12                | 664        | 263     |
| 50    | 0                 | 710        | 243     |
| 50    | 12                | 1,520      | 743     |

The longest there could be, 12 set in each of 100 turns (`speed/worst.ts`): 4,100, from 6,000; some 5,000 the whole link. The estimates above were of made-up battles.

- [x] The outcomes' keys, the moves in the actions, a plainer layout than JSON, and a version.
- [ ] A battle starred in the first format opens, but its star isn't lit, the URL being written anew. The simulator isn't out yet, so only the owner's can be so.

`a`, `b` and `f` stay out of `p`: they're the calculator's own format, and the outline is drawn from them before `p` is unpacked.

**A turn limit.**

- [x] Done 2026-12-28, checked in the build at 390 and 1280px (`speed/limit.mjs`). A limit of our own, 100 turns (the owner, 2026-12-28): Showdown's is a tie past turn 1,000, far more than a link holds. At the limit the
      battle stops, saying so, with Undo and Go back still there. A link with more turns than that is held to it too.

**Errors and hangs.** Done 2026-12-28 (`src/lib/sim/client.ts`; what it does is in the feature doc). Tried on purpose in the real build at 390px (`speed/break.mjs`): a turn that never ends, one that breaks the worker,
the same for a Pokémon's damage, Turn odds, the turn's order, the rolls and a link as it opens, and the simulator's file refused. Each said so, kept the battle, and worked when tried again. The owner saw every state on 2026-12-28 and had three changed: that it's taking long goes under the buttons pressed, what fails in a panel (turned down since, a plain red line now), and an unreadable link says what to check. The 15 seconds stay (the owner, 2026-12-28).

- [x] A link's address was dropped as it began to open, so reloading meanwhile lost the battle: it stays until it's open.

### The polish (2026-12-26, branch `sim-polish`)

Every state pictured in headless Chrome at 1280 and 360px in light, 920 and 390px in dark, and gone through against the design system; by keyboard, with reduced motion
and with the modern artwork at 1280px. Fixed:

- The field: HP and Speed on a line of their own, which ran into each other; a side's name whole however much is on its side; an empty place without a
  fill, not to look like something to press; a status and stat changes readable in both themes.
- The log: the numbers level with the name always, how a hit landed under its bar.
- Phones: a choice's place in the turn on its icon's corner, targets on a line each at 360px, the bench's HP under its name, and Play, Turn odds and Set rolls in the same
  places before and after everyone has a move.

Not checked: a real phone, Firefox, Safari, a screen reader. Under 4.5:1 still, the site's own: white on the accent in dark (4.1).

### The field, less crowded (2026-12-26)

The owner's: HP on its bar, the bench with status and item, and what's on a Pokémon but its status folding away, its count on the arrow, unfolded at first. Claude's calls, to
confirm: the arrow folds all four at once (confirmed by the owner, 2026-12-28) and is remembered, as folding one alone wouldn't make the field any shorter; it's not there with nothing to fold; Wish and Future Sight are on the
Pokémon in the place they'll land on, not on the side's band; an item gone is struck through, for lack of room for "used".

Checked by random battles alone (`notes/scratch/battle-sim/effects.mjs`): no effect without a name, turns always over 0, replays the same. Not looked at in a browser: HP on the bar and
item and Speed on a line at 1280, 920, 390 and 360px, long names, both themes.

Since, asked for by the owner the same day: a thin HP bar beside each benched one's name; the bar stuck to the top without status and stat changes; bad poison's, sleep's and freeze's counts on
their tags; each move's accuracy on its button ("Acc. 75%") where it can miss. Checked in battles, not on screen: the counts (`status.mjs`), and the accuracy against 771 rolls, all the
same (`accuracy.mjs`). Then its priority too, checked against the order the turn goes in (`priority.mjs`).

### `redesign`, merged in

2026-12-26, on branch `sim-merge-redesign`: its design docs (`docs/design/`) are the ones to follow, the page has its row in
`docs/design/handoff.md`, and the two colors it added (a status on its type's wash, Mega Evolution's own) are in `foundations.md`. Play it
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
