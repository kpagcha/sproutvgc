import { shallowRef, watch } from 'vue'
import type { MoveId } from '@/data/dex'
import type { Battlefield, Fighter, Hit } from '@/lib/damage'

/** Changes this close together (a stage raised twice, a number typed) count as one. */
const TOGETHER_MS = 1200

/** What a side's moves dealt before the last change to either side or the field, so each can show what the change did to
 * it: by move, the hit as it was. Emptied when either Pokémon changes or the data loads, there being nothing to compare,
 * and by any change to a set still being put together (`built`, both sides' or not yet); a move just picked has none. With it, the setup they were
 * dealt in (`from`), to name what changed and go back to it; going back (`undone`, how many times so far) empties it. */
export function useBefore(
  now: () => {
    fighter: Fighter
    other: Fighter
    field: Battlefield
    data: unknown
    undone: number
    built: { fighter: boolean; other: boolean }
  },
  hits: () => readonly { mv: MoveId | null; hit: Hit | null }[],
) {
  const before = shallowRef<Partial<Record<MoveId, Hit>>>({})
  const from = shallowRef<{ fighter: Fighter; other: Fighter; field: Battlefield } | null>(null)
  const read = () => Object.fromEntries(hits().flatMap((h) => (h.mv && h.hit ? [[h.mv, h.hit]] : [])))
  /** A side's set alone, without what the battle does to it. */
  const setOf = (f: Fighter) => JSON.stringify([f.member, f.mega, f.sets, f.own])
  let last: Partial<Record<MoveId, Hit>> = read()
  let at = 0
  watch(
    () => {
      const { fighter, other, field, data, undone, built } = now()
      return {
        who: `${fighter.member.pokemon} ${other.member.pokemon}`,
        setup: JSON.stringify([fighter, other, field]),
        data,
        undone,
        built,
        fighter,
        other,
        field,
      }
    },
    (is, was) => {
      const same = is.setup === was.setup && is.data === was.data
      const settingUp = (['fighter', 'other'] as const).some((k) => !was.built[k] && setOf(is[k]) !== setOf(was[k]))
      if (is.who !== was.who || is.data !== was.data || is.undone !== was.undone || settingUp) {
        before.value = {}
        from.value = null
        at = 0
      } else if (!same) {
        const time = Date.now()
        if (time - at > TOGETHER_MS) {
          before.value = last
          from.value = { fighter: was.fighter, other: was.other, field: was.field }
        }
        at = time
      }
      if (!same) last = read()
    },
  )
  return { before, from }
}
