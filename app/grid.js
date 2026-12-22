import { flowOf } from './card.js'

/** A card to the table that draws it. Columns are numbered from 1; column 0 is the ingredients. */
export function buildGrid(card) {
  return layOut(treeOf(card), card.preparations)
}

/**
 * The steps as a tree, the last one its root: a step's children are what flows into it,
 * the results of earlier steps first, then what it adds.
 *
 * A result that goes into two steps - eggs, separated - has one place in a tree. It
 * stands under the first step that takes it, and under any later one it is a row of its
 * own, by name, like an ingredient.
 */
export function treeOf(card) {
  const flow = flowOf(card.steps)
  const nodes = new Map(card.steps.map((step) => [step, { kind: 'step', title: step.title, time: step.time, children: [] }]))
  const placed = new Set()
  for (const step of card.steps) {
    const { children } = nodes.get(step)
    for (const one of flow.get(step)) {
      children.push(placed.has(one) ? { kind: 'result', name: one.title } : nodes.get(one))
      placed.add(one)
    }
    for (const ingredient of step.ingredients) children.push({ kind: 'ingredient', ...ingredient })
  }
  return nodes.get(card.steps.at(-1)) ?? null
}

/** A tree of steps to its rows and cells, and what is prepared before the first of them. */
export function layOut(root, preparations = []) {
  if (!root) return { rows: [], cells: [], frees: [], band: preparations, columns: 0 }
  const rows = []
  const span = new Map()
  measure(root, rows, span)
  const { column: columns } = span.get(root)
  const cells = []
  place(root, columns, span, cells)
  return { rows, cells, frees: findFrees(occupy(rows, cells, columns)), band: preparations, columns }
}

function measure(node, rows, span) {
  const row = rows.length
  if (node.kind !== 'step') {
    rows.push(node)
    span.set(node, { row, rowSpan: 1, column: 0 })
    return
  }

  let column = 0
  for (const child of node.children) {
    measure(child, rows, span)
    column = Math.max(column, span.get(child).column)
  }
  span.set(node, { row, rowSpan: rows.length - row, column: column + 1 })
}

function place(node, column, span, cells) {
  if (node.kind !== 'step') return
  const { row, rowSpan } = span.get(node)
  cells.push({ node, column, columnSpan: 1, row, rowSpan })
  for (const child of node.children) place(child, column - 1, span, cells)
}

function occupy(rows, cells, columns) {
  const fields = rows.map(() => new Array(columns).fill(null))
  for (const cell of cells)
    for (let row = cell.row; row < cell.row + cell.rowSpan; row++)
      fields[row][cell.column - 1] = cell
  return fields
}

function findFrees(cells) {
  const columns = cells[0]?.length ?? 0
  const used = cells.map((row) => row.map(Boolean))
  const frees = []

  for (let row = 0; row < used.length; row++) {
    for (let column = 0; column < columns; column++) {
      if (used[row][column]) continue

      const columnSpan = runFrom(used[row], column)
      const into = cells[row][column + columnSpan] ?? null
      let rowSpan = 1
      while (
        row + rowSpan < used.length &&
        runFrom(used[row + rowSpan], column) === columnSpan &&
        (cells[row + rowSpan][column + columnSpan] ?? null) === into
      )
        rowSpan++

      frees.push({ row, column: column + 1, rowSpan, columnSpan, into })
      for (let r = row; r < row + rowSpan; r++)
        for (let c = column; c < column + columnSpan; c++) used[r][c] = true
      column += columnSpan - 1
    }
  }
  return frees
}

function runFrom(row, column) {
  let width = 0
  while (column + width < row.length && !row[column + width]) width++
  return width
}
