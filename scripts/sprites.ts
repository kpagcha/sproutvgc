// The sprites `gen-data.ts` takes from Pokémon Showdown's server, trimmed to what the regulation has: its icon sheets
// (every Pokémon and every item, one sheet each) cut down to the regulation's entries, and its gen5 sprite of each
// legal Pokémon (Smogon's dex's xy sprite, centered as gen5's are, for one Showdown hasn't drawn in gen5 yet: some
// new Megas). Showdown's sprites aren't versioned, so a fetch is cached under the date it was made (`sprites` in
// `sources.json`): reruns read the cache, and `--update` fetches them again.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import sharp from 'sharp'

const SPRITES = 'https://play.pokemonshowdown.com/sprites'
/** Smogon's dex's sprites: its xy ones (`xy/raichu-mega-x.gif`), stills, drawn for every Mega. */
export const SMOGON_SPRITES = 'https://www.smogon.com/dex/media/sprites'
/** Showdown's gen5 sprites' size, which a sprite from elsewhere is centered in. */
const GEN5_SIZE = 96

/** A cell of a sprite sheet: its size, and how many cells a row has. */
interface Sheet {
  file: string
  width: number
  height: number
  columns: number
}

/** Showdown's sheets (`getPokemonIcon` and `getItemIcon` in its client's `battle-dex.ts`). */
export const POKEMON_ICONS: Sheet = { file: 'pokemonicons-sheet.png', width: 40, height: 30, columns: 12 }
export const ITEM_ICONS: Sheet = { file: 'itemicons-sheet.png', width: 24, height: 24, columns: 16 }
/** Ours: rows as long as Showdown's, so the trimmed sheets keep its proportions. */
const OUT_COLUMNS = 16
/** A cell of the menu icons' sheet: twice the pixel icons', for screens of two pixels to one. */
export const MENU_CELL = { width: POKEMON_ICONS.width * 2, height: POKEMON_ICONS.height * 2 }
/** And of the smooth items'. */
export const ITEM_CELL = { width: ITEM_ICONS.width * 2, height: ITEM_ICONS.height * 2 }

/** Fetches Showdown's sprites (or another server's, from `base`), through a cache keyed by the date of the fetch. */
export class SpriteSource {
  private cache: string
  private get: (url: string) => Promise<Buffer | null>
  private base: string
  constructor(cache: string, get: (url: string) => Promise<Buffer | null>, base = SPRITES) {
    this.cache = cache
    this.get = get
    this.base = base
  }

  /** A sprite (`gen5/garchomp.png`), or null if Showdown has none. */
  async file(path: string): Promise<Buffer | null> {
    const cached = join(this.cache, path)
    const missing = `${cached}.missing`
    if (existsSync(cached)) return readFileSync(cached)
    if (existsSync(missing)) return null
    const body = await this.get(`${this.base}/${path}`)
    mkdirSync(dirname(cached), { recursive: true })
    if (body) writeFileSync(cached, body)
    else writeFileSync(missing, '')
    return body
  }

  /** A sprite as raw RGBA pixels. */
  async pixels(path: string): Promise<{ data: Buffer; width: number; height: number }> {
    const body = await this.file(path)
    if (!body) throw new Error(`Showdown has no sprite ${path}`)
    const { data, info } = await sharp(body).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
    return { data, width: info.width, height: info.height }
  }
}

