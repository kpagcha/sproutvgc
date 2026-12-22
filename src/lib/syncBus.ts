// What the stores tell the account's sync layer: that something it syncs changed, saved in this browser. The stores
// don't know about the server: they call `changed` after saving, and the sync layer, loaded only once signed in, listens.
// No imports, so a store importing it stays as cheap as it was. The plan: notes/archived/2026/12/accounts.md.

export type SyncKey = 'teams' | 'favorites' | 'quiz.types' | 'quiz.speed'

let listener: ((key: SyncKey) => void) | null = null

/** A store saved a change to `key`. */
export function changed(key: SyncKey) {
  listener?.(key)
}

/** The sync layer's: told of every change from then on (null to stop). */
export function onChanged(fn: ((key: SyncKey) => void) | null) {
  listener = fn
}
