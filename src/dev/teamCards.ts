import { useLocalStorage } from '@vueuse/core'

/** Dev only: the team builder's slots drawn as trading cards (`TeamCard`), a design that may or may not come (kept at the
 *  tag `team-cards-v3`), switched on in Settings. */
export const teamCards = useLocalStorage('sproutvgc.dev.teamCards', false)