/** Smogon's dex's name for a Pokémon's sprites, from its name: `Raichu-Mega-X` is `raichu-mega-x`. */
export const smogonSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** A sprite from elsewhere as a gen5 one: a PNG of gen5's size, centered in it (shrunk to fit if bigger). */
export async function asGen5(body: Buffer): Promise<Buffer> {
  const img = await sharp(body)
    .ensureAlpha()
    .resize(GEN5_SIZE, GEN5_SIZE, { fit: 'inside', withoutEnlargement: true, kernel: 'nearest' })
    .png()
    .toBuffer({ resolveWithObject: true })
  const { width, height } = img.info
  const left = Math.floor((GEN5_SIZE - width) / 2)
  const top = Math.floor((GEN5_SIZE - height) / 2)
  return sharp(img.data)
    .extend({
      left,
      right: GEN5_SIZE - width - left,
      top,
      bottom: GEN5_SIZE - height - top,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png({ compressionLevel: 9 })
    .toBuffer()
}

/**
 * A sheet of the cells at `indexes` of Showdown's `sheet`, in that order, `OUT_COLUMNS` to a row: the cell for
 * `indexes[i]` is cell `i` of ours. Lossless WebP: a quarter of the size of the same pixels as a PNG.
 */
export async function trimSheet(source: SpriteSource, sheet: Sheet, indexes: number[]): Promise<Buffer> {
  const from = await source.pixels(sheet.file)
  const width = OUT_COLUMNS * sheet.width
  const height = Math.ceil(indexes.length / OUT_COLUMNS) * sheet.height
  const out = Buffer.alloc(width * height * 4)
  indexes.forEach((index, i) => {
    const sx = (index % sheet.columns) * sheet.width
    const sy = Math.floor(index / sheet.columns) * sheet.height
    const dx = (i % OUT_COLUMNS) * sheet.width
    const dy = Math.floor(i / OUT_COLUMNS) * sheet.height
    if (sy + sheet.height > from.height) throw new Error(`${sheet.file} has no cell ${index}`)
    for (let y = 0; y < sheet.height; y++) {
      const start = ((sy + y) * from.width + sx) * 4
      from.data.copy(out, ((dy + y) * width + dx) * 4, start, start + sheet.width * 4)
    }
  })
  return sharp(out, { raw: { width, height, channels: 4 } })
    .webp({ lossless: true, effort: 6 })
    .toBuffer()
}

/** How big a HOME render is in a cell of the menu icons' sheet, and how far from its foot: as Champions' smaller icons. */
const RENDER_SIZE = 50
const RENDER_FOOT = 3

/** A Pokémon HOME render as a cell of the menu icons' sheet, its own margins cut off. */
export async function renderAsMenuIcon(render: Buffer): Promise<Buffer> {
  const background = { r: 0, g: 0, b: 0, alpha: 0 }
  const side = (MENU_CELL.width - RENDER_SIZE) / 2
  const trimmed = await sharp(render).trim({ background }).png().toBuffer()
  return sharp(trimmed)
    .resize(RENDER_SIZE, RENDER_SIZE, { fit: 'contain', position: 'bottom', background })
    .extend({
      left: side,
      right: side,
      top: MENU_CELL.height - RENDER_SIZE - RENDER_FOOT,
      bottom: RENDER_FOOT,
      background,
    })
    .png()
    .toBuffer()
}

/**
 * The Champions menu icons (or, with `ITEM_CELL`, the smooth items) as a sheet laid out as `pixels`, the trimmed sheet of
 * pixel icons, at twice its size: cell `i`
 * is `icons[i]`, or the pixel icon of that cell where there's none.
 */
export async function menuSheet(
  icons: readonly (Buffer | undefined)[],
  pixels: Buffer,
  { width, height } = MENU_CELL,
): Promise<Buffer> {
  const place = (i: number) => ({ left: (i % OUT_COLUMNS) * width, top: Math.floor(i / OUT_COLUMNS) * height })
  const cells = await Promise.all(
    icons.map(async (icon, i) => {
      const { left, top } = place(i)
      const from = { left: left / 2, top: top / 2, width: width / 2, height: height / 2 }
      const input =
        icon ?? (await sharp(pixels).extract(from).resize(width, height, { kernel: 'nearest' }).png().toBuffer())
      return { input, left, top }
    }),
  )
  const sheet = {
    width: OUT_COLUMNS * width,
    height: Math.ceil(icons.length / OUT_COLUMNS) * height,
    channels: 4 as const,
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  }
  // Composited first, then encoded: a lossy WebP, as light as it goes with no loss seen at the icons'
  // size: a page's icons all wait for the whole sheet.
  const png = await sharp({ create: sheet }).composite(cells).png().toBuffer()
  return sharp(png).webp({ quality: 60, alphaQuality: 60, effort: 6 }).toBuffer()
}

/**
 * An entry's modern icon on its own, twice a `menuSheet` cell's size, for where it's drawn larger than on a list: `icon`,
 * made that big, or with none cell `i` of `pixels`, the sheet of pixel icons.
 */
export async function largeIcon(
  icon: Buffer | undefined,
  pixels: Buffer,
  i: number,
  { width, height } = MENU_CELL,
): Promise<Buffer> {
  if (icon) return sharp(icon).webp({ quality: 80, effort: 6 }).toBuffer()
  const [w, h] = [width / 2, height / 2]
  const from = { left: (i % OUT_COLUMNS) * w, top: Math.floor(i / OUT_COLUMNS) * h, width: w, height: h }
  const cell = await sharp(pixels).extract(from).png().toBuffer()
  return sharp(cell)
    .resize(width * 2, height * 2, { kernel: 'nearest' })
    .webp({ lossless: true, effort: 6 })
    .toBuffer()
}

/** How a trimmed sheet's cell `i` is placed: the app positions its background from these. */
export const sheetLayout = (sheet: Sheet) => ({ width: sheet.width, height: sheet.height, columns: OUT_COLUMNS })

/**
 * Showdown's icon index of each Pokémon that isn't at its National Dex number (formes, Megas): its client's
 * `BattlePokemonIconIndexes` table, read as data (`id: 1032 + 35,`).
 */
export function iconIndexes(source: string): Map<string, number> {
  const table = source.match(/export const BattlePokemonIconIndexes\b[^{]*\{([\s\S]*?)\n\};/)
  if (!table) throw new Error("Showdown's client has no BattlePokemonIconIndexes")
  const indexes = new Map<string, number>()
  for (const [, id, sum] of table[1]!.matchAll(/^\s*(\w+): ([\d +]+),/gm)) {
    indexes.set(
      id!,
      sum!.split('+').reduce((total, n) => total + Number(n), 0),
    )
  }
  return indexes
}
