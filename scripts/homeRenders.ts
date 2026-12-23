// The modern artwork's images: the Pokémon HOME renders the large images of a Pokémon are drawn from, and the Pokémon Champions menu icons its small
// ones are with them, from PokéAPI's sprites repo at the commit pinned in `sources.json` (`home`): which of its files is
// each Pokémon's (the same name for both), and the file as the site serves it. Its files
// are named after PokéAPI's own number for a Pokémon (`10034.png`), or the species' number and the look for a forme that
// only looks different (`666-garden.png`).

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'
import { ITEM_CELL, MENU_CELL } from './sprites.ts'

export const HOME_REPO = 'https://github.com/PokeAPI/sprites.git'
const HOME_RAW = 'https://raw.githubusercontent.com/PokeAPI/sprites'
/** Twice the 192px they're shown at, for screens of two pixels to one. */
const SIZE = 384
const QUALITY = 80
/** A kind of image of the repo's: its folder, and what each file is made into, cached under `cache`. */
interface ImageKind {
  folder: string
  cache: string
  ext: string
  make: (png: Buffer) => Promise<Buffer>
}
export const HOME_RENDERS: ImageKind = {
  folder: 'pokemon/other/home',
  cache: `${SIZE}q${QUALITY}`,
  ext: 'webp',
  make: (png) => sharp(png).resize(SIZE, SIZE).webp({ quality: QUALITY }).toBuffer(),
}
/** Champions' own menu icons, each as a cell of their sheet (`menuSheet`), or `scale` times as big. */
export const menuIcons = (scale = 1): ImageKind => {
  const [width, height] = [MENU_CELL.width * scale, MENU_CELL.height * scale]
  return {
    folder: 'pokemon/versions/generation-ix/champions/icons',
    cache: `menu-${width}x${height}`,
    ext: 'png',
    make: (png) =>
      sharp(png)
        .resize(width, height, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .png()
        .toBuffer(),
  }
}
/** An item's smooth art as a cell of the items' sheet, or `scale` times as big, its own margins cut off. */
const asItemIcon = async (png: Buffer, scale: number) => {
  const background = { r: 0, g: 0, b: 0, alpha: 0 }
  const margin = 3 * scale
  const size = ITEM_CELL.width * scale - 2 * margin
  const trimmed = await sharp(png).trim({ background }).png().toBuffer()
  return sharp(trimmed)
    .resize(size, size, { fit: 'contain', background })
    .extend({ left: margin, right: margin, top: margin, bottom: margin, background })
    .png()
    .toBuffer()
}
/** Small smooth art drawn far larger than it is, its edges sharpened so it doesn't blur. */
async function enlarge(png: Buffer, size: number): Promise<Buffer> {
  const trimmed = await sharp(png)
    .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  const { data, info } = await sharp(trimmed)
    .resize(size, size, { fit: 'inside', kernel: 'cubic' })
    .sharpen({ sigma: 6, m1: 1.2, m2: 2.2 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  for (let i = 3; i < data.length; i += 4) data[i] = Math.max(0, Math.min(255, (data[i]! - 128) * 5 + 128))
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .png()
    .toBuffer()
}
/** An item's smooth art added by hand (`scripts/item-art/<id>.png`), as `asItemIcon`: nothing without one. */
export async function addedItemArt(id: string, scale = 1): Promise<Buffer | undefined> {
  const file = join(import.meta.dirname, 'item-art', `${id}.png`)
  if (!existsSync(file)) return
  const png = readFileSync(file)
  const { width, height } = await sharp(png).metadata()
  const small = Math.max(width, height) < ITEM_CELL.width * scale * 0.45
  return asItemIcon(small ? await enlarge(png, ITEM_CELL.width * 7) : png, scale)
}
/** The repo's folders of smooth item art, the first to have an item its art: Scarlet and Violet's, Sword and
 * Shield's, then the Dream World's. Its `items/` itself is pixel art. */
export const itemArt = (scale = 1): readonly ImageKind[] =>
  ['gen9', 'gen8', 'dream-world'].map((folder) => ({
    folder: `items/${folder}`,
    cache: `items-${folder}-${ITEM_CELL.width * scale}`,
    ext: 'png',
    make: (png) => asItemIcon(png, scale),
  }))
/** Items whose smooth art is under another name: the one they had before, or, for Gold and Silver's, that of the later
 * item whose icon Showdown draws them with too. */
const RENAMED_ITEMS: Record<string, string> = {
  leek: 'stick',
  berry: 'oran-berry',
  'bitter-berry': 'persim-berry',
  'burnt-berry': 'aspear-berry',
  'gold-berry': 'sitrus-berry',
  'ice-berry': 'rawst-berry',
  'mint-berry': 'chesto-berry',
  'miracle-berry': 'lum-berry',
  'mystery-berry': 'leppa-berry',
  'prz-cure-berry': 'cheri-berry',
  'psn-cure-berry': 'pecha-berry',
  'pink-bow': 'silk-scarf',
  'polkadot-bow': 'silk-scarf',
}

/** An item's file, from its English name: `King's Rock` is `kings-rock`. */
export const itemFile = (name: string) => {
  const file = slug(name.replace(/['’.]/g, ''))
  return RENAMED_ITEMS[file] ?? file
}

/** Files fetched at once. */
const AT_ONCE = 12

interface HomeSpecies {
  id: string
  num: number
  forme: string
}

/** Species whose looks have files named after them: `<number>-<look>`. */
const NAMED_LOOKS = new Set([
  'arceus',
  'burmy',
  'cherrim',
  'deerling',
  'gastrodon',
  'genesect',
  'shellos',
  'silvally',
  'vivillon',
])

/** Pokémon whose file can't be told from PokéAPI's names; null for those it's known to have none of. */
const BY_HAND: Record<string, string | null> = {
  basculegionf: '10248',
  darmanitangalar: '10177',
  greninjabond: '10116',
  indeedeef: '10186',
  marowakalolatotem: '10149',
  // Showdown's is the family of three, PokéAPI's the family of four.
  maushold: '10257',
  mausholdfour: '925',
  meowsticf: '10025',
  meowsticfmega: '10326',
  meowsticmmega: '10314',
  mimikyubustedtotem: '10145',
  mimikyutotem: '10144',
  // Showdown's is the red core, PokéAPI's the meteor.
  minior: '10136',
  miniormeteor: '774',
  necrozmadawnwings: '10156',
  necrozmaduskmane: '10155',
  ogerponcornerstone: '10275',
  ogerponcornerstonetera: null,
  ogerponhearthflame: '10274',
  ogerponhearthflametera: null,
  ogerpontealtera: null,
  ogerponwellspring: '10273',
  ogerponwellspringtera: null,
  oinkolognef: '10254',
  pichuspikyeared: null,
  pikachualola: '10099',
  pikachuhoenn: '10095',
  pikachukalos: '10098',
  pikachuoriginal: '10094',
  pikachupartner: '10148',
  pikachusinnoh: '10096',
  pikachuunova: '10097',
  pikachuworld: '10160',
  raticatealolatotem: '10093',
  rockruffdusk: '10151',
  squawkabillyblue: '10260',
  squawkabillywhite: '10262',
  squawkabillyyellow: '10261',
  taurospaldeaaqua: '10252',
  taurospaldeablaze: '10251',
  taurospaldeacombat: '10250',
  toxtricitygmax: '10219',
  urshifugmax: '10226',
  vivillonpokeball: '666-poke-ball',
  // With no render of their own, their regular form's, which they look like.
  eeveestarter: '133',
  pikachustarter: '25',
  poltchageistartisan: '1012',
  polteageistantique: '855',
  sinistchamasterpiece: '1013',
  sinisteaantique: '854',
}

const slug = (forme: string) => forme.toLowerCase().replace(/[^a-z0-9]+/g, '-')

/**
 * Each Pokémon's file, without its extension: null for one known to have none, undefined for one it can't tell. `pokemonCsv` is PokéAPI's `pokemon.csv`,
 * whose names are ours but for their punctuation (`raichu-mega-x`); a species it has under a forme's name alone
 * (`aegislash-shield`) is at its National Pokédex number.
 */
export function homeFiles(pokemonCsv: readonly Record<string, string>[]) {
  const byName = new Map(pokemonCsv.map((row) => [row.identifier!.replace(/[^a-z0-9]/g, ''), row.id!]))
  return (s: HomeSpecies, base: string): string | null | undefined => {
    if (s.id in BY_HAND) return BY_HAND[s.id]
    if (s.forme && base === 'alcremie' && s.forme !== 'Gmax') return `${s.num}-${slug(s.forme)}-strawberry-sweet`
    if (s.forme && NAMED_LOOKS.has(base)) return `${s.num}-${slug(s.forme)}`
    return byName.get(s.id) ?? (s.forme ? undefined : String(s.num))
  }
}

/** The repo's images of a kind at a commit, as the site serves them, through a cache of what they're made into. */
export class RepoImages {
  private cache: string
  private commit: string
  private kind: ImageKind
  private get: (url: string) => Promise<Buffer | null>
  constructor(cache: string, commit: string, kind: ImageKind, get: (url: string) => Promise<Buffer | null>) {
    this.cache = join(cache, 'home', commit, kind.cache)
    this.commit = commit
    this.kind = kind
    this.get = get
  }

  /** An image, or null if the repo has none. */
  async file(name: string): Promise<Buffer | null> {
    const cached = join(this.cache, `${name}.${this.kind.ext}`)
    const missing = `${cached}.missing`
    if (existsSync(cached)) return readFileSync(cached)
    if (existsSync(missing)) return null
    const png = await this.get(`${HOME_RAW}/${this.commit}/sprites/${this.kind.folder}/${name}.png`)
    const made = png && (await this.kind.make(png))
    mkdirSync(this.cache, { recursive: true })
    writeFileSync(made ? cached : missing, made ?? '')
    return made
  }

  /** Several, by a key each, a few at a time; those the repo has none of are left out. */
  async files(names: ReadonlyMap<string, string>): Promise<Map<string, Buffer>> {
    const queue = [...names]
    const found = new Map<string, Buffer>()
    const worker = async () => {
      for (let next = queue.shift(); next; next = queue.shift()) {
        const body = await this.file(next[1])
        if (body) found.set(next[0], body)
      }
    }
    await Promise.all(Array.from({ length: AT_ONCE }, worker))
    return found
  }
}
