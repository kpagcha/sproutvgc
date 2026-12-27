# Shortcuts for the npm scripts; run `just` to list them.

set windows-shell := ["powershell.exe", "-NoLogo", "-Command"]

# List the recipes
default:
    @just --list

# Dev server with hot reload (also on a phone on the Wi-Fi), on Supabase run locally in Docker, started first
dev: supabase-up
    npm run dev

# Dev server on the real Supabase project (its data is the site's: real users'), at http://localhost:5174: a port of its
# own, so its localStorage (teams, favorites, the session) is kept apart from the local stack's
dev-hosted $VITE_SUPABASE_LOCAL="false":
    npm run dev -- --port 5174 --strictPort

# Dev server with Vue's per-component timings in the Performance panel (which components re-render; durations inflated)
dev-profile $VITE_PROFILE="true": supabase-up
    npm run dev

# Dev server on the meta mocked up (src/dev/mockMeta.ts): gap, first or tagged, a new regulation's first weeks and months
# (M-D), or aggregates (`just dev-mock aggregates M-C`), each regulation's and family's months added up
dev-mock $VITE_MOCK_REGULATION="gap" $VITE_REGULATION="M-D": supabase-up
    npm run dev

# The local Supabase stack's CLI: stop, status, db reset (the migrations again, data gone); Studio: http://127.0.0.1:54323
supabase *args:
    npx --yes supabase@3.7.0 {{args}}

# The real project's migrations: which of supabase/migrations/ have run there (linked once: `just supabase link --project-ref <ref>`)
migrations:
    npx --yes supabase@3.7.0 migration list --remote

# Run on the real project the migrations it hasn't had yet (it lists them and asks first)
migrate:
    npx --yes supabase@3.7.0 db push --remote

# Start the local Supabase stack, if it isn't running (a couple of seconds when it is)
[private]
supabase-up:
    npx --yes supabase@3.7.0 start

# Check the curated text's markers, type-check and build the production site into dist/
build:
    npm run build

# Build, then serve the production site at http://localhost:4173/sproutvgc/ (profile performance here)
preview: build
    npm run preview

# Regenerate src/data/generated/ from Pokémon Showdown and PokéAPI at the pinned commits (`just gen-data --update` repins to the latest; `--update-online --online-since=YYYY-MM-DD` reads the online tournaments from a date)
gen-data *args:
    npm run gen-data -- {{args}}

# Regenerate the Flaticon UIcons the app draws (src/components/flaticons.generated.ts) from the names in scripts/flaticons.ts
flaticons *args:
    npm run flaticons -- {{args}}

# Read the official tournaments under way from Limitless VGC into src/data/generated/live/ (not committed; the deploy does it on its own)
live-tournaments:
    npm run live-tournaments

# Check the markers in the curated text ({type:flying}, {move:taunt}...) in every language: quicker than a build
check-text:
    npm run check-text

# What Showdown changed since the pinned commit (a new regulation, the Champions mod), into upstream-report.md
upstream-check:
    npm run upstream-check

# Rebuild Showdown's battle simulator for the browser, at the pinned commit
battle-sim:
    npm run battle-sim

# Check what the battle simulator's page says against Showdown's simulator, in battles played out: about a minute (`just sim-check turn cases` for those alone, `--seed=7` other battles, `--times=5` more of them)
sim-check *args:
    npm run sim-check -- {{args}}

# Time the search's matching over every language's names, at 1×, 10× and 50× the dex (`just bench-search 1 100` for others)
bench-search *args:
    npm run bench-search -- {{args}}
