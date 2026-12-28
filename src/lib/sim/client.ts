// The page's side of the simulator's worker: what's asked of it goes one at a time, each with a limit, so an endless loop in the
// simulator ends in an error rather than a page that no longer answers. Past it that worker is ended and another takes its
// place, with the battle played again up to the last step that worked. What failed isn't tried again on its own; what was waiting
// behind it is still done.

import { loadedWorker, simWorker, stopWorker } from './start'
import type { Command, Question, Script } from './types'
import type { Reply } from './worker'

export type Message = { command: Command } | { question: Question }
/** What went wrong: the simulator didn't load, took too long, or couldn't do it. */
export type SimFailure = 'load' | 'hang' | 'failed'
export class SimError extends Error {
  constructor(
    readonly kind: SimFailure,
    detail = '',
  ) {
    super(detail || kind)
  }
}

/** The limits, in seconds. Loading is a large download, on any network. The longest job seen took 1.5 on a computer, some 9 on a
 * slow phone. */
const LOAD_LIMIT = 90
const JOB_LIMIT = 15
/** Added for each step a battle is played again through. */
const STEP_LIMIT = 0.25

interface Job {
  message: Message
  resolve: (reply: Reply) => void
  reject: (error: SimError) => void
}
const jobs: Job[] = []
let running = false
let last = 0
/** The worker that has the page's battle. */
let holder: Worker | undefined
/** The page's battle, for a new worker to have; null with none. */
let battle: () => Script | null = () => null
export const keepBattle = (of: typeof battle) => (battle = of)

/** What it gives, unless it takes longer than `limit`. Only seconds with the page shown count: a phone that's locked, or the page
 * in the background, holds the worker too. */
function within<T>(work: Promise<T>, limit: number, late: SimFailure, onLate: () => void): Promise<T> {
  return new Promise((resolve, reject) => {
    let seconds = 0
    const timer = setInterval(() => {
      if (document.hidden || ++seconds < limit) return
      clearInterval(timer)
      onLate()
      reject(new SimError(late))
    }, 1000)
    work.then(resolve, reject).finally(() => clearInterval(timer))
  })
}

function post(worker: Worker, message: Message, limit: number): Promise<Reply> {
  const id = ++last
  let off = () => {}
  const answered = new Promise<Reply>((resolve, reject) => {
    const heard = (e: MessageEvent<Reply>) => e.data.id === id && resolve(e.data)
    const broke = (e: ErrorEvent) => reject(new SimError('failed', e.message))
    worker.addEventListener('message', heard)
    worker.addEventListener('error', broke)
    off = () => {
      worker.removeEventListener('message', heard)
      worker.removeEventListener('error', broke)
    }
    worker.postMessage({ id, ...message })
  })
  return within(answered, limit, 'hang', () => stopWorker(worker)).finally(off)
}

async function run(message: Message): Promise<Reply> {
  const worker = simWorker()
  await within(loadedWorker(worker), LOAD_LIMIT, 'load', () => stopWorker(worker)).catch(() => {
    throw new SimError('load')
  })
  const command = 'command' in message ? message.command : undefined
  const script = command?.do === 'load' ? command.script : battle()
  const again = JOB_LIMIT + (script?.steps.length ?? 0) * STEP_LIMIT
  if (command?.do !== 'load' && holder !== worker && script) {
    const reply = await post(worker, { command: { do: 'load', script } }, again)
    if ('error' in reply) throw new SimError('failed', reply.error)
    holder = worker
  }
  const reply = await post(worker, message, command?.do === 'load' || command?.do === 'roll' ? again : JOB_LIMIT)
  if ('error' in reply) throw new SimError('failed', reply.error)
  if (command) holder = worker
  return reply
}

async function next() {
  if (running) return
  running = true
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try {
      job.resolve(await run(job.message))
    } catch (e) {
      const error = e instanceof SimError ? e : new SimError('failed', String(e))
      console.error(`Battle simulator (${error.kind}): ${error.message}`)
      job.reject(error)
    }
  }
  running = false
}

/** Asks the simulator, after what it's at: what changes the battle before the questions waiting. Rejects with a `SimError`. */
export function request(message: Message): Promise<Reply> {
  return new Promise((resolve, reject) => {
    const job = { message, resolve, reject }
    const at = 'command' in message ? jobs.findIndex((j) => 'question' in j.message) : -1
    jobs.splice(at < 0 ? jobs.length : at, 0, job)
    void next()
  })
}
