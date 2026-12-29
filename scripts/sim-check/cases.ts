// Interactions one by one, each with how it's to come out: what's said of a move before the turn, Review turn, and the
// log's lines.

import { answer, run } from '../../src/lib/sim/engine.ts'
import type { Action, Done, Expected, MoveExpected, SimSet } from '../../src/lib/sim/types.ts'
import { brief, hitsOn, under, type Check, type Report } from './lib.ts'
import { loadWords, type Words } from './words.ts'

const mon = (species: string, ability: string, moves: string | string[], item = ''): SimSet => ({
  species,
  ability,
  item,
  nature: 'serious',
  moves: [moves].flat(),
  points: [32, 0, 0, 0, 0, 0],
})
const use = (move: string, target?: number): Action => ({ do: 'move', move, target })
/** Fills the other places, doing nothing. */
const IDLE = mon('snorlax', 'thickfat', ['splash', 'yawn', 'protect'])

const garchomp = (moves: string | string[] = 'dragonclaw', item = '') => mon('garchomp', 'roughskin', moves, item)
const incineroar = (moves: string | string[]) => mon('incineroar', 'intimidate', moves)
const rotom = (move: string) => mon('rotomwash', 'levitate', move)
const milotic = (moves: string | string[] = 'splash') => mon('milotic', 'marvelscale', moves)
const gourgeist = (moves: string | string[]) => mon('gourgeist', 'frisk', moves)
const metagross = (item = '') => mon('metagross', 'clearbody', 'bulletpunch', item)

/** What's said of a move on its target: `hits`, `ko` (for sure), `works` (a status move with nothing against it), `fails`,
 * `none`, or `none: levitate`; `back: magicbounce` when sent back; `already`, with the type or ability it has. */
type Said =
  'already' | `already: ${string}` | 'hits' | 'ko' | 'works' | 'fails' | 'none' | `none: ${string}` | `back: ${string}`

