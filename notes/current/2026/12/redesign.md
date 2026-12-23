# Redesign: five pages, one look

The handoff for the redesign. **Read it whole before drawing or building anything**, and update it in the same turn as any decision or comment from the owner: add the comment to the log in their words, then change "Where it stands" and the rules it affects. What the owner says beats what's written here.

## Where it stands (2026-12-22)

- **This attempt is dropped.** "The champions style is not working. Let's stick to our dashboardy, retro, compact style. But with zazz." A second one, on the site's own retro style, was dropped too: "so plain, ugly and unoriginal". The redesign starts over from [redesign-fresh-start.md](redesign-fresh-start.md), whose session doesn't read this note. What follows is kept as a record.
- **Stage 2 of 4** (the look, on a Pokémon's meta page only). No app code is written, and none is before stage 4.
- **Liked:** the page from the "blue and yellow" round: its layout, its colors, its layered buttons and tiles. Its flaw was contrast in some buttons ("On the bulk tiers"): a thin gold icon on mid blue, light streaks behind the words.
- **Turned down since:** the pixel style with its palettes, then the three flat styles (Badge, Art card, Broadcast), "your absolute worse".

## The art style wanted

The owner's reference is Pokémon Champions' menus (two screenshots, sent in the chat): the finish of its buttons, not a copy of them. In the owner's words:

> notice for example how the buttons are built: they have a shadow, and two borders. on the left a cool icon and text on top, this text looks 3d as it has a blurred white shadow, a harder dark shadow, a color border and a gradient fill. then on the right we have the pokemon figure on a shadow. and the background of the button is a solid color with very subtle kind of random sparkles or dust, and the large stripe at the center surrounded by two much narrower stripes, with transparency. and then when active many of these elements change color to convey the state. I am not saying copy exactly this button. but use as level of finess and curation we want in our site, not just for buttons but EVERYTHING on the page. without it being overwhelming of course.

> I did not intend exactly for you to EXACTLY replicate it, but to take the finess of it, the composition, the artwork, and inspire yourself into making different widgets and components with this approach and even beyond. […] I want to see more creation and creativity.

What that means in practice:

- **Built in layers:** a line of color, a white inner line, a lit face, and a regular soft shadow. No solid lip or hard shadow under it ("they just look like thicker borders").
- **The plate:** a slanted shape with two opposite corners swept and two tight, for buttons, titles, bars and cards alike. A section's title is a plate followed by two slanted strokes.
- **Composed, not decorated:** a large faint icon behind the title, lettering with depth, the Pokémon or item on artwork at the other end, breaking the frame.
- **A family of shapes:** a big card, a wide bar with one swept corner, a round medallion with a ribbon, a nameplate, a counter. Not one plate repeated, nor flat blocks.
- **States change many parts at once:** face, lettering, icon, artwork.
- **One way to change:** on hover the gold opens from the piece's own artwork (its stripe, its burst, its icon) until it's the whole face. Under 400 ms, reversible half way, off under reduced motion. Not lift, scale or slide.
- **A Pokémon that's hovered or active is outlined:** a gold light runs up both sides of its shape and leaves a white line; it goes back down the same way. Liked, keep it.
- **Changing form:** the Pokémon lights up from its middle, its outline flows into the next form's, and the new colors come out from the middle. Liked ("really cool"), keep it.
- **Additions on a click only**, where it means something (favorite, copied, a build picked): a thin ring that opens and tiny specks that fly off, as YouTube's like.
- **The stripe:** one wide band in a clearly different color (gold) and a narrow, see-through one on each side, all of them inside the frame. Only on the wide links ("just bad in most cases, perhaps fine for the ones you used in power tiers"). The variant there is the jagged burst in the Pokémon's type color with light rays. A Pokémon's own card has rays in its type and one thin line in its second type.
- **Round links:** blue with three pale stripes, exactly centered, and a white icon; gold when active. Not gold stripes.
- **Builds are rows, not cards:** the item on its burst, share, item and nature, the four moves, teams.
- **The faint type icon behind a Pokémon's name** stays, and the second type shows as a second stripe.
- **Sparkles** are dust: many, minuscule, hardly visible. No four-pointed stars.
- **Pokémon:** HOME renders on the larger cards, not pixel sprites, with a shadow of their own shape. Never an ellipse under them. Each stands on the same line, centered on its mass, whole and inside the frame at the sides; only its head goes over the top.
- **Explosions behind items** vary: points, reach and lean come from the item, so no two match.
- **Exact:** one function draws every frame, its corners concentric; Pokémon are placed by their real pixels, icons by their real bounds; nothing cut by an edge unless it plainly goes past it.
- **Rich where it leads, calm where it's read:** tables and lists stay quiet; artwork goes on the top card, forms, builds, teammates and links.
- **Nothing behind words** (streaks, dust, pixels), and text at 4.5:1 or more.
- **Mixed with** lolesports.com (hype, hierarchy) and curated dashboards (Stripe, Claude, Supabase: order, clear numbers). "Sexy and cool", sharp and hype; not cute, not generic.
- **Never a ripoff:** no Champions purple and lime, layout, assets or branding.

**Color:** blue and gold, on warm paper (navy in dark). 60/30/10: paper, blue, gold; gold for what's picked, current or most important. On the last sheet: blue `#2c56cf` to `#1b3c9f`, navy `#0e1a4a`, gold `#ffcf33`, paper `#f1ecdf`. Icons on gold are navy, or white on blue: never thin gold lines on blue.

## Turned down, not to go back to

| What                                                                     | Why                                                      |
| ------------------------------------------------------------------------ | -------------------------------------------------------- |
| Heavy black bars, rulers, flags, oversized numbers on every panel        | Too much, solved nothing                                 |
| Everything stripped back, one framed panel, words as tabs                | Didn't like it                                           |
| A golden section at the top of the page                                  | "too noisy"                                              |
| Champions' own colors                                                    | "otherwise it looks like a ripoff"                       |
| Color breaking into pixels; pine and coral, ink and mint, wine and honey | "this pixel was terrible"; blue and gold preferred       |
| Flat styles: Badge, Art card, Broadcast                                  | "your absolute worse": they dropped the finish asked for |
| The Pokémon's own shape, large and pale, behind it                       | "looks bad"                                              |
| Build cards with a Pokémon on top                                        | "look horrible"                                          |
| Asap Condensed                                                           | "I do not like this at all"                              |
| Gold stripes on the round links                                          | "look bad"                                               |

## A Pokémon's meta page: decided

- Top panel: rank and usage lead, the ability shows, and the stats keep the site's original bars, colored by how strong the stat is, no percentages. Usage by month is compact at its bottom, only when there's usage data. Its artwork must line up (stripes were misaligned once).
- Moves × builds as one grid, polished and light: small filled cells. The search box is always above the moves. "All moves" and "All builds" expand in place, not on another page.
- The highlighted build: clear but toned down, never clipped at the top.
- Speed: the panel with the Pokémon placed at their most common Speeds is loved. Slower Pokémon aren't dimmed. The track mustn't be a solid bar fighting the builds' bars.
- "Common spreads" (not "Most common"): like the top panel's stats, with the points and natures, and how much each nature is used.
- Teammates and type matchups are separate panels.
- Tournaments: the section as the owner last pushed it to `main`.
- No "mega item" text.
- Hard cases to draw each time: `charizardmegay`, `taurospaldeablaze`, `rotomwash` (six forms), `vivillon`, `kingambit` (two Speeds one apart), `regieleki` (no usage data).

## Rules

- Five pages: `/meta/pokemon`, `/meta/pokemon/garchomp`, `/tools/calc` (Damage, Solver, Meta), `/tools/compare-speeds` (Yours vs opponents, Solver; Speed order only picks up the styles), `/meta/tiers/speed` (every View, "Your Pokémon").
- UI and UX first: an idea that makes a page slower to read or harder to use is dropped. It must solve the page's problem, not restyle it. The owner allowed going "as far from our current style as you want".
- Content at most 960px wide (928px to work with), nothing past it.
- Kept: navigation, content, features, URLs and their query, type badges; pixel sprites only where they're small.
- Never: capitals and slogans, content hidden behind taps, drawn or traced icons, long text.
- Icons are Flaticon's UIcons, not Lucide: Bold Straight, with their Solid Straight twins for the filled state. Leave out ones that look cut (the arm, `muscle`, open at its side: the power tiers take `boxing-glove`).
- The same thing looks and works the same on every page; one type scale, one spacing scale; every state drawn; AA contrast, thumb-sized targets, keyboard; reduced motion respected.
- Work on the session's branch. No pull request, `main` untouched. Attempts older than this redesign (other branches, artifacts, their notes) aren't to be looked at.

**To measure against, today's site** (first screen, 1440×900 and 390×844):

| Page                                    | Desktop                                  | Phone                  |
| --------------------------------------- | ---------------------------------------- | ---------------------- |
| Rankings: first Pokémon                 | 374px down, 15 rows in view              | 455px down             |
| Garchomp: first move, first item, Speed | 655, 675, 1662px down                    | 976, 1459, 2853px down |
| Calculator, both picked: first damage   | 800px down                               | 925px down             |
| Speed comparison: who moves first       | 300px down                               | 452px down             |
| Speed tiers: first Pokémon              | about 375 to 405px down, 11 rows in view | about 4 rows in view   |

**What's wrong today:** rankings and speed tiers have too many controls before the first Pokémon (the tiers' Speeds are also small and pale); the calculator is mostly empty before a pick, and the damage comes after the whole set; the comparison's answer is a plain line over heavy controls; everywhere, blocks look alike and nothing leads.

