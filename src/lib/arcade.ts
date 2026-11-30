import { shallowRef } from 'vue'

/** Experimental: whether the arcade theme is on (App.vue, on the speed solver alone), for what it changes beyond CSS: the
 * icons (`src/icons/lucide.ts`, `FlatIcon`). */
export const arcadeOn = shallowRef(false)
