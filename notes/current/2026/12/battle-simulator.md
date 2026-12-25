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

## Handoff (2026-12-25)

Branch `battle-simulator`, from `redesign`. The bare prototype is built, at `/tools/simulator`, linked from nowhere yet; what it
does is in `docs/features/tools-simulator.md`.

- **Checked outside a browser:** the production worker with no Node globals; about 1,000 random battles with random outcomes
  changed; the build, types and lint; its field, choices and steps rendered on the server. Not opened in a browser yet.
- **Size:** the worker is 341 KB gzipped, loaded with the first battle.
- **A trap:** Showdown's saved battles name their parts by class, which minifying renames, so it worked in dev and broke in
  the build. `PATCHES` in `scripts/battleSim.ts` has the fix. Test the built worker after changing the bundle.

Left:

- [x] Tried by the owner; the outcomes moved from a list under each turn onto the log's lines.
- [x] The flow as the game's (2026-12-25): one choice at a time, then the turn played out, all within 960px. The log beside a
      wider field was tried and turned down.
- [x] Its design audited and redone (2026-12-25), looked at in Chrome at 360, 390, 920 and 1280px, light and dark.
- [x] Turn odds, and rolls set before the turn (2026-12-25).
- [x] The rarer states audited and fixed (2026-12-25): fainted, locked, over, crowded, long names, set up from the calculator.
- [ ] What decides the odds: a result opened to the rolls behind it, and that version played.
- [ ] How long each line stays as a turn plays out, for the owner to say.
- [ ] White on the accent in dark is 4.1:1, the site's own, fixed with the tokens (the redesign's step 1).
- [ ] When `redesign` is merged in: the 960px rule, written in `docs/design-system.md` here, goes to its new
      `docs/design/system.md` (Layout), the page gets a row in `docs/design/handoff.md`, and Play it out goes in the calculator's new
      verdict (`CalcVerdict`).
- [x] The link from the calculator, a set changed in the battle, the battle in the URL (2026-12-25).
- [ ] More ways to a team (any tournament, a search).
- [ ] In the pages to be found and the changelog, once it's ready (in the menus since 2026-12-25).
