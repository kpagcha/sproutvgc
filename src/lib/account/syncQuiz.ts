import type { SupabaseClient } from '@supabase/supabase-js'
import { replaced, SPEED_DECK_KEY, SPEED_PROGRESS_KEY, TYPE_DECK_KEY, type QuizKey } from '@/lib/quizSaved'
import { baseOf, emptyDeck, mergeDecks, packDeck, saveDeck, savedDeck, unpackDeck } from '@/lib/srs'
import type { Deck, DeckBase, SavedDeck } from '@/lib/srs'
import type { Progress } from '@/lib/speedQuiz'

// The quizzes' part of the sync layer (`sync.ts`): each quiz's progress, one row of `user_state`. The type quiz's is its
// deck; the speed quiz's its deck and its levels and Pokémon.
//
// The decks merge card by card (`mergeDecks`); the speed quiz's levels and Pokémon are taken whole, as they can't be
// told apart answer by answer: changed on one side only, that side's; on both, the later; on a first sync, the one with
// more answers, so a question answered on a new device doesn't replace months of them. Decks can be large, so only the
// row's `updated_at` is asked for first: the same as last synced, the server has nothing new, and this device's goes up
// as it is. As the favorites, a push only goes through on the row as it was read. The plan:
// notes/archived/2026/12/accounts.md.

/** What was last synced: the row's `updated_at`, the deck's base and when the levels last changed. */
export interface QuizBase {
  at: string
  deck: DeckBase
  progress?: number
}

interface Doc {
  deck: Deck
  progress?: Progress
}

const TRIES = 3

const object = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x)
/** Levels as saved, null for anything else. */
const progressOf = (x: unknown): Progress | null =>
  object(x) && x.v === 1 && typeof x.unlocked === 'string' && object(x.stages) && object(x.misses)
    ? ({ ...x, mons: object(x.mons) ? x.mons : {} } as unknown as Progress)
    : null

function savedProgress(): Progress | null {
  try {
    return progressOf(JSON.parse(localStorage.getItem(SPEED_PROGRESS_KEY) ?? 'null'))
  } catch {
    return null
  }
}

/** This device's progress, null with none. `whole` says all of it was there to read: what's missing or unreadable must
 *  not pass for progress reset. */
function readLocal(quiz: QuizKey): { doc: Doc; whole: boolean } | null {
  const deck = savedDeck(quiz === 'quiz.types' ? TYPE_DECK_KEY : SPEED_DECK_KEY)
  if (quiz === 'quiz.types') return deck && { doc: { deck }, whole: true }
  const progress = savedProgress()
  if (!deck && !progress) return null
  return { doc: { deck: deck ?? emptyDeck(), ...(progress && { progress }) }, whole: !!deck && !!progress }
}

/** The server's, null if this version can't read it (a later one's). */
function docOf(quiz: QuizKey, x: unknown): Doc | null {
  const deck = object(x) ? unpackDeck(x.deck) : null
  if (!deck) return null
  if (quiz === 'quiz.types') return { deck }
  const raw = (x as Record<string, unknown>).progress
  const progress = progressOf(raw)
  return raw && !progress ? null : { deck, ...(progress && { progress }) }
}

/** As pushed: the daily limit is a setting, this device's. */
function pushed(doc: Doc) {
  const deck: Partial<SavedDeck> = packDeck(doc.deck)
  delete deck.newLimit
  return { ...doc, deck }
}

function writeLocal(quiz: QuizKey, doc: Doc) {
  saveDeck(doc.deck, quiz === 'quiz.types' ? TYPE_DECK_KEY : SPEED_DECK_KEY)
  if (!doc.progress) return
  try {
    localStorage.setItem(SPEED_PROGRESS_KEY, JSON.stringify(doc.progress))
  } catch {
    // Storage unavailable: this device keeps what it had.
  }
}

type Known = Omit<QuizBase, 'at'>
const knownOf = (doc: Doc): Known => ({
  deck: baseOf(doc.deck),
  ...(doc.progress && { progress: doc.progress.updated ?? 0 }),
})
/** Every answer moves the deck's clock and the levels' date; a reset, the seed. */
const changedSince = (doc: Doc, b: Known) =>
  doc.deck.tick !== b.deck.tick ||
  doc.deck.seed !== b.deck.seed ||
  (doc.progress ? (doc.progress.updated ?? 0) : undefined) !== b.progress

