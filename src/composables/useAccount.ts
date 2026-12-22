import { readonly, shallowRef } from 'vue'
import type { Router } from 'vue-router'
import type { Session, SupabaseClient, User } from '@supabase/supabase-js'
import { supabase } from '@/lib/account/client'
import type { SyncState } from '@/lib/account/sync'

// The reader's account: signed in with Discord or Google (Supabase Auth), or not. Nothing loads for a reader who has
// never signed in: the client comes only on signing in, or on start when this device was signed in last time (a flag
// kept beside the session), or when the reader comes back from the provider. Signing in leaves for the provider's page
// and comes back to the sign-in page (`SignInView`, which then goes on to the page it was opened from), `?code=` added,
// which the client trades for a session; the code and any error are then taken out of the URL. Signing out ends this
// device's session alone. Signed in, the teams, favorites and quiz progress sync (`src/lib/account/sync.ts`, loaded then).
// The account deleted, here or on another device, this one signs out and wipes what synced, once (`leave`): on another,
// it's found out before syncing, or, the sign-in ended since, on start, by the user's ID kept in the flag. Offered only with `VITE_ACCOUNTS` (`.env`; the dev server always). The plan:
// notes/archived/2026/12/accounts.md.

/** Whether the app offers signing in at all. */
export const ACCOUNTS = import.meta.env.VITE_ACCOUNTS === 'true'
/** Dev only: Supabase run locally (the dev server's default), where test users can sign in too (`src/dev/testUsers.ts`):
 * made by email and password, shown as the provider they stand for (`test_provider` in their metadata). */
export const LOCAL = import.meta.env.DEV && import.meta.env.VITE_SUPABASE_LOCAL === 'true'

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

/** This device was signed in: load the client on start to pick the session back up. Whose, by their ID (`1` for a sign-in
 *  before it was kept). */
const FLAG = 'sproutvgc.account'
/** A sign-in left for the provider from this tab: the next load is its return. */
const RETURNING = 'sproutvgc.signingIn'
/** The query parameters the provider's return adds. */
const RETURN_PARAMS = ['code', 'error', 'error_code', 'error_description']

const account = shallowRef<Account | null>(null)
const state = shallowRef<AccountState>('out')
/** The last sign-in failed (shown until the next one). */
const failed = shallowRef(false)
/** How syncing goes, signed in. */
const sync = shallowRef<SyncState | null>(null)

// Every access to storage in a try: it throws where storage is blocked.
type Where = 'local' | 'session'
const storageOf = (where: Where) => (where === 'local' ? localStorage : sessionStorage)
function store(where: Where, key: string, value: string | null) {
  try {
    if (value) storageOf(where).setItem(key, value)
    else storageOf(where).removeItem(key)
  } catch {
    // Storage unavailable: it lasts for this page load.
  }
}
function stored(where: Where, key: string) {
  try {
    return storageOf(where).getItem(key)
  } catch {
    return null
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
    provider: providerOf(provider === 'email' && LOCAL ? m.test_provider : provider),
  }
}
const providerOf = (p: unknown) => (PROVIDERS.includes(p as Provider) ? (p as Provider) : null)

function apply(session: Session | null) {
  account.value = session ? accountOf(session.user) : null
  state.value = session ? 'in' : 'out'
  follow(session?.user.id ?? null)
  if (session) store('local', FLAG, session.user.id)
  else void ended()
}

/** Signed out, but not from here: whether because the account was deleted. The flag stays until there's an answer, so
 *  it's asked again back online or on the next start. */
async function ended() {
  const id = stored('local', FLAG)
  if (!id) return // Signed out by the reader, or never in.
  try {
    if (id !== '1') {
      const { accountDeleted } = await import('@/lib/account/deletion')
      const gone = await accountDeleted(await supabase(), id)
      if (stored('local', FLAG) !== id) return // Someone else signed in meanwhile.
      if (gone) return await leave()
    }
    if (!account.value) store('local', FLAG, null)
  } catch {
    window.addEventListener('online', () => void resume(), { once: true })
  }
}

let leaving = false
/** The account was deleted: signed out, what synced wiped from this browser, and the page loaded anew, with nothing of it
 *  left in memory. Nothing remembers the account after, so it happens once. */
