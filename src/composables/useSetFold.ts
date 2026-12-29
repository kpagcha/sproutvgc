import { computed, nextTick, onScopeDispose, shallowRef, watch, type Ref } from 'vue'
import { averaged, type Fighter } from '@/lib/damage'
import type { OpponentUnknowns } from '@/lib/damageReverse'
import { pointsLeft } from '@/lib/team'

type SideKey = 'a' | 'b'
const KEYS = ['a', 'b'] as const

/** A set folding or unfolding: a gentle start and end, as everything under it moves with it. */
const FOLD: KeyframeAnimationOptions = { duration: 320, easing: 'cubic-bezier(0.4, 0, 0.2, 1)' }
/** The parts of a side's panel, one under another, whose heights are all that changes as a set folds. */
const PARTS = '.side > :is(.body, .results, .battle)'

/** Its item, ability, nature and all its stat points set, averaged or, on the solver, worked out: nothing left to do in its set. Its moves are
 * apart, always in view. */
export function complete(f: Fighter, work?: OpponentUnknowns) {
  const m = f.member
  const avg = averaged(f)
  return !!(
    m.pokemon &&
    (work?.item || m.item) &&
    m.ability &&
    (work?.nature || avg.nature || m.nature) &&
    (work?.points || avg.points || pointsLeft(m) === 0)
  )
}

/**
 * Each side's set in short or in full, on the damage tab and the solver. A Pokémon's set is in full while it's put together, and folds
 * by itself once complete and its picker closed (`busy`), once per Pokémon: from then on it stays as the reader leaves
 * it. `level`: the two alike and at rest, so their panels' parts can share rows.
 *
 * Folding, both panels' parts slide from the heights they had to the ones they end at (`duel`, the element the two are
 * in). Sharing rows or not changes those heights too, so it's measured with the end's layout, then slid with the rows
 * apart, and they're shared again once every part is where they put it: nothing jumps at either end.
 */
export function useSetFold(
  sides: Ref<Record<SideKey, Fighter>>,
  busy: (k: SideKey) => boolean,
  on: () => boolean,
  duel: () => HTMLElement | null,
  work?: (k: SideKey) => OpponentUnknowns | undefined,
) {
  const folded = shallowRef<Record<SideKey, boolean>>({ a: false, b: false })
  /** The Pokémon each side's was last seen with, and whether its set's been folded for it. */
  let seen: Record<SideKey, { id: string | null; done: boolean }> = {
    a: { id: null, done: false },
    b: { id: null, done: false },
  }
  /** Whether each side's set has been put together once, for the Pokémon it has: what's changed of it from then on is a
   * change, before it still the setting up. */
  const built = shallowRef<Record<SideKey, boolean>>({ a: false, b: false })
  const tell = () => {
    if (KEYS.some((k) => built.value[k] !== seen[k].done)) built.value = { a: seen.a.done, b: seen.b.done }
  }
  /** The change is another Pokémon's, its set coming with it: shown as it is, nothing slid from what was there. */
  let arrived = false
  watch(
    () => KEYS.map((k) => [sides.value[k].member.pokemon, complete(sides.value[k], work?.(k)) && !busy(k)] as const),
    (now) => {
      if (!on()) return
      const next = { ...folded.value }
      let another = false
      KEYS.forEach((k, i) => {
        const [id, ready] = now[i]!
        if (seen[k].id !== id) {
          another = true
          seen[k] = { id, done: false }
          next[k] = false
        }
        if (ready && !seen[k].done) {
          seen[k].done = true
          next[k] = true
        }
      })
      tell()
      if (KEYS.some((k) => next[k] !== folded.value[k])) {
        arrived = another
        folded.value = next
      }
    },
    { immediate: true },
  )

  const moving = shallowRef(false)
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')
  let running: Animation[] = []
  let run = 0
  const stop = () => {
    for (const a of running) a.cancel()
    running = []
  }
  const heights = () =>
    new Map(
      [...(duel()?.querySelectorAll<HTMLElement>(PARTS) ?? [])].map((el) => [el, el.getBoundingClientRect().height]),
    )
  // Before the page renders the change: the heights as they are, midway through another fold or not.
  watch(folded, async () => {
    const mine = ++run
    const from = reduceMotion.matches || arrived ? null : heights()
    arrived = false
    moving.value = false
    await nextTick()
    if (mine !== run) return
    stop()
    if (!from?.size) return
    const to = heights()
    moving.value = true
    await nextTick()
    if (mine !== run) return
    // Every part, even one as tall as before: apart, it would shrink to what's in it.
    for (const [el, h] of to) {
      const was = from.get(el)
      if (!was || !h) continue
      running.push(
        el.animate(
          [
            { height: `${was}px`, overflowY: 'clip' },
            { height: `${h}px`, overflowY: 'clip' },
          ],
          FOLD,
        ),
      )
    }
    await Promise.allSettled(running.map((a) => a.finished))
    if (mine !== run) return
    running = []
    moving.value = false
  })
  onScopeDispose(() => {
    run++
    stop()
  })

  return {
    folded,
    built,
    level: computed(() => folded.value.a === folded.value.b && !moving.value),
    set: (k: SideKey, to: boolean) => (folded.value = { ...folded.value, [k]: to }),
    /** The two swapped, each set as it was. */
    swap() {
      seen = { a: seen.b, b: seen.a }
      tell()
      folded.value = { a: folded.value.b, b: folded.value.a }
    },
    /** Both in full and left so, whatever Pokémon come in with them (the tour's). */
    keepOpen(now: Record<SideKey, Fighter>) {
      for (const k of KEYS) seen[k] = { id: now[k].member.pokemon, done: true }
      tell()
      folded.value = { a: false, b: false }
    },
  }
}
