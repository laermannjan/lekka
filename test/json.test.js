import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

import { parseCard, flowOf, ParseError } from '../app/card.js'
import { formatJson } from '../app/json.js'

const guide = readFileSync(new URL('../GUIDE.md', import.meta.url), 'utf8')
const schema = JSON.parse(readFileSync(new URL('../recipe.schema.json', import.meta.url), 'utf8'))

const cardOf = (json) => parseCard(formatJson({ title: 'A', ...json }))
const stepOf = (...steps) => cardOf({ steps }).steps.at(-1)
const flour = { name: 'Mehl', amount: '250 g' }

test('the example in the guide is the card it means', () => {
  const card = parseCard(formatJson(JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1])))
  assert.deepEqual(card.preparations, ['Grease a 26 cm tart tin'])
  assert.deepEqual(card.notes, ['source: https://example.com/onion-tart', 'aliases: Zwiebelkuchen, quiche'])
  const flow = flowOf(card.steps)
  assert.deepEqual(
    card.steps.map((step) => [step.title, step.time, step.ingredients.length, flow.get(step).map((one) => one.title)]),
    [
      ['Make the dough', null, 4, []],
      ['Chill the dough', '30 min', 0, ['Make the dough']],
      ['Slice the onions', null, 1, []],
      ['Fry the onions', '20 min', 1, ['Slice the onions']],
      ['Mix the filling', null, 3, ['Fry the onions']],
      ['Fill the tin', null, 0, ['Chill the dough', 'Mix the filling']],
      ['Bake the tart', '40 min', 0, ['Fill the tin']],
    ],
  )
})

test('and uses only what the schema has, and all of what it has', () => {
  const example = JSON.parse(/```json\n([\s\S]*?)```/.exec(guide)[1])
  const { step, ingredient } = schema.$defs
  const used = (entries) => [...new Set(entries.flatMap(Object.keys))].sort()
  const known = (part) => Object.keys(part.properties).sort()
  assert.deepEqual(used(example.steps), known(step))
  assert.deepEqual(used(example.steps.flatMap((one) => one.ingredients ?? [])), known(ingredient))
  assert.deepEqual(Object.keys(example).filter((key) => !(key in schema.properties)), [])
})

test('an amount written into the text is taken out of it, since it would not scale there', () => {
  assert.equal(stepOf({ step: 'Rühren', ingredients: [flour, { name: 'kochendes Wasser', amount: '300 g' }], text: '250 g Mehl mit 300g kochendem Wasser 2 min verrühren' }).text,
    'Mehl mit kochendem Wasser 2 min verrühren.')
  assert.equal(stepOf({ step: 'Würzen', ingredients: [{ name: 'Salz', amount: '1 Prise' }, { name: 'Vollmilch', amount: '200 ml' }], text: 'Eine Prise {Salz} und 200 ml Milch zugeben.' }).text,
    'Salz und Milch zugeben.')
  assert.equal(stepOf({ step: 'Eier', ingredients: [{ name: 'Ei', amount: 2 }], text: '2 Eier trennen, 2 min schlagen.' }).text, 'Eier trennen, 2 min schlagen.')
})

test('a number that is no amount of its own stays in the text', () => {
  assert.equal(stepOf({ step: 'Formen', ingredients: [{ name: 'Mehl', amount: '80 g' }], text: 'Stücke von 80 g abstechen.' }).text, 'Stücke von 80 g abstechen.')
  assert.equal(stepOf({ step: 'Mischen', ingredients: [{ name: 'Zucker', amount: '100 g' }], text: 'Zucker mischen, 100 g davon beiseitestellen.' }).text,
    'Zucker mischen, 100 g davon beiseitestellen.')
})

test('a time is found at the end of its heading, and said as short as it goes', () => {
  const heading = (step, time) => {
    const made = stepOf({ step, time, ingredients: [flour] })
    return [made.title, made.time]
  }
  assert.deepEqual(heading('2. Teig ruhen lassen (20 bis 30 Minuten)'), ['Teig ruhen lassen', '20-30 min'])
  assert.deepEqual(heading('Braten 2 min je Seite'), ['Braten', '2 min je Seite'])
  assert.deepEqual(heading('Teig ruhen lassen', '1 Stunde'), ['Teig ruhen lassen', '1 h'])
  assert.deepEqual(heading('Teig ruhen lassen', 'über Nacht'), ['Teig ruhen lassen', 'über Nacht'])
  assert.deepEqual(heading('Teig (hell) rühren:'), ['Teig hell rühren', null])
})

