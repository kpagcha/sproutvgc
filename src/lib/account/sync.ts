import type { SupabaseClient } from '@supabase/supabase-js'
import { supabase } from '@/lib/account/client'
import { onChanged, type SyncKey } from '@/lib/syncBus'
import { applyFavorites, identity, isStored, syncedFavorites, type Stored } from '@/composables/useFavorites'
import { applySynced, syncedTeams, teamOf } from '@/composables/useTeams'
import { accountDeleted, SYNC_KEY } from '@/lib/account/deletion'
import { quizDirty, syncQuiz, type QuizBase } from '@/lib/account/syncQuiz'
import type { QuizKey } from '@/lib/quizSaved'
import type { Team } from '@/lib/team'

// Signed in, the teams, favorites and quiz progress copied to the server and back. Local-first: this browser's stay what the app reads
// and writes; this layer, loaded only once signed in (`useAccount`), pulls the server's, merges, pushes what differs and
// hands the merge back to the store. It runs on signing in (or starting signed in), 2 s after a change (the stores tell
// the bus; 30 s after a quiz's first answer not synced yet), when the tab comes back into view or its window gets the focus (two windows side by side are both in view),
// back online, and at once when the tab is hidden with a change waiting. Each kind of data is a part of its own
// (`PARTS`): a change runs its part alone, the rest run them all, and one failing doesn't stop the others.
//
// The teams, a row each: a three-way merge, per team, against the copy last synced (the base, kept per user, so another account signing in on
// this device never merges against it: with no base, it's the union of both sides). Changed on one side only, that
// side's; on both, the later `updated`, with a star toggled on the other side; deleted on one side and changed on the other, the change (it comes back rather
// than losing work). Blank teams (no Pokémon) stay on the device. Past the server's cap, the teams changed last are
// pushed and the rest kept on this device (`localOnly`).
//
// The favorites, one row for the whole list: the same merge, by what each one is (`identity`): added on either side,
// kept; removed on either side, gone. Two devices pushing at once would have the second overwrite the first, whose
// favorites would then read as removed, so a push only goes through on the row as it was pulled (its `updated_at`);
// otherwise it's pulled and merged again.
//
// The quizzes: `syncQuiz.ts`.
//
// Every round asks first whether the account was deleted, on another device: its data gone from the server would read as
// deleted piece by piece. If so nothing syncs, and `useAccount` signs out and wipes this device's. The plan: notes/archived/2026/12/accounts.md.

export type SyncStatus = 'syncing' | 'synced' | 'offline' | 'error'
export interface SyncState {
  /** How each part's last round went. */
  status: Record<SyncKey, SyncStatus>
  /** The teams past the server's cap, kept on this device alone, by id. */
  localOnly: string[]
  /** That cap. */
  cap: number
}

/** Changes are pushed this long after the last one. */
const DEBOUNCE_MS = 2000
/** A quiz's, large and changing on every answer, this long after the first one not pushed yet. */
const QUIZ_MS = 30_000
const isQuiz = (key: SyncKey) => key.startsWith('quiz.')
/** The server's cap on a user's teams (`supabase/migrations/0002_caps.sql`). Dev only, lowered with
 *  `VITE_TEAMS_CAP` to see the teams past it kept on the device. */
const TEAMS_CAP = (import.meta.env.DEV && Number(import.meta.env.VITE_TEAMS_CAP)) || 200

/** How many times a push refused, the row changed since it was pulled, is pulled and merged again. */
const TRIES = 3

/** What was last synced, per user: the teams, the favorites' identities, and each quiz's. */
interface Synced extends Partial<Record<QuizKey, QuizBase>> {
  teams?: Team[]
  favorites?: string[]
}
type Base = Record<string, Synced>

