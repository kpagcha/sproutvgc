import type { PostgrestError } from '@supabase/supabase-js'
import { supabase } from '@/lib/account/client'
import { teamOf } from '@/composables/useTeams'
import type { Team } from '@/lib/team'

// Teams shared by link: a copy of the team in `shared_teams` under a random slug, opened by anyone at `/t/<slug>`
// (`SharedTeamView`, through `shared_team`, the one way to read a row without owning it), its notes with it. Sharing a
// team unchanged (the same name, sets and notes) gives back the link it already has, found by a hash of what's shared;
// changed, it updates the team's latest link to it, or, keeping a link for each version (`history`), makes a new one, the
// others left as they were. Deleting the team leaves its links; Stop sharing deletes one, or all of them. The database
// caps them (`supabase/migrations/0002_caps.sql`; updating: `0003_update_shares.sql`). Loaded only when a link is shared, listed or opened. The plan:
// notes/archived/2026/12/accounts.md.

/** A link of the signed-in user's, with the team as it was shared. */
export interface SharedLink {
  slug: string
  teamId: string
  team: Team
  created: Date
  /** When last updated to a newer version of its team, if ever. */
  updated: Date | null
}

/** What sharing can fail with: the cap reached, or anything else (offline, the server). */
export class ShareError extends Error {
  constructor(readonly reason: 'cap' | 'failed') {
    super(reason)
  }
}

const SLUG_CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789'
function newSlug(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(8))
  // 248 is the largest multiple of 62 under 256: what's past it is drawn again, so every character is as likely.
  let slug = ''
  for (const b of bytes) slug += b < 248 ? SLUG_CHARS[b % 62] : ''
  return slug.length === 8 ? slug : newSlug()
}

/** What a link keeps of a team: its name, sets, which slot Mega Evolves, and its notes. */
function sharedData(team: Team) {
  return {
    name: team.name,
    members: team.members,
    ...(team.mega !== undefined && { mega: team.mega }),
    ...(team.notes && { notes: team.notes }),
  }
}

/** JSON with its keys sorted, so the same team always hashes the same. */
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

/** SHA-256 where the page is secure; the dev server opened over the LAN has no `crypto.subtle`, so there a hash of its
 *  own (two 53-bit ones), only ever compared with this user's other links. */
async function hashOf(text: string): Promise<string> {
  if (crypto.subtle) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
    return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
  }
  const cyrb53 = (seed: number) => {
    let h1 = 0xdeadbeef ^ seed
    let h2 = 0x41c6ce57 ^ seed
    for (let i = 0; i < text.length; i++) {
      const c = text.charCodeAt(i)
      h1 = Math.imul(h1 ^ c, 2654435761)
      h2 = Math.imul(h2 ^ c, 1597334677)
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909)
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909)
    return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(16).padStart(14, '0')
  }
  return `dev-${cyrb53(1)}${cyrb53(2)}`
}

/** The hash of what sharing `team` now would share: compared with its latest link's, whether it changed since. */
export const teamHash = (team: Team) => hashOf(stable(sharedData(team)))

/** The hash of what the team's latest link shares, null when it has none. */
export async function latestShareHash(teamId: string): Promise<string | null> {
  const sb = await supabase()
  const { data, error } = await sb
    .from('shared_teams')
    .select('hash')
    .eq('team_id', teamId)
    .order('created_at', { ascending: false })
    .limit(1)
  if (error) throw new ShareError('failed')
  return (data as { hash: string }[])[0]?.hash ?? null
}

const isCap = (e: PostgrestError) => e.code === 'P0001' && e.hint === 'shared_teams_cap'
const clashOn = (e: PostgrestError, constraint: string) => e.code === '23505' && e.message.includes(constraint)

/** Shares `team`, giving back its link's slug: the one it has when shared unchanged before; else its latest link,
 *  updated to it, or with `history` (or no link yet) a new one. */
export async function shareTeam(team: Team, history: boolean): Promise<string> {
  const sb = await supabase()
  const data = sharedData(team)
  const hash = await hashOf(stable(data))
  const existing = async () => {
    const { data: rows, error } = await sb.from('shared_teams').select('slug').eq('hash', hash).limit(1)
    if (error) throw new ShareError('failed')
    return (rows as { slug: string }[])[0]?.slug ?? null
  }
  const had = await existing()
  if (had) return had
  if (!history) {
    const { data: rows, error } = await sb
      .from('shared_teams')
      .select('slug')
      .eq('team_id', team.id)
      .order('created_at', { ascending: false })
      .limit(1)
    if (error) throw new ShareError('failed')
    const latest = (rows as { slug: string }[])[0]?.slug
    if (latest) {
      const { error } = await sb.from('shared_teams').update({ data, hash }).eq('slug', latest)
      if (!error) return latest
      // The same team shared from another tab meanwhile: its link.
      if (clashOn(error, 'shared_teams_user_id_hash_key')) {
        const now = await existing()
        if (now) return now
      }
      throw new ShareError('failed')
    }
  }
  // A slug already taken (one in some 200 trillion) is drawn again; the same team shared from another tab meanwhile
  // gives back that tab's.
  for (let i = 0; i < 3; i++) {
    const slug = newSlug()
    const { error } = await sb.from('shared_teams').insert({ slug, team_id: team.id, data, hash })
    if (!error) return slug
    if (isCap(error)) throw new ShareError('cap')
    if (clashOn(error, 'shared_teams_user_id_hash_key')) {
      const now = await existing()
      if (now) return now
    }
    if (!clashOn(error, 'shared_teams_pkey')) break
  }
  throw new ShareError('failed')
}

/** The signed-in user's links, the latest first: all, or one team's. */
export async function sharedLinks(teamId?: string): Promise<SharedLink[]> {
  const sb = await supabase()
  let query = sb.from('shared_teams').select('slug, team_id, data, created_at, updated_at')
  if (teamId) query = query.eq('team_id', teamId)
  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) throw new ShareError('failed')
  type Row = { slug: string; team_id: string; data: unknown; created_at: string; updated_at: string | null }
  return (data as Row[]).flatMap((r) => {
    const team = readShared(r.slug, r.data)
    const updated = r.updated_at ? new Date(r.updated_at) : null
    return team ? [{ slug: r.slug, teamId: r.team_id, team, created: new Date(r.created_at), updated }] : []
  })
}

/** Stops sharing these links, or every one of the user's (`'all'`). */
export async function stopSharing(slugs: string[] | 'all'): Promise<void> {
  const sb = await supabase()
  const query = sb.from('shared_teams').delete()
  // A delete needs a filter (the server refuses one without): every row the user owns has a slug.
  const { error } = await (slugs === 'all' ? query.neq('slug', '') : query.in('slug', slugs))
  if (error) throw new ShareError('failed')
}

/** A shared team as stored, read as far as it goes (anyone could have written it); null if it isn't one. */
function readShared(slug: string, data: unknown): Team | null {
  if (!data || typeof data !== 'object') return null
  return teamOf({ ...data, id: slug, updated: 0 })
}

/** The team a link shares, by its slug, signed in or not: null when there's none (never shared, or no longer). Throws
 *  when it couldn't be asked (offline, the project paused). */
export async function openShared(slug: string): Promise<Team | null> {
  const sb = await supabase()
  const { data, error } = await sb.rpc('shared_team', { slug })
  if (error) throw new ShareError('failed')
  return readShared(slug, data)
}
