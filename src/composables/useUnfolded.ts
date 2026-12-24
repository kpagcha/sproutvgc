import { computed, reactive, toValue, type MaybeRefOrGetter } from 'vue'

// The folded lists the reader has unfolded (those showing their first few until asked for the rest: `MoreToggle`'s, a
// meta page's movepool, a tournament's Day 1), by a key naming the list and what it's of. Kept for the visit alone, in
// memory, not saved: a list unfolded is still unfolded coming back to its page (following a link from it and going
// back), but not after a reload.
const unfolded = reactive(new Set<string>())

/** Whether the list `key` names is unfolded, read where the keys are many (a row per regulation): `useUnfolded`'s for
 * one. */
export const isUnfolded = (key: string) => unfolded.has(key)
/** Unfolds or folds the list `key` names. */
export function setUnfolded(key: string, on: boolean) {
  if (on) unfolded.add(key)
  else unfolded.delete(key)
}

/** Whether the list `key` names is unfolded, written to fold or unfold it. */
export function useUnfolded(key: MaybeRefOrGetter<string>) {
  return computed({
    get: () => unfolded.has(toValue(key)),
    set: (on: boolean) => void (on ? unfolded.add(toValue(key)) : unfolded.delete(toValue(key))),
  })
}

/** How many of a list are shown, by its key, where it unfolds a batch at a time: kept folded too, so unfolding it again
 * shows as many as before. */
const reached = reactive(new Map<string, number>())

/** The list `key` names unfolded a batch at a time: its first `top` while folded, then `batch`, and as many more with
 * each `more`. */
export function useBatches(key: MaybeRefOrGetter<string>, top: number, batch: number) {
  const all = useUnfolded(key)
  const open = computed(() => reached.get(toValue(key)) ?? batch)
  return {
    all,
    shown: computed(() => (all.value ? open.value : top)),
    more: () => void reached.set(toValue(key), open.value + batch),
  }
}