const MOVES: [name: string, user: SimSet, move: string, foe: SimSet, said: Said][] = [
  ['Toxic on Steel', mon('toxapex', 'regenerator', 'toxic'), 'toxic', metagross(), 'none'],
  ['Toxic on Ground', mon('toxapex', 'regenerator', 'toxic'), 'toxic', garchomp(), 'works'],
  ['Toxic with Corrosion on Steel', mon('glimmora', 'corrosion', 'toxic'), 'toxic', metagross(), 'works'],
  ['Thunder Wave on Electric', rotom('thunderwave'), 'thunderwave', mon('raichu', 'static', 'nuzzle'), 'none'],
  ['Thunder Wave on Ground', rotom('thunderwave'), 'thunderwave', garchomp(), 'none'],
  [
    'Will-O-Wisp on Fire',
    mon('rotomheat', 'levitate', 'willowisp'),
    'willowisp',
    mon('arcanine', 'intimidate', 'flareblitz'),
    'none',
  ],
  [
    'Sleep Powder on Grass',
    mon('venusaur', 'chlorophyll', 'sleeppowder'),
    'sleeppowder',
    mon('meganium', 'overgrow', 'gigadrain'),
    'none',
  ],
  [
    'Sleep Powder on Safety Goggles',
    mon('venusaur', 'chlorophyll', 'sleeppowder'),
    'sleeppowder',
    garchomp('dragonclaw', 'safetygoggles'),
    'none: safetygoggles',
  ],
  ['Soak on a Water type', milotic('soak'), 'soak', milotic(), 'already: water'],
  ['Soak on one half Water', milotic('soak'), 'soak', mon('pelipper', 'keeneye', 'splash'), 'works'],
  ['Trick-or-Treat on a Ghost type', gourgeist('trickortreat'), 'trickortreat', gourgeist('splash'), 'already: ghost'],
  [
    'Worry Seed on Insomnia',
    gourgeist('worryseed'),
    'worryseed',
    mon('ariados', 'insomnia', 'splash'),
    'already: insomnia',
  ],
  ['Worry Seed on another', gourgeist('worryseed'), 'worryseed', garchomp('splash'), 'works'],
  [
    'Worry Seed on an ability that stays',
    gourgeist('worryseed'),
    'worryseed',
    mon('mimikyu', 'disguise', 'splash'),
    'none',
  ],
  ['Soak on Good as Gold', milotic('soak'), 'soak', mon('gholdengo', 'goodasgold', 'splash'), 'none: goodasgold'],
  [
    'Magic Powder on a Grass type',
    mon('hatterene', 'healer', 'magicpowder'),
    'magicpowder',
    mon('rillaboom', 'overgrow', 'splash'),
    'none',
  ],
  [
    'Entrainment on the same ability',
    mon('audino', 'healer', 'entrainment'),
    'entrainment',
    mon('hatterene', 'healer', 'splash'),
    'already: sameAbility',
  ],
  [
    'Role Play on an ability that stays',
    mon('alakazam', 'innerfocus', 'roleplay'),
    'roleplay',
    mon('mimikyu', 'disguise', 'splash'),
    'none',
  ],
  [
    'Skill Swap on the same ability',
    mon('alakazam', 'innerfocus', 'skillswap'),
    'skillswap',
    mon('lucario', 'innerfocus', 'splash'),
    'works',
  ],
  // Its ally, IDLE, has Thick Fat.
  [
    'Doodle, all with the same ability',
    mon('grafaiai', 'thickfat', 'doodle'),
    'doodle',
    mon('snorlax', 'thickfat', 'splash'),
    'already: sameAbility',
  ],
  ['Prankster on Dark', mon('whimsicott', 'prankster', 'taunt'), 'taunt', incineroar('fakeout'), 'none'],
  ['The same without Prankster', mon('whimsicott', 'infiltrator', 'taunt'), 'taunt', incineroar('fakeout'), 'works'],
  [
    'Scrappy on Ghost',
    mon('kangaskhan', 'scrappy', 'bodyslam'),
    'bodyslam',
    mon('gengar', 'cursedbody', 'shadowball'),
    'hits',
  ],
  [
    'Normal on Ghost',
    mon('kangaskhan', 'innerfocus', 'bodyslam'),
    'bodyslam',
    mon('gengar', 'cursedbody', 'shadowball'),
    'none',
  ],
  ['Earthquake on Levitate', garchomp('earthquake'), 'earthquake', rotom('thunderbolt'), 'none: levitate'],
  [
    'Mold Breaker on Levitate',
    mon('excadrill', 'moldbreaker', 'earthquake'),
    'earthquake',
    rotom('thunderbolt'),
    'hits',
  ],
  ['Earthquake on Air Balloon', garchomp('earthquake'), 'earthquake', metagross('airballoon'), 'none: airballoon'],
  [
    'Earthquake on Flying',
    garchomp('earthquake'),
    'earthquake',
    mon('corviknight', 'pressure', 'bravebird', 'airballoon'),
    'none',
  ],
  [
    'Thunderbolt on Lightning Rod',
    rotom('thunderbolt'),
    'thunderbolt',
    mon('raichu', 'lightningrod', 'nuzzle'),
    'none: lightningrod',
  ],
  [
    'Hydro Pump on Storm Drain',
    rotom('hydropump'),
    'hydropump',
    mon('gastrodon', 'stormdrain', 'earthpower'),
    'none: stormdrain',
  ],
  [
    'Flamethrower on Flash Fire',
    mon('charizard', 'blaze', 'flamethrower'),
    'flamethrower',
    mon('houndoom', 'flashfire', 'darkpulse'),
    'none: flashfire',
  ],
  [
    'Fake Out into Psychic Terrain',
    incineroar('fakeout'),
    'fakeout',
    mon('indeedee', 'psychicsurge', 'psychic'),
    'none: psychicterrain',
  ],
  [
    'Fake Out on Armor Tail',
    incineroar('fakeout'),
    'fakeout',
    mon('farigiraf', 'armortail', 'psychic'),
    'none: armortail',
  ],
  ['Fake Out on Inner Focus', incineroar('fakeout'), 'fakeout', mon('lucario', 'innerfocus', 'aurasphere'), 'hits'],
  [
    'Spore on Good as Gold',
    mon('breloom', 'technician', 'spore'),
    'spore',
    mon('gholdengo', 'goodasgold', 'makeitrain'),
    'none: goodasgold',
  ],
  [
    'Thunder Wave on Magic Bounce',
    rotom('thunderwave'),
    'thunderwave',
    mon('hatterene', 'magicbounce', 'psychic'),
    'back: magicbounce',
  ],
  ['Dragon Claw on Fairy', garchomp(), 'dragonclaw', mon('sylveon', 'pixilate', 'hypervoice'), 'none'],
  ['Fissure on Sturdy', garchomp('fissure'), 'fissure', mon('archaludon', 'sturdy', 'flashcannon'), 'none: sturdy'],
  [
    'Close Combat on Focus Sash',
    mon('lucario', 'innerfocus', 'closecombat'),
    'closecombat',
    mon('weavile', 'pressure', 'icepunch', 'focussash'),
    'hits',
  ],
  [
    'The same without the Sash',
    mon('lucario', 'innerfocus', 'closecombat'),
    'closecombat',
    mon('weavile', 'pressure', 'icepunch'),
    'ko',
  ],
  ['Tailwind', mon('whimsicott', 'prankster', 'tailwind'), 'tailwind', garchomp(), 'works'],
  ['Aurora Veil without snow', mon('ninetalesalola', 'snowcloak', 'auroraveil'), 'auroraveil', garchomp(), 'fails'],
]

