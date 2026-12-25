---
name: design-system
description: The site's design system (docs/design-system.md). Use BEFORE any work that touches how sproutvgc looks, reads or behaves on screen - restyling or adding a page, panel, component, control, chart, table, dialog, tooltip or icon; editing a Vue template, scoped styles, src/styles/ or color tokens; layout, spacing, type, hover/focus/selected states, motion, phones, dark mode, contrast or accessibility; UI wording - and before reviewing, auditing, planning, mocking up or suggesting any of it, even for a small tweak. Not for work with nothing on screen (data generation, CI, pure logic).
---

# Design system

1. Read `docs/design-system.md` whole before proposing or editing anything, unless it's already been read in this
   conversation and is still in context. It's long: read it in parts if it's cut short.
2. Follow it. What it marks **Decided** (everything not marked otherwise) isn't changed without asking the owner;
   **Proposed** is shown on one page before relying on it; **Open** is the owner's to decide. Don't bring back what's under
   "What was tried and dropped".
3. Check which look the page has: the redesign goes page by page ("Rollout"). A small fix on a page not redesigned yet keeps
   that page's look; it doesn't restyle it in passing.
4. For a page's redesign, go through "Checklist for a page". Browser checks only when the owner asks for them: say which
   of the checklist's weren't done.
5. When a rule changes, or a page had to bend one, update `docs/design-system.md` in the same change. A page's own specifics
   go in its feature doc (`docs/features/`), not there.

The page's feature doc and `docs/visual-changes.md` are read as `CLAUDE.md` says; where an older entry of the latter
disagrees with the design system, the design system wins.
