import test from 'node:test'
import assert from 'node:assert/strict'

import { parseCard, formatCard, flowOf } from '../app/card.js'
import {
  blankDraft, toDraft, takenBy, sources, insertAfter, setStep, deleteStep, mergeable, merge,
  joined, split, moveIngredient, ingredientOf, rowOf, validate, storedForm,
} from '../app/edit.js'

const BREAD = `# Roggenbrot (1 Laib)

## Sauerteig ansetzen
- Roggenmehl: 240 g
- Wasser (35 °C): 240 g
Alles verrühren.

## Sauerteig reifen lassen (12 h)

## Brühstück ansetzen
<
- Roggenschrot: 300 g
- Salz: 5 g

## Teig vermengen
< Sauerteig reifen lassen, Brühstück ansetzen
- Salz: 7 g

## Backen (60 min)
`

const draftOf = (text) => toDraft(parseCard(text))
const kinds = (faults) => faults.map((fault) => fault.kind)
const titles = (steps) => steps.map((step) => step.title)
const flow = (draft) => [...flowOf(draft.steps)].map(([step, takes]) => `${step.title} < ${titles(takes).join(', ')}`.trim())
const fieldsOf = (step) => ({ title: step.title, time: step.time, text: step.text, ingredients: step.ingredients })

test('a card opened, every step gone through and closed again is the card it was', () => {
  let draft = draftOf(BREAD)
  for (const step of [...draft.steps]) draft = setStep(draft, step, { ...fieldsOf(step), from: takenBy(draft, step) })
  assert.equal(storedForm(draft), BREAD)
})

test('a draft is a copy: leaving it changes nothing', () => {
  const card = parseCard(BREAD)
  const draft = toDraft(card)
  deleteStep(draft, draft.steps[0])
  draft.steps[1].title = 'Anders'
  assert.equal(formatCard(card), BREAD)
})

test('an empty card has no steps and is not saveable', () => {
  assert.deepEqual(kinds(validate({ ...blankDraft(), title: 'Neu' })), ['empty'])
  assert.deepEqual(kinds(validate(blankDraft())), ['title', 'empty'])
})

test('a recipe is written from scratch one step after the other, each carrying on from the last', () => {
  let { draft, node: first } = insertAfter({ ...blankDraft(), title: 'Pfannkuchen' }, null, {
    title: 'Teig anrühren',
    text: '250 g Mehl und Milch verrühren.',
    ingredients: [ingredientOf({ amount: '250 g', name: 'Mehl' }), ingredientOf({ amount: '500 ml', name: 'Milch (kalt)' })],
  })
  ;({ draft } = insertAfter(draft, first, { title: 'pfannkuchen braten 2 min je Seite' }))
  assert.equal(storedForm(draft), `# Pfannkuchen

## Teig anrühren
- Mehl: 250 g
- Milch (kalt): 500 ml
Mehl und Milch verrühren.

## Pfannkuchen braten (2 min je Seite)
`)
  assert.deepEqual(validate(draft), [])
})

test('a step put in between takes what the one above made, and gives it on to whatever took that', () => {
  let draft = draftOf(BREAD)
  ;({ draft } = insertAfter(draft, draft.steps[1], { title: 'Sauerteig prüfen' }))
  assert.deepEqual(flow(draft), [
    'Sauerteig ansetzen <', 'Sauerteig reifen lassen < Sauerteig ansetzen', 'Sauerteig prüfen < Sauerteig reifen lassen',
    'Brühstück ansetzen <', 'Teig vermengen < Sauerteig prüfen, Brühstück ansetzen', 'Backen < Teig vermengen',
  ])
})

test('a new step that takes nothing starts something of its own, and the last step takes what is left', () => {
  let draft = draftOf(BREAD)
  ;({ draft } = insertAfter(draft, draft.steps.at(-1), { title: 'Aufstrich rühren', ingredients: [ingredientOf({ name: 'Quark' })], from: [] }))
  assert.deepEqual(draft.steps.at(-1).from, [])
  assert.deepEqual(validate(draft), [])
  ;({ draft } = insertAfter(draft, draft.steps.at(-1), { title: 'Servieren' }))
  assert.equal(flow(draft).at(-1), 'Servieren < Backen, Aufstrich rühren')
  assert.equal(draft.steps.at(-1).from, null)
  assert.deepEqual(validate(draft), [])
})

test('what a step may take from: what it takes, what nobody has taken, and any other on asking', () => {
  let draft = draftOf(BREAD)
  const [ansetzen, reifen, bruehstueck, vermengen] = draft.steps
  assert.deepEqual(titles(sources(draft, vermengen).likely), ['Sauerteig reifen lassen', 'Brühstück ansetzen'])
  assert.deepEqual(sources(draft, vermengen).earlier, [ansetzen, reifen, bruehstueck])
  assert.deepEqual(titles(sources(draft, null, bruehstueck).likely), ['Brühstück ansetzen'])
  assert.deepEqual(sources(draft, null), { earlier: [], likely: [] })

  // One result in two steps.
  draft = setStep(draft, bruehstueck, { ...fieldsOf(bruehstueck), from: [ansetzen] })
  assert.equal(flow(draft)[2], 'Brühstück ansetzen < Sauerteig ansetzen')
  assert.equal(typeof storedForm(draft), 'string')
})