interface TurnCase {
  name: string
  /** Each side's first Pokémon and what it does; `with`, its ally in place of an idle one. */
  you: [SimSet, Action]
  foe: [SimSet, Action]
  youWith?: [SimSet, Action]
  foeWith?: [SimSet, Action]
  /** Review turn, for each first Pokémon: whom its move is on and how, `cant: flinch`, or that it doesn't get to move. */
  review: [you: string, foe: string]
}
const TURNS: TurnCase[] = [
  {
    name: 'Protect',
    you: [incineroar('flareblitz'), use('flareblitz', 1)],
    foe: [garchomp('protect'), use('protect')],
    review: ['p2:0 none: protect', 'works'],
  },
  {
    name: 'Will-O-Wisp into Protect',
    you: [incineroar('willowisp'), use('willowisp', 1)],
    foe: [garchomp('protect'), use('protect')],
    review: ['p2:0 none: protect', 'works'],
  },
  {
    name: 'Feint into Protect',
    you: [mon('lucario', 'innerfocus', 'feint'), use('feint', 1)],
    foe: [garchomp('protect'), use('protect')],
    review: ['p2:0 hits', 'works'],
  },
  {
    name: 'Rock Slide into Wide Guard',
    you: [garchomp('rockslide'), use('rockslide')],
    foe: [mon('armarouge', 'flashfire', 'wideguard'), use('wideguard')],
    review: ['p2:0 none: wideguard, p2:1 none: wideguard', 'works'],
  },
  {
    name: 'Fake Out',
    you: [incineroar('fakeout'), use('fakeout', 1)],
    foe: [garchomp(), use('dragonclaw', 1)],
    review: ['p2:0 hits', 'cant: flinch'],
  },
  {
    name: 'Earthquake after Magnet Rise',
    you: [garchomp('earthquake', 'ironball'), use('earthquake')],
    foe: [mon('magnezone', 'sturdy', 'magnetrise'), use('magnetrise')],
    foeWith: [mon('corviknight', 'pressure', 'splash'), use('splash')],
    review: ['p1:1 hits, p2:0 none: magnetrise, p2:1 none', 'works'],
  },
  {
    name: "Taunt, after an ally's",
    you: [mon('whimsicott', 'infiltrator', 'taunt'), use('taunt', 1)],
    youWith: [mon('whimsicott', 'prankster', 'taunt'), use('taunt', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 1)],
    review: ['already', 'p1:0 hits'],
  },
  {
    name: "Soak, after an ally's",
    you: [milotic('soak'), use('soak', 1)],
    youWith: [mon('greninja', 'torrent', 'soak'), use('soak', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 1)],
    review: ['p2:0 already: water', 'p1:0 hits'],
  },
  {
    name: 'Doodle, all with the same ability',
    you: [mon('grafaiai', 'thickfat', 'doodle'), use('doodle', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 2)],
    review: ['already: sameAbility', 'p1:1 hits'],
  },
  {
    name: 'Worry Seed, the first',
    you: [gourgeist('worryseed'), use('worryseed', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 2)],
    review: ['works', 'p1:1 hits'],
  },
  {
    name: "Worry Seed, after an ally's",
    you: [gourgeist('worryseed'), use('worryseed', 1)],
    youWith: [mon('meowscarada', 'overgrow', 'worryseed'), use('worryseed', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 2)],
    review: ['p2:0 already: insomnia', 'p1:1 hits'],
  },
  {
    name: 'Soak on a Water type behind Substitute',
    you: [gourgeist('soak'), use('soak', 1)],
    foe: [mon('greninja', 'torrent', 'substitute'), use('substitute')],
    review: ['none: substitute', 'works'],
  },
  {
    name: 'Taunt, which goes through Substitute',
    you: [mon('whimsicott', 'chlorophyll', 'taunt'), use('taunt', 1)],
    foe: [mon('dragapult', 'clearbody', 'substitute'), use('substitute')],
    review: ['works', 'works'],
  },
  {
    name: 'Soak from Infiltrator, on one behind Substitute',
    you: [mon('whimsicott', 'infiltrator', 'soak'), use('soak', 1)],
    foe: [mon('dragapult', 'clearbody', 'substitute'), use('substitute')],
    review: ['works', 'works'],
  },
  {
    name: "Toxic, after an ally's Will-O-Wisp",
    you: [mon('milotic', 'marvelscale', 'toxic'), use('toxic', 1)],
    youWith: [mon('whimsicott', 'prankster', 'willowisp'), use('willowisp', 1)],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 1)],
    review: ['none: brn', 'p1:0 hits'],
  },
  {
    name: "Tailwind, after an ally's",
    you: [mon('whimsicott', 'infiltrator', 'tailwind'), use('tailwind')],
    youWith: [mon('whimsicott', 'prankster', 'tailwind'), use('tailwind')],
    foe: [mon('snorlax', 'thickfat', 'bodyslam'), use('bodyslam', 1)],
    review: ['already', 'p1:0 hits'],
  },
  {
    name: 'Counter',
    you: [incineroar('flareblitz'), use('flareblitz', 1)],
    foe: [mon('conkeldurr', 'guts', 'counter'), use('counter')],
    review: ['p2:0 hits', 'p1:0 hits'],
  },
  {
    name: 'Follow Me',
    you: [incineroar('flareblitz'), use('flareblitz', 1)],
    foe: [garchomp(), use('dragonclaw', 1)],
    foeWith: [mon('indeedeef', 'owntempo', 'followme'), use('followme')],
    review: ['p2:1 hits', 'p1:0 hits'],
  },
  {
    name: 'Rage Powder, on a Grass type',
    you: [mon('meowscarada', 'overgrow', 'knockoff'), use('knockoff', 1)],
    foe: [garchomp(), use('dragonclaw', 1)],
    foeWith: [mon('volcarona', 'flamebody', 'ragepowder'), use('ragepowder')],
    review: ['p2:0 hits', 'p1:0 hits'],
  },
  {
    name: 'Sucker Punch, no attack coming',
    you: [mon('kingambit', 'defiant', 'suckerpunch'), use('suckerpunch', 1)],
    foe: [garchomp('swordsdance'), use('swordsdance')],
    review: ['fails', 'works'],
  },
  {
    name: 'Its target switches',
    you: [incineroar('flareblitz'), use('flareblitz', 1)],
    foe: [garchomp(), { do: 'switch', to: 'p2:2' }],
    review: ['p2:2 hits', 'no move'],
  },
  {
    name: 'Toxic on Immunity',
    you: [mon('toxapex', 'regenerator', 'toxic'), use('toxic', 1)],
    foe: [mon('snorlax', 'immunity', 'bodyslam'), use('bodyslam', 1)],
    review: ['p2:0 none: immunity', 'p1:0 hits'],
  },
]