## Stages

Each of the first three ends by stopping for the owner's answer.

1. **Audit and interview:** done.
2. **The look, on a Pokémon's meta page only:** under way.
3. **The other four pages**, once the look is approved: finish the Pokémon's page, say what's wrong with each and what widgets they share, then draw all five at 960px and on a phone, light and dark, with real data, every calculator tab, both comparison tabs, the tiers By Pokémon and the views whose rows differ, states, open menus, the hard cases, and today's page beside each.
4. **Build:** tokens and shared components, then the pages. The bulk and power tiers keep matching the speed tiers; tell the owner before touching other pages. Update the feature docs, `docs/visual-changes.md` and `CLAUDE.md`. Check 1920, 1440, 1200, 1024 and 390 wide, light and dark, by keyboard and with real clicks; `npm run lint` and `npm run build`; then before and after screenshots, and what isn't done.

**Traps when building:** `retro.css`'s `:root:root` beats scoped styles and squares corners with `!important`; broad selectors leak (`.calc .verdict`); `CalcSide`, `SolverSet`, `DamageRow`, `StatPlate`, `SolverBands` and `CalcSummary` are shared by the calculator's tabs; the comparison is one route and view, and `SpeedMap`, `SpeedPickDrawer` and `SpeedShare` are used elsewhere too; the tiers' views draw rows with `SpeedOdds`, `SpeedOddsRow` and `SpeedRanges`, and `BalanceTiersView` and `TierLadder` share their styles; tours, sticky bands and the picker's drawer find elements by selector; the calculator's sides line up through a subgrid; `DamageRow`'s open state is its parent's; first-visit tours cover screenshots; sprites are backgrounds, so wait for them.

