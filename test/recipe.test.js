import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { parseCard } from '../app/card.js'
import { aboutOf, gather, much, readStep, servings, sourceName, stepsOf } from '../app/recipe.js'
import { formatAmount } from '../app/amount.js'
import { search } from '../app/search.js'
import { fold, marks, secondsOf } from '../app/words.js'

const card = (name) => parseCard(readFileSync(new URL(`./cards/${name}.lekka`, import.meta.url), 'utf8'))

const PORCHETTA = parseCard(`# Schweinebauch-Porchetta (10 Portionen)
> source: https://www.tasty.co/recipe/pork-belly-porchetta
> aliases: Porchetta, italienischer Schweinebraten, Rollbraten
> schmeckt kalt am besten

## Bauch würzen
- Schweinebauch: 2,3 kg
- Fenchelpollen: 60 ml
Die Fleischseite einreiben.

## Bauch kühlen (12 h)

## Bauch garen (3 h)
Bei 150 °C, bis 70 °C Kerntemperatur.

## Kruste backen (15-20 min)
Bei 230 °C.
`)

/** A step's paragraphs as a line each, its amounts and what it lists in brackets of their own. */
function read(step, factor = 1) {
  const { list, paragraphs } = readStep(step)
  const say = (part) => (part.kind === 'amount' ? `[${much(part.amount, factor)}]` : part.kind === 'text' ? part.text.replace('\u00a0', ' ') : part.kind === 'number' ? part.text : `<${part.text}>`)
  return [...list.map((one) => `${much(one.amount, factor)} ${one.name}`), ...paragraphs.map((parts) => parts.map(say).join(''))].join(' | ')
}
const stepOf = (lines) => parseCard(`# A\n\n## X\n${lines}\n`).steps[0]

test('steps are numbered, and one that takes a time has a timer', () => {
  const steps = stepsOf(PORCHETTA)
  assert.deepEqual(steps.map((step) => [step.n, step.title, step.time]), [
    [1, 'Bauch würzen', null], [2, 'Bauch kühlen', '12 h'], [3, 'Bauch garen', '3 h'], [4, 'Kruste backen', '15-20 min'],
  ])
  assert.equal(steps[0].timer, null)
  assert.deepEqual(steps[1].timer, { text: '12 h', from: 43200, to: 43200 })
  assert.deepEqual(steps[3].timer, { text: '15-20 min', from: 900, to: 1200 })
})

test('a timer is read out of a time however it is said, and words that count nothing have none', () => {
  assert.equal(secondsOf('2 min je Seite').from, 120)
  assert.equal(secondsOf('1,5 Stunden').from, 5400)
  assert.equal(secondsOf('1 h 30 min').from, 5400)
  assert.equal(secondsOf('30 s').from, 30)
  assert.equal(secondsOf('über Nacht'), null)
  assert.equal(secondsOf('2 Tage'), null)
  assert.equal(secondsOf(null), null)
})

test('two ingredients or more are a list, and the text is left as it is', () => {
  const step = stepOf('- Mehl: 250 g\n- Eier: 2\nMehl und Eier 2 min verrühren.')
  assert.equal(read(step), '250 g Mehl | 2 Eier | Mehl und Eier <2 min> verrühren.')
  assert.equal(read(step, 2), '500 g Mehl | 4 Eier | Mehl und Eier <2 min> verrühren.')
})

test('one ingredient alone is said in the text, with how much of it', () => {
  assert.equal(read(stepOf('- Butter: 30 g\nButter in der Pfanne schmelzen.')), '[30 g] Butter in der Pfanne schmelzen.')
  assert.equal(read(stepOf('- Butter: 30 g\nButter in der Pfanne schmelzen.'), 2), '[60 g] Butter in der Pfanne schmelzen.')
  assert.equal(read(stepOf('- Butter: 30 g\nDie Butter in der Pfanne schmelzen.')), 'Die Butter ([30 g]) in der Pfanne schmelzen.', 'after an article, in brackets')
  assert.equal(read(stepOf('- brauner Zucker: 50 g\nMit braunem Zucker bestreuen.')), 'Mit [50 g] braunem Zucker bestreuen.')
  assert.equal(read(stepOf('- butter: 30 g\nButter goes in first.')), '[30 g] butter goes in first.')
  assert.equal(read(stepOf('- Eier: 2\nEier trennen.')), '[2] Eier trennen.')
})

test('and in front of the text where that does not speak of it, so no amount is lost', () => {
  assert.equal(read(stepOf('- Kuvertüre: 200 g\nIm Wasserbad schmelzen.')), '[200 g] Kuvertüre. Im Wasserbad schmelzen.')
  assert.equal(read(stepOf('- Butter: 30 g')), '[30 g] Butter.')
  assert.equal(read(stepOf('- Haferflocken\nAusstreuen.')), 'Haferflocken. Ausstreuen.')
})

test('the state it goes in as is said once', () => {
  assert.equal(read(stepOf('- Wasser (kochend): 300 g\nMit kochendem Wasser übergießen.')), 'Mit [300 g] kochendem Wasser übergießen.')
  assert.equal(read(stepOf('- Wasser (35 °C): 300 g\nWasser zugeben.')), '[300 g] Wasser (<35 °C>) zugeben.')
  assert.equal(read(stepOf('- Wasser (35 °C): 300 g\nDas Wasser zugeben.')), 'Das Wasser ([300 g], <35 °C>) zugeben.')
})

test('an amount in words is said as it is, once', () => {
  assert.equal(read(stepOf('- Salz: nach Geschmack\nMit Salz abschmecken.')), 'Mit Salz ([nach Geschmack]) abschmecken.')
  assert.equal(read(stepOf('- Salz: nach Geschmack\nSalz nach Geschmack zugeben.')), 'Salz nach Geschmack zugeben.')
})

