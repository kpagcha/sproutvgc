import { computed, shallowRef, watchEffect, type Ref } from 'vue'
import { useRouter, type LocationQuery } from 'vue-router'
import { loadOutside, outsideLoaded } from '@/data/outside'

// The dex lists' switch for the entries the regulation doesn't have (`src/data/outside.ts`): kept in the URL (`?all=1`,
// `?all=0`) so a link opens as it was, and remembered for the lists opened without it (`sproutvgc.dex.outside`), off
// at first. While it's on, the Not legal entries load; `ready` once they're in.
const KEY = 'sproutvgc.dex.outside'

function stored(): boolean {
  try {
    return localStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
}
/** The reader's choice, shared by the lists, so one flipped is flipped on the others opened next. */
const remembered = shallowRef(stored())

export function useOutsideSwitch(query: Ref<LocationQuery>) {
  const router = useRouter()
  const on = computed<boolean>({
    get: () => (query.value.all === '1' ? true : query.value.all === '0' ? false : remembered.value),
    set: (v) => {
      remembered.value = v
      try {
        localStorage.setItem(KEY, v ? '1' : '0')
      } catch {
        // Not remembered; the URL still says it.
      }
      void router.replace({ query: { ...query.value, all: v ? '1' : undefined } })
    },
  })
  watchEffect(() => {
    if (on.value) void loadOutside()
  })
  const ready = computed(() => on.value && outsideLoaded())
  return { on, ready }
}
