# Accounts: synced favorites, quiz progress and teams, teams shared by link

Written 2026-12-21. The why behind Supabase, the alternatives and premium later: `notes/ideas/2026/11/backend.md`.
This is the first slice of it, concretely.

## Handoff (2026-12-22, end of day)

**Accounts are on** (`VITE_ACCOUNTS=true` in `.env`, 2026-12-22; live once pushed). **Next:** the checks on the live site
(step 8, under Steps), and those from before it not done yet.

**Done:** step 1, setup (the Supabase project in `eu-west-1`, Discord and Google sign-in, redirect URLs, the
migrations, `.env`, the keep-alive and backup workflows, both run green); step 2, sign-in (the client, `useAccount`, the
sign-in page `/sign-in` with the providers' logos, the header's account menu, Settings' Account section, the drawer's
links), on the dev server only (`VITE_ACCOUNTS` in `.env.development`); and the dev setup below. Step 7, deleting the
account, was added to Steps. See Steps for the detail.

**Step 3, teams sync: done 2026-12-22** (see Steps for what and how). Tried by the owner on the local stack: a team
made, deleted and imported comes and goes in Studio's `teams`; the cap's line, with `VITE_TEAMS_CAP=1`.

**Step 4, share links: done 2026-12-22**, tried by the owner (see Steps, and Sharing a team for the decisions).

**Found on going live (2026-12-22):** nothing synced on the real project (403 on `teams`): signed-in users had no
permission on any table there, as the hosted project doesn't grant it by default and the local stack did.
`0005_grants.sql` says the grants outright, and `supabase/config.jsonc` has the local stack give none either. Since then the owner's desktop and phone,
signed in with Google, sync: 1 team and 5 became the same 6 on both.

**Migrations on the real project:** 0001 to 0005 all run (2026-12-22), through the Supabase CLI (`just migrations`,
`just migrate`, `docs/maintenance.md`, "Changing the database"). Step 5 needs none.

**Step 5, favorites sync: done 2026-12-22** (see Steps). Tried by the owner on the local stack: a favorite starred in one
window shows in another signed in as the same user. The rest (stars at the same time, unstarring, clearing, two tabs)
run in a throwaway script against the local stack. Not seen: the line in the home page's favorites when syncing fails.

**Step 6, quiz progress sync: written 2026-12-22**, not tried in the browser yet (see Steps). Run in a throwaway script
against the local stack, two devices. To try there, two windows on one user: answers in one show in the other's Progress
on focus (30 s after the first answer, or on leaving the tab); a quiz open in both; Reset progress in one; the speed
quiz's level; the line in the Progress panel when offline.

**Step 7, deleting the account: written 2026-12-22**, not tried in the browser yet (see Steps). Run in a throwaway script
against the local stack, on six devices. To try there, two windows on one user: Delete account in Settings in one, then
the other clicked into: both signed out and empty.

Sync's base (`sproutvgc.sync.v1`) is kept per user (see Sync), which also keeps the two backends' apart: each has its
own `auth.users`, so its own IDs; and `just dev-hosted` runs on port 5174, its localStorage apart.

**Env overrides on the dev server** (found 2026-12-21): Vite ranks `.env.development` over `.env.local`, so a variable
set in `.env.development`, even empty, can't be changed from `.env.local`: use `.env.development.local`.
`VITE_TEAMS_CAP` is left unset in `.env.development` for that reason, so `.env.local` works for it.

**The dev setup** (decided and built 2026-12-21; for the owner, the short version is in `docs/maintenance.md`,
"Running it locally"; the detail in `docs/architecture.md`, Accounts):

- `just dev` starts Supabase run locally first (Docker, Docker Desktop running; the CLI pinned in the justfile, run
  with `npx`; `supabase/config.jsonc`, project `sproutvgc`: only the database, its API, Auth and Studio at
  `http://127.0.0.1:54323`; the migrations applied as it starts), then the dev server on it (`VITE_SUPABASE_LOCAL` in
  `.env.development`). Ctrl+C stops the dev server alone; the containers keep running (`unless-stopped`) until
  `just supabase stop`. `just supabase db reset` starts the data over. `just dev-hosted` runs on the real project, at
  port 5174 (decided 2026-12-21): localStorage is per origin, so the teams made while testing on the local stack
  never reach the real project's first sync.
- Signing in on it: Discord and Google as in production, through the same apps (the local callback
  `http://localhost:54321/auth/v1/callback` added to both; their secrets in the gitignored `supabase/.env.local`, read
  as the stack starts), and under them a "Dev only" box of test users (`src/dev/DevSignIn.vue`, `src/dev/testUsers.ts`,
  `signInLocal`): any name, as from Discord or Google, its metadata in that provider's shape, a Pokémon's sprite as
  its picture, a random one with New user, the users made before as chips. Never in the production build; the real
  project has email off anyway.
