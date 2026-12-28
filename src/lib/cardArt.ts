import { TYPE_COLORS } from '@/data/typeColors'
import type { TypeId } from '@/data/types'

// The ground behind a Pokémon on its card in the team builder (`TeamSlot`): its types' colors in big pixels, one giving
// way to the other across a slant by dithering, as old games drew a gradient, never by mixing them (a type alone goes to
// a darker shade of itself). For the one that Mega Evolves, faint rays from behind it.
// Drawn a pixel a cell and scaled up by CSS (`image-rendering: pixelated`), once for each pair of types.

const W = 72
const H = 28
// The order an 8 × 8 tile's pixels turn in (Bayer's), 0 to 63.
const BAYER = Array.from({ length: 64 }, (_, i) => {
  const x = i % 8
  const y = i >> 3
  let v = 0
  for (let bit = 0; bit < 3; bit++) {
    const xb = (x >> bit) & 1
    const yb = (y >> bit) & 1
    v |= (((xb ^ yb) << 1) | yb) << (2 * (2 - bit))
  }
  return v
})
type Rgb = [number, number, number]
const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb
const toward = (c: Rgb, to: number, by: number): Rgb => c.map((v) => v + (to - v) * by) as Rgb

const made = new Map<string, string>()

/** The art as a CSS `url()`; empty where it can't be drawn. */
export function cardArt(types: readonly TypeId[], rays = false): string {
  const key = `${types.join()}${rays}`
  let url = made.get(key)
  if (url !== undefined) return url
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  const first = types[0]
  if (!ctx || !first) return ''
  const a = rgb(TYPE_COLORS[first])
  const b = types[1] ? rgb(TYPE_COLORS[types[1]]) : toward(a, 0, 0.26)
  const image = ctx.createImageData(W, H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const at = (BAYER[(y % 8) * 8 + (x % 8)]! + 0.5) / 64
      // How far across the slant: the first type whole before 0, the second past 1.
      const across = (x + (y - H / 2) * 0.7 - W * 0.3) / (W * 0.4)
      let c = across > at ? b : a
      if (rays) {
        const angle = Math.atan2(y - H * 0.75, x - W / 2) / (Math.PI / 11)
        if (((Math.floor(angle) % 2) + 2) % 2) c = toward(c, 255, 0.2)
      }
      image.data.set([...c, 255], (y * W + x) * 4)
    }
  ctx.putImageData(image, 0, 0)
  url = `url(${canvas.toDataURL()})`
  made.set(key, url)
  return url
}