/** Intimidate coming in, on each: the lines it's to have, `foe` the one it meets. */
const INTIMIDATE: [ability: string, species: string, lines: string[], item?: string][] = [
  ['defiant', 'kingambit', ['foe −1 Atk', 'foe Defiant, +2 Atk']],
  ['competitive', 'milotic', ['foe −1 Atk', 'foe Competitive, +2 SpA']],
  ['contrary', 'malamar', ['foe +1 Atk']],
  ['mirrorarmor', 'corviknight', ['foe Mirror Armor']],
  ['clearbody', 'metagross', ["foe stats aren't lowered (Clear Body)"]],
  ['innerfocus', 'lucario', ["foe stats aren't lowered (Inner Focus)"]],
  ['owntempo', 'slowbro', ["foe stats aren't lowered (Own Tempo)"]],
  ['scrappy', 'kangaskhan', ["foe stats aren't lowered (Scrappy)"]],
  ['guarddog', 'mabosstiff', ['foe Guard Dog, +1 Atk']],
  ['roughskin', 'garchomp', ['foe White Herb used up'], 'whiteherb'],
  ['roughskin', 'garchomp', ['foe −1 Atk', 'foe +1 Spe (Adrenaline Orb)'], 'adrenalineorb'],
]

/** A move made again: what's said of it the second time. */
const AGAIN: [name: string, user: SimSet, move: string, said: Said, then?: string][] = [
  ['Lock-On again', mon('regirock', 'clearbody', 'lockon'), 'lockon', 'already'],
  ['Taunt again', mon('whimsicott', 'infiltrator', 'taunt'), 'taunt', 'already'],
  ['Leech Seed again', mon('whimsicott', 'infiltrator', 'leechseed'), 'leechseed', 'already'],
  ['Tailwind again', mon('whimsicott', 'infiltrator', 'tailwind'), 'tailwind', 'already'],
  ['Rain Dance again', mon('milotic', 'marvelscale', 'raindance'), 'raindance', 'already'],
  ['Substitute again', mon('whimsicott', 'infiltrator', 'substitute'), 'substitute', 'already'],
  ['Aqua Ring again', mon('milotic', 'marvelscale', 'aquaring'), 'aquaring', 'already'],
  ['Wish again', mon('sylveon', 'cutecharm', 'wish'), 'wish', 'already'],
  ['Soak again', mon('milotic', 'marvelscale', 'soak'), 'soak', 'already: water'],
  ['Magic Powder again', mon('hatterene', 'healer', 'magicpowder'), 'magicpowder', 'already: psychic'],
  ['Trick-or-Treat again', gourgeist('trickortreat'), 'trickortreat', 'already: ghost'],
  ["Forest's Curse again", mon('trevenant', 'naturalcure', 'forestscurse'), 'forestscurse', 'already: grass'],
  ['Worry Seed again', gourgeist('worryseed'), 'worryseed', 'already: insomnia'],
  ['Simple Beam again', mon('audino', 'healer', 'simplebeam'), 'simplebeam', 'already: simple'],
  ['Entrainment again', mon('audino', 'healer', 'entrainment'), 'entrainment', 'already: sameAbility'],
  ['Role Play again', mon('alakazam', 'innerfocus', 'roleplay'), 'roleplay', 'already: sameAbility'],
  ['Conversion again', mon('porygonz', 'adaptability', ['icebeam', 'conversion']), 'conversion', 'already: ice'],
  ['Soak after Trick-or-Treat', gourgeist(['trickortreat', 'soak']), 'trickortreat', 'works', 'soak'],
  ['Trick-or-Treat after Soak', gourgeist(['soak', 'trickortreat']), 'soak', 'works', 'trickortreat'],
  ['Skill Swap again, to swap back', mon('alakazam', 'innerfocus', 'skillswap'), 'skillswap', 'works'],
  ['Stockpile again, to add to it', mon('arbok', 'intimidate', 'stockpile'), 'stockpile', 'works'],
  ['Toxic on one burned', mon('milotic', 'marvelscale', ['willowisp', 'toxic']), 'willowisp', 'none: brn', 'toxic'],
]

