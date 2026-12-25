// What the damage calculator adds by hand to Smogon's calc (`src/lib/damage.ts`), by Showdown ID, so `npm run gen-data`
// can list what the regulation has whose code changes it and isn't here, as it does Speed's (`src/lib/speed.ts`). No
// imports: the generator reads it.

/** What changes a move's priority (`onModifyPriority`), worked out by `priorityOf`. */
export const PRIORITY_HANDLED: readonly string[] = ['grassyglide', 'galewings', 'prankster', 'triage']
/** What moves its user first or last within its priority, by chance or always (`onFractionalPriority`), which the
 * calc's order leaves out. */
export const PRIORITY_UNMODELLED: readonly string[] = [
  'quickdraw',
  'stall',
  'myceliummight',
  'quickclaw',
  'custapberry',
  'laggingtail',
  'fullincense',
]
/** What changes a move's accuracy (`onModifyAccuracy` and the like, or `move.accuracy` in its own code), worked out by
 * `accuracyOf`. */
export const ACCURACY_HANDLED: readonly string[] = [
  'noguard',
  'compoundeyes',
  'hustle',
  'sandveil',
  'snowcloak',
  'widelens',
  'zoomlens',
  'brightpowder',
  'thunder',
  'hurricane',
  'blizzard',
]
/** Those that do on what the calc doesn't know (confusion, a Lock-On or a Minimize before), to status moves alone, or
 * to moves that do nothing anyway (Flash Fire's). */
export const ACCURACY_UNMODELLED: readonly string[] = [
  'tangledfeet',
  'wonderskin',
  'flashfire',
  'lockon',
  'minimize',
  'glaiverush',
  'telekinesis',
  'gravity',
]
/** What changes a move's target (`move.target =`): Expanding Force in Psychic Terrain, the calc's own; Tera
 * Starstorm's as Terapagos-Stellar; Curse's, a status move's. */
export const TARGET_HANDLED: readonly string[] = ['expandingforce', 'terastarstorm', 'curse']
/** The damaging moves whose power or type hangs on the battle (`basePowerCallback`, `onBasePower`, `onModifyType`)
 * and that the calc doesn't work out: ours, by `patchOf`. Those it does are found in its own code by the generator,
 * which stops on any the regulation has that's in neither (`DAMAGE_KEYS` there). */
export const POWER_HANDLED: readonly string[] = [
  'lastrespects',
  'ragefist',
  'stompingtantrum',
  'temperflare',
  'avalanche',
  'round',
  'ficklebeam',
  'spitup',
  'beatup',
  'crushgrip',
  'dragonenergy',
]
/** The moves whose power hangs on what the regulation doesn't have, so the calc's is theirs: Water Shuriken's on
 * Greninja-Ash. */
export const POWER_UNAFFECTED: readonly string[] = ['watershuriken']
/** The damaging moves whose damage is set rather than rolled, which the calc doesn't work out: ours, by `fixedHit`
 * (Super Fang's and Endeavor's from the HP of the two; Counter's and the like's from the other's move they answer). */
export const DAMAGE_FIXED: readonly string[] = [
  'counter',
  'mirrorcoat',
  'metalburst',
  'comeuppance',
  'superfang',
  'endeavor',
]
/** The abilities and items whose code the generator finds changing a hit's damage that the calc's code doesn't name,
 * checked by hand: worked out by us (Fairy Aura, the field's `isFairyAura`), or changing no damage the calc shows (Good
 * as Gold blocks status moves alone; Ice Body's immunity is to the weather's damage). */
export const DAMAGE_HANDLED: readonly string[] = ['fairyaura', 'goodasgold', 'icebody']
/** The species the calc knows a Pokémon by where it has none of its own nor its base species' (Aegislash, by its
 * Shield Forme). */
export const SPECIES_AS: Readonly<Partial<Record<string, string>>> = { aegislash: 'aegislashshield' }

// What the one on one plays out by its own code (`src/lib/duel.ts`), past the damage: whatever changes the HP, the stats,
// the items or the turns of the two (`changesBattle` in `scripts/battleScan.ts` finds it by its code). `npm run gen-data`
// lists what the regulation has that's in none of the three. Moves' changes to their own user, and when they can be used,
// aren't listed: they come from the data (`moves.battle.json`).
/** Worked out: by `duel.ts`, or by what it reads from the calc at a turn's end (Leftovers, Poison Heal, Heatproof). */
export const DUEL_HANDLED: readonly string[] = [
  'cheekpouch',
  'heatproof',
  'innerfocus',
  'liquidooze',
  'magicguard',
  'poisonheal',
  'rockhead',
  'roughskin',
  'ironbarbs',
  'stickyhold',
  'sturdy',
  'choiceband',
  'choicescarf',
  'choicespecs',
  'focussash',
  'leftovers',
  'lifeorb',
  'oranberry',
  'rockyhelmet',
  'shellbell',
  'sitrusberry',
  'whiteherb',
  'bugbite',
  'knockoff',
  'pluck',
]
/** It would change a one on one, and isn't worked out yet: the one on one goes as if it weren't there. */
export const DUEL_LEFT_OUT: readonly string[] = [
  'berserk',
  'colorchange',
  'disguise',
  'electromorphosis',
  'gooey',
  'harvest',
  'justified',
  'magician',
  'moody',
  'pickpocket',
  'rattled',
  'speedboost',
  'spicyspray',
  'stamina',
  'thermalexchange',
  'unburden',
  'watercompaction',
  'weakarmor',
  'flameorb',
  'metronome',
  'toxicorb',
  'ejectbutton',
  'redcard',
  'weaknesspolicy',
  'burnup',
  'doubleshock',
  'covet',
  'thief',
]
/** It changes none: by chance alone, on a critical hit, on what it doesn't play (the other's stats dropping, an ally),
 * once one's down, as it comes in (its stages are set by hand), or it only guards against those. */
export const DUEL_UNAFFECTED: readonly string[] = [
  'aftermath',
  'angerpoint',
  'armortail',
  'aromaveil',
  'battlebond',
  'commander',
  'competitive',
  'costar',
  'cursedbody',
  'cutecharm',
  'damp',
  'defiant',
  'download',
  'eelevate',
  'effectspore',
  'flamebody',
  'flowerveil',
  'gluttony',
  'guarddog',
  'hospitality',
  'innardsout',
  'insomnia',
  'intimidate',
  'leafguard',
  'mirrorarmor',
  'moxie',
  'opportunist',
  'owntempo',
  'parentalbond',
  'pickup',
  'poisonpoint',
  'poisontouch',
  'purifyingsalt',
  'queenlymajesty',
  'specialorder',
  'static',
  'stench',
  'supersweetsyrup',
  'sweetveil',
  'symbiosis',
  'vitalspirit',
  'adrenalineorb',
  'aspearberry',
  'cheriberry',
  'chestoberry',
  'electricseed',
  'focusband',
  'grassyseed',
  'kingsrock',
  'leppaberry',
  'lumberry',
  'mentalherb',
  'mirrorherb',
  'mistyseed',
  'pechaberry',
  'persimberry',
  'psychicseed',
  'rawstberry',
  'beatup',
  'fellstinger',
  'jawlock',
  'orderup',
  'pollenpuff',
]
