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

- It plays one line, not odds: a chance to win means many battles, in a worker.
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

- [ ] Seen by the owner, then designed: the page is plain, and every roll is a drop-down under Outcomes.
- [ ] Words for the rare effects shown by their ID (`typechange`, `stealeat`, `recharge`, Mimikyu's Disguise) and the stat
      swaps, copies and clears not said at all (`words.ts`).
- [ ] Speed ties are offered between moves alone, not for abilities as Pokémon come in (two weathers).
- [ ] Gender is always male, so Attract and Cute Charm never work.
- [ ] Teams from tournaments and the meta; the link from the calculator; the battle in the URL or saved.
- [ ] In the menus, the pages to be found, the changelog, once it's ready.
