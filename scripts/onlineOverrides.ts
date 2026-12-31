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
  // Set to M-A in M-B's first weeks, before Limitless had its format: teams with Pokémon M-A hasn't, all of them M-B's.
  '6a2c0161e334c3c9befd473b': 'M-B', // *Sitrus-Series*|Champions-MB|#63, 2026-06-17
  '6a205d3d56b11a587a94768c': 'M-B', // Último Torneo Ranking PokéchampionsDestiny #9, 2026-06-17
  '6a14208e0f6c1f08998609b4': 'M-B', // Alpensee Tour (Reg M-B) #62 - ✨🐢 for #1! IN-GAME!, 2026-06-17
  '6a32a5ae2d97f3b0c2618621': 'M-B', // r/VGC Regulation M-B Kickoff Cup, 2026-06-18
  '6a2cb91de334c3c9befd514c': 'M-B', // Thalera Champions Cheese #07 - MOBILE/M-B EDITION, 2026-06-19
  '6a2c88ce2d97f3b0c261509f': 'M-B', // Friday Fight Night #60 Reg M-B Bo3, 2026-06-19
  '6a1f922947f3797bf6baa810': 'M-B', // CHAMPIONS REG. M-B |👑CROWN FIGHT Bo3 TOUR #73👑, 2026-06-19
  '6a32dc152d97f3b0c26188d3': 'M-B', // 🟊 @AustinMcfraud's M-B CHAMPIONS Showdown #1 🟊, 2026-06-20
  '6a322c8a2d97f3b0c26183b9': 'M-B', // Champions Double Weekend Prep IV, 2026-06-20
  '6a262ef447f3797bf6baedd1': 'M-B', // Rookidee VGC Cup 3, 2026-06-20
  '69c5805ad478313a15a335af': 'M-B', // PASE GRATUITO NINTENDO SWITCH 2 reg MB, 2026-06-20
  '6a157d5a0f6c1f089986159f': 'M-B', // VGC Trainer school x MMHM x Pride month event! #3, 2026-06-21
  '6a330c852d97f3b0c2618bb0': 'M-B', // Extreme Speed #7 M-B, 2026-06-22
  '6a369a31af50e123084062cf': 'M-B', // Thalera Champions Cheese #08 - Starters Edition, 2026-06-26
  '6a35c324af50e1230840596f': 'M-B', // Friday Fight Night #61 Reg M-B Bo3, 2026-06-26
  '6a3d9003c87cd9ff0a30f576': 'M-B', // PWC - Battle in the Colosseum #17 - Reg M-B, 2026-06-27
  '6a3d76b0c87cd9ff0a30f3c6': 'M-B', // Extreme Speed #8 REG M-B, 2026-06-28
  '6a433f5f83fd320299bd47f2': 'M-B', // WARTORTLE WEDNESDAYS #64 REG M-B BO3 OTS, 2026-07-02
  '6a3d90b483fd320299bd01f0': 'M-B', // PWC - Battle in the Colosseum #18 - Reg M-B, 2026-07-04
  '6a33d4bb2d97f3b0c2619037': 'M-B', // Game Corner Showdown 2025 - Last Chance Qualifier, 2026-07-04
  // Set to M-B in M-C's first weeks, the same.
  '6aa00639a4272c53be64abbd': 'M-C', // r/VGC Regulation M-C Kickoff Cup, 2026-09-09
  '6a93805b629039f77d8a53c1': 'M-C', // 🍋Sitrus-Series🍋|Champions-MC|$50 to First|#75, 2026-09-09
  '6a7f315b5a30714095570103': 'M-C', // Alpensee Tour (Reg M-C, Swiss only) #74, 2026-09-09
  '6aa18dd9ab080c8c957ff1c6': 'M-C', // BPL MC KICKOFF TOURNAMENT, 2026-09-10
  '6a9a185bab080c8c957f9408': 'M-C', // Off Meta Fight Club #2 ($40 USD prize pool), 2026-09-10
  '6aa19d05a4272c53be64be6d': 'M-C', // Thalera Champions Cheese #15 - Nova Reg M-C, 2026-09-11
  '6aa13e3bab080c8c957feeef': 'M-C', // FINISTERRAE SERIES VGC #3, 2026-09-11
  '6a8ffd720580a332c8420e2f': 'M-C', // Dark Storm Team Battle #1, 2026-09-11
  '6a80967b5a30714095571415': 'M-C', // CHAMPIONS REG. M-C |👑CROWN FIGHT Bo3 TOUR #85👑, 2026-09-11
  '6aa13a73a4272c53be64b924': 'M-C', // [Shiny Salamence to 1st] The Grim Challenge #8 M-C, 2026-09-12
  '6aa088baab080c8c957fe7a9': 'M-C', // PWC - Battle in the Colosseum #26, 2026-09-12
  '6a99ca22ab080c8c957f9071': 'M-C', // Champions' Frontier #1, 2026-09-12
  '6a8c5eb78302ae761e5fb227': 'M-C', // Cusca Champions Weekly M-C ⚡ #12 (PCVGC), 2026-09-12
  '6a8aefa281741245b151cb61': 'M-C', // ValkrixVGC Pokemon Champions League #03, 2026-09-12
  '6aa6a283f1243e65f9800065': 'M-C', // Chaos League Sunday Slam #113, 2026-09-13
  '6aa2df27ab080c8c958002c6': 'M-C', // 🟊 M-C CHAMPIONS Showdown #1 🟊, 2026-09-13
  '6a9eca50a4272c53be649b75': 'M-C', // VGC Trainer School; champions M/C #1, 2026-09-13
  '6a9d490dab080c8c957fb9df': 'M-C', // DucPokémonChampions#8, 2026-09-13
  '6a9c58e9a4272c53be648106': 'M-C', // Rework Esport Champions Talent Cup 3 | 50€ CP M-C, 2026-09-13
  '6aa09f15a4272c53be64b4c9': 'M-C', // Mamoswine Online 9-15-26, 2026-09-15
  '6aa01858ab080c8c957fdfcb': 'M-C', // 🧿 Nexus Challenge #4 • Pokémon Champions 🇧🇷, 2026-09-15
  '6aa99cf0f1243e65f980236c': 'M-C', // Prep Frankfurt Circuito VGC #8 REG MC | Z2 Gaming, 2026-09-16
  '6a7f3faa5a3071409557018f': 'M-C', // Alpensee Tour (Reg M-C) #75, 2026-09-16
  '6aaa66caf1243e65f9802980': 'M-C', // Prep Frankfurt Circuito VGC #9 REG MC | Z2 Gaming, 2026-09-17
  '6aa5a92d38886b36383bdfdc': 'M-C', // 🇧🇷 Hit Break #3 | Pokémon Champions, 2026-09-17
  '6aa51cf2f1243e65f97fe828': 'M-C', // London Corviknights VGC Weekly Tour 13! (Reg M-C), 2026-09-17
  '6aa8522a38886b36383c0081': 'M-C', // Thalera Champions Cheese #16 - Tigrinho Edition, 2026-09-18
  '6aa6cf3bf1243e65f9800353': 'M-C', // Mamoswine Online 9-18-26, 2026-09-18
  '6aab98a338886b36383c23c6': 'M-C', // [Shiny Gengar to 1st] The Grim Challenge #9 M-C, 2026-09-19
  '6a8c606981741245b151d813': 'M-C', // Cusca Champions Weekly M-C ⚡ #14 (PCVGC), 2026-09-19
  '6aafdda5e905c1db68746256': 'M-C', // The Drywalls Series #20, 2026-09-21
  '6a7f3ff25a30714095570192': 'M-C', // Alpensee Tour (Reg M-C) #76, 2026-09-23
  '6a7c4e242b308b6067b51ee8': 'M-C', // Champions League VGC September, 2026-09-26
  '6aae82dbf127b1b52c27ce4f': 'M-C', // 🇧🇷 Hit Break #4 | Pokémon Champions, 2026-09-27
  '6abe7827880ed327106e0dd9': 'M-C', // VGC UU Regulation M-C Kickoff, 2026-10-03
  '6aa1288fa4272c53be64b8e7': 'M-C', // London Corviknights VGC Weekly Tour 12! (Reg M-C), 2026-09-10
  '6aa1245da4272c53be64b8bd': 'M-C', // Circuito VGC #7 REG MC | Z2 Gaming, 2026-09-11
  '6a9c5238ab080c8c957fafa6': 'M-C', // SNT Reg M-C Tour #1, 2026-09-11
  // Set to M-C, played on M-D, its Pokémon on many of their teams.
  '6b17575f13afd1a674546770': 'M-D', // Off Meta Fight Club #14 ($50+ USD prize pool), 2026-12-10
  '6b1f44990b0fde77631dd8a9': 'M-D', // Off Meta Fight Club #15 (NEW RULES!), 2026-12-17
  '6ac16eeb245696afb351590c': 'M-D', // RookideeVGC Qualifier| Prize Shiny Incineroar, 2026-12-21
  '6b2868dd688eccc4e903e960': 'M-D', // Off Meta Fight Club #16, 2026-12-24
}
