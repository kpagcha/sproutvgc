import { shallowRef } from 'vue'
import { t } from '@/i18n'
import type { Team } from '@/lib/team'

// A shared team's link, copied or handed to the device's share sheet as it is: previews show the site's general card
// (GitHub Pages can't give each team a card of its own). The plan: notes/archived/2026/12/accounts.md, Link previews.

/** The server's cap on a user's links (`supabase/migrations/0002_caps.sql`). */
export const SHARES_CAP = 400

/** A new link for each version a team is shared at, rather than its one link updated: off unless the reader ticks it
 *  (the Share link dialog), then remembered on this device. */
const HISTORY = 'sproutvgc.shareLink.history'
function readHistory() {
  try {
    return localStorage.getItem(HISTORY) === '1'
  } catch {
    return false
  }
}
export const shareHistory = shallowRef(readHistory())
export function setShareHistory(on: boolean) {
  shareHistory.value = on
  try {
    if (on) localStorage.setItem(HISTORY, '1')
    else localStorage.removeItem(HISTORY)
  } catch {
    // Storage unavailable: it lasts for this page load.
  }
}

/** The address of a shared team's page. */
export const shareUrl = (slug: string) => new URL(`t/${slug}`, `${location.origin}${import.meta.env.BASE_URL}`).href

/** Whether the device has a share sheet to hand the link to (phones, mostly). */
export const canShareSheet = typeof navigator !== 'undefined' && typeof navigator.share === 'function'

/** Opens the device's share sheet with the link, titled with the team's name; false if it failed (dismissed counts as
 *  done). */
export async function shareSheet(team: Team, slug: string): Promise<boolean> {
  try {
    await navigator.share({ title: team.name || t('builder.untitled'), url: shareUrl(slug) })
    return true
  } catch (e) {
    return (e as Error).name === 'AbortError'
  }
}
