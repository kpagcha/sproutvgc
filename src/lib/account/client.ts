import type { SupabaseClient } from '@supabase/supabase-js'

// The Supabase client, loaded only when something needs it (signing in, a device signed in already), so a visitor who
// never signs in doesn't download it. PKCE: the provider sends the reader back with `?code=` in the URL, which the
// client trades for a session as it starts (`detectSessionInUrl`). The session is kept in localStorage under the site's
// prefix, so clearing all data in Settings signs out too. The URL and key are public by design (`.env`): the database's
// row-level security is what keeps each user to their own rows. The plan: notes/open/2026/12/accounts.md.

let client: Promise<SupabaseClient> | null = null

export function supabase(): Promise<SupabaseClient> {
  client ??= import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        storageKey: 'sproutvgc.auth',
      },
    }),
  )
  return client
}
