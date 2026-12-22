# New look: rounds and comments

A new look for the site, inspired by the buttons of Pokémon Champions' menus (their finish, not their style), tried first
on `/meta/pokemon/garchomp`. Each round is an artifact of its own. No app code until the look is settled.

What was asked for, in Pablo's words: "I want whatever makes them feel this finished, applied to our own components with
our own ideas, without it being overwhelming of course".

## Round one (2026-12-22): three directions

[Sproutvgc look, round one](https://claude.ai/artifact/95o1L1igaCU6dvsEe4TtAF). The same five pieces in each (main card,
link, small button, section with rows, form picker), resting, hovered and selected, light and dark.

- **Relief**: every Pokémon (or icon) stands on a hill of cut-paper steps made from its own outline, and the card's edge
  swells around it. Pine ground, one hillside color per item. Selected: the land turns coral and light, the words dark.
- **Stickers**: what leads is a die-cut vinyl sticker on a plain page, a color per item. Hovered: a corner peels.
  Selected: holographic foil.
- **Enamel**: metal walls holding cells of enamel that spread from the Pokémon. Selected: steel turns to gold.

How Relief's steps are made: distance from the render's alpha, warped by a little noise, smoothed more the farther out,
cut at 7, 24, 46, 74, 110, 156, 214, 290 and 390 px of the 384 px render. In the app they'd be generated with the sprites.

### Comments

None yet.

### Decided

Nothing yet.
