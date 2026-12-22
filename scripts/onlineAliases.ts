// Names in online team lists (`limitlessOnline.ts`) that aren't the dex's, by hand: Limitless's team lists are typed
// by the players, so the same few misspellings come up event after event. Each maps a name as an ID (lowercased, letters
// and digits alone: "Staraptorite" is `staraptorite`) to the dex's ID; one regulation's or another's alike, the event's
// regulation still checked after (an alias to what it hasn't is left out, as any name). A run ends with the names it
// couldn't read, the most frequent first: those worth an entry here. Only names that are clearly one thing: `rage` or
// `king` as a move, an ability given a move's name, two moves run together, stay unread. A Mega's stone is taken from the
// Pokémon whatever its item's spelling (`staraptor-mega` holds Staraptite), so stones need entries only for clarity.

/** What players write for no item. */
export const NO_ITEM: ReadonlySet<string> = new Set(['', 'n', 'none', 'noitem', 'nothing', 'noobject', 'semitem'])

export const ALIASES: {
  readonly pokemon: Readonly<Record<string, string>>
  readonly items: Readonly<Record<string, string>>
  readonly abilities: Readonly<Record<string, string>>
  readonly moves: Readonly<Record<string, string>>
  readonly natures: Readonly<Record<string, string>>
} = {
  pokemon: {
    // Limitless's own ID for Floette Eternal (its Mega is `floette-mega`, the dex's `floettemega`).
    floette: 'floetteeternal',
  },
  items: {
    // King's Rock cut at its apostrophe.
    king: 'kingsrock',
    kings: 'kingsrock',
    leftover: 'leftovers',
    leftoverts: 'leftovers',
    sitrusbarry: 'sitrusberry',
    whiteerb: 'whiteherb',
    choppleberry: 'chopleberry',
    culburberry: 'colburberry',
    chartyberry: 'chartiberry',
    // Mega Stones, the new ones' names not settled among players yet.
    staraptorite: 'staraptite',
    staraptita: 'staraptite',
    raichuitey: 'raichunitey',
    raihunitey: 'raichunitey',
    raichutitey: 'raichunitey',
    golisopodite: 'golisopite',
    golisipite: 'golisopite',
    glimmorite: 'glimmoranite',
    glimmonite: 'glimmoranite',
    frosslasite: 'froslassite',
    froslasstite: 'froslassite',
    dragonitite: 'dragoninite',
    dragoniteite: 'dragoninite',
    dragonitinite: 'dragoninite',
    dragonitete: 'dragoninite',
    scovillanite: 'scovillainite',
    garchompitite: 'garchompite',
    garchopitez: 'garchompitez',
    venosaurite: 'venusaurite',
    salamancite: 'salamencite',
    floettenite: 'floettite',
    pidgeottite: 'pidgeotite',
  },
  abilities: {
    chlorophll: 'chlorophyll',
    chloropyll: 'chlorophyll',
    blaxe: 'blaze',
    intimate: 'intimidate',
    solisrock: 'solidrock',
    poisontourch: 'poisontouch',
    roughtskin: 'roughskin',
    cursebody: 'cursedbody',
    regen: 'regenerator',
    lightingrod: 'lightningrod',
    lighteningrod: 'lightningrod',
    lightningrode: 'lightningrod',
    adaptibility: 'adaptability',
    competative: 'competitive',
    tecnichian: 'technician',
    unerve: 'unnerve',
    bulletproff: 'bulletproof',
    swiftswin: 'swiftswim',
    // Spanish.
    escamaespecial: 'marvelscale',
  },
  moves: {
    lastrespect: 'lastrespects',
    sworddance: 'swordsdance',
    changingscales: 'clangingscales',
    clamgingscales: 'clangingscales',
    calngingscales: 'clangingscales',
    watherball: 'weatherball',
    troathchop: 'throatchop',
    psyquic: 'psychic',
    closecombact: 'closecombat',
    overheart: 'overheat',
    nastlyplot: 'nastyplot',
    psychicnoice: 'psychicnoise',
    vaccumwave: 'vacuumwave',
    faketear: 'faketears',
    dragodarts: 'dragondarts',
    matchpunch: 'machpunch',
    wavecrush: 'wavecrash',
    grassyslide: 'grassyglide',
    ancientpowder: 'ancientpower',
    icebean: 'icebeam',
    icewindy: 'icywind',
    sacretsword: 'sacredsword',
    rooster: 'roost',
    protec: 'protect',
  },
  natures: {
    adament: 'adamant',
    // French.
    modeste: 'modest',
  },
}
