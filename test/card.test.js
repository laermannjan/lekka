import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'

import { parseCard, formatCard, flowOf, ParseError } from '../app/card.js'
import { parseAmount, formatAmount, scaleAmount, showAmount } from '../app/amount.js'

const BREAD = `# Roggenbrot (1 Laib)
> hält sich 5 Tage
* Am Vorabend beginnen
* Eine Kastenform (30 cm) einfetten

## Sauerteig ansetzen
- Roggenmehl: 240 g
- Wasser (35 °C): 240 g
Alles verrühren.

## Sauerteig reifen lassen (12-16 h)

## Brühstück ansetzen (2 h)
<
- Roggenschrot: 300 g
- Wasser (kochend): 300 g
Den Schrot übergießen.
Abgedeckt auskühlen lassen.

## Teig vermengen
< Sauerteig reifen lassen, Brühstück ansetzen
- Salz

## Backen (60 min)
Bei 220 °C.
`

const titles = (steps) => steps.map((step) => step.title)

test('the card head', () => {
  const card = parseCard(BREAD)
  assert.equal(card.title, 'Roggenbrot')
  assert.equal(card.yields, '1 Laib')
  assert.deepEqual(card.notes, ['hält sich 5 Tage'])
  assert.deepEqual(card.preparations, ['Am Vorabend beginnen', 'Eine Kastenform (30 cm) einfetten'])
})

test('a step is its heading, its time, what goes in, and its text', () => {
  const { steps } = parseCard(BREAD)
  assert.deepEqual(titles(steps), ['Sauerteig ansetzen', 'Sauerteig reifen lassen', 'Brühstück ansetzen', 'Teig vermengen', 'Backen'])
  assert.deepEqual(steps[0], {
    title: 'Sauerteig ansetzen',
    time: null,
    ingredients: [
      { name: 'Roggenmehl', state: null, amount: { kind: 'number', value: 240, unit: 'g' } },
      { name: 'Wasser', state: '35 °C', amount: { kind: 'number', value: 240, unit: 'g' } },
    ],
    text: 'Alles verrühren.',
    from: null,
  })
  assert.equal(steps[1].time, '12-16 h')
  assert.equal(steps[1].text, '')
  assert.equal(steps[2].text, 'Den Schrot übergießen.\nAbgedeckt auskühlen lassen.')
  assert.deepEqual(steps[3].ingredients, [{ name: 'Salz', state: null, amount: null }])
})

test('a step carries on from the one before, unless a line says what it takes', () => {
  const { steps } = parseCard(BREAD)
  const flow = [...flowOf(steps).values()].map(titles)
  assert.deepEqual(flow, [[], ['Sauerteig ansetzen'], [], ['Sauerteig reifen lassen', 'Brühstück ansetzen'], ['Teig vermengen']])
  assert.deepEqual(steps[2].from, [])
  assert.deepEqual(steps[3].from, [steps[1], steps[2]])
  assert.equal(steps[4].from, null)
})

test('what no step took goes into the last one, since it all ends in one dish', () => {
  const { steps } = parseCard('# A\n\n## Braten\n- Fleisch\n\n## Soße\n<\n- Sahne\n\n## Servieren\n')
  assert.deepEqual(titles(flowOf(steps).get(steps[2])), ['Braten', 'Soße'])
  assert.equal(steps[2].from, null, 'worked out, not written down')
})

test('a result can go into two steps', () => {
  const text = `# Biskuit

## Eier trennen
- Eier: 4

## Teig rühren
- Zucker: 100 g

## Eischnee schlagen
< Eier trennen

## Unterheben
`
  const { steps } = parseCard(text)
  assert.deepEqual(steps[2].from, [steps[0]])
  assert.deepEqual(titles(flowOf(steps).get(steps[3])), ['Teig rühren', 'Eischnee schlagen'])
  assert.equal(formatCard(parseCard(text)), text)
})

test('a step is named by its heading, or by its number where that finds it no more', () => {
  const twice = '# A\n\n## Ruhen\n- Teig\n\n## Ruhen\n<\n- Brei\n\n## Rühren, kneten\n<\n- Ei\n\n## Mischen\n< 1, 2, 3\n'
  const card = parseCard(twice)
  assert.deepEqual(card.steps[3].from, card.steps.slice(0, 3))
  assert.equal(formatCard(card), twice)
  assert.throws(() => parseCard('# A\n\n## Ruhen\n- Teig\n\n## Mischen\n< Backen\n'), /No earlier step is called Backen/)
  assert.throws(() => parseCard('# A\n\n## Ruhen\n- Teig\n\n## Mischen\n< 2\n'), /No earlier step/)
  assert.throws(() => parseCard('# A\n\n## Ruhen\n- Teig\n\n## Mischen\n< Mischen\n'), /No earlier step/)
})