const answers = (p: Progress) => Object.values(p.mons).reduce((n, m) => n + (m?.seen ?? 0), 0)

function mergeProgress(base: Known | null, l?: Progress, s?: Progress): Progress | undefined {
  if (!l || !s) return l ?? s
  if (base?.progress === undefined) return answers(s) > answers(l) ? s : l
  const [lu, su] = [l.updated ?? 0, s.updated ?? 0]
  if (lu === base.progress) return s
  if (su === base.progress) return l
  return su > lu ? s : l
}

function merge(base: Known | null, l: Doc, s: Doc): Doc {
  const progress = mergeProgress(base, l.progress, s.progress)
  return { deck: mergeDecks(base?.deck ?? null, l.deck, s.deck), ...(progress && { progress }) }
}

/** Whether this device's progress changed since it was last synced. */
export function quizDirty(quiz: QuizKey, base: QuizBase | undefined): boolean {
  const local = readLocal(quiz)
  return !!local && (!base || changedSince(local.doc, base))
}

/** What a round needs of the sync layer: the user's base, and whether they're still the one signed in. */
export interface QuizSync {
  user: string
  base: () => QuizBase | undefined
  save: (base: QuizBase) => void
  live: () => boolean
}

/** A quiz's round: pull what's new, merge, push if the row is still as read (or start over), hand back. */
export async function syncQuiz(sb: SupabaseClient, quiz: QuizKey, { user, base, save, live }: QuizSync) {
  type Row = { updated_at: string; data?: unknown }
  const read = async (columns: string) => {
    const { data, error } = await sb.from('user_state').select(columns).eq('key', quiz).maybeSingle<Row>()
    if (error) throw error
    return data
  }
  for (let i = 0; i < TRIES; i++) {
    const usable = () => (readLocal(quiz)?.whole ? base() : undefined)
    let row = usable() ? await read('updated_at') : await read('data, updated_at')
    if (row && row.data === undefined && row.updated_at !== usable()?.at) row = await read('data, updated_at')
    if (!live()) return

    // Read together, with no await between: another tab may have synced meanwhile.
    const local = readLocal(quiz)
    const known = local?.whole ? base() : undefined
    let next: Doc
    let push = true
    if (row && row.data !== undefined) {
      const server = docOf(quiz, row.data)
      if (!server) return // A later version's: left alone.
      if (!local || (known && !changedSince(local.doc, known))) {
        next = server
        push = false
      } else next = merge(known ?? null, local.doc, server)
    } else if (!row) {
      if (!local) return // None anywhere.
      next = local.doc
    } else {
      if (!local || row.updated_at !== known?.at) continue // Synced by another tab, or erased, meanwhile.
      if (!changedSince(local.doc, known)) return
      next = local.doc // The server's is what was last synced: this device's is the merge.
    }

    let at = row?.updated_at ?? ''
    if (push) {
      const data = pushed(next)
      const table = sb.from('user_state')
      const { data: done, error } = row
        ? await table
            .update({ data })
            .eq('user_id', user)
            .eq('key', quiz)
            .eq('updated_at', row.updated_at)
            .select('updated_at')
        : await table.insert({ user_id: user, key: quiz, data }).select('updated_at')
      if (error ? error.code === '23505' : !done?.length) continue // Another device's push came first.
      if (error) throw error
      at = (done as Row[])[0]!.updated_at
      if (!live()) return
    }

    // Handed back at once, with no await from here. Answered while this round ran: those answers merged in, and pushed
    // next. This device's own, unchanged, needs no writing.
    if (next !== local?.doc) {
      const now = readLocal(quiz)
      const then = local && knownOf(local.doc)
      const moved = now && (!then || changedSince(now.doc, then))
      const doc = moved ? merge(then, now.doc, next) : next
      if (now) doc.deck.newLimit = now.doc.deck.newLimit
      writeLocal(quiz, doc)
      replaced(quiz)
    }
    save({ at, ...knownOf(next) })
    return
  }
  throw new Error(`${quiz} kept changing on the server`)
}
