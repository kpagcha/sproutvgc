import { ref, shallowRef } from 'vue'
import { scriptOf, stepsOf, withMoves, type Setup, type SimQuery, type Steps } from '@/lib/sim/setup'
import { simWorker } from '@/lib/sim/start'
import type { Answer, Command, MonRef, Question, Session, SideId, Step } from '@/lib/sim/types'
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
interface Battle {
  setup: Setup
  steps: Steps
}
const before = shallowRef<Battle | null>(null)
/** The step gone back to, and how many of those after it are gone: said, with the way to put them back (`before`), until
 * the battle goes on. */
interface Back {
  step: Step
  steps: Step[]
}
const wentBack = shallowRef<Back | null>(null)
/** Those gone back from before that one, the battle not having gone on since: put back after it, the last first. */
let earlier: { before: Battle; wentBack: Back }[] = []
/** The worker listened to: another once that one breaks. */
let heard: Worker | undefined
let last = 0

/** Those waiting for the worker, by what they asked. */
const waiting = new Map<number, { resolve: (reply: Reply) => void; reject: (error: Error) => void }>()
type Message = { command: Command } | { question: Question }

/** Asks the worker, starting it if it isn't there. */
function post(message: Message): Promise<Reply> {
  const worker = simWorker()
  if (worker !== heard) {
    heard = worker
    worker.addEventListener('message', (e: MessageEvent<Reply>) => {
      waiting.get(e.data.id)?.resolve(e.data)
      waiting.delete(e.data.id)
    })
    worker.addEventListener('error', (e) => {
      for (const w of waiting.values()) w.reject(new Error(e.message))
      waiting.clear()
    })
  }
  const id = ++last
  return new Promise((resolve, reject) => {
    waiting.set(id, { resolve, reject })
    worker.postMessage({ id, ...message })
  })
}

/** Asks about the turn to play, leaving the battle as it is; null when it can't be answered. */
async function ask(question: Question): Promise<Answer | null> {
  try {
    const reply = await post({ question })
    return 'answer' in reply ? reply.answer : null
  } catch {
    return null
  }
}

async function send(command: Command, quiet = false): Promise<boolean> {
  if (busy.value) return false
  busy.value = true
  error.value = ''
  try {
    const reply = await post({ command })
    if ('error' in reply) {
      error.value = reply.error
      return false
    }
    if (!('session' in reply)) return false
    const was = session.value && setup.value
    before.value = reply.session.dropped && was ? { setup: was, steps: stepsOf(session.value!.steps) } : null
    wentBack.value = null
    earlier = []
    session.value = quiet ? { ...reply.session, frames: undefined } : reply.session
    return true
  } catch (e) {
    // It didn't load, or broke: the next command starts another.
    session.value = null
    error.value = e instanceof Error ? e.message : String(e)
    return false
  } finally {
    busy.value = false
  }
}

/** Plays a battle from its start; `started`, by the reader just now, its Pokémon seen coming in. */
async function load(to: Setup, steps: Steps = [], started = false): Promise<boolean> {
  if (!(await send({ do: 'load', script: scriptOf(to, steps) }, !started))) return false
  setup.value = to
  return true
}
/** Changes a Pokémon's set and plays the battle again with it. */
async function edit(mon: MonRef, member: Member): Promise<boolean> {
  if (!setup.value || !session.value) return false
  const side = mon.slice(0, 2) as SideId
  const at = Number(mon.slice(3))
  const { members } = setup.value
  const steps = withMoves(session.value.steps, mon, members[side][at]!, member)
  const changed = { ...members, [side]: members[side].map((m, i) => (i === at ? member : m)) }
  return load({ ...setup.value, members: changed }, steps)
}
/** Back to before a step, those after it gone too: an Undo, when it's the last. */
async function goBack(to: number): Promise<boolean> {
  if (!setup.value || !session.value) return false
  const was = { setup: setup.value, steps: stepsOf(session.value.steps) }
  const { steps } = session.value
  const last = before.value && wentBack.value && { before: before.value, wentBack: wentBack.value }
  const others = last ? [...earlier, last] : []
  if (!(await send({ do: 'back', steps: to }))) return false
  before.value = was
  wentBack.value = { step: steps[to]!, steps: steps.slice(to + 1) }
  earlier = others
  return true
}
/** Puts back what the last of those took away, then the one before it is there to be. */
async function putBack() {
  const to = before.value
  const others = earlier
  if (!to || !(await load(to.setup, to.steps))) return
  const last = others.at(-1)
  if (!last) return
  before.value = last.before
  wentBack.value = last.wentBack
  earlier = others.slice(0, -1)
}
/** The step whose choices are to be made again once `putBack` is done, if it only goes part of the way. */
const stillBack = () => earlier.at(-1)?.wentBack.step
function end() {
  session.value = null
  setup.value = null
  before.value = null
  wentBack.value = null
  earlier = []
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
  return {
    from,
    session,
    setup,
    busy,
    error,
    before,
    wentBack,
    ask,
    send,
    load,
    edit,
    goBack,
    putBack,
    stillBack,
    end,
    readLast,
    saveLast,
  }
}
