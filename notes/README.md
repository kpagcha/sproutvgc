# Notes

Internal notes: plans, ideas, handoffs and the reasoning behind decisions. Not user-facing; what the site does is in
`docs/`.

## Layout

- `reference/`: background that code and docs point to, kept up to date. No dates, so its paths never change.
- `ideas/YYYY/MM/`: not agreed to, nothing built.
- `open/YYYY/MM/`: agreed or planned, not being worked on now.
- `current/YYYY/MM/`: being worked on now.
- `archived/YYYY/MM/`: built, dropped or replaced.
- `scratch/`: throwaway scripts and screenshots, not tracked.

`YYYY/MM` is the month a note was written and never changes: when its status changes, a note moves to the same
`YYYY/MM` under another status folder. Moving one means updating the links to it (code comments, `docs/`, other notes)
and this index in the same change.

## Index

### Reference

- [Competitive area: design and plan](reference/competitive.md)
- [Dex data: architecture, sources and generation](reference/dex-data.md)
- [Usage data sources](reference/usage-stats.md)

### Current

- 2026-12 · [Redesign of the whole site: handoff](../docs/design/handoff.md), kept with the design system it follows
- 2026-12 · [Tournament data in the data dialog, and spreads for new Pokémon](current/2026/12/tournament-data-toggle.md)

### Open

- 2026-12 · [Battle simulator: genders, and Ditto and Hisuian Zoroark tested](open/2026/12/simulator-genders.md)
- 2026-12 · [Damage solver: rethought, the hits first](open/2026/12/damage-solver-rethink.md)
- 2026-12 · [Speed solver: unknown from the pickers, scrolling, a clearer answer](open/2026/12/speed-solver-fixes.md)
- 2026-12 · [Getting visitors](open/2026/12/getting-visitors.md)

### Ideas

- 2026-12 · [Battle simulator: a turn under conditions of your own](ideas/2026/12/simulator-set-conditions.md)
- 2026-12 · [Layouts wider than 960px](ideas/2026/12/wider-layouts.md)
- 2026-12 · [Team builder: ideas for later](ideas/2026/12/team-builder-ideas.md)
- 2026-12 · [Advanced team builder](ideas/2026/12/advanced-team-builder.md)
- 2026-12 · [Opponent predictor](ideas/2026/12/opponent-predictor.md)
- 2026-12 · [Full-page animated logo while loading](ideas/2026/12/animated-logo-loading.md)
- 2026-12 · [Customizable battle simulator](ideas/2026/12/customizable-simulator.md)
- 2026-12 · [Falling HP chart for the turn by turn](ideas/2026/12/falling-hp-chart.md)
- 2026-12 · [Fewer, larger files for a page's code](ideas/2026/12/fewer-files.md)
- 2026-12 · [Hosting, a private repo and a domain](ideas/2026/12/hosting.md)
- 2026-11 · [Minimal backend (accounts, synced teams and favorites, premium later)](ideas/2026/11/backend.md)
- 2026-10 · [Ability quiz](ideas/2026/10/ability-quiz.md)
- 2026-10 · [Item tags](ideas/2026/10/item-tags.md)

### Archived

- 2026-12 · [Battle simulator: play out your own turns](archived/2026/12/battle-simulator.md)
- 2026-12 · [Damage solver: clear steps from the start](archived/2026/12/solver-first-steps.md)
- 2026-12 · [A new Pokémon's usage, from the tournaments](archived/2026/12/new-pokemon-usage.md)
- 2026-12 · [A Pokémon at the tournaments: its trend, and one set of numbers](archived/2026/12/tournament-pokemon-trend.md)
- 2026-12 · [Damage solver: chained hits](archived/2026/12/chained-hits.md)
- 2026-12 · [Accounts: synced favorites, quiz progress and teams, teams shared by link](archived/2026/12/accounts.md)
- 2026-12 · [Speed quiz: a deck that stops growing](archived/2026/12/speed-quiz-deck.md)
- 2026-12 · [Not legal entries in the dex](archived/2026/12/not-in-champions.md)
- 2026-12 · [Tournament Pokémon](archived/2026/12/tournament-pokemon.md)
- 2026-12 · [Teams page](archived/2026/12/teams.md)
- 2026-12 · [Online tournaments beside the official ones](archived/2026/12/online-tournaments.md)
- 2026-12 · [Damage calc: simplify the solver](archived/2026/12/damage-calc.md)
- 2026-12 · [Hit map: damage solver experiment](archived/2026/12/hit-map.md)
- 2026-11 · [Whole-regulation datasets, and the new regulation's first weeks](archived/2026/11/regulation-gap.md)
- 2026-10 · [Damage calculator: battle-state mechanics](archived/2026/10/calc-mechanics.md)
- 2026-10 · [Team builder](archived/2026/10/team-builder.md)
- 2026-10 · [Pokémon comparison](archived/2026/10/compare.md)
- 2026-10 · [Tournament builds on the Pokémon meta page](archived/2026/10/tournament-builds.md)
- 2026-10 · [Tournaments](archived/2026/10/tournaments.md)
- 2026-10 · [Speed quiz](archived/2026/10/speed-quiz.md)
- 2026-10 · [Conditions category](archived/2026/10/conditions.md)
- 2026-10 · [Autopilot log](archived/2026/10/autopilot-log.md)
