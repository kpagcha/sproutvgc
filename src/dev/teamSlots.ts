import { useLocalStorage } from '@vueuse/core'

/** Dev only: the looks of the team builder's slots, picked in Settings or by `?slots=` in the team builder's address: the
 *  site's, the portrait in islands (`TeamSlot`), and as trading cards (`TeamCard`, at the tag `team-cards-v3`), kept for the
 *  future. The others tried are in git, at `e77f2212`. */
export const TEAM_SLOTS = { portrait: 'Portrait islands', cards: 'Trading cards' } as const
export type TeamSlotLook = keyof typeof TEAM_SLOTS

export const teamSlots = useLocalStorage<TeamSlotLook>('sproutvgc.dev.teamSlots', 'portrait')

const asked = new URLSearchParams(location.search).get('slots')
if (asked && asked in TEAM_SLOTS) teamSlots.value = asked as TeamSlotLook
// One picked before that's gone since: the site's.
if (!(teamSlots.value in TEAM_SLOTS)) teamSlots.value = 'portrait'