test('what only says that a step carries on is not kept', () => {
  const card = parseCard('# A\n\n## Rühren\n<\n- Mehl\n\n## Backen\n< Rühren\n')
  assert.deepEqual(card.steps.map((step) => step.from), [null, null])
  assert.equal(formatCard(card), '# A\n\n## Rühren\n- Mehl\n\n## Backen\n')
})

test('a mark is one only with a space after it: a text may start with a number below nothing', () => {
  const [step] = parseCard('# A\n\n## Einfrieren\n- Beeren\n-18 °C reichen.\n').steps
  assert.equal(step.text, '-18 °C reichen.')
})

test('amounts', () => {
  assert.deepEqual(parseAmount('250 g'), { kind: 'number', value: 250, unit: 'g' })
  assert.deepEqual(parseAmount('2'), { kind: 'number', value: 2, unit: '' })
  assert.deepEqual(parseAmount('0,5 l'), { kind: 'number', value: 0.5, unit: 'l' })
  assert.deepEqual(parseAmount('2,5 kg'), { kind: 'number', value: 2.5, unit: 'kg' })
  assert.deepEqual(parseAmount('40-60 g'), { kind: 'range', from: 40, to: 60, unit: 'g' })
  assert.deepEqual(parseAmount('70-75 min'), { kind: 'range', from: 70, to: 75, unit: 'min' })
  assert.deepEqual(parseAmount('nach Geschmack'), { kind: 'words', text: 'nach Geschmack' })
  assert.equal(parseAmount('  '), null)
})

test('amounts are written as they can be read back', () => {
  for (const text of ['250 g', '2', '1,7 kg', '40-60 g', 'nach Geschmack'])
    assert.equal(formatAmount(parseAmount(text)), text)
})

test('scaling', () => {
  assert.equal(formatAmount(scaleAmount(parseAmount('2 l'), 3)), '6 l')
  assert.equal(formatAmount(scaleAmount(parseAmount('40-60 g'), 0.5)), '20-30 g')
  assert.equal(formatAmount(scaleAmount(parseAmount('Prise'), 2)), 'Prise')
  // Scaled by what somebody has, an amount is rounded the way it is measured.
  const by = 1.8 / 2.3
  assert.equal(formatAmount(scaleAmount(parseAmount('60 ml'), by)), '47 ml')
  assert.equal(showAmount(scaleAmount(parseAmount('1 EL'), by)), '¾ EL', 'a spoon to the fraction nearest')
  assert.equal(formatAmount(scaleAmount(parseAmount('3'), by)), '2,5')
  assert.equal(formatAmount(scaleAmount(parseAmount('1 Prise Salz'), 0.04)), '0,04 Prise Salz')
  assert.equal(formatAmount(scaleAmount(parseAmount('1'), 0.1)), '0,5')
  assert.equal(formatAmount(scaleAmount(parseAmount('2,5 kg'), 1)), '2,5 kg')
  assert.equal(showAmount(parseAmount('40-60 g')), '40–60 g', 'shown with a dash, written with a hyphen')
})

test('errors carry the line', () => {
  const bad = (text, line) => assert.throws(() => parseCard(text), (error) => error instanceof ParseError && error.line === line)
  bad('# A\n# B\n', 2)
  bad('# A\nMehl: 250 g\n', 2)
  bad('## Rühren\n- Mehl\n', 1)
  bad('# A\n\n##\n- Mehl\n', 3)
  bad('# A\n*\n', 2)
  bad('# A\n\n## Rühren\n- : 1\n', 4)
  bad('# A\n\n## Rühren\n- Mehl\n* Ofen heizen\n', 5)
  bad('# A\n\n## Backen\n', 3)
  bad('# A\n\n## Rühren\n- Mehl\n\n## Soße\n<\n', 6)
})

test('writing round-trips', () => {
  assert.equal(formatCard(parseCard(BREAD)), BREAD)
  assert.deepEqual(parseCard(formatCard(parseCard(BREAD))), parseCard(BREAD))
})

test('the sample cards round-trip', () => {
  for (const name of readdirSync('test/cards')) {
    const card = parseCard(readFileSync(`test/cards/${name}`, 'utf8'))
    assert.deepEqual(parseCard(formatCard(card)), card, name)
  }
})
