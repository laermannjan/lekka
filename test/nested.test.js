import test from 'node:test'
import assert from 'node:assert/strict'

import { parseCard, formatCard, flowOf, ParseError } from '../app/card.js'

/* The notation cards were written in before their steps had headings. It is only read. */

const PORCHETTA = `# Schweinebauch-Porchetta (10 Portionen)
> am Vortag beginnen
* Kohle kaufen

- backen 230 °C 15 min (für eine knusprige Kruste)
  - backen 150 °C 3 h (bis 70 °C Kerntemperatur)
    * Ofen auf 150 °C vorheizen
    - kühlen 12 h
      - würzen
        > {Fenchelpollen} und {Salz} einmassieren
        - schneiden
          - Schweinebauch (ohne Schwarte): 2,3 kg
        - Fenchelpollen: 60 ml
        - Salz (grob): 1 EL
`

test('a nested card reads as its steps in the order they are done, each with its heading and time', () => {
  assert.equal(
    formatCard(parseCard(PORCHETTA)),
    `# Schweinebauch-Porchetta (10 Portionen)
> am Vortag beginnen
* Kohle kaufen

## Schneiden
- Schweinebauch (ohne Schwarte): 2,3 kg

## Würzen
- Fenchelpollen: 60 ml
- Salz (grob): 1 EL
Fenchelpollen und Salz einmassieren.

## Kühlen (12 h)

## Backen 150 °C (3 h)
Ofen auf 150 °C vorheizen. Bis 70 °C Kerntemperatur.

## Backen 230 °C (15 min)
Für eine knusprige Kruste.
`,
  )
})

test('strands that met in the tree meet in the list', () => {
  const { steps } = parseCard(`# Pfannkuchen

- braten 2 min je Seite
  - verrühren
    - Mehl: 250 g
  - schmelzen
    - Butter: 30 g
`)
  assert.deepEqual(steps.map((step) => [step.title, step.time]), [['Verrühren', null], ['Schmelzen', null], ['Braten', '2 min je Seite']])
  assert.deepEqual(steps[1].from, [])
  assert.deepEqual(flowOf(steps).get(steps[2]), [steps[0], steps[1]])
})

test('an aside is said in the text, unless the sentence says it already', () => {
  const text = (step) => parseCard(`# A\n\n${step}\n  - Teig\n`).steps[0].text
  assert.equal(text('- kneten (von Hand)\n  > den Teig von Hand kneten'), 'Den Teig von Hand kneten.')
  assert.equal(text('- kneten (mit der Maschine)\n  > den Teig glatt kneten'), 'Den Teig glatt kneten. Mit der Maschine.')
})

test('a temperature behind a name is the state it goes in as', () => {
  const [step] = parseCard('# A\n\n- mischen\n  - Wasser 70 °C: 250 g\n  - Wasser (ca. 35 °C): 50 g\n').steps
  assert.deepEqual(step.ingredients.map(({ name, state }) => [name, state]), [['Wasser', '70 °C'], ['Wasser', 'ca. 35 °C']])
})

test('what was wrong in a nested card still is, on its line', () => {
  const bad = (text, line) => assert.throws(() => parseCard(text), (error) => error instanceof ParseError && error.line === line)
  bad('# A\n- x\n- y\n', 3)
  bad('# A\n- a\n      - b\n', 3)
  bad('# A\n- a\n   - b\n', 3)
  bad('- a\n', 1)
  bad('# A\n-\n  - c: 1\n', 2)
  bad('# A\n- a\n  - : 1\n', 3)
  bad('# A\n- a\n  *\n  - c: 1\n', 3)
  bad('# A\n- a\n  * b\n    - c: 1\n', 3)
  bad('# A\n- a\n  * b\n', 2)
})
