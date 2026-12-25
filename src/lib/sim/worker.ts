// The battle simulator's worker: a command in, the battle as it stands out.

import { run } from './engine'
import type { Command, Session } from './types'

export type Reply = { id: number } & ({ session: Session } | { error: string })

self.onmessage = (e: MessageEvent<{ id: number; command: Command }>) => {
  const { id, command } = e.data
  let reply: Reply
  try {
    reply = { id, session: run(command) }
  } catch (error) {
    reply = { id, error: error instanceof Error ? error.message : String(error) }
  }
  self.postMessage(reply)
}
