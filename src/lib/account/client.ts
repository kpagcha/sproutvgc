import type { SupabaseClient } from '@supabase/supabase-js'

// The Supabase client, loaded only when something needs it (signing in, a device signed in already), so a visitor who
// never signs in doesn't download it. PKCE: the provider sends the reader back with `?code=` in the URL, which the
// client trades for a session as it starts (`detectSessionInUrl`). The session is kept in localStorage under the site's
// prefix, so clearing all data in Settings signs out too. The URL and key are public by design (`.env`): the database's
// row-level security is what keeps each user to their own rows. The plan: notes/archived/2026/12/accounts.md.

let client: Promise<SupabaseClient> | null = null

/** The dev server's: Supabase run locally (`just dev`, `supabase/config.jsonc`), on the host the page was opened on (a
 * phone on the LAN reaches it too), with the local stack's fixed demo key. `just dev-hosted` uses the real project. */
const LOCAL = import.meta.env.DEV && import.meta.env.VITE_SUPABASE_LOCAL === 'true'
const API_URL = LOCAL ? `http://${location.hostname}:54321` : import.meta.env.VITE_SUPABASE_URL
const KEY = LOCAL ? 'sb_publishable_ACJWlzQHlZjBrEguHvfOxg_3BJgxAaH' : import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

export function supabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(API_URL, KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        // Supabase run locally keeps its session apart from the real project's.
        storageKey: LOCAL ? 'sproutvgc.auth.local' : 'sproutvgc.auth',
      },
    }),
  )
  return client
}