test('an ingredient is understood however it was taken apart', () => {
  const said = (ingredient) => {
    const { name, state, amount } = stepOf({ step: 'x', ingredients: [ingredient] }).ingredients[0]
    return [name, state, amount?.value ?? amount?.from ?? null, amount?.unit ?? null]
  }
  assert.deepEqual(said('250 g Mehl'), ['Mehl', null, 250, 'g'])
  assert.deepEqual(said('1 ½ l Milch'), ['Milch', null, 1.5, 'l'])
  assert.deepEqual(said('2 Eier'), ['Eier', null, 2, ''])
  assert.deepEqual(said('Pfeffer'), ['Pfeffer', null, null, null])
  assert.deepEqual(said({ name: 'Mehl', amount: 250, unit: 'g' }), ['Mehl', null, 250, 'g'])
  assert.deepEqual(said({ name: 'Salz', amount: '1/2 TL' }), ['Salz', null, 0.5, 'TL'])
  assert.deepEqual(said({ name: 'Mehl', amount: '250g' }), ['Mehl', null, 250, 'g'])
  assert.deepEqual(said({ name: 'Wasser 35 °C', amount: '1 l' }), ['Wasser', '35 °C', 1, 'l'])
  assert.deepEqual(said({ name: 'Butter (zimmerwarm)', amount: '1 EL' }), ['Butter', 'zimmerwarm', 1, 'EL'])
  assert.deepEqual(said({ name: 'Mehl (Type 550)', amount: '1 kg' }), ['Mehl Type 550', null, 1, 'kg'])
  assert.deepEqual(said({ name: 'Salz: grob', state: 'kalt' }), ['Salz grob', 'kalt', null, null])
})

test('the steps a step takes from are found by heading, near enough, or by number', () => {
  const takes = (from) => {
    const { steps } = cardOf({ steps: [
      { step: 'Sauerteig ansetzen', ingredients: [flour] },
      { step: 'Brühstück ansetzen', from: [], ingredients: [flour] },
      { step: 'Teig vermengen', from },
    ] })
    return flowOf(steps).get(steps[2]).map((step) => step.title)
  }
  const both = ['Sauerteig ansetzen', 'Brühstück ansetzen']
  assert.deepEqual(takes(both), both)
  assert.deepEqual(takes(['sauerteig', 'Brühstück ansetzen (2 h)']), both)
  assert.deepEqual(takes([1, 2]), both)
  assert.deepEqual(takes('Sauerteig ansetzen'), both, 'the last step takes what is left')
  assert.deepEqual(takes(['Vorteig']), both, 'a name that leads nowhere is as good as none')
})

test('a strand never taken up again goes into the step that speaks of it', () => {
  const { steps } = cardOf({ steps: [
    { step: 'Sauerteig ansetzen', ingredients: [flour] },
    { step: 'Brühstück ansetzen', from: [], ingredients: [flour] },
    { step: 'Brühstück abkühlen lassen' },
    { step: 'Teig vermengen', text: 'Den Sauerteig mit dem Brühstück vermengen.' },
    { step: 'Backen' },
  ] })
  assert.deepEqual(steps[3].from.map((step) => step.title), ['Brühstück abkühlen lassen', 'Sauerteig ansetzen'])
})

test('what comes before anything went in is a preparation, and later it is part of the flow', () => {
  const card = cardOf({ preparations: [{ preparation: 'am Vorabend beginnen' }], steps: [
    { step: 'Ofen vorheizen', text: 'Den Ofen auf 180 °C vorheizen.' },
    { step: 'Rühren', ingredients: [flour] },
    { step: 'Form einfetten', from: [] },
    { step: 'Backen' },
  ] })
  assert.deepEqual(card.preparations, ['Am Vorabend beginnen', 'Den Ofen auf 180 °C vorheizen'])
  assert.deepEqual(card.steps.map((step) => [step.title, step.from]), [['Rühren', null], ['Form einfetten', null], ['Backen', null]])
})

test('a line of the text never becomes a line of the card', () => {
  const step = stepOf({ step: 'Rühren', ingredients: [flour], text: '- Mehl sieben\n# glatt rühren\n< fertig' })
  assert.equal(step.text, 'Mehl sieben.\nGlatt rühren.\nFertig.')
  assert.deepEqual(step.ingredients.length, 1)
})

test('a step without a heading is called by how its text begins, or by what goes in', () => {
  assert.equal(stepOf({ text: 'Mehl und Wasser verrühren, dann kneten.', ingredients: [flour] }).title, 'Mehl und Wasser verrühren')
  assert.equal(stepOf({ ingredients: [flour] }).title, 'Mehl')
})

test('what leaves nothing to cook is refused', () => {
  const refused = (json, why) => assert.throws(() => formatJson(json), (error) => error instanceof ParseError && why.test(error.message))
  refused([], /object/)
  refused({ steps: [{ step: 'Rühren', ingredients: [flour] }] }, /title/)
  refused({ title: 'A' }, /needs a step/)
  refused({ title: 'A', steps: [{ step: 'Warten' }] }, /needs a step/)
})

test('a recipe in the nested JSON of before is still taken', () => {
  const text = formatJson({
    title: 'Pfannkuchen\n',
    preparations: ['Pfanne heizen'],
    root: {
      step: 'braten 2 min',
      children: [
        { step: 'Ofen heizen', children: [] },
        { step: 'verrühren', sentence: '{Mehl} und {Milch} verrühren', children: [
          { ingredient: 'Mehl', amount: 250, unit: 'g' },
          { ingredient: 'Milch', amount: '0,5 l', aside: 'kalt' },
        ] },
      ],
    },
  })
  assert.equal(text, `# Pfannkuchen
* Pfanne heizen

## Verrühren
- Mehl: 250 g
- Milch (kalt): 0,5 l
Mehl und Milch verrühren.

## Braten (2 min)
Ofen heizen.
`)
  assert.throws(() => formatJson({ title: 'A', root: { step: 'nichts', children: [] } }), ParseError)
})