/** A status move on one behind a substitute it already has: what's said of it before the turn. */
const BEHIND: [name: string, user: SimSet, move: string, said: Said][] = [
  ['Toxic', milotic('toxic'), 'toxic', 'none: substitute'],
  ['Soak', gourgeist('soak'), 'soak', 'none: substitute'],
  ['Leech Seed', gourgeist('leechseed'), 'leechseed', 'none: substitute'],
  ['Cotton Spore', mon('whimsicott', 'chlorophyll', 'cottonspore'), 'cottonspore', 'none: substitute'],
  ['Taunt', mon('whimsicott', 'chlorophyll', 'taunt'), 'taunt', 'works'],
  ['Role Play', mon('alakazam', 'innerfocus', 'roleplay'), 'roleplay', 'works'],
  ['Toxic from Infiltrator', mon('whimsicott', 'infiltrator', 'toxic'), 'toxic', 'works'],
]

/** With none of its moves left to make, Struggle: why each of its own is ruled out, `pp` those out of it. */
const STRUGGLES: [name: string, moves: string[], foe: SimSet, why: string[]][] = [
  ['Taunt', ['recover', 'toxic'], mon('whimsicott', 'prankster', ['taunt', 'splash']), ['taunt', 'taunt']],
  ['no PP left', ['recover'], mon('whimsicott', 'prankster', 'splash'), ['pp']],
]

