import { MAX_POINTS } from '@/lib/stats'

// Two stats' points against each other as a plane of squares, none to all of each (`HeatPlane`): its measures, and the
// lines along its squares' edges.

/** Squares a side. */
export const PLANE_N = MAX_POINTS + 1
/** A square's side, in the drawing's units. */
export const CELL = 10
export const PLANE_SIZE = PLANE_N * CELL

/** A square: the first stat's points up (`p`), the second's across (`q`). */
export type PlaneAt = { p: number; q: number }

/** A line's name outside the plane: over its top edge or past its right one, `pos` the squares before it. */
export type PlaneName = { side: 'top' | 'right'; pos: number; label: string }

/** The path along the edges between the squares passing `inside` and those that don't (not the plane's own frame). */
export function edgePath(at: (p: number, q: number) => number, inside: (v: number) => boolean) {
  let d = ''
  for (let p = 0; p < PLANE_N; p++)
    for (let q = 0; q < PLANE_N; q++) {
      const here = inside(at(p, q))
      const x = q * CELL
      const y = (MAX_POINTS - p) * CELL
      if (q < MAX_POINTS && here !== inside(at(p, q + 1))) d += `M${x + CELL} ${y}v${CELL}`
      if (p < MAX_POINTS && here !== inside(at(p + 1, q))) d += `M${x} ${y}h${CELL}`
    }
  return d
}