function readBase(): Base {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SYNC_KEY) ?? 'null')
    return raw && typeof raw === 'object' ? (raw as Base) : {}
  } catch {
    return {}
  }
}
function baseTeams(user: string): Map<string, Team> {
  return byId((readBase()[user]?.teams ?? []).flatMap((t) => teamOf(t) ?? []))
}
const baseFavorites = (user: string) => new Set(readBase()[user]?.favorites ?? [])
function writeBase(user: string, synced: Synced) {
  try {
    const base = readBase()
    base[user] = { ...base[user], ...synced }
    localStorage.setItem(SYNC_KEY, JSON.stringify(base))
  } catch {
    // Storage unavailable: the next sync merges as a first one, the union, losing nothing.
  }
}

const byId = (teams: Team[]) => new Map(teams.map((t) => [t.id, t]))

/** JSON with its keys sorted: the server's `jsonb` keeps them in an order of its own. */
function stable(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(stable).join(',')}]`
  if (x && typeof x === 'object')
    return `{${Object.keys(x)
      .filter((k) => (x as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${stable((x as Record<string, unknown>)[k])}`)
      .join(',')}}`
  return JSON.stringify(x)
}
const same = (a: Team | undefined, b: Team | undefined) => a === b || (!!a && !!b && stable(a) === stable(b))

/** The three-way merge, per team. */
function merge(base: Map<string, Team>, local: Map<string, Team>, server: Map<string, Team>): Map<string, Team> {
  const out = new Map<string, Team>()
  for (const id of new Set([...base.keys(), ...local.keys(), ...server.keys()])) {
    const b = base.get(id)
    const l = local.get(id)
    const s = server.get(id)
    const localChanged = !same(l, b)
    const serverChanged = !same(s, b)
    const pick = !localChanged ? s : !serverChanged ? l : !l ? s : !s ? l : later(b, s, l)
    if (pick) out.set(id, pick)
  }
  return out
}

/** A team changed on both sides: the one changed last, keeping a star the other side toggled (starring leaves
 *  `updated` as it was, so the teams keep their order). */
function later(b: Team | undefined, s: Team, l: Team): Team {
  const [win, lose] = s.updated > l.updated ? [s, l] : [l, s]
  return b && win.starred === b.starred && lose.starred !== b.starred ? { ...win, starred: lose.starred } : win
}

/** This device's teams as synced: the blank ones left out, each as the store would read it back. */
const localTeams = () => byId(syncedTeams().flatMap((t) => teamOf(t) ?? []))

/** The teams' round: pull, merge, push, hand back. Returns the teams the cap kept on this device. */
async function syncTeams(sb: SupabaseClient, user: string): Promise<string[]> {
  const base = baseTeams(user)
  const local = localTeams()
  const { data, error } = await sb.from('teams').select('id, data, deleted')
  if (error) throw error
  const rows = data as { id: string; data: unknown; deleted: boolean }[]
  const server = new Map<string, Team>()
  for (const r of rows) {
    const t = r.deleted ? null : teamOf(r.data)
    if (t && t.id === r.id) server.set(r.id, t)
  }
  const merged = merge(base, local, server)

  const upserts = [...merged.values()].filter((t) => !same(t, server.get(t.id)))
  const deletes = rows.filter((r) => !merged.has(r.id)).map((r) => r.id)
  // Past the cap, the new teams changed last go up; the rest wait on this device.
  const room = TEAMS_CAP - (rows.length - deletes.length)
  const inserts = upserts.filter((t) => !rows.some((r) => r.id === t.id)).sort((a, b) => b.updated - a.updated)
  const held = new Set(inserts.slice(Math.max(room, 0)).map((t) => t.id))
  const push = upserts.filter((t) => !held.has(t.id))

  if (deletes.length) {
    const { error } = await sb.from('teams').delete().in('id', deletes)
    if (error) throw error
  }
  if (push.length) {
    const { error } = await sb
      .from('teams')
      .upsert(push.map((t) => ({ user_id: user, id: t.id, data: t, updated: t.updated, deleted: false })))
    if (error) throw error
  }
  if (user !== current) return [...held] // Signed out, or someone else signed in, meanwhile: nothing handed back.

  // Handed back at once, with no await from here: a team edited while this round ran keeps the edit (pushed next).
  const now = localTeams()
  const put: Team[] = []
  const drop: string[] = []
  for (const id of new Set([...merged.keys(), ...local.keys()])) {
    const m = merged.get(id)
    if (same(m, local.get(id)) || !same(now.get(id), local.get(id))) continue
    if (m) put.push(m)
    else drop.push(id)
  }
  applySynced(put, drop)
  writeBase(user, { teams: [...merged.values()].filter((t) => !held.has(t.id)) })
  return [...held]
}

/** The favorites' round: pull, merge, push if the row is still as pulled (or start over), hand back. */
async function syncFavorites(sb: SupabaseClient, user: string) {
  for (let i = 0; i < TRIES; i++) {
    const { data: row, error } = await sb
      .from('user_state')
      .select('data, updated_at')
      .eq('key', 'favorites')
      .maybeSingle<{ data: unknown; updated_at: string }>()
    if (error) throw error
    if (user !== current) return
    const base = baseFavorites(user)
    const local = syncedFavorites()
    const localIds = new Set(local.map(identity))
    const rows: unknown[] = Array.isArray(row?.data) ? row.data : []
    const serverIds = new Set(rows.filter(isStored).map(identity))
    // The server's in their order, without those removed here, then those added here. What this version doesn't know (a
    // later one's) stays in the row as it is.
    const kept = rows.filter((k) => !isStored(k) || localIds.has(identity(k)) || !base.has(identity(k)))
    const added = local.filter((k) => !serverIds.has(identity(k)) && !base.has(identity(k)))
    const next = [...kept, ...added]
    if (added.length || kept.length < rows.length) {
      const table = sb.from('user_state')
      const { data: pushed, error } = row
        ? await table
            .update({ data: next })
            .eq('user_id', user)
            .eq('key', 'favorites')
            .eq('updated_at', row.updated_at)
            .select('key')
        : await table.insert({ user_id: user, key: 'favorites', data: next }).select('key')
      // Another device's push came first: its row changed (none matched), or made meanwhile (a unique violation).
      if (error ? error.code === '23505' : !pushed?.length) continue
      if (error) throw error
    }
    if (user !== current) return // Signed out, or someone else signed in, meanwhile: nothing handed back.
    const merged: Stored[] = next.filter(isStored)
    applyFavorites(merged, local)
    writeBase(user, { favorites: merged.map(identity) })
    return
  }
  throw new Error('The favorites kept changing on the server')
}

/** Whether this device's favorites differ from those last synced. */
function favoritesDirty(user: string) {
  const base = baseFavorites(user)
  const local = syncedFavorites()
  return base.size !== local.length || local.some((k) => !base.has(identity(k)))
}

/** Whether this device's teams differ from the copy last synced. */
function teamsDirty(user: string) {
  const base = baseTeams(user)
  const local = localTeams()
  return base.size !== local.size || [...local].some(([id, t]) => !same(t, base.get(id)))
}

const quizPart = (quiz: QuizKey): Part => ({
  dirty: (user) => quizDirty(quiz, readBase()[user]?.[quiz]),
  round: (sb, user) =>
    syncQuiz(sb, quiz, {
      user,
      base: () => readBase()[user]?.[quiz],
      save: (base) => writeBase(user, { [quiz]: base }),
      live: () => user === current,
    }),
})

/** What syncs, each on its own: whether it changed here since it last synced, and its round. */
const PARTS: Record<SyncKey, Part> = {
  teams: {
    dirty: teamsDirty,
    round: async (sb, user) => {
      const held = await syncTeams(sb, user)
      if (user === current) localOnly = held
    },
  },
  favorites: { dirty: favoritesDirty, round: syncFavorites },
  'quiz.types': quizPart('quiz.types'),
  'quiz.speed': quizPart('quiz.speed'),
}
interface Part {
  dirty: (user: string) => boolean
  round: (sb: SupabaseClient, user: string) => Promise<void>
}
const KEYS = Object.keys(PARTS) as SyncKey[]

let current: string | null = null
let onState: (s: SyncState) => void = () => {}
let onDeleted: () => void = () => {}
let status: SyncState['status'] = {
  teams: 'syncing',
  favorites: 'syncing',
  'quiz.types': 'syncing',
  'quiz.speed': 'syncing',
}
let localOnly: string[] = []
/** The parts changed since, each waiting on its timer. */
const waiting = new Map<SyncKey, ReturnType<typeof setTimeout>>()
let running: Promise<void> | null = null
/** The parts a round was asked for while one ran: another follows it. */
const again = new Set<SyncKey>()
/** When the last round started (ms). */
let lastRound = 0
/** Coming back to the tab sets off both the tab's and the window's events: one round for them. */
const PULL_GAP_MS = 3000

function report(keys: SyncKey[], to: SyncStatus) {
  status = { ...status }
  for (const k of keys) status[k] = to
  onState({ status, localOnly, cap: TEAMS_CAP })
}

/** A round of these parts now. */
function run(keys: SyncKey[]) {
  const user = current
  if (!user || !keys.length) return
  if (running) {
    keys.forEach((k) => again.add(k))
    return
  }
  running = (async () => {
    report(keys, 'syncing')
    // Tried again on the next change, on coming back into view, to the window or online.
    const failed = (which: SyncKey[]) => user === current && report(which, navigator.onLine ? 'error' : 'offline')
    let sb: SupabaseClient
    try {
      sb = await supabase()
      if (await accountDeleted(sb, user)) {
        if (user === current) onDeleted()
        return
      }
    } catch {
      failed(keys)
      return
    }
    if (user !== current) return
    await Promise.all(
      keys.map(async (k) => {
        try {
          await PARTS[k].round(sb, user)
          if (user === current) report([k], 'synced')
        } catch {
          failed([k])
        }
      }),
    )
  })().finally(() => {
    running = null
    // A change, or another user signing in, while it ran.
    const next = [...again]
    again.clear()
    run(next)
  })
}

/** A round of everything, whatever changed here. */
function runAll() {
  clearTimers()
  lastRound = Date.now()
  run(KEYS)
}

/** A round of these parts, told to have changed, if they differ from what was last synced (handing a merge back tells
 *  the bus too). */
function runWaiting(keys: SyncKey[]) {
  const user = current
  clearTimers(keys)
  if (user) run(keys.filter((k) => PARTS[k].dirty(user)))
}

function clearTimers(keys: Iterable<SyncKey> = [...waiting.keys()]) {
  for (const k of keys) {
    clearTimeout(waiting.get(k))
    waiting.delete(k)
  }
}

/** The server's changes pulled, on coming back to the tab or window: unless a round runs or one has just started. */
function pull() {
  if (!running && Date.now() - lastRound >= PULL_GAP_MS) runAll()
}
function onVisibility() {
  if (document.visibilityState === 'visible') pull()
  else runWaiting([...waiting.keys()])
}

/** Syncs `user`'s data from now on: a round at once, then on changes, focus and coming back online. `deleted` is called
 *  on finding the account was deleted. */
export function startSync(user: string, told: (s: SyncState) => void, deleted: () => void) {
  stopSync()
  current = user
  again.clear()
  onState = told
  onDeleted = deleted
  localOnly = []
  onChanged((key) => {
    // Put off by the next change, but a quiz's, which would be for as long as it's played.
    if (isQuiz(key) && waiting.has(key)) return
    clearTimers([key])
    waiting.set(
      key,
      setTimeout(() => runWaiting([key]), isQuiz(key) ? QUIZ_MS : DEBOUNCE_MS),
    )
  })
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('focus', pull)
  window.addEventListener('online', runAll)
  runAll()
}

/** A round now (the reader asking to try again). */
export const syncNow = () => runAll()

/** Stops syncing (signed out). This device's data and the user's base stay, for signing back in. */
export function stopSync() {
  current = null
  onState = () => {}
  onDeleted = () => {}
  clearTimers()
  onChanged(null)
  document.removeEventListener('visibilitychange', onVisibility)
  window.removeEventListener('focus', pull)
  window.removeEventListener('online', runAll)
}
