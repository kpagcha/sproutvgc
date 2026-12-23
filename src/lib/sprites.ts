// Cells of the icon sheets `npm run gen-data` trims from Showdown's (`src/assets/sprites/`): each entry's `icon` is
// its cell, and `sprites.json` how the cells are laid out. Each has a twin, laid out the same at twice the
// size, for a reader who picks the modern artwork in Settings: Champions' own menu icons, and smooth held items.

import LAYOUT from '@/data/generated/sprites.json'
import menuSheet from '@/assets/sprites/pokemon-menu.webp'
import pokemonSheet from '@/assets/sprites/pokemon.webp'
import itemMenuSheet from '@/assets/sprites/items-menu.webp'
import itemSheet from '@/assets/sprites/items.webp'
import { useArt } from '@/composables/useArt'

export type Sheet = keyof typeof LAYOUT

/** A sheet's image, and its twin's for the modern artwork, if it has one. */
interface SheetUrls {
  pixel: string
  menu?: string
}

const URLS: Record<Sheet, SheetUrls> = {
  pokemon: { pixel: pokemonSheet, menu: menuSheet },
  items: { pixel: itemSheet, menu: itemMenuSheet },
}

const { art } = useArt()

/** The size of a sheet's cells. */
export const cellSize = (sheet: Sheet) => ({ width: LAYOUT[sheet].width, height: LAYOUT[sheet].height })

/** The inline style that shows cell `cell` of `sheet`, `scale` times its size (whole numbers keep the pixels crisp); of
 * another sheet laid out as it, at `urls`, if given. It follows the reader's choice of artwork, so call it where
 * it's tracked (a render, a computed). */
export function cellStyle(
  sheet: Sheet,
  cell: number,
  scale = 1,
  urls: SheetUrls = URLS[sheet],
): Record<string, string> {
  const { width, height, columns } = LAYOUT[sheet]
  const menu = art.value === 'modern' ? urls.menu : undefined
  const x = (cell % columns) * width * scale
  const y = Math.floor(cell / columns) * height * scale
  return {
    width: `${width * scale}px`,
    height: `${height * scale}px`,
    backgroundImage: `url(${menu ?? urls.pixel})`,
    backgroundPosition: `-${x}px -${y}px`,
    backgroundSize: scale === 1 && !menu ? 'auto' : `${columns * width * scale}px auto`,
    // Smooth art, unlike the pixel sheets (`.sheet-icon`).
    ...(menu && { imageRendering: 'auto' }),
  }
}