## Working on it

- **Go back to this note and the references before proposing.** The flat styles came from answering a complaint about contrast by removing the finish.
- **Small first:** agree on a sheet of a few pieces before redrawing a page. The owner minds long waits.
- **A new artifact each round.** Don't overwrite one the owner has seen: a design they liked was lost that way.
- **Quality control, before showing anything** (`qc.cjs`, `chk.cjs`, `shot.cjs`, `o.cjs` in the prototype's folder): text measured against the artwork and the frame at 360, 390, 768 and 1000 px in every typeface; each animation looked at frame by frame; the pieces looked at zoomed in, light and dark; keyboard, touch, reduced motion, leaving half way. Fix what's found and look again.
- **Look at every drawing**, desktop and phone, light and dark, zoomed in to 4×, and at the frames of each animation, before sending it: alignment, baselines, clipped tips, borders, what touches what.
- Reply briefly; say what's proposed and ask one question.
- The page in the third sheet's style is `notes/scratch/s2/h/` (untracked; the artifact's `source.txt` holds it readable): `art.ts` draws every piece through one directive, `v-art`. `s6/pack.sh` builds the app with only this page into one file, cutting the data to what the page shows; `s6/qc.cjs`, `anim.cjs` and `dom.cjs` check it, in a sandbox as strict as the artifact's (no localStorage there: it has a stand-in).
- The latest pieces' source is in `notes/scratch/s5/` (untracked, plain scripts, no library; `run.sh` builds it and runs the checks; it takes its fonts and item pictures from `s3/`); the rounds before are in `s4/` and `notes/scratch/s3/` (untracked; the artifact holds it readable too): `node mk.mjs` builds it, `shot.cjs`, `zoom.cjs` and `anim.cjs` take the pictures to check. It animates with GSAP and its MorphSVG plugin (free licence); whether the app takes them on is for stage 4.
- Page prototypes are in `notes/scratch/s2/` (untracked): a Vite config that swaps `MetaPokemonView.vue` for a prototype on the app's real data. They're lost with the machine they were made on; the artifacts below keep the pages as rendered, with their styles.

