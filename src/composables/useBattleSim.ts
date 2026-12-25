import { ref, shallowRef } from 'vue'
import { scriptOf, stepsOf, withMoves, type Setup, type SimQuery, type Steps } from '@/lib/sim/setup'
import type { Command, MonRef, Session, SideId } from '@/lib/sim/types'
import type { Reply } from '@/lib/sim/worker'
import type { Member } from '@/lib/team'

// The battle being played out, in a worker of its own started with the first battle and kept while the site's open, so
// leaving the page and coming back finds it as it was. One command at a time. The last battle is kept in this browser as
// its URL has it.

const KEY = 'sproutvgc.sim.battle.v1'
const session = shallowRef<Session | null>(null)
const setup = shallowRef<Setup | null>(null)
/** Each side's places in the page's teams of those in the battle, when it was started from them. */
const from = shallowRef<Record<SideId, number[]> | null>(null)
const busy = ref(false)
const error = shallowRef('')
/** The battle before a change that left some of its steps impossible, to go back to. */
const before = shallowRef<{ setup: Setup; steps: Steps } | null>(null)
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
    const was = session.value && setup.value
    before.value = reply.session.dropped && was ? { setup: was, steps: stepsOf(session.value!.steps) } : null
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

/** Plays a battle from its start. */
async function load(to: Setup, steps: Steps = []): Promise<boolean> {
  if (!(await send({ do: 'load', script: scriptOf(to, steps) }))) return false
  setup.value = to
  return true
}
/** Changes a Pokémon's set and plays the battle again with it. */
async function edit(mon: MonRef, member: Member): Promise<boolean> {
  if (!setup.value || !session.value) return false
  const side = mon.slice(0, 2) as SideId
  const at = Number(mon.slice(3))
  const { members, start } = setup.value
  const steps = withMoves(session.value.steps, mon, members[side][at]!, member)
  return load({ members: { ...members, [side]: members[side].map((m, i) => (i === at ? member : m)) }, start }, steps)
}
async function putBack() {
  const to = before.value
  if (to) await load(to.setup, to.steps)
}
function end() {
  session.value = null
  setup.value = null
  before.value = null
  error.value = ''
}

function readLast(): SimQuery | null {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? 'null') as SimQuery | null
  } catch {
    return null
  }
}
function saveLast(q: SimQuery) {
  try {
    localStorage.setItem(KEY, JSON.stringify(q))
  } catch {
    // Storage unavailable: it lasts for this page load.
  }
}

export function useBattleSim() {
  return { from, session, setup, busy, error, before, send, load, edit, putBack, end, readLast, saveLast }
}
