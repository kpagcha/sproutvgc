# More zazz: Garchomp's meta page first

Goes beside `redesign-fresh-start.md` (on the branch `claude/practical-edison-hku3xb`). Each round is a working page in a
private artifact of its own; the app's code doesn't change until a round is agreed.

## What was asked, in the owner's words

- "Give sproutvgc, a competitive Pokémon site, more zazz. Keep what it is: a dashboardy, retro, compact site. I don't
  want a new style. I want ours, taken much further."
- "Today it's tidy but a bit plain. I want someone to open it and think it's cool, and to find small details they enjoy
  the tenth time."
- "Make bold choices in the few places that deserve them, so the rest stays calm and quick to read. It should feel like
  it could only be this site, not a retro template or a generic dashboard."
- "If an idea makes the page slower to read or use, drop it."
- Keep the page's content, features and URLs, and "nothing pushed further down the page".
- The earlier attempt (`redesign.md`, its artifacts, `notes/scratch/`) isn't to be opened.

## Round 1 (2026-12-22)

<https://claude.ai/artifact/9qRUyP9pttCzcb3xX3kT1c>

The idea: the Pokémon owns its page. Its sprite gives the page two colors, its rank is worn like a jersey number, and it
stands in its own charts.

- Colors: one for the heading (its second color), one for the bars and section titles (its body's), read from the
  sprite by a script, then adjusted per theme for contrast. Four were set by hand: Charizard's Megas, Garchomp's Mega-Z
  and Regieleki.
- Type: Jersey 10 for headings and big numbers, Jersey 20 for small ones, the body text as today.
- Rows are their own bars, moves in their type's color. Stat bars turn to the second color past the meta's median, in
  place of today's red to green.
- Pointing at a move, item, ability or nature marks it in the builds and fades the builds without it.
- On the Speed chart the sprite stands on the line and moves where the reader points, drags or uses the arrow keys;
  the Pokémon it outspeeds turn gray.
- Spreads are a table rather than cards that scroll sideways.
- A shiny button recolors the page, and one visit in 4096 opens shiny. It needs the shiny sprites, which the site doesn't
  have (Showdown's).
- Every section starts higher than today and the page is shorter: 3379px against 3869px on desktop, about 5760px against
  6175px on a phone.

Tried with Garchomp, Charizard Mega-Y, Rotom Wash and Regieleki.

The owner's comment: "Absolute nope to pixel art or pixel fonts".

Decided: no pixel fonts and no pixel decoration, on any page. Taken to mean what the round added (the Jersey fonts, the
dithered edge, the sprite blown up as a background, item and Pokémon icons at twice their size, segmented bars, stepped
animation), not the game's own sprites at today's sizes, which the first request keeps.

## Round 2 (2026-12-22)

<https://claude.ai/artifact/WDxNqnm417YihDuWdCZXf4>

Same idea and interactions, the pixels out:

- Type: Archivo, one variable family, heavy for the name, section titles and numbers; the body text as today.
- Shape: a slash. The heading is cut by a diagonal stripe in the Pokémon's second color, with its sprite on a pale tint;
  the section titles end in the same slant.
- The rank is also a huge numeral, tone on tone, behind the name.
- Bars and columns are flat color.
- Page length: 3346px on desktop, 5680px on a phone.

Decided: nothing yet, waiting for the owner's comments.
