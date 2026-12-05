// Online events whose regulation their format and date get wrong (`limitlessOnline.ts`), by hand, by their Limitless ID
// (the end of their page's address, play.limitlesstcg.com/tournament/<ID>): the regulation they were played on, or null
// to leave them out (a Scarlet and Violet event the check of its teams lets through). The generator warns on an event
// whose name names another regulation than its date's, to look at here.
import type { Overrides } from './limitlessOnline.ts'

export const ONLINE_OVERRIDES: Overrides = {}
