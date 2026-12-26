# Damage solver: clear steps from the start

The owner's idea, built 2026-12-25 as a numbered bar stuck to the top (`StepBar`): picking the Pokémon is step 1, the goal is
done by default, a line says what to do now. What it does: `docs/features/tools-calc.md`.

**The problem.** Someone opening `/tools/calc/solver` for the first time can't tell what the page is for, nor what to do
first. The steps (1 the goal, 2 the hits, 3 what fits) are a bar on a panel under the two sides, so picking the Pokémon,
which comes before them all, isn't one of them, and on a first visit the bar can be off the screen.

**What it should do.**

- Say what the page is for from the first view.
- Show steps 1, 2, 3 from the very beginning, and which one is next.
- Make them easy to follow, one leading to the next, as a wizard does.

**To keep in mind.**

- Steps down a line with only the one being set open were built on the speed solver and dropped ("Steps on a rail",
  `docs/design/visual-changes.md`). A page's main input isn't folded behind a step (`docs/design/system.md`).
- The tour explains the page, but only to who takes it.
- Text stays short: a line at most for what the page is for.
- The speed solver has the same bar: what works here could go there.

**To work out.** Whether picking the two Pokémon becomes step 1; whether the bar goes over the sides, or sticks; whether the
steps lead on by themselves or with a button.