/** An item going from one to another: the lines it's to have, `you` who makes the move or has the ability. */
const ITEMS: [name: string, you: SimSet, move: string, foe: SimSet, lines: string[]][] = [
  [
    'Thief',
    mon('weavile', 'pressure', 'thief'),
    'thief',
    metagross('sitrusberry'),
    ['foe loses Sitrus Berry (Thief)', 'you holds Sitrus Berry (Thief)'],
  ],
  [
    'Covet',
    mon('sylveon', 'cutecharm', 'covet'),
    'covet',
    metagross('sitrusberry'),
    ['foe loses Sitrus Berry (Covet)', 'you holds Sitrus Berry (Covet)'],
  ],
  [
    'Magician',
    mon('delphox', 'magician', 'psychic'),
    'psychic',
    metagross('sitrusberry'),
    ['foe loses Sitrus Berry (Magician)', 'you holds Sitrus Berry (Magician)'],
  ],
  [
    'Trick for nothing',
    mon('alakazam', 'innerfocus', 'trick', 'choicescarf'),
    'trick',
    metagross(),
    ['foe holds Choice Scarf (Trick)', 'you loses Choice Scarf (Trick)'],
  ],
  [
    'Trick both ways',
    mon('alakazam', 'innerfocus', 'trick', 'choicescarf'),
    'trick',
    metagross('sitrusberry'),
    ['foe holds Choice Scarf (Trick)', 'you holds Sitrus Berry (Trick)'],
  ],
]

const none = ({ by, back, already }: Pick<Expected, 'by' | 'back' | 'already'>): Said =>
  already === true
    ? 'already'
    : already
      ? `already: ${typeof already === 'string' ? already : 'type' in already ? already.type : already.ability}`
      : back
        ? `back: ${by}`
        : by
          ? `none: ${by}`
          : 'none'
function said(x: MoveExpected | undefined): Said {
  if (x?.fails) return x.fails.already ? none(x.fails) : 'fails'
  const on = x?.on.find((y) => y.target === 'p2:0')
  if (!on) return 'works'
  return on.none ? none(on) : on.ko === 1 ? 'ko' : 'hits'
}
function reviewed(does: Done | undefined): string {
  if (!does) return 'no move'
  if (does.cant) return `cant: ${does.cant}`
  if (does.fails) return does.fails.already || does.fails.by ? none(does.fails) : 'fails'
  return does.on.map((x) => `${x.target} ${x.none ? none(x) : 'hits'}`).join(', ') || 'works'
}