- Rejected: a mocked account (no sync), a second hosted project, a fake Discord for the local stack to sign in
  through (closest to production, too much work for now). Supabase has no mock library of its own.

**Still to try in the browser:**

- Discord on the local stack works (the owner, 2026-12-21). Google there, and the test users, not tried yet.
- The real project (`just dev-hosted`, port 5174, which tries the `localhost:*` redirect wildcard): Discord and
  Google, landing back on the page started from, signing out, a reload staying signed in, the users in Supabase's
  Authentication → Users, a Discord account with no email ("Allow users without an email").

## Scope

- **Sign in** with Discord or Google. Not GitHub (few VGC players would use it). Email magic links once we have a
  domain: Supabase's built-in sender is rate-limited to a few emails an hour, for testing. Real email needs a sending
  service (Resend's free tier: 3,000 a month), sent from our own domain to be delivered reliably. Someone signing in
  with Discord and Google under one verified email gets one account (Supabase links them).
- **Synced across devices**, signed in:
  - favorites (`sproutvgc.favorites.v1`, `useFavorites`): entries, meta entries, setups, tournaments, players;
  - quiz progress: the type quiz's deck (`sproutvgc.quiz.v1`, `srs.ts`), the speed quiz's progress and deck
    (`sproutvgc.speedQuiz.v1`, `sproutvgc.speedQuiz.deck.v1`, `speedQuiz.ts`);
  - teams (`sproutvgc.teams.v1`, `useTeams`), each team on its own; the open team stays per device.
- **A team shared by link**: a short unique link (`/t/k3f9xq`) to the team **as it was when shared**, that anyone
  opens, signed in or not, to see it and copy it into their own teams.
- Not in this slice: settings, quiz settings, theme, recents, page history, the tiers' saved state (all per device, as
  now); public profiles; comments; link previews with the team in Discord (see Later).

## Principles

- **Local-first.** localStorage stays what the UI reads and writes. Signed out, nothing changes and nothing of
  Supabase loads. Signed in, a sync layer copies changes up and pulls others' down. Offline, it catches up later.
- **The stores don't know about the server.** `useFavorites`, `useTeams`, `srs.ts` and `speedQuiz.ts` only tell a
  tiny bus they changed and accept a merged value back. The sync layer imports them, never the reverse, so the
  router's cheap imports (`hasFavorites`) stay cheap.
- **Never lose data.** The first sign-in on a device merges, it never replaces. Signing out never touches
  this device's copy; deleting the account wipes it, on every device signed in (step 7).
- **Behind a flag** (`VITE_ACCOUNTS`) until the whole slice is in.

## Supabase setup (owner, once)

