import { readonly, ref } from 'vue'

/** What a Pokémon's images are: pixel art, or its Pokémon HOME render large and its Champions menu icon small. */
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

/** The reader's choice of Pokémon images (Settings), on this device as the theme is. */
export const usePokemonImages = () => ({ images: readonly(images), setImages })
