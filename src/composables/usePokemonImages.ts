import { readonly, ref } from 'vue'

/** What a Pokémon's large image is: its Pokémon HOME render, or its pixel sprite. */
export type PokemonImages = 'home' | 'pixel'

export const POKEMON_IMAGES: readonly PokemonImages[] = ['home', 'pixel']

const KEY = 'sproutvgc.pokemonImages'

function readChoice(): PokemonImages {
  try {
    if (localStorage.getItem(KEY) === 'pixel') return 'pixel'
  } catch {
    // Storage unavailable.
  }
  return 'home'
}

const images = ref(readChoice())

function setImages(next: PokemonImages) {
  images.value = next
  try {
    if (next === 'home') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, next)
  } catch {
    // Storage unavailable: the choice lasts for this page load.
  }
}

/** The reader's choice of large Pokémon images (Settings), on this device as the theme is. */
export const usePokemonImages = () => ({ images: readonly(images), setImages })