1. Project in an EU region, free tier. **Done 2026-12-21**: `eu-west-1` (Ireland).
2. Auth providers: Discord (an app in Discord's developer portal) and Google (an OAuth client in Google Cloud), their
   client IDs and secrets entered in Supabase, never in the repo. The Email provider off (on by default): no email
   sign-in until the domain, and left on, anyone could make accounts through the public API. Anonymous sign-ins off.
   Discord with "Allow users without an email" ticked: we never email anyone, and without it a Discord account with
   no verified email can't sign in. Those accounts aren't linked to a Google one by email; they stay separate.
   **Done 2026-12-21**: Discord, and Google (the app published, scopes `openid`, `userinfo.email`,
   `userinfo.profile`, no logo so no review; its sign-in screen names `<project>.supabase.co` until a custom domain).
3. Authentication → URL Configuration. Site URL `https://kpagcha.github.io/sproutvgc/` (where Supabase sends anyone
   with no redirect given; its default is `http://localhost:3000`). Redirect URLs: `https://kpagcha.github.io/sproutvgc/**`
   and `http://localhost:*/**` (any port: the dev server's, the preview's; `*` matches all but `.` and `/`). Test the
   port wildcard once; if it's refused, list the ports. A phone on the LAN needs its own (`http://192.168.x.x:5173/**`).
   **Done 2026-12-21.**
4. The schema below, kept in the repo as `supabase/migrations/0001_accounts.sql` and run in the SQL editor (or with
   the Supabase CLI, run with `npx`, not added to the dependencies). **Done 2026-12-21**: `0001_accounts.sql`, then
   `0002_caps.sql` (caps lowered to 200 teams and 400 links). Checked with the publishable key: `ping` and
   `shared_team` answer, `teams` refuses, `cap_teams` isn't callable.
5. `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` in `.env`. The project has Supabase's newer keys: a
   publishable key (`sb_publishable_…`, what the anon key was) and a secret key (`sb_secret_…`, what the service-role
   key was). The publishable key is public by design. What protects the data is row-level security. The secret key
   never goes in the repo or the app. **Done 2026-12-21.**
6. The keep-alive workflow (**done 2026-12-21**) and the backup workflow (**done 2026-12-21**; see Pausing and backups).

## Schema

What runs is `supabase/migrations/0001_accounts.sql`, which adds to this sketch: the caps' triggers, `ping()`, and the
grants (policies for signed-in users only, the tables closed to signed-out ones, execute only on `shared_team` and
`ping`).

```sql
-- Favorites and quiz progress: one JSON document per user and key.
create table public.user_state (
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  key        text not null check (key in ('favorites', 'quiz.types', 'quiz.speed')),
  data       jsonb not null check (octet_length(data::text) < 1024 * 1024),  -- see Caps
  updated_at timestamptz not null default now(),
  primary key (user_id, key)
);

-- Teams: one row per team, the id the builder already gives it.
create table public.teams (
  user_id     uuid not null default auth.uid() references auth.users on delete cascade,
  id          text not null,
  data        jsonb not null check (octet_length(data::text) < 16 * 1024),  -- the Team, notes included
  updated     bigint not null,             -- the team's own `updated` (ms), what merges compare
  deleted     boolean not null default false, -- kept a while so a stale device doesn't bring it back
  primary key (user_id, id)
);

-- Shared teams: a frozen copy each, made when shared. Its team can change or go; the link stays as it was.
create table public.shared_teams (
  slug       text primary key check (slug ~ '^[A-Za-z0-9]{8}$'),
  user_id    uuid not null default auth.uid() references auth.users on delete cascade,
  team_id    text not null,               -- which of the owner's teams it was copied from
  data       jsonb not null check (octet_length(data::text) < 16 * 1024),  -- the Team, its notes too
  hash       text not null,               -- of `data`, to give back the same link for an unchanged team
  created_at timestamptz not null default now(),
  unique (user_id, hash)
);

alter table public.user_state enable row level security;
alter table public.teams enable row level security;
alter table public.shared_teams enable row level security;
create policy own on public.user_state for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy own on public.teams for all using (user_id = auth.uid()) with check (user_id = auth.uid());
-- Made and removed by their owner; never edited (frozen).
create policy own_read on public.shared_teams for select using (user_id = auth.uid());
create policy own_insert on public.shared_teams for insert with check (user_id = auth.uid());
create policy own_delete on public.shared_teams for delete using (user_id = auth.uid());

-- A shared team, read by its slug alone. A function rather than a policy: a policy letting anyone read rows would let
-- anyone list them all.
create function public.shared_team(slug text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select s.data from public.shared_teams s where s.slug = shared_team.slug
$$;
revoke all on function public.shared_team(text) from public;
grant execute on function public.shared_team(text) to anon, authenticated;
```

Also: the caps' triggers (see Caps), and a monthly purge of `deleted` rows older than 90 days (`pg_cron`, or skip it:
they're small).

## Caps

Decided 2026-12-21. The publishable key is public, so anyone signed in can write to the API directly, not only through the
app. Row-level security checks whose a row is, not how many there are, so one account with a script could fill the
free 500 MB database in minutes, and the project would go read-only for everyone. Caps per user, enforced in the
database by triggers counting the user's rows (the app checks too, only to say so kindly), bound what one account can
do. They don't stop abuse.

|                                            | Cap per user | Per row (JSON text) | Worst case |
| ------------------------------------------ | ------------ | ------------------- | ---------- |
| Teams (`teams`, deleted ones included)     | 200          | 16 KB               | 3.2 MB     |
| Shared links (`shared_teams`)              | 400          | 16 KB               | 6.4 MB     |
| Favorites and quiz progress (`user_state`) | 3 rows       | 1 MB                | 3 MB       |

About 13 MB an account at worst, so about 40 accounts to fill the database. Each needs a Discord or Google account of
its own, which is real work. Real users never meet the caps: most will have under 20 teams, and sharing an unchanged
team gives back its link, so even a version shared after every change over a season stays under the cap.

- **Sizes are of the JSON text** (`octet_length(data::text)`), not `pg_column_size`: Postgres compresses large values,
  so the stored size depends on the content, and a cap on it would be hard to predict.
- **A team** is about 1 KB without notes. Notes are at most 2,000 characters, up to 8 KB in UTF-8 if all emoji, so
  16 KB leaves room.
- **The type quiz's deck** is bounded: about 3,150 cards in all (324 single types, about 70 "tick all that apply", 2,754
  dual types). At about 50 bytes a card, saved compactly, the whole deck learned is about 160 KB.
- **The speed quiz's deck had no bound.** A card is added for every miss and every close pair, and pairs of
  Pokémon at sets hardly repeat, so it grows with play. Measured: about 140 bytes a card (100 cards 14 KB, 1,000
  cards 140 KB, 10,000 cards 1.4 MB). Someone answering 100 questions a day could reach 10,000 cards in under a year.
  That's a problem without accounts too: localStorage holds about 5 MB per site, shared by every key. **Fixed in the
  quiz itself, before accounts** (`notes/archived/2026/12/speed-quiz-deck.md`): cards for misses only, mastered cards
  retired, cards saved compactly (about 50 bytes), and a backstop of 10,000 cards (8,000 since step 6).
