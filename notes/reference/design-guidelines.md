# Design guidelines

How to get a design out of Claude that isn't generic, from Anthropic's own guides and one open-source design skill, read
2026-12-22 and again 2026-12-23. For any redesign of the site, whatever its direction: a direction's own brief wins over
this where they differ. Numbers in brackets are the [sources](#sources); **Here** marks what's ours, learned on this
site rather than read.

## The order of work

1. **Interview, then a brief.** Have Claude ask before it draws, write the answers down, and build in a fresh session
   from what's written [3]. The brief says who arrives and in what situation, what they must see or do first, the real
   content and its extremes, what stays untouched, and what would feel wrong even if it looked polished [6].
2. **Several directions, drawn.** Ask for two or three alternatives [4], differing in structure and not only in color
   [6]. Compare them before any app code.
3. **A plan, checked before it's built.** Four to six named colors, the typefaces and their roles, the layout as a
   sentence and a wireframe, and what makes the page its own. Then ask of each part: would any similar page have got
   this? If so, change it [1].
4. **Build it whole.** The direction chosen, not a safer version of it [6].
5. **Critique from screenshots**, fix, and look again [1][3]. The first result is a starting point [4].

**Here:**

- Prove a direction on pages of different kinds: a list, an entry and a tool. One that suits the rankings can have
  nothing to say about the calculator.
- Give every page the same depth. The calculator was at first the old form in new colors, and was sent back.
- Compare directions on the hardest page too, not only the most photogenic.

## A redesign replaces

- Refining keeps the look and improves it; redesigning keeps the content, the features and the constraints, and treats
  the old look as evidence of what not to do. Polishing the look being dropped is the failure between the two [6].
- **Here:** the repo argues for the old look (`CLAUDE.md`, `retro.css`, `docs/visual-changes.md`). A redesign's prompt has
  to say outright that these don't bind it, and what does.
- **Here:** the test is grayscale with the text blurred. If the structure is still today's, it's a recolor.

## Not generic

With no direction, Claude falls back on a few looks, and "avoid a generic AI look" mostly swaps one for another. Name the
patterns to avoid, see which ones the result used instead, and add those to the list [2].

The looks that read as generated [1][6]:

- a cream ground, a high-contrast serif and a terracotta accent
- near-black with one neon accent
- newspaper hairlines, dense columns and small monospace labels
- identical rounded cards with the same soft shadow, gradients as decoration
- flat saturated color with black boxes, hard offset shadows and heavy condensed type

And the smaller tells [1]: small all-caps labels over headings, one word of a headline in another color or italics,
numbers (01, 02, 03) on what isn't a sequence, monospace for small data, an arrow after every link.

They're defaults rather than mistakes: any is fine when the brief asks for it [1]. **Here:** the last look on the first
list is close to `retro.css`, and the first prototype's heavy condensed headings and black strip lean on it too.

What to do instead:

- **Start from the subject.** Its world, materials and vocabulary are where distinctive choices come from [1]. Look
  across that world for several unlike sources before settling, and don't dress a tool up as another tool, such as a
  terminal or a control panel [6].
- **Spend the boldness in one place**, keep the rest quiet, and remove one thing before calling it done [1].
- **Real content throughout**, never placeholders [1].
- **Give references**: screenshots of designs to take after, competitors, wireframes [4].
- **Ask for the polish.** Visual work is kept simple unless more is asked for [2].

## Pages people work in

Most of the site is this kind: rankings, tables, a calculator. The advice differs from a landing page's [6]:

- The risk isn't plainness but strangeness with no purpose. Someone used to such tools should trust it at once, and
  standard controls stay standard.
- Density is welcome when it's needed. Hierarchy decides what's seen first.
- The same thing looks and works the same on every page.
- The accent is for the main action, the current selection and states, not decoration.
- Every control has all its states: hover, focus, active, disabled, loading, error. Empty states say what to do next.
- Prefer something inline to a dialog.

**Here:** "bold frame, calm data" is how the two kinds of advice fit together: the character goes in the navigation, the
page heads and the Pokémon, and the tables stay quiet.

## Type, color, layout

- **Type:** one family or two, and two only if clearly distinct. Chosen for this site, on a set scale [1]. In tools,
  fixed sizes with small steps between them (about 1.125 to 1.2) and no display face in labels, buttons or data [6].
  Lines of text under 80 characters [1].
- **Color:** decide how much before which: neutrals and an accent, one color over much of the page, a few with roles, or
  a page drenched in one. Bold color goes on whole regions rather than scattered accents [6].
- **Structure:** a line, a border, a number or a label is there because it says something about the content [1].
- **Screens:** a layout changes its structure on a phone, not only its sizes [6].

## Motion

- For what the reader did, or to show a state changing; 150 to 250 ms in tools [6].
- Not on arrival at a page people work in [6], nor a fade up on every section or a hover on every card [1].

## Words

Plain, active, sentence case, named as the reader would name it, the same name for a thing all the way through. An error
says what went wrong and how to fix it; an empty screen says what to do [1].

## Before calling it done

- Real screenshots at the sizes people use, light and dark, looked at one by one.
- The longest names, one-type Pokémon, no data, nothing picked.
- Keyboard focus visible, reduced motion respected, text readable on its color [1].
- Could another site use this unchanged [6]? If so, it isn't done.
- Evidence with the claim: the screenshot, the command and its output [3].

## A prompt's skeleton

```text
Redesign [pages]. This replaces the current look and structure; it isn't a polish.
[The files that describe the old look] show what was tried and don't bind you.

Who it's for, and what they come to do: [...]
On each page, first: [page: what leads]
Stays: [content, features, URLs, constraints]
I like: [references, and what about each]
Not this: [named patterns, and every direction already tried]

Interview me if anything above is unclear. Then draw three directions that differ in structure, on [a list page] and
[a tool], desktop and phone, with real data, each with its biggest risk. Stop, and I'll pick.
Then build the pick to the same depth on every page, critique it from screenshots, and fix it before showing me.
```

## Where the sources disagree

- **Landing pages or tools.** [5] asks for layered backgrounds, surprise and a staged page load, and warns off system
  fonts. [6] says the opposite for pages people work in. For this site follow [6], and keep [5] for the home page at most.
- **Condensed display type.** [1] wants type with a personality; [6] lists heavy condensed type among the generated
  looks. Using it takes a reason of its own.

## Sources

1. Anthropic, [the frontend-design skill](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md).
2. Anthropic, [prompt engineering guides](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview):
   each model's own guide, under "Frontend design defaults" and "Ask for more polished visual work". They change with
   the model, so read the current one's.
3. Anthropic, [Claude Code best practices](https://code.claude.com/docs/en/best-practices): the interview, the fresh
   session, giving Claude a check to run.
4. Anthropic, [Get started with Claude Design](https://support.claude.com/en/articles/14604416-get-started-with-claude-design):
   what to put in a prompt, and iterating. [`/design`](https://code.claude.com/docs/en/commands) draws mockups on a canvas
   from Claude Code.
5. Anthropic, [Prompting for frontend aesthetics](https://platform.claude.com/cookbook/coding-prompting-for-frontend-aesthetics),
   October 2025: the oldest.
6. Paul Bakaus, [Impeccable](https://github.com/pbakaus/impeccable), an open-source design skill: a practitioner's view,
   not Anthropic's.
