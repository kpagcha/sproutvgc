/** A cell of a treemap: where it is and how large, in the units its box was given in. */
export interface Cell {
  x: number
  y: number
  w: number
  h: number
}

/** The worst a row of areas would look laid along a side: its longest cell's length over its width (1, a square). */
function worst(row: readonly number[], side: number) {
  const sum = row.reduce((a, b) => a + b, 0)
  const thick = sum / side
  return Math.max(...row.map((a) => Math.max(thick / (a / thick), a / thick / thick)))
}

/** A box split into a cell per value, each as large as its value is of them all, as near to square as they go (the
 * squarified treemap): the values given largest first, laid out from the box's top left. */
export function treemap(values: readonly number[], width: number, height: number): Cell[] {
  const total = values.reduce((a, b) => a + b, 0)
  if (!total || width <= 0 || height <= 0) return []
  const areas = values.map((v) => (v / total) * width * height)
  const cells: Cell[] = []
  let [x, y, w, h] = [0, 0, width, height]
  let i = 0
  while (i < areas.length) {
    const side = Math.min(w, h)
    const row = [areas[i]!]
    while (i + row.length < areas.length) {
      const next = [...row, areas[i + row.length]!]
      if (worst(next, side) > worst(row, side)) break
      row.push(next.at(-1)!)
    }
    const thick = row.reduce((a, b) => a + b, 0) / side
    let along = 0
    for (const a of row) {
      const long = a / thick
      cells.push(w >= h ? { x, y: y + along, w: thick, h: long } : { x: x + along, y, w: long, h: thick })
      along += long
    }
    if (w >= h) [x, w] = [x + thick, w - thick]
    else [y, h] = [y + thick, h - thick]
    i += row.length
  }
  return cells
}
