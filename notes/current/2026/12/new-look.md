# A new look, from scratch

Four steps, stopping at the end of each until the owner chooses: read the references, four style previews, the pieces,
the whole of `/meta/pokemon/garchomp`. The app's code changes only after the page is approved.

## The brief, in the owner's words

- "A compact dashboard people read quickly and come back to daily, with a look so distinctive they'd recognize it from a
  crop with no logo. Original, rich, crafted."
- Already failed: "Pokémon Champions' slanted glossy buttons, flat badge or broadcast styles, a pixel art theme, and
  today's style (square corners, black outlines, hard shadows) with decoration added", "plain, ugly, unoriginal and 'AI
  generated'". Also "rounded cards on grey, gradients and glows, a neutral page with one accent color".
- References: tracker.gg/valorant/app, mobalytics.gg, blitz.gg, op.gg, and Dribbble's searches for game-stats-ui,
  esports-dashboard and pokemon-battle. No word yet on what they like about each.
- "When finished, suggest 3 different design approaches."

## Step 1: the references

- Blitz was read in the browser. The others turn away automated browsers, so the owner sends screenshots: Tracker,
  Mobalytics, OP.GG, Dribbble's game-stats-ui (18 shots) and esports-dashboard (11, one twice), then six more
  dashboards, two retro ones and pokemon-battle (three Dribbble designs, the DS and GBA battle screens, Champions,
  Scarlet and Violet). All in, and read together on one sheet.
- The owner on those six (Pro League, Kairo and four screens of Retro, a finance dashboard): "these are particularly
  good dashboard designs but of course we'd want to push them a bit to the gaming/esports/pokemon/slightly retro style".
  The first word on what they like. The set has rounded white cards, soft gradients and one purple accent, which the
  brief rules out, so what they like in it (the order and calm, or the finish too) is still to be asked.
- Two retro ones (a task app and a printer app: rounded white cards, thin black outlines, a solid black bottom edge,
  flat yellow, blue, teal and coral, one in a monospace face): "here a couple of retro ones although don't particularly
  love how they executed it specifically but yes the overall idea". Close to today's style with its corners rounded, so
  the retro has to come from somewhere other than the outline and the shadow.
