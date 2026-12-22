# Redesign, fresh start: the prompt

A prompt to start the redesign's look over in a new session. Attach the two Pokémon Champions screenshots it describes (the main menu and the battle menu) and paste everything under the line. It stands alone on purpose: it holds none of the colors, shapes, typefaces or components tried in [the first attempt](redesign.md), so nothing there steers it.

---

Design a new look for sproutvgc, a competitive Pokémon site (rankings, builds, tournaments, damage and speed tools). Start from the attached screenshots and this brief only. **Don't open `redesign.md`, its artifacts, `notes/scratch/` or `docs/visual-changes.md`**: they hold an earlier attempt we're leaving behind, and today's styling isn't a starting point either.

The inspiration is the **buttons** in the two screenshots, not the scenes, the characters or the speech bubble. I don't want them copied. I want whatever makes them feel this finished, applied to our own components with our own ideas, "without it being overwhelming of course".

## What the buttons do, and why it works

### The menu tiles (Battle, Box, Train, Recruit, Shop)

- **One family, each its own.** Every tile shares the indigo, the frame and the lettering. Each then gets one accent (orange for Train, coral for Recruit, sky blue for Shop), one icon and one figure. You recognize the set first, and the tile you want by its color before you read it.
- **Size says what matters.** Battle is twice as tall and is one full illustration: two Pokémon clashing, with light and debris flying from the point where they meet. The others are quieter versions of the same tile.
- **The frame is two lines and a shadow.** An indigo line outside, a thicker white one inside, a soft dark shadow falling below. The white line keeps busy artwork apart from a busy background, so the tile stays crisp anywhere.
- **The shape isn't a plain rounded rectangle.** Two opposite corners are generous and the other two tight. The edges aren't parallel either: the top row climbs to the right, the bottom row falls, the middle is nearly level, so the group fans open like a panel in perspective. It's slight, and it's what makes them feel alive rather than laid out.
- **The face has a direction.** A broad diagonal field of indigo runs from the bottom left to the top right, the accent fills the corners either side, and a narrow see-through stripe softens each boundary. It leads the eye from the label to the figure.
- **The words are drawn, not set.** Heavy, slanted, condensed capitals with a white to lavender fill, a thick indigo outline that's deeper at the bottom right so the word has thickness, and a pale halo outside that. They read over anything.
- **The icon backs the word.** It's large, in the tile's accent with a fine outline, and the word overlaps it. Label and icon become one emblem, not an icon beside some text.
- **The figure has weight.** A fully shaded render in its own colors, large, posed (Incineroar flexing, Decidueye drawing its bow), casting a soft shadow of its own shape on the face. The frame crops it on purpose and Decidueye's wing runs in behind the word, so there's a front, a middle and a back.
- **There's texture you only notice up close.** Tiny specks and faint lines in the indigo keep the flat areas from looking empty.
- **Notices sit on the frame.** The pink "Event Ongoing!" tag and the red "!" overlap a corner, in colors nothing else uses, so they're seen without taking room inside.

### The bars (Ranked, Casual, Private Battles…)

- **Same language, calmer.** These are a list to read, so the label is plain sentence case in white with a small shadow. The finish stays in the frame and the artwork.
- **A silhouette of their own.** Long and slanted, two opposite corners swept in a big curve and the other two sharp points.
- **Quiet at the left, rich at the right.** The face goes from deep indigo to light lavender. Behind the label there's only a faint emblem in nearly the same tone. All the color and detail gathers at the far end, so nothing fights the words.
- **The artwork explains the choice.** It's one kit, changed with meaning: a rising arrow for Ranked, a loose burst for Casual, a key for Private, a globe for Online, a screen of charts for Battle Data. Each has a dark rim dotted with bulbs like a theater sign, hatching inside its shapes and a few sparkles, all cropped by the frame.
- **The tag carries information.** "Season Ends In" and "24 days" are two tones of pink split by a slant: label and value in one small piece.

### The round buttons (Missions, Mailbox, Style, Submenu)

- **Secondary, and clearly so.** They're smaller, round, and lined up along the bottom, but have the same two lines, diagonal face and accent each.
- **A medallion and its nameplate.** A tilted, shaded object sits in the circle, and a slanted ribbon with the name crosses its base. The mailbox's post disappears behind the ribbon, so the two parts are physically joined.
- **A detail almost nobody sees:** the ribbon's lower edge catches a thin glow in its medallion's accent.

### The selected state (Box, Battle Data)

- **Everything answers at once.** The face turns lime, the outer line turns with it and a glow spreads outside, the lettering inverts (dark fill, white outline), and the icon takes the new color. On Box the cool color moves out to the corners; on Battle Data the sign's rim and sparkles change too.
- **The figure doesn't change,** so it still reads as the same thing.
- **Lime is kept for the selected face,** so there's never a doubt, and a yellow arrow points at it from outside.

### What it comes down to

1. Several layers with a clear front and back, each doing a job.
2. One strict system, with one or two things free to change per item.
3. Artwork chosen for its meaning, not as decoration.
4. Detail in proportion to importance, and gathered away from the words.
5. Shapes and crops with energy, but exact: line weights, corners and overlaps are deliberate.
6. A change of state that recomposes the whole piece.

## Making it ours

- **Not theirs:** no indigo and lime, no copied silhouettes, layout, theater-bulb artwork, logos or assets. If someone would say "that's the Champions menu", it's too close.
- **Everything else is open:** color, typeface, shapes, artwork, motion. For each component, say which of the six points above it answers and what your own idea is.
- **A website isn't a game menu.** The game shows about nine things on a television; our pages hold tables, bars and hundreds of numbers, on phones too. Spend the richness on what leads (the main panel, picks, links to other pages) and keep what's read calm.
- Think past buttons: cards, section titles, tabs, tags, search, list rows, bars and empty states should all belong to it.

## What to work with

- **The page:** a Pokémon's meta page, `/meta/pokemon/garchomp`. It shows its forms, rank and usage, abilities, stats, usage by month, moves and builds, items, Speed against the field, spreads, tournaments, teammates and type matchups. Read `docs/features/meta-pokemon.md` for what it does, and keep its content, features and URLs.
- **Harder cases:** `charizardmegay`, `taurospaldeablaze` (long name), `rotomwash` (six forms), `kingambit`, `regieleki` (no usage data).
- **Assets:** HOME renders in `public/sprites/home/` (`homeUrl`), pixel sprites for small sizes, type badges as they are, and icons from Flaticon's UIcons. Never draw or trace icons.
- **Limits:** content at most 960px wide; light and dark; phones from 360px; text contrast of 4.5:1 or more; touch targets around 44px; keyboard and reduced motion. No slogans or filler text. If an idea makes the page slower to read or use, drop it.

## How to work

1. **Start small.** On one sheet, show three directions that differ in idea, not only in color. Each has the same five pieces with real data: a main card with a Pokémon, a link to another page, a small button, a section title with a few rows of data under it, and a tab or form picker. Show each resting, hovered and selected.
2. Stop there and let me choose or mix. Draw the whole page only after that.
3. Put each round in a new artifact, never over one I've seen. Write no app code until the look is settled.
4. **Check before showing.** Look at every piece zoomed in, on desktop and phone, in light and dark, and at the frames of each animation. Fix anything misaligned, clipped by accident, overlapping, or hard to read. Put it beside the screenshots and ask whether it's as finished; if not, keep going.
5. Keep replies brief and end with one question. Log my comments in my own words, with what was decided, in a new note beside this one.