test('a step deleted takes its own ingredients, and what went into it goes into what took it', () => {
  let draft = draftOf(BREAD)
  draft = deleteStep(draft, draft.steps[3])
  assert.equal(flow(draft).at(-1), 'Backen < Sauerteig reifen lassen, Brühstück ansetzen')
  assert.ok(!formatCard(draft).includes('Salz: 7 g'))

  draft = draftOf(BREAD)
  draft = deleteStep(draft, draft.steps[2])
  assert.equal(draft.steps[2].from, null, 'only one strand left: it carries on')
})

test('two steps merge where the second carries on from the first', () => {
  let draft = draftOf(BREAD)
  const [ansetzen, reifen, bruehstueck, vermengen] = draft.steps
  assert.equal(mergeable(draft, ansetzen), null)
  assert.equal(mergeable(draft, reifen), ansetzen)
  assert.equal(mergeable(draft, bruehstueck), null)

  const words = joined(ansetzen, reifen)
  assert.deepEqual(words, { title: 'Sauerteig reifen lassen', time: '12 h', text: 'Alles verrühren.' })
  draft = merge(draft, reifen, words)
  assert.deepEqual(reifen.ingredients.map((one) => one.name), ['Roggenmehl', 'Wasser'])
  assert.deepEqual(flow(draft).slice(0, 3), ['Sauerteig reifen lassen <', 'Brühstück ansetzen <', 'Teig vermengen < Sauerteig reifen lassen, Brühstück ansetzen'])

  // The strand beside it still meets the merged step, and the same salt is one line.
  draft = merge(draft, vermengen, joined(bruehstueck, vermengen))
  assert.equal(flow(draft)[1], 'Teig vermengen < Sauerteig reifen lassen')
  assert.deepEqual(vermengen.ingredients.map(rowOf), [{ amount: '300 g', name: 'Roggenschrot' }, { amount: '12 g', name: 'Salz' }])
  assert.deepEqual(validate(draft), [])
})

test('two times merged both stand, to be read over', () => {
  assert.equal(joined({ title: 'A', time: '5 min', text: '' }, { title: 'B', time: '1 h', text: 'x' }).time, '5 min + 1 h')
})

test('a step split: what is ticked moves into a new step right after it, which carries on from it', () => {
  let draft = draftOf(BREAD)
  const [ansetzen] = draft.steps
  const [mehl, wasser] = ansetzen.ingredients
  ;({ draft } = split(draft, ansetzen, {
    keep: { title: 'Mehl sieben', text: '' },
    next: { title: 'Wasser unterrühren', text: 'Glatt rühren.' },
    moving: [wasser],
  }))
  assert.deepEqual(titles(draft.steps).slice(0, 3), ['Mehl sieben', 'Wasser unterrühren', 'Sauerteig reifen lassen'])
  assert.deepEqual(draft.steps[0].ingredients, [mehl])
  assert.deepEqual(draft.steps[1].ingredients, [wasser])
  assert.deepEqual(draft.steps.slice(0, 3).map((step) => step.from), [null, null, null])
})

test('an ingredient moves from one step to another', () => {
  const draft = draftOf(BREAD)
  const [ansetzen, , , vermengen] = draft.steps
  const [salz] = vermengen.ingredients
  moveIngredient(draft, salz, ansetzen)
  assert.ok(ansetzen.ingredients.includes(salz))
  assert.deepEqual(vermengen.ingredients, [])
})

test('an ingredient is written in two fields, its state in brackets, and read back the same', () => {
  const wasser = ingredientOf({ amount: '40-60 g', name: 'Wasser (35 °C)' })
  assert.deepEqual(wasser, { name: 'Wasser', state: '35 °C', amount: { kind: 'range', from: 40, to: 60, unit: 'g' } })
  assert.deepEqual(rowOf(wasser), { amount: '40-60 g', name: 'Wasser (35 °C)' })
  assert.deepEqual(ingredientOf({ name: 'Pfeffer' }), { name: 'Pfeffer', state: null, amount: null })
})

test('a card needs a title, a step a heading, an ingredient a name, and the first step something going in', () => {
  const { draft } = insertAfter({ ...blankDraft(), title: ' ' }, null, { title: '', ingredients: [ingredientOf({ amount: '1' })] })
  assert.deepEqual(kinds(validate(draft)), ['title', 'heading', 'name'])
  const { draft: bare } = insertAfter({ ...blankDraft(), title: 'A' }, null, { title: 'Backen' })
  assert.deepEqual(kinds(validate(bare)), ['starved'])
})

test('what the file could not hold is said before it is lost', () => {
  const { draft } = insertAfter({ ...blankDraft(), title: 'A (b) c' }, null, { title: 'Rühren', ingredients: [ingredientOf({ name: 'Salz: grob' })] })
  assert.deepEqual(kinds(validate(draft)), ['unstorable', 'unstorable'])
  assert.equal(storedForm(draft), null)
})
