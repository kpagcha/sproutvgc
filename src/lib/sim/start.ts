import { shallowRef, type Component } from 'vue'
import { loadDescriptions } from '@/i18n/descriptions'
import { loadDexNames } from '@/i18n/refName'

// What the battle simulator's page needs loaded, started as the page is gone to (`router.ts`).
//
// Its worker, one for as long as the site's open. Its code is a large download, so it's started as soon as
// it's known to be needed (a battle's link as it's opened, `router.ts`) rather than with the first thing asked of it. Kept
// apart from what uses it, for the router to have this alone.

let worker: Worker | undefined

/** The worker, started if it isn't there. One that breaks, or never loads, is let go of: the next call starts another. */
export function simWorker(): Worker {
  if (worker) return worker
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  started.addEventListener('error', () => {
    started.terminate()
    if (worker === started) worker = undefined
  })
  return (worker = started)
}

const view = shallowRef<Component>()
/** The page itself, once `loadSimulator` is done. */
export const simulatorView = () => view.value
/** The page's code, with the names and descriptions it shows. */
export async function loadSimulator() {
  const [page] = await Promise.all([
    import('@/views/SimulatorView.vue'),
    loadDexNames(),
    loadDescriptions(['ability', 'move', 'item']),
  ])
  view.value = page.default
}
