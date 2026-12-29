import { computed, onBeforeUnmount, shallowRef, watch } from 'vue'
import { keysAsking } from '@/composables/useSimKeys'
import { isEcho } from '@/lib/sim/lines'
import { partOf } from '@/lib/sim/part'
import { eventText } from '@/lib/sim/words'
import type { BattleView, Step } from '@/lib/sim/types'

// A step of the battle played out event by event, in the order they happened: which it's at, what it says, and the
// battle as it stood then. Each has its moment, a move's or a switch's longer than what comes of it; those that say
// nothing are passed over.

/** How long a line stays, in ms: one that opens a part of the turn, and one under it. */
const MAJOR_MS = 1100
const MINOR_MS = 750

export function usePlayback() {
  const playing = shallowRef<{ step: number; events: Step['events']; views: BattleView[]; i: number } | null>(null)
  let timer: ReturnType<typeof setTimeout> | undefined

  const textAt = (p: { events: Step['events']; views: BattleView[] }, i: number) =>
    p.events[i]!.given || isEcho(p.events, i) ? '' : eventText(p.events[i]!, p.views[i]!)
  function next() {
    clearTimeout(timer)
    const p = playing.value
    if (!p) return
    let i = p.i + 1
    while (i < p.events.length && !textAt(p, i)) i++
    if (i >= p.events.length) return void (playing.value = null)
    playing.value = { ...p, i }
    timer = setTimeout(next, p.events[i]!.minor ? MINOR_MS : MAJOR_MS)
  }
  function start(step: number, events: Step['events'], views: BattleView[]) {
    playing.value = { step, events, views, i: -1 }
    next()
  }
  function stop() {
    clearTimeout(timer)
    playing.value = null
  }
  onBeforeUnmount(stop)
  // It waits while the first keyboard shortcut used asks whether to leave them on.
  watch(
    keysAsking,
    (on) => {
      clearTimeout(timer)
      if (!on && playing.value) timer = setTimeout(next, MINOR_MS)
    },
    { flush: 'sync' },
  )

  const text = computed(() => (playing.value ? textAt(playing.value, playing.value.i) : ''))
  /** The Pokémon acting: whose move, or switch, the line is part of. */
  const acting = computed(() => {
    const p = playing.value
    if (!p) return null
    for (let i = p.i; i >= 0; i--) if (!p.events[i]!.minor) return p.events[i]!.who ?? null
    return null
  })
  /** What the turn's at, and all that has come of it so far. */
  const part = computed(() => {
    const p = playing.value
    return p && p.i >= 0 ? partOf(p.events, p.views, p.i) : null
  })
  /** The Pokémon a hit is landing on, and which event it is, so one hit again is told apart. */
  const hit = computed(() => {
    const p = playing.value
    const e = p?.events[p.i]
    return p && e?.type === '-damage' && !e.from && e.who ? { mon: e.who, at: p.i } : null
  })
  return { playing, text, acting, part, hit, start, next, stop }
}