- **The speed quiz's progress** (levels, and each Pokémon's answers) stays small: about 30 KB with every legal
  Pokémon answered.
- **No daily limit** on shares: the total cap already bounds the damage.
- **Warning before the limit**: the backup workflow fails, so GitHub emails the owner, when the database passes
  300 MB, whether from abuse or growth.
- **Past the cap**: shares are refused with "You can't share more than 400 links. **Stop sharing all**" (decided
  2026-12-22), the action a plain link, confirmed first: "Stop sharing all links? Your shared teams will no longer be
  public." [Cancel] [Stop sharing all] (the danger button). Someone
  with more than 200 teams on a device syncs the 200 changed last; the rest stay on that device, with a line saying so.

## Pausing and backups

The free tier's two weak spots, decided 2026-12-21.

**Pausing.** A free project with no requests for 7 days is paused (with an email first). Every request then fails
until it's restored from the dashboard, which takes a few minutes. Data is kept, but a project left paused for long
(about 90 days; check Supabase's docs) can only be recovered from a downloaded backup. Local-first, a pause breaks
little: the site, tools, quizzes and each browser's teams keep working. Sync waits and catches up after a restore.
What a pause does break: shared links (someone opening a team from Discord gets nothing) and signing in. Signed-in
users' visits keep the project awake, so the risk is mostly before launch and in the quiet early weeks. Planned:

1. **Keep-alive**: `.github/workflows/keep-alive.yml`, once a day, calls the database's `ping()` with the URL and
   publishable key read from `.env`. It has to reach the database, not just auth, to count as activity. A workflow of
   its own rather than a step in a data workflow, so a Supabase outage never fails the tournaments' runs; a failed
   call fails the run, and GitHub emails the owner (the project may be paused: restore it from the dashboard). GitHub
   turns off scheduled workflows in a repo with no commits for 60 days; the data workflows commit regularly, so that
   holds while the site is maintained. **Done 2026-12-21.**
2. **The shared page tells failures apart**: the lookup worked and found nothing ("This team isn't shared anymore")
   versus the request failed ("Couldn't load this team, try again later", with a retry). Otherwise a pause or a
   network error looks like a deleted team.

**Backups.** The free tier has no backups to restore (daily backups come with Pro, $25/month). Each user's browser
still holds their own copy, and the merge rules never let an empty server erase it. That protects users, not the
server (shared links, a user's other devices). So a workflow backs the database up:

- `backup.yml`, daily on a schedule, plus `workflow_dispatch`.
- `pg_dump` of the `public` tables and of `auth.users` and `auth.identities`. Teams and state reference the users, so
  a restore without them leaves rows nobody owns. The data only (`--data-only`): the schema is in
  `supabase/migrations/`.
- The connection string goes in a repo secret (`SUPABASE_DB_URL`). Use the **session pooler's** string: the direct
  connection is IPv6-only on the free tier, and GitHub's runners have no IPv6. `pg_dump` has to be at least the
  server's version: the workflow installs PostgreSQL's latest client, which dumps older servers.
- **Encrypted before it leaves the runner**, with `age`, to a public key kept in the repo. Its private key stays with
  the owner, offline (a password manager). It's personal data (emails, names), and the repo is public. Never commit a
  dump, nor upload one unencrypted as an artifact: a public repo's artifacts can be downloaded by any GitHub user.
- **Stored as the workflow's artifacts, decided 2026-12-21**: no other account nor token, and encrypted, it doesn't
  matter who can download them. Not a private repo: git keeps every old dump in its history. Cloudflare R2 if we
  ever want them longer.
- **Kept**: 30 days, Sunday's 90 (a public repo's artifacts are kept at most 90 days). GitHub deletes them.
- **Restore** written down as a step in `docs/maintenance.md`, and tried once against a scratch project before launch:
  a backup never restored isn't one.
- On failure the workflow fails, so GitHub emails the owner. It also fails when the database passes 300 MB.
- **Written 2026-12-21** (`.github/workflows/backup.yml`), with the public key in `supabase/backup.pub`: a
  post-quantum one (`age1pq1…`), which takes age 1.3 or later, so the workflow installs age's own release (v1.4.0,
  pinned by checksum), not Ubuntu's older package. Runs once the `SUPABASE_DB_URL` secret is set.

## Link previews

Discord (and X, WhatsApp, Bluesky, Slack) previews a link from its page's meta tags, without running JavaScript.
GitHub Pages has no file for `/t/k3f9xq`, so it serves `404.html` with the site's general tags: every shared team
previews as "sproutvgc · Pokémon Champions dex". The options, recorded 2026-12-21:

