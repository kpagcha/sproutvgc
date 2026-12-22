import { readonly, ref } from 'vue'

/** What a Pokémon's large image is: its pixel sprite, or its Pokémon HOME render. */
export type PokemonImages = 'pixel' | 'home'

export const POKEMON_IMAGES: readonly PokemonImages[] = ['pixel', 'home']

const KEY = 'sproutvgc.pokemonImages'

function readChoice(): PokemonImages {
  try {
    if (localStorage.getItem(KEY) === 'home') return 'home'
  } catch {
    // Storage unavailable.
  }
  return 'pixel'
}

const images = ref(readChoice())

function setImages(next: PokemonImages) {
  images.value = next
  try {
    if (next === 'pixel') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
}

/** The reader's choice of large Pokémon images (Settings), on this device as the theme is. */
export const usePokemonImages = () => ({ images: readonly(images), setImages })
