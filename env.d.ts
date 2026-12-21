/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_REGULATION: string
  readonly VITE_META_SETS?: string
  // Only set on the dev server (.env.development).
  readonly VITE_PROFILE?: string
  // Dev only: the meta mocked up (`src/dev/mockMeta.ts`, `just dev-mock <mode>`).
  readonly VITE_MOCK_REGULATION?: string
  // Accounts (`src/lib/account/`): the Supabase project's URL and publishable key (.env, public by design), and
  // whether the app offers signing in at all (on in .env.development until accounts ship).
  readonly VITE_SUPABASE_URL: string
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string
  readonly VITE_ACCOUNTS?: string
  // Dev only: Supabase run locally (on in .env.development; `just dev-hosted` turns it off), signing in as test users
  // rather than with a provider.
  readonly VITE_SUPABASE_LOCAL?: string
}
