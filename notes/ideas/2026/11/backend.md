# Minimal backend (accounts, synced teams and favorites, premium later)

Written 2026-11-16. Nothing built yet; this is the plan for when we want it. The first slice, concretely (sync of
favorites, quiz progress and teams, teams shared by link): `notes/archived/2026/12/accounts.md` (2026-12-21).

Goal: accounts (for future premium features), syncing the reader's teams, favorites and starred setups across
devices, without paying for a VPS or running a server. The site stays static on GitHub Pages; the browser talks
straight to a hosted backend-as-a-service whose free tier covers small JSON per user.

## Options

|                         | Auth                                           | Data                          | Free tier                                | Catch                                                                                         |
| ----------------------- | ---------------------------------------------- | ----------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------- |
| **Supabase** (pick)     | Email, magic link, Google/Discord/GitHub OAuth | Postgres + row-level security | 50k MAU, 500 MB DB, Edge Functions       | Free project pauses after 7 days with no traffic (real users keep it awake); Pro is $25/month |
| Firebase                | Same providers                                 | Firestore (documents)         | 50k reads / 20k writes a day, no pausing | Document DB, Google lock-in, heavier SDK                                                      |
| Cloudflare Workers + D1 | Do-it-yourself (or Clerk)                      | SQLite                        | 100k requests a day                      | Most code to write and maintain; most flexible                                                |

Why Supabase: row-level security (`user_id = auth.uid()`) means no server code for "my teams, my favorites", since
the policy replaces the API. Edge Functions cover the few server-side bits (payment webhooks). Postgres keeps later
features (public shared teams, premium-only data) plain SQL.

## How it fits the app

What's personal already lives in localStorage behind composables: `useTeams` (`sproutvgc.teams.v1`), `useFavorites`
(`sproutvgc.favorites.v1`), starred setups. `NOTES_MAX` (2000) was already sized for a server to keep.

1. **Local-first sync.** localStorage stays the source the UI reads: the site works signed out and offline as now.
   Signed in, each composable also pushes changes (debounced) and pulls on load or sign-in.
2. **Data model.** `teams`: one row per team, `id` (the team's existing id), `user_id`, `data jsonb`, `updated_at`.
   `user_data`: one row per user with favorites and setups as JSON. Conflicts: last-write-wins per team by
   `updated_at`, enough for one person on a few devices.
3. **First sign-in merge.** Upload what's local, take the union with what's on the server. Never wipe either side.
4. **Auth on GitHub Pages.** OAuth redirects back to `https://kpagcha.github.io/sproutvgc/...`. The build's
   `404.html` (the app) makes any callback route load. Use the PKCE flow (code in the query) so the router's hash
   handling doesn't get in the way.
5. **Keys.** The anon key is public by design: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in `.env` are fine,
   since security is the row-level policies. The service key never goes in the app.

## Premium, later

- Payments need one server-side piece: the provider's webhook calls an Edge Function that sets
  `profiles.plan = 'premium'`.
- In the EU, prefer a merchant of record (Lemon Squeezy, Paddle) to raw Stripe: they sell for us and handle VAT.
- A static SPA can only gate loosely what runs in the browser (the code ships to everyone). Real gating is for what
  lives on the server: more saved teams, cloud history, premium-only data behind row-level security, anything an
  Edge Function computes. Decide early which premium features are which.

## Cost

$0 until tens of thousands of monthly users; Supabase Pro ($25/month) to outgrow the free tier or avoid pausing.

## First step

Sign-in plus team sync, a self-contained slice behind a flag.