1. **The general card.** No work, the link works. Fine to launch with.
2. **A Cloudflare Worker for `/t/*`.** It reads the team (`shared_team`) and gives preview bots a small page with the
   team's tags (title: its name; description: the six Pokémon with their items). Everyone else is sent on to the
   site's `/t/:slug`. It can't sit on `kpagcha.github.io`, so share links live on the Worker's address. Free (100k
   requests a day), about 50 lines.
3. **The team's picture in the preview.** The browser already draws it (`ShareTeamImage`). On sharing, it draws it
   once (a shared team never changes) and uploads it to Supabase Storage (`shares/<slug>.png`, 1 GB free), deleted
   with its link. The Worker's `og:image` points at it. No image code on a server. Goes with 2.
4. **The whole site on Cloudflare Pages.** `/t/*` on the site's own address, and any other page could have tags of
   its own. A new deploy and a new address, so only together with a custom domain. Probably not needed: with a
   custom domain, its DNS on Cloudflare (proxied), GitHub Pages can keep hosting the site while a Worker route
   catches only `<domain>/t/*`.

A Supabase Edge Function can't do 2: on Supabase's default domain, functions serve HTML as plain text.

**Decided (2026-12-22, replacing 2 from the start on `workers.dev`):** 1 alone. The team in the text copied with the
link (its name and Pokémon over it) was built and dropped the same day: the dialog showed the link, and Copy pasting
more than it showed surprised. Copy copies the link alone; the share sheet gets it with the team's name as its title. The Worker (2, then 3) waits for the domain: no Cloudflare account
just for this. Also weighed and dropped: a static page per shared team written by a scheduled workflow (no card until
the next deploy, a stopped link's tags kept until then, the secret key in CI), and another host for the function
(Vercel, Netlify, Deno Deploy: still a new account). Supabase can't (its functions and Storage serve HTML as plain
text on its default domain; a custom domain is a paid add-on on Pro).

### The Worker (option 2)

- In the repo as `workers/share/` (`wrangler.toml`, `index.ts`), deployed with `npx wrangler deploy`: by hand at first,
  then from a workflow (`CLOUDFLARE_API_TOKEN` secret) when it changes.
