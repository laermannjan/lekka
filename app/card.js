import { formatAmount } from './amount.js'
import { contentLines, ParseError, parseHeadLine, parseIngredient, splitAside } from './line.js'
import { parseNested } from './nested.js'

export { ParseError, splitAside }

/**
 * A card: `{ title, yields, notes, preparations, steps }`, its steps in the order they are
 * done. A step is `{ title, time, ingredients, text, from }`:
 *
 *   title        what it is called, naming what comes out of it
 *   time         how long all of it takes, as it is written, or null
 *   ingredients  what is added in it: `{ name, state, amount }`
 *   text         what to do, a line a paragraph; empty when the title says it all
 *   from         the earlier steps whose results it takes, the steps themselves - or null,
 *                which is the usual case: it carries on from the one before it
 */

/** .lekka text to a card. Throws ParseError on the first bad line. */
export function parseCard(text) {
  const lines = [...contentLines(text)]
  // A card written before steps had headings nests them instead, and is still read.
  if (lines.some(({ body }) => /^-(\s|$)/.test(body)) && !lines.some(({ body }) => body.startsWith('##')))
    return parseNested(lines)

  const card = { title: null, yields: null, notes: [], preparations: [], steps: [] }
  let step = null
  let at = 1
  for (const { number, body } of lines) {
    if (/^##(?!#)/.test(body)) {
      if (step) finish(card, step, at)
      step = open(body.slice(2), number)
      card.steps.push(step)
      at = number
      continue
    }
    const [, marker, rest] = /^([#>*<-])(?:\s+(.*))?$/.exec(body) ?? [null, null, body]
    if (step) inStep(card, step, marker, rest?.trim() ?? '', body, number)
    else parseHeadLine(card, marker, rest?.trim() ?? '', number)
  }
  if (!card.title) throw new ParseError('A card needs a title', 1)
  if (step) finish(card, step, at)
  return card
}

function open(heading, number) {
  const { text, aside } = splitAside(heading)
  if (text === '') throw new ParseError('A step needs a heading', number)
  return { title: text, time: aside, ingredients: [], text: '', from: null }
}

function inStep(card, step, marker, rest, body, number) {
  if (marker === '-') return void step.ingredients.push(parseIngredient(rest, number))
  if (marker === '<') return void (step.from = resolve(card, step, rest, number))
  if (marker) throw new ParseError('In a step, a line is an ingredient, what it takes, or its text', number)
  step.text = step.text ? `${step.text}\n${body}` : body
}

/** The steps a `<` line names, by heading or by number; none named, it starts anew. */
function resolve(card, step, names, number) {
  const earlier = card.steps.filter((one) => one !== step)
  const found = names.split(',').map((name) => name.trim()).filter(Boolean).map((name) => {
    const one = /^\d+$/.test(name) ? earlier[Number(name) - 1] : earlier.findLast((each) => each.title === name)
    if (!one) throw new ParseError(`No earlier step is called ${name}`, number)
    return one
  })
  return [...new Set(found)]
}

/** A step with all its lines read: what it takes, said as short as it goes, and something at all. */
function finish(card, step, number) {
  step.from = usual(card.steps, step)
  const starts = step.from?.length === 0 || step === card.steps[0]
  if (starts && step.ingredients.length === 0) throw new ParseError(`A step needs an ingredient: ${step.title}`, number)
}

/** What a step takes, as it is kept: null where it only carries on from the one before. */
export function usual(steps, step) {
  const at = steps.indexOf(step)
  if (at === 0) return null
  return step.from?.length === 1 && step.from[0] === steps[at - 1] ? null : step.from
}

/**
 * What every step takes from before, worked out: what it names, or else the one before it.
 * Everything ends in one dish, so the last step takes whatever no other one did.
 */
export function flowOf(steps) {
  const flow = new Map()
  const taken = new Set()
  for (const [at, step] of steps.entries()) {
    const takes = at === 0 ? [] : (step.from ?? [steps[at - 1]])
    flow.set(step, takes)
    for (const one of takes) taken.add(one)
  }
  const last = steps.at(-1)
  if (last) {
    const loose = steps.filter((step) => step !== last && !taken.has(step))
    const all = new Set([...flow.get(last), ...loose])
    flow.set(last, steps.filter((step) => all.has(step)))
  }
  return flow
}

/** A card to canonical .lekka text. Inverse of parseCard. */
export function formatCard(card) {
  const lines = [withAside(`# ${card.title}`, card.yields)]
  for (const note of card.notes) lines.push(`> ${note}`)
  for (const preparation of card.preparations) lines.push(`* ${preparation}`)
  for (const step of card.steps) {
    lines.push('', withAside(`## ${step.title}`, step.time))
    const from = usual(card.steps, step)
    if (from) lines.push(['<', from.map((one) => called(card.steps, one)).join(', ')].join(' ').trim())
    for (const { name, state, amount } of step.ingredients) {
      const much = formatAmount(amount)
      lines.push(withAside(`- ${name}`, state) + (much ? `: ${much}` : ''))
    }
    if (step.text) lines.push(step.text)
  }
  return lines.join('\n') + '\n'
}

/** A step by its heading, or by its number where the heading would not find it again. */
function called(steps, step) {
  const clear = !step.title.includes(',') && !/^\d+$/.test(step.title)
  return clear && steps.filter((one) => one.title === step.title).length === 1 ? step.title : String(steps.indexOf(step) + 1)
}

function withAside(text, aside) {
  return aside === null || aside === undefined ? text : `${text} (${aside})`
}
