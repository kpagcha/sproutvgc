---
name: design-system
description: The site's design system and its redesign (docs/design/). Use BEFORE any work that touches how sproutvgc looks, reads or behaves on screen - restyling or adding a page, panel, component, control, chart, table, dialog, tooltip or icon; editing a Vue template, scoped styles, src/styles/ or color tokens; layout, spacing, type, hover/focus/selected states, motion, phones, dark mode, contrast or accessibility; UI wording - and before reviewing, auditing, planning, mocking up or suggesting any of it, even for a small tweak. Not for work with nothing on screen (data generation, CI, pure logic).
---

# Design system

1. Before proposing or editing anything, read `docs/design/system.md` and `docs/design/foundations.md` whole, and
   `docs/design/components.md` when building or changing a part of a page, unless already read in this conversation and
   still in context. Read a file in parts if it's cut short.
2. Follow it. What it marks **Decided** (everything not marked otherwise) isn't changed without asking the owner;
   **Proposed** is shown on one page before relying on it; **Open** is the owner's to decide. Don't bring back what's under
   "What was tried and dropped".
3. Check which look the page has: the redesign goes page by page (its row in `docs/design/tracker.md`). A small fix on a
   page not redesigned yet keeps that page's look; it doesn't restyle it in passing.
4. For a page's redesign, follow `docs/design/doing-a-page.md`, its checklist and "Working in few tokens" included, and keep the
   page's row in the tracker true. It goes in up to three phases: the system applied, the page
   judged by its looks and improved, something inventive. Ask the owner before phase 2 and again before phase 3; they may be happy
   with the one before. Browser checks only when the owner asks for them: say which of the checklist's weren't done.
5. When a rule changes, or a page had to bend one, update the file of `docs/design/` it's in, in the same change. A
   page's own specifics go in its feature doc (`docs/features/`) or its note (`docs/design/pages/`), not there.

The page's feature doc and `docs/design/visual-changes.md` (its index, then the entries that apply) are read as `CLAUDE.md` says; where an older entry of the latter
disagrees with the design system, the design system wins.
