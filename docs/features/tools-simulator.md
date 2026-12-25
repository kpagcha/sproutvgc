# Tools: battle simulator

A prototype (`/tools/simulator`, `SimulatorView`), not in the menus nor the sitemap yet. The plan and what's left:
`notes/current/2026/12/battle-simulator.md`.

- **Before the battle** (`SimTeam`, one a side): a saved team or a paste, and the Pokémon it brings, up to four, in the order
  picked, the first two leading. Kept in localStorage (`sproutvgc.sim.v1`).
- **The battle** (`SimField`, `SimChoices`, `SimStep`): as it stands, both sides' choices (moves, targets, Mega Evolution,
  switches), and every step so far, the latest first, each with its rolls under Outcomes. Kept while the site's open
  (`useBattleSim`), not saved.
- **Nothing is random:** a roll comes out as it most likely would (damage a middle roll) until another outcome is chosen. Changing
  one plays its step again, and those after it with the same choices, dropping those that no longer fit.
- **The engine** (`src/lib/sim/`): `engine.ts` over Showdown's simulator, in a worker (`worker.ts`); `log.ts` reads its log into
  events; `words.ts` words them.
- **The simulator** (`vendor/showdown-sim/index.js`) is built by `npm run battle-sim` (`scripts/battleSim.ts`) from the commit
  `scripts/sources.json` pins and `VITE_REGULATION`. Run it after either changes. It stops if Showdown moved a line it
  patches to name a roll.
