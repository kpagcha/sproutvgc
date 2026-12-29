import { useLocalStorage } from '@vueuse/core'

/** Dev only: the looks of the team builder's slots, kept to compare and for the future, picked in Settings or by `?slots=` in
 *  the team builder's address: the site's (`TeamSlot`); the portraits (`TeamSlotChips`, `TeamSlotSheet`,
 *  `TeamSlotIslands`); the site's with a corner in the types' colors, for phase 3 (`TeamSlotNext`); the plain ones before the portraits (`TeamSlotPlain`); and as
 *  trading cards (`TeamCard`, at the tag `team-cards-v3`). */
export const TEAM_SLOTS = {
  portrait: 'Site',
  chips: 'Portrait, chips',
  sheet: 'Portrait, one sheet',
  islands: 'Portrait, islands',
  next: 'Phase 3 idea, corner',
  plain: 'Plain',
  cards: 'Trading cards',
} as const
export type TeamSlotLook = keyof typeof TEAM_SLOTS

export const teamSlots = useLocalStorage<TeamSlotLook>('sproutvgc.dev.teamSlots', 'portrait')

const asked = new URLSearchParams(location.search).get('slots')
if (asked && asked in TEAM_SLOTS) teamSlots.value = asked as TeamSlotLook
