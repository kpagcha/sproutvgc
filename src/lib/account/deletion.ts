import type { SupabaseClient } from '@supabase/supabase-js'
import { FAVORITES_KEY } from '@/composables/useFavorites'
import { TEAMS_KEY } from '@/composables/useTeams'
import { SPEED_DECK_KEY, SPEED_PROGRESS_KEY, TYPE_DECK_KEY } from '@/lib/quizSaved'

// Deleting the account (`supabase/migrations/0004_delete_account.sql`), and what a device signed in to it does once it
// learns it was: wipe what synced, once. The server keeps a deleted account's ID, and a device wipes only on finding
// its own there, never because a sign-in ended or the server had nothing. The plan: notes/archived/2026/12/accounts.md.

/** What was last synced, per user (`sync.ts`). */
export const SYNC_KEY = 'sproutvgc.sync.v1'

/** Deletes the account signed in, and everything of it on the server. */
export async function deleteOnServer(sb: SupabaseClient) {
  const { error } = await sb.rpc('delete_account')
  if (error) throw error
}

/** Whether the account was deleted. Throws when it couldn't ask. */
export async function accountDeleted(sb: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await sb.rpc('account_deleted', { id })
  if (error) throw error
  return data === true
}

/** The teams, favorites and quiz progress in this browser gone, and what was last synced, every user's: with nothing
 *  left here, another's would read as all of theirs deleted. Settings stay. */
export function wipe() {
  try {
    for (const key of [TEAMS_KEY, FAVORITES_KEY, TYPE_DECK_KEY, SPEED_DECK_KEY, SPEED_PROGRESS_KEY, SYNC_KEY])
      localStorage.removeItem(key)
  } catch {
    // Storage unavailable: nothing was saved to wipe.
  }
}
