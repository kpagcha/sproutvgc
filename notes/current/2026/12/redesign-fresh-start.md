# Redesign, fresh start: the prompt

A prompt to start the redesign over in a new session: put your links in it and paste everything under the line. It goes in steps that each end with the owner choosing, so a wrong idea costs a small preview rather than a whole page. Dropped before it: a prompt inspired by Pokémon Champions' menus, and one that took the site's retro style further ("so plain, ugly and unoriginal").

---

Find a new look for sproutvgc, a competitive Pokémon site: usage rankings, builds, tournaments, damage and speed tools. Start from scratch. We go in four steps, and **you stop at the end of each one until I choose**. Don't draw a whole page before step 4.

**What it has to be:** a compact dashboard people read quickly and come back to daily, with a look so distinctive they'd recognize it from a crop with no logo. Original, rich, crafted. How it gets there is open: color, type, shape, illustration, texture, motion.

**My references** (what I like about each, where I say so):

- URL: what I like
- URL: what I like
- URL: what I like

**What has already failed, so don't bring it back:** Pokémon Champions' slanted glossy buttons, flat badge or broadcast styles, a pixel art theme, and today's style (square corners, black outlines, hard shadows) with decoration added. The results were called plain, ugly, unoriginal and "AI generated". The usual safe answers fail for the same reason: rounded cards on grey, gradients and glows, a neutral page with one accent color.

Don't open `redesign.md`, its artifacts or `notes/scratch/`.

## Step 1: Read my references

- Look at `/meta/pokemon/garchomp` once, to know what the page holds.
- Open every link in a browser and take screenshots: the whole page, then close-ups of its best parts, hover and motion included. Judge by what you see, not by the page's code or what you remember of the site. If the network blocks one, tell me all the hosts to allow in one message, and don't guess what it looks like.
- Show me, in a private artifact, the close-ups that matter. For each reference: what makes it great, as exactly as you can (type, color, spacing, shape, how data is drawn, detail, motion), what we'd take, and what it would become on our page. Where I said what I like, start from that.
- Say what the references have in common, and where they pull apart.
- Only add a reference of your own if something is missing, two at most, marked as yours.
- **Stop.** I tell you what you read right and wrong.

## Step 2: Previews

- From what we agreed, make **four style previews** on one sheet. Each takes a different idea from the references, or mixes them differently, not the same layout in other colors. Take what makes them great, never copy one.
- Each preview is the same small crop, about 600 × 400 px, so I can compare: Garchomp with its name, rank and usage, three stats, three moves with their share, and one button. Use real numbers. Static, light only, no hover, no phone, no app code.
- Small doesn't mean rough: this is where the idea has to show. Give each its own type, color, way of drawing data and one detail nobody would expect.
- Before showing me, look at each beside its reference. If the thing that made the reference great is gone, or it could belong to any other site, throw it away and make another.
- Under each: its idea in a line, and its weak point.
- **Stop.** I pick one, mix two, or turn them all down.

## Step 3: The pieces

- Take the chosen one further on one sheet: the Pokémon's main card, a data table, a chart, a build, a link to another page, a button, tabs and a section title. Add dark, phone width, and the hover and selected states.
- **Stop.** I correct the pieces.

## Step 4: The page

- Draw all of `/meta/pokemon/garchomp` with real data, as a working page in a private artifact. Keep its content, features and URLs (`docs/features/meta-pokemon.md`). Try `charizardmegay`, `rotomwash` (six forms) and `regieleki` (no usage data) too.
- The app's code changes only after I approve this.

## Always

- **Limits:** from step 3 on, content at most 960px wide, phones from 360px, text contrast of 4.5:1 or more, touch targets around 44px, keyboard and reduced motion. No slogans or filler text. No drawn or traced icons: use Lucide or Flaticon's UIcons. HOME renders are in `public/sprites/home/`, pixel sprites in `public/sprites/pokemon/`.
- **Look before you show:** zoom in on what you made and fix what's misaligned, clipped, overlapping or hard to read.
- **Spend little until I choose:** no subagents, no tooling beyond what the step needs. Tell me early if something is stuck.
- **Be honest:** say which one you'd pick and why, and what isn't good yet.
- A new artifact for each step or round. Brief messages, one question at the end.
- Keep a short note in `notes/current/2026/12/` with my comments in my own words, what I picked and what I turned down.
