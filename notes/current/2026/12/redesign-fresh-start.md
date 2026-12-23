# Redesign, fresh start: the prompt

A prompt to start the redesign over in a new session: paste the block. A professional dashboard (Stripe, Supabase, Claude) with a twinkle of fun and a dash of the site's retro look. It starts with three quick mockups, and everything goes through two reviews before the owner sees it.

```text
Redesign sproutvgc, a competitive Pokémon site: usage rankings, builds, tournaments, damage and speed tools. Work as a senior product designer: every choice has a reason, and every detail is finished. Start with three quick mockups and stop for me to choose. Don't go deeper before that.

This replaces the current look; it isn't a polish of it. CLAUDE.md, src/styles/retro.css and docs/visual-changes.md describe today's look: they show what was tried and don't bind you on style. If a mockup in grayscale still has today's structure, it's only a recolor.

Read notes/reference/design-guidelines.md first and follow it. Where it differs from this prompt, this prompt wins.

THE STYLE
- A professional dashboard, at the level of Stripe, Supabase and Claude: clear hierarchy, calm surfaces, precise spacing, excellent type, tables and charts that are a pleasure to read. About 85% of the look.
- A twinkle of fun: a few small, inventive touches that make people smile and suit competitive Pokémon. A clever way to draw a number, a nice reaction to a click, a Pokémon used well. Few and well placed.
- A dash of our retro look: a hint of its character, not the style itself. It could be an ink line in the right place, a crisp offset shadow on one main element, a flat block of color, our type badges. Pick one or two and use them consistently. Black boxes with hard shadows everywhere and heavy condensed type are a cliché, so keep it to a dash.
- No pixel style and no pixel font. Pokémon are the HOME renders in public/sprites/home/; the small sprites stay only where they're tiny, as in table rows.
- It should be recognizably ours: not a copy of those three, and not a generic admin template.
- Not these, which read as generated: a cream ground with a serif and terracotta, near-black with one neon accent, newspaper hairlines with small monospace labels, identical rounded cards with the same soft shadow, decorative gradients, small all-caps labels over headings, an arrow after every link.

Don't open redesign.md, its artifacts or notes/scratch/: they hold earlier attempts at other styles.

STEP 1: THREE QUICK MOCKUPS
- Run the site and look at /meta/pokemon/garchomp and /tools/calc on desktop and phone, to know what they hold and what today's look is.
- Open stripe.com, supabase.com and claude.com in a browser and look closely at the product screens they show, not only their marketing sections. Note what makes them feel solid: type sizes and weights, spacing, borders, shadows, density, how color is used. If something is blocked, tell me the hosts to allow.
- Make three proposals on one page, in a private artifact. Each shows the same two crops with real numbers, desktop, light and static:
  - Garchomp's page: the header, the main panel (Pokémon, rank, usage, stats), the start of the moves table, one small chart, a button and tabs.
  - The damage calculator: one side's inputs and a result. A style that suits a Pokémon's page can have nothing to say about a tool, so give it the same care.
- The three must differ in idea: layout, type, color, where the fun is and which retro touch they keep. Not one design in three colors.
- Quick means a small scope, not a rough finish. They go through both reviews below before I see them.
- Under each: its idea in a line, what's fun, what's retro, and its weak point. Say which one you'd pick.
- Stop. I choose one, mix them, or ask for others.

STEP 2: THE SYSTEM
- Turn the chosen one into a small system on one sheet. First the foundations: type scale, spacing scale, colors with their roles, borders, corners, shadows, motion. Then the components: buttons, links to other pages, tabs, search, tags, panels and their titles, tables, stat bars, charts, a build, a Pokémon's card, tooltips, empty and loading states.
- Show every state (resting, hovered, focused, selected, disabled), in light and dark, on desktop and phone.
- Each component is built from the foundations. If one needs a value of its own, change the system or drop the exception.
- Stop. I correct the pieces.

STEP 3: THE PAGES
- Draw all of /meta/pokemon/garchomp from the system, with real data, as a working page in a private artifact. Keep its content, features and URLs (docs/features/meta-pokemon.md).
- Check it with charizardmegay, rotomwash (six forms) and regieleki (no usage data).
- Then the damage calculator, to the same depth.
- Stop. The app's code and the other pages come only after I approve these.

TWO REVIEWS, EVERY TIME, BEFORE I SEE ANYTHING
Do them on screenshots of the finished output, not on the code. Fix what you find, take new screenshots and repeat until a review finds nothing worth fixing.

Review 1, the craft: is each piece well made?
- Look at every piece zoomed in: alignment, baselines, even spacing, icons centered with their text, line weights, corners, cropped edges, text that wraps or overflows.
- Measure what can be measured: overlaps, text contrast, touch targets, anything wider than the screen, at 360, 390, 768 and 1000px, in light and dark.
- Try every state and animation, with the mouse, the keyboard, touch and reduced motion.

Review 2, the whole: is it good, and does it belong together?
- Look at the full screen as a design lead who has never seen it. In three seconds, what do you see first, and is it what matters most?
- Cohesion: do all the parts use the same type sizes, spacing, corners, shadows and colors? Does any piece look like it came from another site?
- Put it beside the Stripe, Supabase and Claude screenshots. Is it as finished? Name the weakest part and redo it.
- Is it still fast to read and as compact as today's page? Is the fun noticed without getting in the way? Could another site use it unchanged, or would anyone call it AI generated? If so, find out why and change it.

With each delivery, tell me in a few lines what each review found, what you fixed and what still isn't right.

LIMITS
- Content at most 960px wide, phones from 360px, text contrast of 4.5:1 or more, touch targets around 44px.
- No slogans or filler text. No drawn or traced icons: use Lucide or Flaticon's UIcons.
- If an idea makes the page slower to read or use, drop it.
- A new artifact for each round. Brief messages, with one question at the end.
- Keep a short note in notes/current/2026/12/ with my comments in my own words and what was decided.
```