- `GET /t/:slug`:
  - **Preview bots** (user agent: `Discordbot`, `Twitterbot`, `facebookexternalhit`, `Slackbot`, `WhatsApp`,
    `TelegramBot`, `Bluesky`): a page with `og:title`, `og:description`, `og:url`, `og:site_name`, `twitter:card`, and
    `og:image` once 3 is in. Names in English from a small table of the six Pokémon's and items' names (the
    generated names, copied in at deploy, or fetched from the site's own JSON). A slug with no team, or Supabase
    unreachable: the general tags, never an error page.
  - **Everyone else**: a 302 to `https://kpagcha.github.io/sproutvgc/t/<slug>`. No page in between, no flash.
- Cached (the Cache API): a found team for a day (it never changes; only Stop sharing ends it), a missing one or a
  failure for a few minutes.
- Its calls to Supabase count as activity too, so they help keep the project awake.
- Anything but `/t/*`: a 302 to the site.

### Moving to a domain later

- **Links already posted keep working**: the Worker stays deployed on `workers.dev` too (Cloudflare serves both), and
  never gets turned off there.
- New links on the domain: `VITE_SHARE_ORIGIN` changed, the Worker given a route on it.
- With the domain, decide whether the site moves to it too (GitHub Pages with a custom domain, through Cloudflare's
  proxy; `seoPages`' URLs, the sitemap, the OAuth redirect URLs in Supabase, Discord and Google, and a redirect from
  the old address all follow), and with it whether option 4 is worth it.

## The app

### Client and auth

- `src/lib/account/client.ts`: creates the Supabase client, imported only dynamically. It loads when someone signs in,
  when a shared link opens, or on start if `sproutvgc.account` (a flag saved at sign-in) says this device is signed
  in. Check the chunk's size; if `@supabase/supabase-js` is heavy, `@supabase/auth-js` plus `@supabase/postgrest-js`
  is enough.
- PKCE flow (`flowType: 'pkce'`): the provider sends back to the page with `?code=`, which works through the build's
  `404.html` like any route. The client exchanges it, and the router drops it from the URL. Where the reader was goes
  in sessionStorage before leaving, and they land back there.
- `useAccount()`: the user (name and avatar from the provider), `signIn(provider)`, `signOut()`, the sync status
  (synced, syncing, offline, error).

### Sync (`src/lib/account/sync.ts`)

- A bus (`src/lib/syncBus.ts`, no imports): each store calls `changed('teams')` after saving. The sync layer pushes
  that key's changes, debounced (2 s). It pulls on sign-in, on start, when the tab comes back into view
  (`visibilitychange`), and when its window gets the focus (`focus`, added 2026-12-22: two windows side by side are
  both in view, so clicking from one into the other pulled nothing). No Realtime in this slice: devices catch up on
  focus.
- **Three-way merge** for favorites and teams. For each key it keeps the last copy it synced in
  `sproutvgc.sync.v1` (the base), **per user** (`{ [userId]: … }`, decided 2026-12-21): someone else signing in on the
  device, with no base of their own, gets the first sign-in's union, never a merge against another user's base that
  would read their server as having deleted everything. Signing out keeps the user's base, so signing back in merges
  three ways again rather than bringing back what was deleted signed out. Added locally = in local, not in the base; removed locally = in the base, not in
  local; the same for the server's copy. The result is the base plus both sides' additions, minus both sides'
  removals. The stores don't change shape and need no deletion records of their own.
  - **Favorites**: items by their identity (`identity()` in `useFavorites`), in order: the server's, then this
    device's additions.
  - **Teams**: by id. A team changed on both sides keeps the later `updated`, with a star toggled on the other side
    (starring doesn't change `updated`, so as not to reorder the teams; added 2026-12-22). Deleted on one side, changed on the
    other: the change wins (it brings the team back rather than losing work). Local deletions delete the
    row (no tombstones, see step 3).
- **First sign-in on a device** (no base): the union of both sides; the same team on both keeps the later `updated`.
- **Quiz decks** (as built, see step 6), merged per card: the card answered last wins. For that, `CardState` gets `at` (when last answered,
  ms). Older cards without it count as 0 and fall back to more answers (`reps + lapses`). `tick` is the larger of the
  two, `seed` the server's, `newToday` the larger when `day` matches.
- **The speed quiz's progress** (levels, misses, each Pokémon's answers): the whole document, the later one wins (it
  gets an `updated`). Merging its levels makes no sense.
- **Quiz documents are pushed less often**: a deck can be a few hundred KB and changes on every answer, so it's pushed
  every 30 s while quizzing and when the tab is hidden, not 2 s after each change.
- Each store gets `apply(merged)`, which writes localStorage and its ref, so the open page updates in place. Another
  tab picks it up from the `storage` event, as now.
- Errors: the push is retried on the next change or focus. Nothing blocks the UI, and the status shows in the account
  menu.

### Sharing a team

- In the builder's Share menu: **Link**. Signed out, it goes to the sign-in page first. Signed in, it saves a frozen
  copy in `shared_teams` at once, its notes always with it (decided 2026-12-22: no "Include notes" step), under a slug:
  8 characters from `crypto.getRandomValues` (base62), chosen by the client, made again on a uniqueness clash. A
  dialog shows the link with Copy, Share (phones) and **Stop sharing**, which deletes it and closes the dialog, then
  the team's other links.
- **One link per team, updated, decided 2026-12-22** (replacing "frozen", 2026-12-21): most teams will have one link,
  so sharing again after edits updates the team's latest link to the team as it is now (`0003_update_shares.sql`:
  owners may update `data` and `hash`, `updated_at` set by the database, the lists saying "Updated <date>"). The
  dialog's **New link for each version** (off by default, remembered on the device) keeps a link per version instead,
  frozen, for a team posted to be rated or shown at an event, where a link that changed would leave the replies about a
  team readers no longer see. The dialog doesn't say whether it made or updated the link.
  - **Changed since shared** (decided 2026-12-22): the open team differing from its latest link, Share turns
    `--warn`, amber, with a dot (as the tournaments' filters, whose is the accent; blue read as "on") and Link a line under it, "Team changed, save new changes" (or "…, share new changes"
    with New link for each version). One small request per team opened signed in, for its latest link's hash.
  - Sharing it unchanged (same `hash` of what's shared) gives back the link it already has.
  - Deleting the team leaves its links working.
  - The builder lists a team's links (when), each with **Stop sharing**, which deletes that copy.
- **Anonymous, decided 2026-12-21**: the shared page shows the team's name, not who shared it. The provider's name is
  often a real full name (Google's), not something to put on a public page. Later, maybe: a display name the user
  picks, shown only if they set one.
- The page `/t/:slug` (`SharedTeamView`): the team as `TeamSets`, its name, and **Copy to my teams** (works signed
  out too: it saves into localStorage like an import), the paste, and the share image (`ShareTeamImage`). It is not
  prerendered and not in the sitemap (`noindex`). A slug with no team: "This team isn't shared anymore."
- The link is short and plain. The address it's given out on comes from `VITE_SHARE_ORIGIN`: the Worker's
  (`https://sproutvgc.<account>.workers.dev/t/k3f9xq`, see Link previews), or the site's own
  (`https://kpagcha.github.io/sproutvgc/t/k3f9xq`) without it. The page itself is always the site's `/t/:slug`.

### UI

- The header: a **Sign in** button where settings are; signed in, the avatar and a menu (sync status, Settings, Sign
  out).
- Settings, an **Account** section: signed in as, the providers, what syncs, Sign out, **Delete account** (see step 7).
- The team builder's saved teams list: a cloud mark for synced ones isn't needed (everything syncs signed in); a
  "Shared" tag for a team with a link is, later (decided 2026-12-22: the Share link dialog lists a team's links).
- Settings' Account section, **Shared links** (decided 2026-12-22, built with step 4): every link the user has shared,
  a deleted team's too (its links keep working, and the builder has nowhere left to stop them), each with its team's
  name, its date, Copy and Stop sharing.

### Privacy

- A privacy page (`/privacy`, in the footer and `seoPages`): what is stored (the provider's ID, name, avatar and
  email; favorites, quiz progress, teams), where (Supabase, EU), why, how to delete it. **Built 2026-12-22**
  (`PrivacyView`), and what a visit without an account shares: Umami's count, GitHub Pages' logs, Google's font.
  Contact through the repo's GitHub issues.
- No changelog entry: it only has what each regulation changes.

## Docs to update when it lands

`docs/architecture.md` (the account and sync layer, the schema, the env), `docs/features/site.md` (header, settings,
privacy), `docs/features/tools-team-builder.md` (sync, share link, the shared page), `docs/features/quizzes.md`
(progress synced), `CLAUDE.md` (env vars, `supabase/`), `notes/archived/2026/10/team-builder.md` ("No URL sharing in v1").

## Steps

1. **Setup**: the Supabase project, providers, migration, env (owner, with the SQL from here), the keep-alive step,
   the backup workflow and its key. **Done 2026-12-21**, but for trying a restore against a scratch project (before
   launch).
2. **Auth**: the client, `useAccount`, sign in and out, the header button, Settings' Account section, behind
   `VITE_ACCOUNTS`. **Written 2026-12-21**, on in `.env.development` only: `src/lib/account/client.ts`,
   `src/composables/useAccount.ts` (`initAccount` from `main.ts`), `AccountMenu` in the header after Settings (decided:
   header and Settings both), `SignInButtons`, `AccountAvatar`, Settings' `#account`, a link to it in the phones'
   drawer. Then a sign-in page of its own (`/sign-in?from=`, `SignInView`), the providers' logos (official: Google's G from
   gstatic, Discord's symbol in blurple; credited), a person in a circle (`CircleUserRound`) before "Sign in" in the
   header and drawer, which lead to it; the provider returns there, and it goes on to `from`. No sync status yet
   (nothing syncs). To try on the dev server: sign in with each provider, from a port other
   than 5173 too (the `localhost:*` redirect wildcard).
3. **Teams sync**: the bus, the three-way merge, `useTeams.apply`. **Done 2026-12-22** (written 2026-12-21): `src/lib/syncBus.ts`
   (`changed`, `onChanged`), `src/lib/account/sync.ts` (`startSync`, `stopSync`, started by `useAccount`'s `follow`
   as the signed-in user changes), `useTeams`' `teamOf`, `syncedTeams` and `applySynced`, a line under the builder's saved teams only when syncing isn't going well (offline; failed, with Try again; the open
   team past the cap), decided after trying a status in the account menu ("Teams synced" and the like: the wrong place,
   and nothing to say when all is well). Decided while building it:
   - **No tombstones**: a team deleted is deleted from `teams` outright. With a base per device, a stale device reads
     the server's lack of it as a deletion; only a device with no base (a first sign-in) brings it back, which the
     union would anyway. The `deleted` column stays, unused (rows with it set read as absent).
   - **Blank teams** (no Pokémon) aren't synced: the builder makes one on New team and drops it when another opens.
   - **Each round pulls every row** (`id, data, deleted`; 200 at most, about 1 KB each), then merges and pushes. Simple
     and never overwrites a change it hasn't seen; a server-side revision column to pull only what changed is for
     later, if it's ever slow.
   - **A team edited while a round runs** keeps the edit (the hand-back skips it; the base takes the merge, so the next
     round pushes the edit).
   - **Over the cap**: the new teams changed last go up, the rest stay. With one of them open, under the saved teams:
     "Your account has reached its limit of 200 teams. This team is only saved on this device." Plain sentences, no
     team names in it. `VITE_TEAMS_CAP` (dev only, in `.env.local`) lowers the app's cap to try it; the server's stays.
   - **Signing out keeps the device's teams**, so someone else then signing in there gets them in their account (the
     union). As the plan says.
4. **Share links**: the menu item, `shared_team`, `/t/:slug`, the link copied as it is (see Link previews; the Worker
   waits for the domain). **Done 2026-12-22**: `src/lib/account/shares.ts`
   (the requests), `src/lib/shareLink.ts` (the link and the share sheet), `ShareLinkDialog` (the Share menu's Link),
   `SharedLinks` (a team's links in the dialog; all of them in Settings' Account section), `SharedTeamView`
   (`/t/:slug`), and `supabase/migrations/0003_update_shares.sql` (updating a link in place). Decided while building it:
   - **Not copied on its own**: the link shows with Copy, as Safari won't copy once a request has come between the tap
     and the copy.
   - **No `noindex`**: GitHub Pages answers `404.html`, which serves `/t/*`, with a 404, which isn't indexed. Whether
     Discord shows the general card for a 404 at all is to check when trying it; the text copied carries the team
     either way.
   - **No `VITE_SHARE_ORIGIN`** until the domain: the link is the site's own address.
   - **The hash** is SHA-256 where the page is secure; the dev server over the LAN has no `crypto.subtle`, so a hash of
     its own there (the same team then gets a second link, harmless).
5. **Favorites sync**: the same merge, `useFavorites`' `syncedFavorites` and `applyFavorites`. **Done 2026-12-22.**
   Decided while building it:
   - **One row for the whole list, so pushes are checked**: a push only goes through on the row as it was pulled (its
     `updated_at`), else it's pulled and merged again (3 tries). Otherwise two devices pushing at once lose one's
     star, which that device then reads as removed. Step 6's documents need the same.
   - **`sync.ts` in parts** (`PARTS`), one per kind of data, each with its own round and status: step 6 adds its own.
   - **Favorites a version doesn't know** are left in the server's row, so an older tab doesn't delete them.
   - **A failure shows** in the home page's favorites panel alone, as the teams' does in the builder.
   - **Fixed on the way**: with a meta entry starred, the favorites were read as none on loading (`META` used before it
     was defined), which sync would have taken for everything unstarred.
   - **Fixed in the teams' sync too**: two tabs syncing at once, one could take a team the other had just pulled for one
     deleted (the base already in storage, the tab's own list not updated yet). Both stores now read from storage afresh.
6. **Quiz progress sync**: `CardState.at`, the per-card merge, the speed quiz's progress. **Written 2026-12-22.** The speed deck's growth is
   fixed before this (`notes/archived/2026/12/speed-quiz-deck.md`).
   Decided while building it:
   - **A base for the decks too** (each card's ID and when it was answered): a union would bring back the cards of a deck
     reset, and those mastered, from the server at once. A deck missing or unreadable is a first sync, not a reset.
   - **The open quiz takes the merge in**: it keeps its deck in memory and saves it whole, so its next answer would undo
     it. Two quiz tabs overwriting each other is fixed by the same.
   - **30 s from the first answer not pushed**, not since the last one, which would never come while playing.
   - **`updated_at` asked for first**, the deck downloaded only when it changed: quizzing on one device only uploads.
   - **The speed quiz's levels and Pokémon**, whole: played on two devices offline, the later one wins and the other's
     are lost (its saved pairs still merge). On a first sync, the one with more answers.
   - **The daily limit isn't synced** (a setting); today's new cards are, the larger count.
   - **The size**: a speed deck of 10,000 cards with long names nearly filled the row's 1 MB, so `MAX_CARDS` is 8,000
     (about 815 KB at worst). Measured on made-up decks: 1,000 cards are 83 KB of JSON but 36 KB on disk, as Postgres
     compresses them. Fields packed tighter would make that 27 KB, gzipped too 24 KB: not worth it, a third less for a
     format of its own. Fewer cards is what would save space.

7. **Deleting the account**: Settings' Account section, **Delete account**, confirmed by typing the account's name. **Written 2026-12-22**
   (`supabase/migrations/0004_delete_account.sql`, `src/lib/account/deletion.ts`). Decided:
   - **A database function** (`delete_account()`), not an Edge Function: nothing more to deploy, and it runs on the local
     stack.
   - **Every device signed in is signed out and wiped** of its teams, favorites and quiz progress (settings stay), this
     one at once, the others the next time the site is open there, online. Once: nothing remembers the account after.
   - **A device wipes only on finding the account's ID in `deleted_accounts`**, never because its sign-in ended or the
     server had nothing. Kept for good: it's a random ID.
   - **A device signed out before** keeps its data, no longer tied to the account. Nor is there a "remove this device's
     copy" on signing out: Clear all data does it, once signed out (it isn't shown signed in, as everything would come
     back from the account).
   - Backups keep a deleted account up to 90 days (for the privacy page); restoring one deletes them again
     (`docs/maintenance.md`).
8. **Ship**: the privacy page and the docs, **done 2026-12-22**. Left, the owner's:
   - Before: on `just dev-hosted`, Discord and Google sign-in, signing out, a reload, a team shared, a test account
     deleted; steps 6 and 7 in the browser; the backup workflow run once by hand (0004's table in it), and a backup
     restored into a scratch project.
   - `VITE_ACCOUNTS=true` in `.env`, a commit of its own, so turning it off is reverting it.
   - After, on the live site: both providers, a shared link in a private window and pasted into Discord, and the
     privacy page's address in the Discord and Google apps' settings.

## Later

- A domain of our own, and with it the Worker for link previews (option 2 of Link previews), then the team's picture
  in them (option 3).
- Realtime sync between open devices; settings synced; the team-vs-meta alerts.
