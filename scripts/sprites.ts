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

/** How far each pixel's color reaches when smoothing (`smoothPixels`), in pixels: more rounds corners off. */
const SMOOTH_SIGMA = 0.8
/** How many times larger the smoothed drawing is than the pixel art, before it's sized down. */
const SMOOTH_SCALE = 8

/**
 * Pixel art redrawn with smooth edges, `SMOOTH_SCALE` times its size: each of its colors (and what's see-through) is
 * blurred on its own, and every point takes the one that comes out strongest there, so the shapes keep their flat colors
 * and outlines with their steps rounded off.
 */
export async function smoothPixels(png: Buffer): Promise<Buffer> {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true })
  const { width: w, height: h } = info
  // Which color each pixel is, 0 being see-through.
  const colors = [[0, 0, 0, 0]]
  const known = new Map<number, number>()
  const at = new Uint16Array(w * h)
  for (let i = 0; i < w * h; i++) {
    const [r, g, b, a] = data.subarray(i * 4, i * 4 + 4) as unknown as [number, number, number, number]
    if (a < 128) continue
    const key = (r << 16) | (g << 8) | b
    if (!known.has(key)) known.set(key, colors.push([r, g, b, 255]) - 1)
    at[i] = known.get(key)!
  }
  // The weight of the pixels up to `reach` away, from each point within a pixel.
  const reach = 2
  const span = [...Array(reach * 2 + 1).keys()].map((i) => i - reach)
  const weights = [...Array(SMOOTH_SCALE).keys()].map((s) => {
    const from = (s + 0.5) / SMOOTH_SCALE - 0.5
    return span.map((d) => Math.exp(-((d - from) ** 2) / (2 * SMOOTH_SIGMA ** 2)))
  })
  const totals = weights.map((ws) => ws.reduce((a, b) => a + b, 0))
  const [W, H] = [w * SMOOTH_SCALE, h * SMOOTH_SCALE]
  const best = new Float32Array(W * H).fill(-1)
  const out = Buffer.alloc(W * H * 4)
  const rows = new Float32Array(W * h)
  colors.forEach((color, c) => {
    // Beyond the image it's all see-through.
    const beyond = c === 0 ? 1 : 0
    for (let y = 0; y < h; y++)
      for (let X = 0; X < W; X++) {
        const x = Math.floor(X / SMOOTH_SCALE) - reach
        const ws = weights[X % SMOOTH_SCALE]!
        let sum = 0
        for (let k = 0; k < ws.length; k++) {
          const px = x + k
          if (px < 0 || px >= w ? beyond : at[y * w + px] === c) sum += ws[k]!
        }
        rows[y * W + X] = sum
      }
    for (let Y = 0; Y < H; Y++) {
      const y = Math.floor(Y / SMOOTH_SCALE) - reach
      const ws = weights[Y % SMOOTH_SCALE]!
      for (let X = 0; X < W; X++) {
        let v = 0
        for (let k = 0; k < ws.length; k++) {
          const py = y + k
          v += ws[k]! * (py < 0 || py >= h ? beyond * totals[X % SMOOTH_SCALE]! : rows[py * W + X]!)
        }
        const i = Y * W + X
        if (v <= best[i]!) continue
        best[i] = v
        out.set(color, i * 4)
      }
    }
  })
  return sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .png()
    .toBuffer()
}

/** Cell `i` of `pixels`, a trimmed sheet of `width`×`height` cells, smoothed (`smoothPixels`) at `scale` times its size. */
async function smoothCell(pixels: Buffer, i: number, width: number, height: number, scale: number): Promise<Buffer> {
  const from = { left: (i % OUT_COLUMNS) * width, top: Math.floor(i / OUT_COLUMNS) * height, width, height }
  // With a margin, or a shape reaching the cell's edge would come out cut flat.
  const cell = await sharp(await sharp(pixels).extract(from).png().toBuffer())
    .extend({ top: 1, bottom: 1, left: 1, right: 1, background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer()
  return sharp(await smoothPixels(cell))
    .resize(width * scale, height * scale, { fit: 'fill' })
    .png()
    .toBuffer()
}

/**
 * The Champions menu icons (or, with `ITEM_CELL`, the smooth items) as a sheet laid out as `pixels`, the trimmed sheet of
 * pixel icons, at twice its size: cell `i`
 * is `icons[i]`, or the pixel icon of that cell, smoothed, where there's none.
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
      const input = icon ?? (await smoothCell(pixels, i, width / 2, height / 2, 2))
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
 * made that big, or with none cell `i` of `pixels`, the sheet of pixel icons, smoothed.
 */
export async function largeIcon(
  icon: Buffer | undefined,
  pixels: Buffer,
  i: number,
  { width, height } = MENU_CELL,
): Promise<Buffer> {
  return sharp(icon ?? (await smoothCell(pixels, i, width / 2, height / 2, 4)))
    .webp({ quality: 80, effort: 6 })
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
