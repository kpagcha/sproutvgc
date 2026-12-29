# Keeping the site up to date

The one page to read after time away. The details behind each step are in
[regulation-change.md](regulation-change.md); you only need it when a step below sends you there.

## What runs on its own

Nothing to do for these: each opens a pull request, merges it and deploys the site by itself.

- **Usage stats**: Smogon's new month, checked on the 2nd and 9th of each month.
- **Tournaments**: every Tuesday, and as soon as an event's team lists are all out.
- **Live tournaments**: read again on every deploy.

If one of those pull requests stays **open**, it changed more than data: open it on GitHub, look at the diff, and merge
it if it looks right.

## When you have to act

GitHub emails you an **issue labeled `upstream-change`** (a check runs every Monday). It means Pokémon Showdown changed
the game's data: either a **new regulation** or a **change to the current one** (a move's accuracy, a new Pokémon...).
The issue says which.

## The steps

Once per computer: install [Node](https://nodejs.org/) 24 and run `npm install`.

1. **Get the latest code.**

   ```sh
   git checkout main
   git pull
   ```

2. **Only for a new regulation**, edit three files (the official announcement has what they need):
   - `.env`: `VITE_REGULATION=M-E` (the new one), and the dates in the comment above it.
   - `scripts/teamRules.ts`: how many Megas a team can have, `'M-E': 2`.
   - `src/data/regulationDates.ts`: the day it started, `'M-E': '2027-03-03'`.

   Optionally, `src/data/regulationNews.ts`, `FEATURED`: the five new Pokémon the home page shows off first.

3. **Pull in the new data.** Takes a few minutes.

   ```sh
   npm run gen-data -- --update
   ```

   If it **stops with an error**, the error says which file to edit and what to add. Do it, then run it again.

   One of them is about the damage calculator: `What changes damage in the regulation, worked out neither by the damage
calc …`. Smogon's damage calc (built from its GitHub repo, pinned in `scripts/sources.json`) doesn't handle those
   moves, items or abilities yet, so its numbers would ignore them. First try a newer calc: `npm run gen-data --
--update-calc`. If it still stops, work the effect out in `src/lib/damage.ts` (moves' power: `patchOf`) and list it in
   `src/lib/battleRules.ts`, or, if it changes no damage the calculator shows, list it there as checked.

   Another, `The calc's … check its data`, comes from a newer calc whose files changed shape: `trimData`, in
   `scripts/damageCalc.ts`, takes the generations the site doesn't use out of them.

   `--update` also repins the calc, which changes `vendor/`, `package.json` and `package-lock.json`: commit them too.

4. **Do what it printed.** Read the output, top to bottom, and handle each warning:

   | It says                                                                         | Do                                                                                                                                                                                                                                |
   | ------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | `Not described yet; write them in src/i18n/en/moves.ts` (or abilities, items)   | Add an entry for each, in alphabetical order: copy Showdown's text from `src/data/generated/moves.json`, writing "Pokémon" with its accent, and set `source` to the hash it printed. Look at the entries around it for the style. |
   | `Showdown's text changed for these moves; revise their descriptions`            | Compare the entry with Showdown's new text in `src/data/generated/moves.json`, fix it, and set `source` to the new hash it printed.                                                                                               |
   | `Showdown's text changed since Regulation …; say how in src/i18n/en/changes.ts` | Add one line per entry, under the new regulation, saying what changed in plain words: `'move:rockslide': 'Its chance to flinch is 20%, down from 30%.'`. It shows on the changelog.                                               |
   | `What changes Speed in the regulation, missing from src/lib/speed.ts`           | See section 2 of [regulation-change.md](regulation-change.md).                                                                                                                                                                    |
   | `What changes … in the regulation, missing from src/lib/battleRules.ts`         | See section 2b of [regulation-change.md](regulation-change.md).                                                                                                                                                                   |
   | `No gen5 sprite yet` / `Smogon's dex's xy one instead` / `"noability"`          | Nothing.                                                                                                                                                                                                                          |
   | `No HOME render known for these legal Pokémon`                                  | Find each one's file in <https://github.com/PokeAPI/sprites/tree/master/sprites/pokemon/other/home> and add it to `BY_HAND` in `scripts/homeRenders.ts`: its number there, or `null` if it has none.                              |
   | `No HOME render for these legal Pokémon`                                        | Nothing: their pages show the pixel sprite.                                                                                                                                                                                       |
   | `No Champions menu icon for these legal Pokémon`                                | Nothing: their pixel icon stands in.                                                                                                                                                                                              |

   Run `npm run gen-data` (without `--update`) again until only the "Nothing" lines are left.

5. **See what changed.**

   ```sh
   npm run dev
   ```

   Open <http://localhost:5173/changelog>: the new regulation's entry lists everything added, removed and changed. Then
   glance at the home page, a new Pokémon's page, the speed tiers and the damage calculator.

6. **Check it builds.** It must end without errors.

   ```sh
   npm run build
   ```

7. **Publish.**

   ```sh
   git add -A
   git commit -m "Regulation M-E"
   git push
   ```

   The site deploys on its own in a few minutes (GitHub, the **Actions** tab, shows it running). Then close the issue.

## The accounts database

Sign-in, synced data and shared team links live in a Supabase project (the plan: `notes/archived/2026/12/accounts.md`).
Two workflows look after it, and GitHub emails you when either fails:

- **Keep the accounts database awake** (daily): a failure may mean the project is paused. Supabase's dashboard,
  the project, **Restore project**.
- **Back up the accounts database** (daily): an encrypted dump, kept 30 days (Sunday's 90) under the run, in
  **Actions**. A failure saying the database is over 300 MB means it's nearing the free tier's 500 MB: look at
  **Database → Tables** for what grew.

### Running it locally

Start **Docker Desktop** first: `just dev` runs a copy of the accounts database on this computer (Docker) before the
dev server, signing in with Discord and Google as the site does, or as a test user of any name from the "Dev only" box under them.
Their secrets are in `supabase/.env.local`, never committed; on a new computer, copy them in from the Discord and Google
consoles. It keeps running until
`just supabase stop` or a restart. Its data is throwaway: `just supabase db reset` starts it over. Studio, to look at
it: `http://127.0.0.1:54323`. `just dev-hosted` uses the real project instead (real users' data), at `http://localhost:5174`: its teams
and favorites are kept apart from the local copy's. The
rest: `just --list`.

### Changing the database

A change to the database is a new file in `supabase/migrations/` (`0006_<what>.sql`, numbered after the last). A new
table needs its `grant`s to `authenticated` in it: the real project gives none by default (nor does the local copy). The
local copy runs it with `just supabase migration up` (or `just supabase db reset`, its data gone); the real project
with `just migrate`, which lists what it hasn't had and asks first. `just migrations` shows which have run there.

Both need this computer signed in to Supabase and linked to the real project, once: `just supabase login` (in the
browser), then `just supabase link --project-ref <ref>` (the ref is in the
dashboard's address, `supabase.com/dashboard/project/<ref>`; it asks for the database password, from **Project
Settings → Database**). The link is kept in `supabase/.temp/`, never committed. Migrations run by hand in the SQL
editor aren't listed as run: tell the CLI they were with `just supabase migration repair --remote --status applied <number>` (`--remote`: without it the CLI works on the local copy)
(0001 and 0002 were, on 2026-12-21).

### Restoring a backup

You need `age` 1.3 or later (the key is post-quantum; `winget install FiloSottile.age`) and `psql`, and the
private key (`sproutvgc-backup.key`) from where you keep it.

1. Download the dump: GitHub, **Actions**, a run of "Back up the accounts database", its artifact
   (`accounts-<date>`). Or `gh run download <run id>`. Unzip it to get `accounts-<date>.sql.gz.age`.
2. Decrypt it: `age -d -i sproutvgc-backup.key accounts-<date>.sql.gz.age | gunzip > accounts.sql`.
3. **Into a new project** (the old one lost): create it, link this computer to it and run the migrations
   (`just supabase link --project-ref <its ref>`, then `just migrate`; see Changing the database), then
   `psql "<its session pooler connection string>" -f accounts.sql`. Then point everything at it: `.env`'s URL and key,
   the Discord and Google sign-in redirect URLs, the providers and URL configuration in its dashboard, and the
   `SUPABASE_DB_URL` secret. Everyone signs in again.
4. **Into the same project** (a bad change): empty the tables to bring back first (`truncate public.teams;` and so
   on, in the SQL editor), and restore only their part of `accounts.sql`, its `COPY public.…` blocks.
5. **Either way**, delete again the accounts deleted since the dump. In the SQL editor:
   `delete from auth.users where id in (select id from public.deleted_accounts);`. Into a new project, that list is only
   as recent as the dump: if the old project can still be read, copy its `deleted_accounts` over first.

Try it once against a scratch project before relying on it.

## If something's off

- The site didn't update: GitHub, **Actions**, the latest run of "Deploy". Its log says what failed.
- Anything this page doesn't cover: [regulation-change.md](regulation-change.md) has every detail, by part of the site.