test('a time and a heat are found in words, and a word that starts like a unit is none', () => {
  const kinds = (text) => marks(text).filter((part) => part.kind !== 'text').map((part) => `${part.kind} ${part.text}`)
  assert.deepEqual(kinds('15 min bei 250 °C, dann 10 bis 12 Minuten bei 190°C'), ['time 15 min', 'heat 250 °C', 'time 10 bis 12 Minuten', 'heat 190°C'])
  assert.deepEqual(kinds('5 Hühner, 2 süße Äpfel, 30 cm'), ['number 5', 'number 2', 'number 30 cm'])
})

test('what a recipe yields is counted only when it starts with a number', () => {
  assert.deepEqual(servings('10 Portionen'), { count: 10, unit: 'Portionen' })
  assert.deepEqual(servings('1,5 kg'), { count: 1.5, unit: 'kg' })
  assert.equal(servings('ein Laib'), null)
  assert.equal(servings(null), null)
})

test('source and aliases are read out of the notes, the rest stay notes', () => {
  assert.deepEqual(aboutOf(PORCHETTA), {
    source: 'https://www.tasty.co/recipe/pork-belly-porchetta',
    aliases: ['Porchetta', 'italienischer Schweinebraten', 'Rollbraten'],
    notes: ['schmeckt kalt am besten'],
  })
  assert.equal(sourceName('https://www.tasty.co/recipe/x'), 'tasty.co')
  assert.equal(sourceName('Omas Kochbuch'), 'Omas Kochbuch')
})

test('search answers each recipe once, with its best reason', () => {
  const entries = [
    { id: 'p', card: PORCHETTA },
    { id: 'd', card: card('dinkelquarkbrot') },
    { id: 'r', card: card('roggenquarkbrot') },
    { id: 'broken', card: null },
  ]
  assert.deepEqual(search(entries, '  '), [])
  assert.deepEqual(
    search(entries, 'quark').map((hit) => [hit.id, hit.why]),
    [
      ['d', null],
      ['r', null],
    ],
  )
  assert.deepEqual(search(entries, 'rollbraten')[0].why, { label: 'Also known as', text: 'Rollbraten' })
  assert.deepEqual(search(entries, 'fenchel')[0].why, { label: 'Ingredient', text: 'Fenchelpollen, 60 ml' })
  assert.deepEqual(search(entries, 'kerntemp')[0].why, {
    label: 'Step 3',
    text: 'Bei 150 °C, bis 70 °C Kerntemperatur.',
  })
  assert.deepEqual(search(entries, 'kruste')[0].why, { label: 'Step 4', text: 'Kruste backen' })
  assert.equal(fold('Käsekuchen Straße'), 'kasekuchen strasse')
})

test('a timer counts down in hours, minutes and seconds, and then says so', async () => {
  const { countdown } = await import('../app/cook.js')
  assert.equal(countdown(3 * 3600), '3:00:00')
  assert.equal(countdown(2 * 3600 + 41 * 60 + 7), '2:41:07')
  assert.equal(countdown(299.2), '05:00')
  assert.equal(countdown(0.4), '00:01')
  assert.equal(countdown(0), 'Done')
  assert.equal(countdown(-30), 'Done')
})

test('a spoon, a cup, a litre and a count are read in fractions, a weight is not', async () => {
  const { parseAmount, scaleAmount, showAmount } = await import('../app/amount.js')
  const read = (text, factor) => showAmount(scaleAmount(parseAmount(text), factor))
  assert.equal(read('1 TL', 0.25), '¼ TL')
  assert.equal(read('1 EL', 4 / 3), '1⅓ EL')
  assert.equal(read('2 l', 0.75), '1½ l')
  assert.equal(read('1-2 EL', 0.5), '½–1 EL')
  assert.equal(read('3', 0.5), '1½')
  assert.equal(read('1 l', 1.6), '1,6 l', 'no fraction near: the number')
  assert.equal(read('250 g', 1.5), '375 g')
})

test('the ingredients are gathered from the steps: one line a name, however warm it goes in', () => {
  const lines = gather(parseCard(`# Brot

## Sauerteig ansetzen
- Mehl: 250 g
- Salz: 5 g
- Wasser (35 °C): 240 g

## Teig vermengen
- Mehl: 355 g
- Salz: 1 EL
- Wasser (kochend): 300 g
- Saaten: 40-60 g
- Butter (zimmerwarm): 20 g

## Bestreuen
- Saaten: 10 g
- Pfeffer: nach Geschmack
- Pfeffer: nach Geschmack
`))
  const shown = lines.map((line) => `${line.name}${line.state ? ` (${line.state})` : ''}: ${line.amounts.map(formatAmount).join(' + ')}`)
  assert.deepEqual(shown, ['Mehl: 605 g', 'Salz: 5 g + 1 EL', 'Wasser: 540 g', 'Saaten: 50-70 g', 'Butter (zimmerwarm): 20 g', 'Pfeffer: nach Geschmack'])
})

test('but a state that says which one it is may be another thing to buy, and keeps its line', () => {
  const lines = gather(parseCard('# A\n\n- mischen\n  - Mehl (Type 550): 250 g\n  - Mehl (Type 1050): 100 g\n  - Mehl (Type 550): 50 g\n'))
  assert.deepEqual(lines.map((line) => [line.name, line.state, line.amounts[0].value]), [['Mehl', 'Type 550', 300], ['Mehl', 'Type 1050', 100]])
})