async function leave() {
  if (leaving) return
  leaving = true
  follow(null)
  store('local', FLAG, null)
  const { wipe } = await import('@/lib/account/deletion')
  // Its session is removed at once; telling the server, which no longer has it, isn't worth waiting on.
  const sb = await supabase()
  await Promise.race([sb.auth.signOut({ scope: 'local' }).catch(() => {}), new Promise((r) => setTimeout(r, 2000))])
  wipe()
  location.reload()
}

/** Deletes the account and everything in it, then leaves it. Whether it was. */
async function deleteAccount(): Promise<boolean> {
  const user = account.value?.id
  if (!user) return false
  follow(null) // Nothing syncs while it goes.
  try {
    const { deleteOnServer } = await import('@/lib/account/deletion')
    await deleteOnServer(await supabase())
  } catch {
    if (account.value?.id === user) follow(user)
    return false
  }
  await leave()
  return true
}

/** The user whose data syncs, and the sync layer, loaded the first time someone is signed in. */
let syncing: string | null = null
let syncLayer: Promise<typeof import('@/lib/account/sync')> | null = null
/** Syncs the user signed in, from when they are; stops on signing out. */
function follow(user: string | null) {
  if (user === syncing) return
  syncing = user
  sync.value = null
  if (!user && !syncLayer) return
  syncLayer ??= import('@/lib/account/sync')
  void syncLayer.then(
    (m) => {
      if (user !== syncing) return
      if (user)
        m.startSync(
          user,
          (s) => {
            if (user === syncing) sync.value = s
          },
          () => void leave(),
        )
      else m.stopSync()
    },
    () => {
      syncLayer = null // Didn't load (offline): tried again on the next sign-in or start.
      syncing = null
    },
  )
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
  store('session', RETURNING, null)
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

/** Back online, after a start without: the session picked up, or found ended. */
async function resume() {
  if (account.value) return
  try {
    const session = await readSession()
    apply(session)
    if (session) void listen()
  } catch {
    // Still can't: on the next start.
  }
}

// Back from the provider's page without signing in, the browser may show this page as it was left (its back/forward
// cache), still waiting: it isn't.
window.addEventListener('pageshow', (e) => {
  if (!e.persisted || state.value !== 'loading') return
  store('session', RETURNING, null)
  state.value = account.value ? 'in' : 'out'
})

/** Leaves for the provider's sign-in, to come back to `returnTo` (a full URL the project's redirect URLs allow). */
async function signIn(provider: Provider, returnTo: string) {
  failed.value = false
  state.value = 'loading'
  store('session', RETURNING, '1')
  try {
    const sb = await supabase()
    const { error } = await sb.auth.signInWithOAuth({
      provider,
      options: { redirectTo: returnTo },
    })
    if (error) throw error
  } catch {
    store('session', RETURNING, null)
    failed.value = true
    state.value = account.value ? 'in' : 'out'
  }
}

/** Dev only, local Supabase: signs in with the session `make` gives (a test user's, `src/dev/testUsers.ts`). */
export async function signInLocal(make: (sb: SupabaseClient) => Promise<Session>) {
  if (!LOCAL) return
  failed.value = false
  state.value = 'loading'
  try {
    apply(await make(await supabase()))
    void listen()
  } catch (e) {
    console.warn('Signing in as a test user failed (is local Supabase running? `just dev` starts it)', e)
    failed.value = true
    state.value = account.value ? 'in' : 'out'
  }
}

/** The sign-in page, to go on to `from` once signed in: left out of the URL for the home page, where it goes anyway. */
export function signInRoute(from: unknown) {
  return { name: 'signIn', query: typeof from === 'string' && from !== '/' ? { from } : {} }
}

/** Syncs again now, after a round failed. */
function retrySync() {
  const user = syncing
  if (!user) return
  void syncLayer?.then((m) => {
    if (user === syncing) m.syncNow()
  })
}

/** Ends this device's session; other devices stay signed in. */
async function signOut() {
  store('local', FLAG, null)
  try {
    const sb = await supabase()
    await sb.auth.signOut({ scope: 'local' })
  } finally {
    apply(null)
  }
}

export function useAccount() {
  return {
    account: readonly(account),
    state: readonly(state),
    failed: readonly(failed),
    sync: readonly(sync),
    retrySync,
    signIn,
    signOut,
    deleteAccount,
  }
}
