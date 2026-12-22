import { ParseError, parseHeadLine, parseIngredient, splitAside } from './line.js'
import { sentences, splitState, tidyHeading, unbraced } from './words.js'

/**
 * The notation cards were written in before their steps had headings: a tree, the last
 * step outermost, what flows into a line indented under it. It is only ever read. A card
 * opened from it is the card any other is, and is written back in the notation of today.
 */
const INDENT = 2

export function parseNested(lines) {
  const card = { title: null, yields: null, notes: [], preparations: [], steps: [] }
  const stack = []
  let root = null

  for (const { number, indent, body } of lines) {
    const marker = body[0]
    if (indent === 0 && marker !== '-') {
      parseHeadLine(card, marker, body.slice(1).trim(), number)
      continue
    }
    if (marker === '>') {
      // The step above, said as a sentence: one line, right under its step.
      const level = indent / INDENT
      const owner = stack.length === level ? stack[level - 1] : null
      if (!owner || owner.marker !== '-' || owner.children.length > 0 || owner.sentence !== undefined)
        throw new ParseError('A sentence stands right under its step', number)
      owner.sentence = body.slice(1).trim()
      if (owner.sentence === '') throw new ParseError('A sentence needs words', number)
      continue
    }
    if (marker !== '-' && marker !== '*')
      throw new ParseError('Only steps, ingredients and preparations are indented', number)

    if (indent % INDENT !== 0) throw new ParseError('Indent by two spaces per level', number)
    const level = indent / INDENT
    if (level > stack.length) throw new ParseError('Indentation skips a level', number)

    const node = { marker, text: body.slice(1).trim(), line: number, children: [] }
    if (level === 0) {
      if (root) throw new ParseError('A card has one outermost line', number)
      root = node
    } else {
      stack[level - 1].children.push(node)
    }
    stack[level] = node
    stack.length = level + 1
  }

  if (!card.title) throw new ParseError('A card needs a title', 1)
  if (root) card.steps = flatten(toNode(root))
  return card
}

function toNode(raw) {
  if (raw.marker === '*') {
    if (raw.children.length > 0) throw new ParseError('A preparation has no inputs', raw.line)
    if (raw.text === '') throw new ParseError('A preparation needs a text', raw.line)
    return { kind: 'preparation', text: raw.text }
  }
  if (raw.children.length > 0) {
    const { text: verb, aside } = splitAside(raw.text)
    if (verb === '') throw new ParseError('A step needs a verb', raw.line)
    const children = raw.children.map(toNode)
    if (children.every((child) => child.kind === 'preparation'))
      throw new ParseError('A step needs an ingredient', raw.line)
    return { kind: 'step', verb, aside, sentence: raw.sentence, children }
  }
  if (raw.sentence) throw new ParseError('A step needs an ingredient', raw.line)
  return { kind: 'ingredient', ...parseIngredient(raw.text, raw.line) }
}

/**
 * A tree of steps as the list it is read as: a step after everything that flows into it.
 * Its verb and time become the heading, its sentence the text; the aside is said in the
 * text too, unless the sentence says it already. Something to be done just before a step,
 * indented under it, opens that step's text, since it is no step and nothing else holds it.
 */
export function flatten(root) {
  const steps = []
  const visit = (node) => {
    const of = (kind) => node.children.filter((child) => child.kind === kind)
    const from = of('step').map(visit)
    const { title, time } = tidyHeading(node.verb, null)
    const said = unbraced(node.sentence)
    const aside = node.aside && !said.toLowerCase().includes(node.aside.toLowerCase()) ? node.aside : ''
    const step = {
      title,
      time,
      ingredients: of('ingredient').map(({ name, state, amount }) => ({ ...splitState(name, state), amount })),
      text: sentences([...of('preparation').map((one) => one.text), said, aside]),
      from: from.length === 1 && from[0] === steps.at(-1) ? null : from,
    }
    if (steps.length === 0) step.from = null
    steps.push(step)
    return step
  }
  visit(root)
  return steps
}
