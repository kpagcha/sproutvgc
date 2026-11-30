import { shallowReactive } from 'vue'

// Experimental (the arcade theme): where a sprite's drawing is in its image, its opaque pixels' bounds, so sprites that
// don't follow the gen5 set's framing (a newer Pokémon's, drawn elsewhere: Mega Floette's sits short and high in its
// box) stand on the same floor, centered, as the rest do. Measured once per image, on a canvas, as it loads.

export interface SpriteBox {
  /** The image's own size. */
  width: number
  height: number
  /** Its drawing's bounds in it. */
  x: number
  y: number
  w: number
  h: number
}

const boxes = shallowReactive(new Map<string, SpriteBox>())
const pending = new Set<string>()

async function measure(url: string) {
  pending.add(url)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    const { naturalWidth: width, naturalHeight: height } = img
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    ctx.drawImage(img, 0, 0)
    const { data } = ctx.getImageData(0, 0, width, height)
    let [x0, y0, x1, y1] = [width, height, -1, -1]
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++)
        if (data[(y * width + x) * 4 + 3]! > 16) {
          if (x < x0) x0 = x
          if (x > x1) x1 = x
          if (y < y0) y0 = y
          if (y > y1) y1 = y
        }
    boxes.set(
      url,
      x1 < 0
        ? { width, height, x: 0, y: 0, w: width, h: height }
        : { width, height, x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 },
    )
  } catch {
    // Not measured: drawn as its image is framed.
  } finally {
    pending.delete(url)
  }
}

/** A sprite's drawing's bounds, once measured (undefined until then, and starting it). */
export function spriteBox(url: string): SpriteBox | undefined {
  const box = boxes.get(url)
  if (!box && !pending.has(url)) void measure(url)
  return box
}

/**
 * How far to move a sprite (in its image's pixels, `--dx` and `--dy`, the CSS scaling them as it scales the image), its
 * image's bottom on the floor, so its drawing stands on the floor
 * and is centered: up or down by the room under its drawing, sideways by its drawing's center off its image's (mirrored
 * when it's flipped, its image turned around its center).
 */
export function spriteFit(url: string, flip = false): Record<string, number> {
  const b = spriteBox(url)
  if (!b) return {}
  const center = b.x + b.w / 2
  return { '--dx': flip ? center - b.width / 2 : b.width / 2 - center, '--dy': b.height - (b.y + b.h) }
}
