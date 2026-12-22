import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

import { parseCard } from '../app/card.js'
import { buildGrid, layOut } from '../app/grid.js'

const PANCAKES = parseCard(`# Pfannkuchen

- braten
  - verrühren
    - Mehl: 250 g
    - Milch: 500 ml
    - Eier: 2
  - schmelzen
    - Butter: 30 g
`)

test('rows follow the leaves, in order', () => {
  const { rows, columns } = buildGrid(PANCAKES)
  assert.deepEqual(
    rows.map((row) => row.name),
    ['Mehl', 'Milch', 'Eier', 'Butter'],
  )
  assert.equal(columns, 2)
})

test('a step spans its own leaves and sits in front of the merge', () => {
  const { cells } = buildGrid(PANCAKES)
  const by = (title) => cells.find((cell) => cell.node.title === title)

  assert.deepEqual(pick(by('Braten')), { column: 2, row: 0, rowSpan: 4 })
  assert.deepEqual(pick(by('Verrühren')), { column: 1, row: 0, rowSpan: 3 })
  assert.deepEqual(pick(by('Schmelzen')), { column: 1, row: 3, rowSpan: 1 })
})

test('a short strand is pushed right, leaving a free area in front of it', () => {
  const grid = buildGrid(
    parseCard(`# A

- c
  - b
    - a
      - Mehl: 1
  - Wasser: 1
`),
  )
  const cells = Object.fromEntries(grid.cells.map((cell) => [cell.node.title, pick(cell)]))
  assert.deepEqual(cells, {
    C: { column: 3, row: 0, rowSpan: 2 },
    B: { column: 2, row: 0, rowSpan: 1 },
    A: { column: 1, row: 0, rowSpan: 1 },
  })
  assert.deepEqual(
    grid.frees.map(({ into, ...free }) => ({ ...free, into: into.node.title })),
    [{ row: 1, column: 1, rowSpan: 1, columnSpan: 2, into: 'C' }],
  )
})

test('a strand shorter than its sibling is pushed right, with its subtree', () => {
  const grid = buildGrid(
    parseCard(`# A

- smoke
  - refrigerate
    - rub
      - remove
        - Ribs: 2
      - Rub: 1
  - heat
    - soak
      - Chips: 2
`),
  )
  const columns = Object.fromEntries(grid.cells.map((cell) => [cell.node.title, cell.column]))
  assert.deepEqual(columns, {
    Smoke: 4,
    Refrigerate: 3,
    Rub: 2,
    Remove: 1,
    Heat: 3,
    Soak: 2,
  })
})

test('the band holds what comes before the first step, in its order', () => {
  const { band } = buildGrid(parseCard('# A\n* Kohle kaufen\n* Grill heizen\n\n## Grillen\n- Rippen: 2\n'))
  assert.deepEqual(band, ['Kohle kaufen', 'Grill heizen'])
})

test('strands stand in the order their steps are done, what earlier steps made before what is added', () => {
  const { rows, columns } = buildGrid(parseCard(`# A

## Sauerteig
- Mehl

## Brühstück
<
- Schrot

## Teig
< Sauerteig, Brühstück
- Salz

## Backen
`))
  assert.deepEqual(rows.map((row) => row.name), ['Mehl', 'Schrot', 'Salz'])
  assert.equal(columns, 3)
})

test('a result that goes into two steps is a row of its own under the second', () => {
  const { rows, cells } = buildGrid(parseCard(`# Biskuit

## Eier trennen
- Eier: 4

## Teig rühren
- Zucker: 100 g

## Eischnee schlagen
< Eier trennen

## Unterheben
`))
  assert.deepEqual(rows.map((row) => [row.kind, row.name]), [['ingredient', 'Eier'], ['ingredient', 'Zucker'], ['result', 'Eier trennen']])
  assert.deepEqual(pick(cells.find((cell) => cell.node.title === 'Eischnee schlagen')), { column: 2, row: 2, rowSpan: 1 })
})

test('a card with no steps is an empty table', () => {
  assert.deepEqual(buildGrid(parseCard('# A\n')), { rows: [], cells: [], frees: [], band: [], columns: 0 })
})

test('a free area is split where the step beside it changes', () => {
  const { frees } = buildGrid(
    parseCard(`# A

- smoke
  - rub
    - remove
      - Ribs: 1
    - Rub: 1
  - soak
    - Chips: 1
`),
  )
  assert.deepEqual(
    frees.map(({ into, ...free }) => ({ ...free, into: into.node.title })),
    [
      { row: 1, column: 1, rowSpan: 1, columnSpan: 1, into: 'Rub' },
      { row: 2, column: 1, rowSpan: 1, columnSpan: 1, into: 'Soak' },
    ],
  )
})

test('the invariants hold for the sample cards and for random trees', () => {
  const grids = readdirSync('test/cards').map((name) =>
    buildGrid(parseCard(readFileSync(`test/cards/${name}`, 'utf8'))),
  )
  for (let seed = 0; seed < 200; seed++) {
    const root = randomNode(random(seed), 0)
    if (root.kind === 'step') grids.push(layOut(root))
  }

  for (const grid of grids) checkInvariants(grid)
})

function checkInvariants({ rows, cells, frees, columns }) {
  const fields = rows.map(() => new Array(columns).fill(0))

  for (const area of [...cells, ...frees]) {
    assert.ok(area.rowSpan > 0 && area.row >= 0 && area.row + area.rowSpan <= rows.length)
    assert.ok(area.column >= 1 && area.column + area.columnSpan - 1 <= columns)
    for (let row = area.row; row < area.row + area.rowSpan; row++)
      for (let column = area.column; column < area.column + area.columnSpan; column++)
        fields[row][column - 1]++
  }

  for (const row of fields) for (const count of row) assert.equal(count, 1)

  for (let row = 0; row < rows.length; row++)
    assert.ok(cells.some((cell) => cell.row <= row && row < cell.row + cell.rowSpan))
}

function pick({ column, row, rowSpan }) {
  return { column, row, rowSpan }
}

function random(seed) {
  let state = seed * 2654435761 + 1
  return () => {
    state = (state * 1103515245 + 12345) & 0x7fffffff
    return state / 0x7fffffff
  }
}

function randomNode(next, depth) {
  if (depth > 3 || next() < 0.35)
    return { kind: 'ingredient', name: 'x', state: null, amount: null }
  const children = []
  for (let count = 1 + Math.floor(next() * 3); count > 0; count--)
    children.push(randomNode(next, depth + 1))
  return { kind: 'step', title: 'v', time: null, children }
}
