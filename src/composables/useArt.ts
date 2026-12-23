import { readonly, ref } from 'vue'

/** What the site's art is: pixel sprites and outlined badges, or modern art (a Pokémon's Pokémon HOME render large and
 * its Champions menu icon small, smooth items) and Champions' flat badges. */
export type Art = 'pixel' | 'modern'

export const ARTS: readonly Art[] = ['pixel', 'modern']

/** Kept from when it was the Pokémon's images alone, Pixel or HOME, so a choice made then still stands: `home` is modern
 * (`index.html` reads it too, before the first paint). */
const KEY = 'sproutvgc.pokemonImages'
const STORED = 'home'

function readChoice(): Art {
  try {
    if (localStorage.getItem(KEY) === STORED) return 'modern'
  } catch {
    // Storage unavailable.
  }
  return 'pixel'
}

const art = ref(readChoice())

function setArt(next: Art) {
  art.value = next
  // For the badges' styles (`retro.css`).
  if (next === 'pixel') delete document.documentElement.dataset.art
  else document.documentElement.dataset.art = next
  try {
    if (next === 'pixel') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, STORED)
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
}

/** The reader's choice of artwork (Settings), on this device as the theme is. */
export const useArt = () => ({ art: readonly(art), setArt })
