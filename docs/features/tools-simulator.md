# Tools: battle simulator

A prototype (`/tools/simulator`, `SimulatorView`), not in the menus nor the sitemap yet. The plan and what's left:
`notes/current/2026/12/battle-simulator.md`.

- **Before the battle** (`SimTeam`, one a side): a saved team, one of the best placed at the latest tournaments (its stat points the
  most used ones, as team lists have none) or a paste, and the Pokémon it brings, its first four until changed, in the order
  picked, the first two leading. Kept in localStorage (`sproutvgc.sim.v1`).
- **The battle** (`SimField`, `SimChoices`, `SimStep`): as it stands, both sides' choices (moves, targets, Mega Evolution,
  switches), and every step so far, the latest first, each a log of what happened. A line that
  hung on a roll opens onto its outcomes (`placeRolls` in `log.ts` finds which: a hit, a crit and a damage roll go on what the
  move did to that target); those nothing came of (a paralysis that didn't stop it) share the
  turn's last line, Other rolls. An outcome the
  reader chose is said on the line in yellow, the likeliest's only once it's open. Kept while the site's open
  (`useBattleSim`).
- **A set is changed** in a dialog (`SimSetDialog`: the team builder's card and picker), before the battle or during it. During it,
  the battle is played again from its start with the same choices and outcomes, a move replaced standing in for the one it
  replaced (`withMoves`). Steps that no longer fit are dropped, with Undo to go back.
- **From the damage calculator:** Play it out, in the one on one's links, opens the page with the two as each team's first
  Pokémon, the battle to start as they stood there (HP, status, stat changes, weather, terrain, rooms, what's on their sides:
  `beginOf`). What's an ally's or one turn's (Helping Hand, Friend Guard, Fairy Aura) isn't carried over. A side can have one
  Pokémon: a fainted stand-in, never shown, takes the second place Showdown needs (`STAND_IN`).
- **The battle is in the URL** (`src/lib/sim/setup.ts`): `a`, `b` and `f` as the calculator writes its sides and field, with `!`
  between a side's Pokémon, and `p`, the choices and the outcomes chosen, packed. So it's shared with Copy link, starred
  (`SetupStar`), and played again on a reload; the last one is kept in this browser (`sproutvgc.sim.battle.v1`). A link
  can play out differently once Showdown is repinned.
- **On wide screens** (1100px) the battle is wider than the site's pages, the log in a column beside the field and the choices
  (`SideLayout`), stuck in view and scrolling on its own; narrower, it's under them. The field and the choices lay
  themselves out by the room they have (container queries).
- **Nothing is random:** a roll comes out as it most likely would (damage a middle roll) until another outcome is chosen. Changing
  one plays its step again, and those after it with the same choices, dropping those that no longer fit.
- **Gender** is a roll of the leads' step, offered when a move or ability in the battle hangs on it. Speed ties are offered
  between moves, and between abilities as Pokémon come in.
- **The engine** (`src/lib/sim/`): `engine.ts` over Showdown's simulator, in a worker (`worker.ts`); `log.ts` reads its log into
  events; `words.ts` words them.
- **The simulator** (`vendor/showdown-sim/index.js`) is built by `npm run battle-sim` (`scripts/battleSim.ts`) from the commit
  `scripts/sources.json` pins and `VITE_REGULATION`. Run it after either changes. It stops if Showdown moved a line it
  patches to name a roll.
