import { shallowRef, type Component } from 'vue'
import { loadDescriptions } from '@/i18n/descriptions'
import { loadDexNames } from '@/i18n/refName'

// What the battle simulator's page needs loaded, started as the page is gone to (`router.ts`).
//
// Its worker, one for as long as the site's open. Its code is a large download, so it's started as soon as
// it's known to be needed (a battle's link as it's opened, `router.ts`) rather than with the first thing asked of it. Kept
// apart from what uses it, for the router to have this alone.

let worker: Worker | undefined
const loaded = new WeakMap<Worker, Promise<void>>()

/** The worker, started if it isn't there. One that breaks, or never loads, is let go of: the next call starts another. */
export function simWorker(): Worker {
  if (worker) return worker
  const started = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' })
  const ready = new Promise<void>((resolve, reject) => {
    started.addEventListener('message', () => resolve(), { once: true })
    started.addEventListener('error', () => {
      stopWorker(started)
      reject(new Error("The simulator's worker broke"))
    })
  })
  // Started ahead, nothing may be waiting on it yet.
  ready.catch(() => {})
  loaded.set(started, ready)
  return (worker = started)
}
/** Once its code is in. */
export const loadedWorker = (of: Worker) => loaded.get(of)!
export function stopWorker(of: Worker) {
  of.terminate()
  if (worker === of) worker = undefined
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
