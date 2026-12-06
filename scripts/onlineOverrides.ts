// Online events whose regulation their format and date get wrong (`limitlessOnline.ts`), by hand, by their Limitless ID
// (the end of their page's address, play.limitlesstcg.com/tournament/<ID>): the regulation they were played on, or null
// to leave them out (a Scarlet and Violet event the check of its teams lets through). The generator warns on an event
// whose name names another regulation than its date's, to look at here.
import type { Overrides } from './limitlessOnline.ts'

export const ONLINE_OVERRIDES: Overrides = {
  // Cusca Champions Weekly #19 (2026-11-22): its format set to M-B, played on M-C (Rillaboom, Salamence, Indeedee).
  '6ae2177222fd412b92a4ea35': 'M-C',
  // Set to M-C while Limitless had no M-D format, played on M-D (their names say so, or their teams: Heatran).
  '6ad8f1978a8383117e3f0c28': 'M-D', // Alpensee Tour (Reg M-D) #86, 2026-12-02
  '6ad7442e8a8383117e3efee1': 'M-D', // London Corviknights VGC Weekly Tour 24! (Reg M-D), 2026-12-03
  '6b0ccc55ada8eea1c94d5c33': 'M-D', // Off Meta Fight Club #13 (No restrictions) M-D, 2026-12-03
  '6b0e3e53ada8eea1c94d6b0f': 'M-D', // Chadweezy95 VGC | Battle of Mega Heatran TM43!, 2026-12-04
  '6b101d30ada8eea1c94d7699': 'M-D', // METAVGC ARENA #6 | REG M-D | $10, 2026-12-05
  '6b0f61e3ada8eea1c94d737b': 'M-D', // ValkrixVGC Rising Champions League #14, 2026-12-05
  '6b0ed74bada8eea1c94d6d9d': 'M-D', // [MD Shiny Tatsu to 1st] The Grim Challenge #14, 2026-12-05
  // Named M-C, played on M-D.
  '6b102398e0b5cca158bc21ff': 'M-D', // Pre-Vegas Reg MC #2, 2026-12-04
}
