// Where the quizzes' progress is saved in this browser, and who's told when something other than the open quiz saves it:
// the account's sync layer, handing back what it merged, or another tab. An open quiz keeps its progress in memory and
// saves the whole of it on every answer, so it has to take the new one in or its next answer would undo it. No imports,
// so the sync layer has the keys without the quizzes' data.

/** The type quiz's deck. */
export const TYPE_DECK_KEY = 'sproutvgc.quiz.v1'
/** The speed quiz's saved pairs, a deck too, and its levels and Pokémon. */
export const SPEED_DECK_KEY = 'sproutvgc.speedQuiz.deck.v1'
export const SPEED_PROGRESS_KEY = 'sproutvgc.speedQuiz.v1'

export type QuizKey = 'quiz.types' | 'quiz.speed'
const KEYS: Record<QuizKey, readonly string[]> = {
  'quiz.types': [TYPE_DECK_KEY],
  'quiz.speed': [SPEED_DECK_KEY, SPEED_PROGRESS_KEY],
}

const listeners = new Set<(quiz: QuizKey) => void>()

/** A quiz's progress was saved from outside it. */
export function replaced(quiz: QuizKey) {
  listeners.forEach((fn) => fn(quiz))
}

/** Calls `fn` whenever a quiz's progress is saved from outside it, here or in another tab. Returns how to stop. */
export function onReplaced(quiz: QuizKey, fn: () => void): () => void {
  const here = (q: QuizKey) => q === quiz && fn()
  const elsewhere = (e: StorageEvent) => e.key !== null && KEYS[quiz].includes(e.key) && fn()
  listeners.add(here)
  window.addEventListener('storage', elsewhere)
  return () => {
    listeners.delete(here)
    window.removeEventListener('storage', elsewhere)
  }
}