export const check: Check = {
  parts: 1,
  async run({ report }) {
    const words = await loadWords()
    // One that breaks doesn't keep the rest from being checked.
    const each = (name: string, go: () => void) => {
      report.count('interactions')
      try {
        go()
      } catch (e) {
        report.problem(`${name}: ${(e as Error).message}`, String((e as Error).stack))
      }
    }
    for (const x of MOVES) each(x[0], () => ofMove(report, ...x))
    for (const x of TURNS) each(x.name, () => ofTurn(report, x))
    for (const x of AGAIN) each(x[0], () => ofAgain(report, ...x))
    for (const x of BEHIND) each(`${x[0]} on a substitute`, () => ofBehind(report, ...x))
    for (const x of STRUGGLES) each(`Struggle, ${x[0]}`, () => ofStruggle(report, words, ...x))
    for (const x of ITEMS) each(x[0], () => ofItem(report, words, ...x))
    for (const x of INTIMIDATE) each(`Intimidate on ${x[0]}`, () => ofIntimidate(report, words, ...x))
  },
}

const begin = (p1: SimSet[], p2: SimSet[]) =>
  run({ do: 'load', script: { teams: { p1, p2 }, begin: null, seed: 1, steps: [] } })

function ofMove(report: Report, name: string, user: SimSet, move: string, foe: SimSet, wanted: Said) {
  const battle = begin([user, IDLE], [foe, IDLE])
  const got = said(answer({ do: 'expected', mon: 'p1:0', mega: false }).expected?.[move])
  if (got !== wanted) return report.problem(`${name}: said "${got}", not "${wanted}"`, '')
  const slot = battle.ask!.sides.p1.slots[0]
  const kind = slot.kind === 'move' && slot.moves.find((m) => m.id === move)?.target
  // The foe's at the ally, away from who's making the move.
  const actions = {
    p1: [use(move, kind === 'normal' || kind === 'adjacentFoe' ? 1 : undefined), use('splash')],
    p2: [use(foe.moves[0], 2), use('splash')],
  }
  const { events } = run({ do: 'play', actions }).steps.at(-1)!
  const came = under(
    events,
    events.findIndex((e) => e.type === 'move' && e.who === 'p1:0'),
  )
  const last = hitsOn(came, 'p2:0').at(-1)
  // What stops it can start something of its own (Flash Fire).
  const worked = came.some(
    (e) =>
      ['-status', '-start', '-sidestart', '-ability', '-activate'].includes(e.type) &&
      // Skill Swap's is said of its user.
      (e.who === 'p2:0' || e.side === 'p1' || e.id === 'skillswap') &&
      wanted !== `none: ${e.id}`,
  )
  const right =
    wanted === 'ko'
      ? last?.hp === 0
      : wanted === 'hits'
        ? !!last && last.hp! > 0
        : wanted === 'works'
          ? worked
          : !last && !worked
  if (!right) report.problem(`${name}: said "${wanted}", which isn't what happened`, brief(came))
}

function ofAgain(report: Report, name: string, user: SimSet, move: string, wanted: Said, then = move) {
  const battle = begin([user, IDLE], [garchomp('swordsdance'), IDLE])
  const slot = battle.ask!.sides.p1.slots[0]
  const kind = slot.kind === 'move' && slot.moves.find((m) => m.id === move)?.target
  const actions = {
    p1: [use(move, kind === 'normal' ? 1 : undefined), use('splash')],
    p2: [use('swordsdance'), use('splash')],
  }
  run({ do: 'play', actions })
  const got = said(answer({ do: 'expected', mon: 'p1:0', mega: false }).expected?.[then])
  if (got !== wanted) report.problem(`${name}: said "${got}", not "${wanted}"`, '')
}

