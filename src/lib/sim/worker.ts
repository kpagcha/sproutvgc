// The battle simulator's worker: a command in, the battle as it stands out; or a question about the turn to play, and its
// answer.

import { answer, run } from './engine'
import type { Answer, Command, Question, Session } from './types'

export type Ask = { id: number } & ({ command: Command } | { question: Question })
/** Said once its code is in and ready to be asked. */
export interface Ready {
  ready: true
}
export type Reply = { id: number } & ({ session: Session } | { answer: Answer } | { error: string })

self.onmessage = (e: MessageEvent<Ask>) => {
  const { id } = e.data
  let reply: Reply
  try {
    reply = 'command' in e.data ? { id, session: run(e.data.command) } : { id, answer: answer(e.data.question) }
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(reply)
}
self.postMessage({ ready: true } satisfies Ready)
