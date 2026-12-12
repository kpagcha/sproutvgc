# Tools: type matchups and type chart

Part of the site's feature spec, split out of CLAUDE.md (one long description, kept as written). Read it before changing these pages, and update it when they change.

the type matchups and the type chart, one page with a tab each (`TypeToolsView`, folder tabs as the damage calculator's, one section of Tools, the chart a tab the search finds by name, `Section.tabs`), each its own URL, title and search page: the matchups (`/tools/types/matchups`: a Pokémon's types defending and a moveset attacking, side by side on wide screens, with `/tools/types/matchups/def` and `/atk` for one side, no tabs) and the chart (`/tools/types/chart`), child routes of `/tools/types`, so the page doesn't slide between them; the old `/tools/matchups` and `/tools/type-chart` redirect there; and
