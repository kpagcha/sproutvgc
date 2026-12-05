// Online events whose regulation their format and date get wrong (`limitlessOnline.ts`), by hand, by their Limitless ID
// (the end of their page's address, play.limitlesstcg.com/tournament/<ID>): the regulation they were played on, or null
// to leave them out (a Scarlet and Violet event the check of its teams lets through). The generator warns on an event
// whose name names another regulation than its date's, to look at here.
import type { Overrides } from './limitlessOnline.ts'

export const ONLINE_OVERRIDES: Overrides = {
  // Cusca Champions Weekly #19 (2026-11-22): its format set to M-B, played on M-C (Rillaboom, Salamence, Indeedee).
  '6ae2177222fd412b92a4ea35': 'M-C',
}
