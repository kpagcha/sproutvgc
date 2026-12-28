import { TYPE_COLORS } from '@/data/typeColors'
import type { TypeId } from '@/data/types'

// The ground behind a Pokémon on its card in the team builder (`TeamCard`): its types' colors, flat, one stepping into the
// other across two bands between them, cut on the same slant as the plate under them; a type alone steps into a darker
// shade of itself. The one that Mega Evolves has its two colors run smoothly into each other instead, with rays from
// behind it.

/** The angle that draws the slant of the card's plates: half as much across as up. */
const SLANT = '116.6deg'

/** Where the rays start: the middle of the Pokémon (`spriteMiddle`), set by the card; its image's until it's in. */
const BEHIND = 'var(--ray-x, 40px) var(--ray-y, 24px)'

const middles = new Map<string, { x: number; y: number }>()

/** The middle of what's drawn in a sprite, across and down it (0 to 1): the average place of its pixels, for a flame or
 *  a tail reaching out to a side not to count as its body does. Its image's middle where it can't be read. */
export function spriteMiddle(img: HTMLImageElement): { x: number; y: number } {
  const known = middles.get(img.src)
  if (known) return known
  const { naturalWidth: w, naturalHeight: h } = img
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  let x = 0
  let y = 0
  let n = 0
  try {
    ctx?.drawImage(img, 0, 0)
    const data = ctx?.getImageData(0, 0, w, h).data ?? []
    for (let i = 3; i < data.length; i += 4)
      if (data[i]! > 127) {
        const at = (i - 3) / 4
        x += (at % w) + 0.5
        y += Math.floor(at / w) + 0.5
        n++
      }
  } catch {
    // Not to be read: its image's middle.
  }
  const middle = n ? { x: x / n / w, y: y / n / h } : { x: 0.5, y: 0.5 }
  middles.set(img.src, middle)
  return middle
}

/** The art, as a CSS `background`; empty with no type. */
export function cardArt(types: readonly TypeId[], mega = false): string {
  const first = types[0]
  if (!first) return ''
  const a = TYPE_COLORS[first]
  const b = types[1] ? TYPE_COLORS[types[1]] : `color-mix(in srgb, ${a}, #000000 20%)`
  if (mega) {
    const ray = 'rgb(255 255 255 / 0.17)'
    return (
      `repeating-conic-gradient(from 4deg at ${BEHIND}, ${ray} 0 8deg, transparent 8deg 20deg), ` +
      `linear-gradient(${SLANT} in oklab, ${a} 40%, ${b} 84%)`
    )
  }
  const step = (part: number) => `color-mix(in srgb, ${a}, ${b} ${part}%)`
  // Each step's edge over a third of a percent, for it not to be jagged.
  return `linear-gradient(${SLANT}, ${a} 50%, ${step(33)} 50.3% 60%, ` + `${step(67)} 60.3% 70%, ${b} 70.3%)`
}
