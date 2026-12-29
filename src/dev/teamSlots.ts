import { useLocalStorage } from '@vueuse/core'

/** Dev only: the looks of the team builder's slots, kept to compare and for the future, picked in Settings or by `?slots=` in
 *  the team builder's address: the site's, the portrait in islands (`TeamSlot`); the portraits before it (`TeamSlotChips`,
 *  `TeamSlotSheet`); the live site's layout, plain and with a corner in the types' colors (`TeamSlotProd`, `TeamSlotNext`);
 *  the plain ones before the portraits (`TeamSlotPlain`); and as trading cards (`TeamCard`, at the tag `team-cards-v3`). */
export const TEAM_SLOTS = {
  portrait: 'Site, portrait islands',
  chips: 'Portrait, chips',
  sheet: 'Portrait, one sheet',
  prod: 'Live site layout',
  next: 'Live site layout, corner',
  plain: 'Plain',
  cards: 'Trading cards',
} as const
export type TeamSlotLook = keyof typeof TEAM_SLOTS

export const teamSlots = useLocalStorage<TeamSlotLook>('sproutvgc.dev.teamSlots', 'portrait')

const asked = new URLSearchParams(location.search).get('slots')
if (asked && asked in TEAM_SLOTS) teamSlots.value = asked as TeamSlotLook
// One picked before that's gone since: the site's.
if (!(teamSlots.value in TEAM_SLOTS)) teamSlots.value = 'portrait'
