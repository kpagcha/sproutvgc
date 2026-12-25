import { ref, shallowRef } from 'vue'
import type { Command, Session } from '@/lib/sim/types'
import type { Reply } from '@/lib/sim/worker'

// The battle being played out, in a worker of its own started with the first battle and kept while the site's open, so
// leaving the page and coming back finds it as it was. One command at a time.

const session = shallowRef<Session | null>(null)
const busy = ref(false)
const error = shallowRef('')
let worker: Worker | undefined
let last = 0

async function send(command: Command): Promise<boolean> {
  if (busy.value) return false
  busy.value = true
  error.value = ''
  try {
    worker ??= new Worker(new URL('../lib/sim/worker.ts', import.meta.url), { type: 'module' })
    const w = worker
    const id = ++last
    const reply = await new Promise<Reply>((resolve, reject) => {
      w.onmessage = (e: MessageEvent<Reply>) => e.data.id === id && resolve(e.data)
      w.onerror = (e) => reject(new Error(e.message))
      w.postMessage({ id, command })
    })
    if ('error' in reply) {
      error.value = reply.error
      return false
    }
    session.value = reply.session
    return true
  } catch (e) {
    // It didn't load, or broke: the next command starts another.
    worker?.terminate()
    worker = undefined
    session.value = null
    error.value = e instanceof Error ? e.message : String(e)
    return false
  } finally {
    busy.value = false
  }
}

export function useBattleSim() {
  const end = () => {
    session.value = null
    error.value = ''
  }
  return { session, busy, error, send, end }
}