function ofBehind(report: Report, name: string, user: SimSet, move: string, wanted: Said) {
  begin([{ ...user, moves: [move, 'splash'] }, IDLE], [garchomp(['substitute', 'splash']), IDLE])
  run({ do: 'play', actions: { p1: [use('splash'), use('splash')], p2: [use('substitute'), use('splash')] } })
  const got = said(answer({ do: 'expected', mon: 'p1:0', mega: false }).expected?.[move])
  if (got !== wanted) report.problem(`${name} on a substitute: said "${got}", not "${wanted}"`, '')
}

function ofStruggle(report: Report, words: Words, name: string, moves: string[], foe: SimSet, wanted: string[]) {
  let battle = begin([milotic(moves), IDLE], [foe, IDLE])
  const slot = () => battle.ask!.sides.p1.slots[0]
  const left = () => {
    const s = slot()
    return s.kind === 'move' ? s.moves : []
  }
  // Recover has at most 8 PP.
  for (let i = 0; i < 20 && !left().some((m) => m.id === 'struggle'); i++)
    battle = run({
      do: 'play',
      actions: {
        p1: [use(moves[0]), use('splash')],
        p2: [use(foe.moves[0], foe.moves[0] === 'taunt' ? 1 : undefined), use('splash')],
      },
    })
  const got = left()
    .map((m) => (m.disabled ? m.why : m.id))
    .join()
  if (got !== [...wanted, 'struggle'].join()) return report.problem(`Struggle, ${name}: its moves are "${got}"`, '')
  const { events, after } = run({
    do: 'play',
    actions: { p1: [use('struggle'), use('splash')], p2: [use('splash'), use('splash')] },
  }).steps.at(-1)!
  const lines = events.filter((e) => e.who === 'p1:0').map((e) => words.eventText(e, after))
  if (
    !lines.some((x) => x.endsWith('has no moves left')) ||
    !events.some((e) => e.type === 'move' && e.id === 'struggle')
  )
    report.problem(`Struggle, ${name}: the log has "${lines.join(' / ')}"`, '')
}

function ofTurn(report: Report, { name, you, foe, youWith, foeWith, review }: TurnCase) {
  const other = youWith ?? [IDLE, use('splash')]
  const foes = foeWith ?? [IDLE, use('splash')]
  begin([you[0], other[0]], [foe[0], foes[0], mon('dragonite', 'multiscale', 'roost')])
  const order = answer({ do: 'order', actions: { p1: [you[1], other[1]], p2: [foe[1], foes[1]] }, chosen: {} }).order!
  for (const [i, ref] of ['p1:0', 'p2:0'].entries()) {
    const got = reviewed(order.find((x) => x.mon === ref)?.does)
    if (got !== review[i]) report.problem(`${name}: Review turn has ${ref} "${got}", not "${review[i]}"`, '')
  }
}

function ofIntimidate(report: Report, words: Words, ability: string, species: string, lines: string[], item = '') {
  const { events, after } = begin([incineroar('fakeout'), IDLE], [mon(species, ability, 'protect', item), IDLE])
    .steps[0]
  // Those both foes lose are said together.
  const got = words
    .linesOf(events, after, events.length, new Set())
    .map((x) => x.text.replaceAll('[[p2:0]] [[p2:1]]', 'foe').replaceAll('[[p2:0]]', 'foe').replaceAll('\u00a0', ' '))
  for (const line of lines)
    if (!got.includes(line))
      report.problem(`Intimidate on ${ability}${item && `, ${item}`}: no line "${line}"`, got.join(' / '))
}

function ofItem(report: Report, words: Words, name: string, you: SimSet, move: string, foe: SimSet, lines: string[]) {
  begin([you, IDLE], [foe, IDLE])
  const actions = { p1: [use(move, 1), use('splash')], p2: [use(foe.moves[0], 2), use('splash')] }
  const { events, after } = run({ do: 'play', actions }).steps.at(-1)!
  const got = words
    .linesOf(events, after, events.length, new Set())
    .map((x) => x.text.replaceAll('[[p1:0]]', 'you').replaceAll('[[p2:0]]', 'foe'))
    .filter((x) => / (loses|holds) /.test(x))
  if (got.join() !== lines.join()) report.problem(`${name}: not the lines it's to have`, got.join(' / '))
}
