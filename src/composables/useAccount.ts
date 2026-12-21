import { readonly, shallowRef } from 'vue'
import type { Router } from 'vue-router'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/account/client'

// The reader's account: signed in with Discord or Google (Supabase Auth), or not. Nothing loads for a reader who has
// never signed in: the client comes only on signing in, or on start when this device was signed in last time (a flag
// kept beside the session), or when the reader comes back from the provider. Signing in leaves for the provider's page
// and comes back to the sign-in page (`SignInView`, which then goes on to the page it was opened from), `?code=` added,
// which the client trades for a session; the code and any error are then taken out of the URL. Signing out ends this
// device's session alone. Offered only with `VITE_ACCOUNTS` (on the dev server for now). The plan:
// notes/open/2026/12/accounts.md.

/** Whether the app offers signing in at all. */
export const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === 'true'

export const PROVIDERS = ['discord', 'google'] as const
export type Provider = (typeof PROVIDERS)[number]
/** Their names, the brands' own in every language. */
export const PROVIDER_NAMES: Record<Provider, string> = { discord: 'Discord', google: 'Google' }

export interface Account {
  id: string
  /** As the provider gives it: Discord's display name, Google's full name. */
  name: string
  avatar: string | null
  provider: Provider | null
}

/** Signed out, finding out (the client loading, a sign-in under way), or signed in. */
export type AccountState = 'out' | 'loading' | 'in'

/** This device was signed in: load the client on start to pick the session back up. */
const FLAG = 'sproutvgc.account'
/** A sign-in left for the provider from this tab: the next load is its return. */
const RETURNING = 'sproutvgc.signingIn'
/** The query parameters the provider's return adds. */
const RETURN_PARAMS = ['code', 'error', 'error_code', 'error_description']

const account = shallowRef<Account | null>(null)
const state = shallowRef<AccountState>('out')
/** The last sign-in failed (shown until the next one). */
const failed = shallowRef(false)

// Every access to storage in a try: it throws where storage is blocked.
type Where = 'local' | 'session'
const storageOf = (where: Where) => (where === 'local' ? localStorage : sessionStorage)
function store(where: Where, key: string, on: boolean) {
  try {
    if (on) storageOf(where).setItem(key, '1')
    else storageOf(where).removeItem(key)
  } catch {
    // Storage unavailable: it lasts for this page load.
  }
}
function stored(where: Where, key: string) {
  try {
    return storageOf(where).getItem(key) === '1'
  } catch {
    return false
  }
}

const text = (v: unknown) => (typeof v === 'string' && v ? v : null)

function accountOf(u: User): Account {
  const m = (u.user_metadata ?? {}) as Record<string, unknown>
  const claims = (m.custom_claims ?? {}) as Record<string, unknown>
  const provider = u.app_metadata?.provider
  return {
    id: u.id,
    name:
      text(claims.global_name) ??
      text(m.full_name) ??
      text(m.name) ??
      text(m.user_name) ??
      text(m.preferred_username) ??
      '',
    avatar: text(m.avatar_url) ?? text(m.picture),
    provider: PROVIDERS.includes(provider as Provider) ? (provider as Provider) : null,
  }
}

function apply(session: Session | null) {
  account.value = session ? accountOf(session.user) : null
  state.value = session ? 'in' : 'out'
  store('local', FLAG, !!session)
}

/** Loads the client and reads the session: picked up from storage, or traded for the code just returned with. */
async function readSession(): Promise<Session | null> {
  const sb = await supabase()
  const { data } = await sb.auth.getSession()
  return data.session
}

let listening = false
/** From then on, signing in or out in another tab, a token refreshed or revoked. */
async function listen() {
  if (listening) return
  listening = true
  const sb = await supabase()
  sb.auth.onAuthStateChange((_event, session) => apply(session))
}

/** The code and any error out of the URL, the page left as it was. */
async function dropReturnParams(router: Router) {
  await router.isReady()
  const r = router.currentRoute.value
  if (!RETURN_PARAMS.some((k) => k in r.query)) return
  const query = Object.fromEntries(Object.entries(r.query).filter(([k]) => !RETURN_PARAMS.includes(k)))
  await router.replace({ query, hash: r.hash })
}

/** On start: back from the provider, or signed in on this device before, the session is picked up. Back from the
 * provider, the URL is cleaned before the session shows, so the sign-in page going on from there isn't undone by it. */
export function initAccount(router: Router) {
  if (!ACCOUNTS) return
  const params = new URLSearchParams(location.search)
  const returning = stored('session', RETURNING) && RETURN_PARAMS.some((p) => params.has(p))
  store('session', RETURNING, false)
  if (!returning && !stored('local', FLAG)) return
  state.value = 'loading'
  void (async () => {
    let session: Session | null = null
    try {
      session = await readSession()
    } catch {
      // The client didn't load (offline) or the code was refused: signed out.
    }
    if (returning) {
      await dropReturnParams(router).catch(() => {})
      failed.value = !session
    }
    apply(session)
    if (session) void listen()
  })()
}

/** Leaves for the provider's sign-in, to come back to `returnTo` (a full URL the project's redirect URLs allow). */
async function signIn(provider: Provider, returnTo: string) {
  failed.value = false
  state.value = 'loading'
  store('session', RETURNING, true)
  try {
    const sb = await supabase()
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: returnTo },
    })
    if (error) throw error
  } catch {
    store('session', RETURNING, false)
    failed.value = true
    state.value = account.value ? 'in' : 'out'
  }
}

/** Dev only: Supabase run locally (the dev server's default, `supabase/config.jsonc`), where signing in is as a test
 * user. */
export const LOCAL = import.meta.env.DEV && import.meta.env.VITE_SUPABASE_LOCAL === 'true'

/** Dev only, local Supabase: signs in as test user `n` by email and password, making the user the first time. Two
 * users, to sign in as the same one in two browsers (sync) or as different ones (each kept to their own rows). */
async function signInAsTest(n: number) {
  if (!LOCAL) return
  failed.value = false
  state.value = 'loading'
  const email = `test${n}@sproutvgc.local`
  const password = 'sproutvgc-test'
  try {
    const sb = await supabase()
    let res: { data: { session: Session | null }; error: Error | null } = await sb.auth.signInWithPassword({
      email,
      password,
    })
    if (res.error && 'code' in res.error && res.error.code === 'invalid_credentials')
      res = await sb.auth.signUp({ email, password, options: { data: { full_name: `Test user ${n}` } } })
    if (res.error) throw res.error
    apply(res.data.session)
    void listen()
  } catch (e) {
    console.warn('Local sign-in failed (is `just supabase start` running?)', e)
    failed.value = true
    state.value = account.value ? 'in' : 'out'
  }
}

/** Ends this device's session; other devices stay signed in. */
async function signOut() {
  try {
    const sb = await supabase()
    await sb.auth.signOut({ scope: 'local' })
  } finally {
    apply(null)
  }
}

export function useAccount() {
  return { account: readonly(account), state: readonly(state), failed: readonly(failed), signIn, signInAsTest, signOut }
}
