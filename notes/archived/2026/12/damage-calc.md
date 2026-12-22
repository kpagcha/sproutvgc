# Damage calc: simplify the solver

Written 2026-12-04, rewritten the same day. A plan to push back on before any code.

## Where this came from

- The hit map (branch `hit-map`, not merged) added a third view of numbers the solver already shows twice (the
  opponent's table, the goal strips). Not merged: it explains the math but doesn't answer a player's question.
- A first version of this plan split the solver into two tabs, Spreads (find your spread) and Read the opponent. A
  Spreads tab was built on `damage-calc` and reverted: it was the solver with the goal fixed to Your spread, the
  opponent's choice narrowed to Likely builds / This build and the item / nature / points choice taken away. Same
  engine, same answer, fewer options: a more limited copy, not a simpler tool.
- Kept from it: the damage calc's wording. The opponent is **Likely builds** (the meta's, by usage) or **This build**
  (as set on its panel), never "its sets"; the threats' Team sheet is that choice; "Every set" is **Average build**.

The lesson: the problem isn't how many tabs there are, it's how the solver reads. Simplify it in place.

## What the solver is for

| Job               | The question                                           | Goal now                            |
| ----------------- | ------------------------------------------------------ | ----------------------------------- |
| Read the opponent | "It took 62% from my move: what's its spread or item?" | Opponent's points, Opponent's build |
| Build a spread    | "How many points do I need to survive X / to OHKO Y?"  | Your spread                         |
| Anything else     | Both sides partly unknown                              | Custom                              |

The Damage and Meta tabs work and stay as they are.

## What makes it hard to read now

1. **The question comes second.** The page opens on the two Pokémon and the hits; what to work out (the goal) sits
   between the hits and the answer. You enter hits before you've said whether they're things you saw or things you
   want.
2. **What's unknown is decided in two places.** The goal bar, and a Known / Work out switch on every part of both
   panels. They can disagree (Custom, Tidy up), which needs its own confirmation dialog to explain.
3. **The opponent's choice is three switches** (item, nature, points) when the common case is one question: do you
   know its build or not?
4. **The answer doesn't lead with an answer.** Your spread opens on notes, a headline, strips per item, then cells;
   Opponent's build opens on a table of tiles. Both are rich, but the one build to use isn't the first thing you see.

## The proposal

Same engine (`damageReverse.ts`, `damageGoal.ts`, `damage.ts`), same tab, same URL. The page reads top to bottom as
question → input → answer.

### 1. The question first

Right under the two Pokémon, before the hits:

**What do you want to know?** [Opponent's build] [Your spread]

- **Opponent's build**: what fits what you saw. The hits are **seen** (exact numbers).
- **Your spread**: what your Pokémon needs. The hits are **outcomes you want** (at least / at most, KO, survived).

Opponent's points and Custom aren't goals of their own any more; they're what the detail row below gives.

### 2. What's unknown, in one place

Under the question, one line per side, only what the goal makes sense of:

- Opponent's build: **Opponent: [Likely builds] [This build]**, the default Likely builds. With Likely builds, a
  short "Unknown: ☑ Item ☑ Nature ☑ Stat points" row under it for whoever wants to narrow it (the team sheet case:
  item and nature known, points unknown). This build means nothing of it is worked out: only useful with Your spread,
  so it isn't offered here.
- Your spread: **Find: ☐ Item ☑ Nature ☑ Stat points** for yours, and **Opponent: [Likely builds] [This build]**.

The panels keep their dashed "worked out" placeholders, but lose their Known / Work out switches: the row above is
the one place to change it. Setting a part on a panel still unticks it there (as now), so nothing is lost.

Custom (both sides partly unknown) is what you get by ticking boxes on both lines under Your spread: no goal of its
own, no Tidy up dialog.

### 3. The answer leads with the answer

- **Opponent's build:** "Most likely: 32 HP / 20⏶⏶ Def, Sitrus Berry · 41%" with **Use**. Under it, the table as now
  (spreads down, items across), and the note on how much one hit narrows it.
- **Your spread:** "Cheapest that always works: 20 HP / 12⏶⏶ Def, Modest" with **Use** (or the best chance if never
  sure). Under it, the 50% / 90% / sure builds per item, then the strips, folded on phones.
- With both sides worked out: yours first, then the opponent's, each led the same way.

### 4. Smaller cuts

- Partners stay, but folded behind one "Add partners" button until used.
- The steps bar (Hits → goal → What fits) follows the new order: Question → Hits / Outcomes → Answer.
- The tour is rewritten on the new order, its two examples kept.

## Open questions

- Is the Unknown row under Opponent's build worth showing by default, or folded behind "Narrow it down"?
- Your spread with nature and points both unknown: lead with the cheapest build at any nature, or the cheapest at the
  most common nature?
- Does "Opponent's points" (team sheet) need to stay a one-tap preset, given the Unknown row covers it?
- Old links: `?work=` and `?awork=` keep working; the goal is read from them as now (`goalOf`), Custom landing on Your
  spread with its boxes ticked.

## Order of work

1. The question first, and the steps bar on the new order.
2. What's unknown in one place: the rows, the panels' switches gone, Custom folded into the rows, Tidy up gone.
3. The answers leading with one build and Use.
4. Partners folded, the tour.

## Later

- **Chained hits:** a hit's "from" as "after the hit above", so two different moves in a row can be entered (a 2HKO
  with High Horsepower then Wood Hammer). Written up in `notes/archived/2026/12/chained-hits.md`.