## Artifacts (private to the owner)

| Artifact                                                                                 | What                                                                                                               | Verdict                                   |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------------------------------------- |
| [Garchomp page, third sheet's style](https://claude.ai/artifact/PocLtjegVvEbDCJSeQ4cRJ)  | The whole page, working: its three forms, moves, builds, search, dark mode; other links only say they aren't drawn | Dropped                                   |
| [Blue and gold, third sheet](https://claude.ai/artifact/5jF5iYCYS7k9yeNZxNNQcB)          | Rebuilt: form change and outlines back, builds as rows, two artworks for the wide links, four typefaces            | "let's see the page with that style"      |
| [Blue and gold, HOME renders](https://claude.ai/artifact/ERwvahPjKuzRojCqrxXrBT)         | The same pieces redrawn, four artworks, four typefaces                                                             | "A sidegrade" (log, 11)                   |
| [Blue and gold, finished pieces](https://claude.ai/artifact/KB8WgYZfGKTmJSawxsbDpe)      | Cards, bars, buttons, tiles, builds, medallions, usage                                                             | "Better", much to change (log, 10)        |
| [Garchomp page, live 2](https://claude.ai/artifact/DSoS2aLAEDUmiJEvYsN1yu)               | The whole page in blue and yellow                                                                                  | The one preferred; button contrast to fix |
| [Garchomp page, blue and yellow](https://claude.ai/artifact/53BaYNo6aVjahJWVgzg95b)      | The same round beside the one before                                                                               | The same                                  |
| [Three blue and gold styles](https://claude.ai/artifact/7of4kcwucFnLyuACskazLN)          | Badge, Art card, Broadcast                                                                                         | Turned down                               |
| [Garchomp page, color and components](https://claude.ai/artifact/LhNSZaCq6qFDSQaMYuncBr) | The pixel style and its components                                                                                 | Turned down                               |

## Log

In the owner's words where quoted, oldest first; all on 2026-12-22 or just before.

1. **Three approaches.** "A is superior", with the hard cases to solve, teammates and matchups apart, usage by month moved to the top panel, the old spreads panel kept, the Speed panel "really like", the grid "a bit barebones and the filled cells are too much visually", and "I still kind of want to see more blueprint of lolesports.com and the dashboards I mentioned".
2. **Third round.** The golden top "too noisy", original stat bars back, lists expand in place, search above the moves, slower Pokémon not dimmed, "Common spreads".
3. **Champions experiment asked for.** "I really like the interface in pokemon champions itself, especially the look on these buttons. they have states and animations too. […] let's try a deeper redesign […] I'd still like to see a mix of the aforementioned designs, so you can go as far from our current style as you want."
4. **On that experiment.** "looks good", then: the active build cut off, the Speed track and bars in conflict, spreads to rework, not Champions' accent, and the finish described under "The art style wanted".
5. **On the blue and yellow round.** "that's alright, we could settle it but tweak it a bit. I am not sold on the colors, let's change them, and apply the 60/30/10 rule […] the highlighted build still clips the top, and the highlight effect overall is a bit too much, tone it down. the stripes in the top card are misaligned", plus a section with an array of components, common ones with more variants.
6. **On the pixel style.** "nope on the chosen style, we preferred the previous one... we preferred the blue and golden from before too, it was just bad in some buttons like this, bad contrast. but I still expect a different style proposal, but this pixel was terrible. you took forever to make".
7. **On the three flat styles.** "that's your absolute worse... do you remember what I told you about the reference artstyle?"
8. **This note.** "you should create a handoff document that drives this redesign and tracks important decisions and comments such as this, so when context is cleared we don't waste time like we just did".
9. **On the finished pieces.** "that's a start but I expect more finess. the details, the micro animations (don't use the usual transform, use original creative animations, perhaps there is a cool library), transitions, use flaticons instead of lucide. be very careful about the details. I see many things misaligned, borders cuttof off weird, or just off. you need to check your output before being done". Redrawn in the same artifact.
10. **On the redrawn pieces.** "that's better but could do with more finess and polish. also some of the animations and transitions are a bit random and excessive. also don't be afraid of animations that _add_ something, like youtube like icon with the sparkles. the build chips have something missing, I can't tell what. in general the sparkles (when you use them) should not be that visible but there should be many of them but miniscule. in general the triple stripe artwork is randomly placed and does not look good, we'd prefer the one from champions which is a wide stripe with a distinctly different color […] and then two small ones to the sides, same color but with transparency. you could add variants too or come up with differnet approoaches for these backgrounds. We do not want circular shadows underneath pokemons […] we'd rather do regular shadow. We don't want hard shadows on these cards but actual regular shadow […]. I do not like the style of the section headers, the general concept of the stripes is fine, but I prefer this shape (in general strokes)" (a screenshot of a slanted plate, "How it does at the tournaments"). "in previous rounds I liked how you added a second stripe for the second type in dual pokemons […]. i did like the use of the faint type icon behind the pokemon name we definitely want this. unfortunately I think you edited the artifact but I liked a design where behind the pokemon sprite there would be a "light rays" dim effect […] add as variant. the shape behind items it a good concept but looks a bit weird, perhaps its shape should be randomized a bit […]. let's try different fonts too. also I just pushed to main a sprite variant that uses home renders, let's use these sprites for the larger cards […]. overall this redesign has a ai generated stink, you need to thoroughly review your output, finess, be creative, be original, quality control". Redrawn in a new artifact; the build cards now show the Pokémon holding its item, how many teams, and each move's type and power.
11. **On the HOME renders sheet**, with a screenshot of the sheet before it (the wide links with the jagged edge). "this seems like a sidegrade... the forms animation from before was really cool, how the sprite changed forms, and on the toggle cards how the border of the sprite changed and was animated when hovering or active. "Its own shape, large and pale" looks bad. the stripes are just bad in most cases, perhaps fine for the ones you used in power tiers etc but some sprites are really mispositioned. buttons keep having this hard shadow... remove it, it just looks like a thick border on the bottom it does not look good. the build cards look horrible. try a different font I do not like this at all. the stripes on the items/moves/speed circles look bad, we preferred the previous version but the stripes should be properly centered. I kind of liked the shape on the right of the cards from screenshot 1, keep as variant, but work. but overall you need a proper quality control step, looks pretty bad overall and ai generated". Rebuilt in a new artifact; buttons and section titles have no shadow at all now.
12. **On the third sheet**, asked whether the wide links take the burst or the stripes. "let's see the page with that style". The whole page drawn in it, with the burst (our pick; they didn't choose) and Barlow. What the sheet hadn't settled, decided while drawing: a form's tile becomes a small card (Pokémon over a ribbon with its name and rank) on phones and with four forms or more, and teammates are the same card; the wide links replace the buttons under Speed and Common spreads; round links aren't used, as the section bar does their work; the tablet width gets a top panel of its own. The first move is 712px down on desktop (today 655) and 946px on a phone (today 976).
13. **On the Garchomp page**, with the two Champions screenshots. "add a new prompt variant without all the bias from my specific style decisions for components in this session, so we can start anew. we want to use the button elements from thos screenshots and describe specifically why they are so finessed, well designed, rich in detailed and artwork, and that is what we would want to use as inspiration, without hard copying it". Written as [redesign-fresh-start.md](redesign-fresh-start.md). They didn't say whether the page itself is liked.
14. **On the Champions style**, after two versions of the prompt built on it. "Give me a new prompt. The champions style is not working. Let's stick to our dashboardy, retro, compact style. But with zazz. Give me prompt so the agent does its thing". The prompt rewritten: the site's own style kept and taken further, the ideas left to the agent.
15. **On what the retro prompt gave**, in another session. "I prompted that and the result was some of the worse... just so plain, ugly and unoriginal. we need an approach from scratch and the prompt perhaps should search inspiration, suggest inspiration and show suggested style previews before implementing the whole thing and wasting tokens". The prompt rewritten in four steps, each ending with their choice: references, small previews, pieces, page.
16. **On the prompt in steps.** "give me a new prompt but this time I will give references (urls)". Its first step now reads the owner's links instead of searching for inspiration.
17. **A new direction.** "let's make a new prompt. we want a dashboard style, we should take stripe, supabase, claude and solid dashboard designs like that. but we can add a twink of fun and creativity and keep a dash of our retro look. no pixel style, no pixel font. the prompt should reflect professional design, finess in creating the components, style and pages, and two layers of post output review that should make sure everything looks good and cohesive. the prompt should reflect that before getting in deep in the redesign it should show quick mockup proposals, 3 of them". The prompt rewritten to that.
18. **On adding the design guidelines to the prompt** ([design-guidelines.md](../../../reference/design-guidelines.md), copied from another branch): "yes". The prompt now points to them, says the old look doesn't bind, names the clichés and shows the calculator in every mockup.