- Suggested first, from Blitz alone, and replaced since: Loom, Pegboard, Hide.
- Suggested now: Overprint (three inks, hatching, an overlap always a comparison), Handheld (a liquid crystal panel:
  everything has its fixed place, what's in use dark, the rest a ghost, one segment shape drawing all the data) and Kit
  (each Pokémon's colors as flat fields, charts in darker shades of them). Handheld recommended, with Kit's colors from
  the Pokémon. A fourth for the previews: the dashboards' calm order, with panels built like the old battle plates.

## Step 2: the previews

- The owner on the reading: "Draw the four previews", no corrections.
- Four 600 × 400 crops of Garchomp: Handheld (segments, the Megas as ghosts), Overprint (three inks, the overlap the
  chart), Kit (its colors as fields, cut by its wing's curve), Plates (battle plates, usage as an HP bar with October's
  loss). Handheld recommended, its numbers to be made faster to read; Overprint close behind.
- Turned down, all four: "these proposals are incredibly subpar after so many references I have given you. they are
  extremely lacking, spaghetti, unoriginal, and obviously ai generated". They imitated old objects and left out the
  dashboards the owner had called good.
- Second round, one direction on two Pokémon (Garchomp, Mega Charizard Y): Clasp. Solid colored panels of different
  sizes, joined by a round clasp that holds the rank; every bar and the button end in the same joint.
- The owner on the second round: "that's a bit better, push it further".
- Third round, the same direction: a striped band crosses the whole crop and opens around the clasp, flat fields hang
  from it (no cards), and every bar and column ends in a joint that holds its number, a thin line after it for the rest.
  Open: the colors are picked by hand, and a table hasn't been tried.
- The owner on the third round: "that's too much".
- Fourth round, the same idea made quiet: one field in the Pokémon's color, a pale side for the data, the clasp with the
  rank where they meet, a thin line, slim bars ending in a small bright joint. No stripes, no other fields.
- Picked: the second round, with other colors. The owner: "I preferred the second round although 4 colors is not a good
  choice, generally we should follow the 60/30/10 color rule. although of course this is just a card, when we see it on
  the main page it's a different story and may be adjusted."

## Step 3: the pieces

One color family from the Pokémon (pale ground and panels), its ink, and one accent (coral for Garchomp): no yellow. The
main card measures 69/24/7 without the image, the whole sheet 79/19/2. Pieces: main card, usage by month, tabs, moves
table, build, teammate links, button, section title (with and without a link), their hover, focus and selected states,
dark, and 360px. Rules: the clasp only where two fields meet and only for the number that matters most there; every bar
ends in a joint; hatching is what's past or missing. Open: colors for every Pokémon, and whether the round panels are
distinctive enough.

The owner on the first sheet: "that's alright but needs a second quality control pass, there's imperfections here and
there, and it could use better designs. I expect more finess, high quality, creative components and layouts. so you have a
good foundation but we need to take it to a professional design level." And to use the modern miniatures and items from
main, not the pixel ones.

Second pass: panels curve around the clasp, the corners of the cut rounded (a path worked out from the clasp's place);
usage and its months in one panel, the number following the month pointed at; win rate, brought and tournament teams as
dials; stats with their percentile against the Pokémon faced; items, abilities and natures as a ring; a build as its four
moves around its item; teammates standing on their columns; matchups by multiplier. Lighter text, bold kept for numbers and
titles. Open: Mega Stones are still pixel in the modern sheet, dark miniatures (Mega Floette) are hard to see on dark, and
every Pokémon's colors.

## Step 4: the page

The owner: "Build the full page". A working page with the real data of Garchomp, Mega Charizard Y, Rotom Wash and
Regieleki (no usage data), light and dark, from 360px. No app code changed: that waits for the owner's approval.

- Colors: each Pokémon's cool color, read from its render, is the family (ground, panels, ink), and its warm one the
  accent. Tried on all 1,405 renders, none under 4.5:1. The page measures about 70% light, 25% field and dark, 5% accent.
- Usage by month is in the main card, so it has no section of its own.
- Items are the app's shares, the Megas' teams counted (the pieces' sheet showed Garchomp's own sets only).
- Every bar is on a scale of 100%; the months' and teammates' columns are on their own.
- Open: Mega Stones still pixel; dark miniatures hard to see on dark; phones' page is long (about 8,500px); the static page
  can't change data set, search or sign in, so those lead to the site.

## Three more pages

The owner, on the page: "show me the /meta/pokemon, damage calc and speed tiers in that style, you may change layouts too
as you see fit". One working prototype of the three, on the regulation's 313 Pokémon, the calculator the app's own
(`src/lib/damage.ts`) bundled. No app code changed.

- Rankings: the page takes its first Pokémon's colors; the first three are a podium with their renders, the list goes on
  from the fourth; sorted, searched or filtered, the podium gives way to the whole list. A move, ability or item searched
  shows each one's share with it.
- Damage calculator: the two face to face, yours on its color and the opponent on the dark, the move picked in the clasp
  between them with its range and verdict, the defender's HP under it. All eight moves at once, then who's first and who
  wins, the field, and the two sets. The page takes your Pokémon's colors.
- Speed tiers: the ladder split at yours: who moves before it (dark), yours (accent), ties, and who moves after, the
  nearest eight each way; its Speed in the clasp, with how often it moves first.
- Left out of the prototype: the calc's solver, its Meta tab, threats, options per move, average builds, pasting and
  loading sets; the speed tiers' boosts, filters by ability and item, several found or compared; the rankings' trends and
  new arrivals.
