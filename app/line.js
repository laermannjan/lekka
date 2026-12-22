import { parseAmount } from './amount.js'

/** What both notations of a card are made of: a line, its brackets, an ingredient. */

export class ParseError extends Error {
  constructor(message, line) {
    super(message)
    this.name = 'ParseError'
    this.line = line
  }
}

/** Every line that says something, with its number and how far it is indented. */
export function* contentLines(text) {
  for (const [index, content] of text.split('\n').entries()) {
    if (content.trim() === '') continue
    yield {
      number: index + 1,
      indent: content.length - content.trimStart().length,
      body: content.trim(),
    }
  }
}

/** `Mehl (kalt)` as `Mehl` and `kalt`: what stands in brackets at the end, if anything. */
export function splitAside(text) {
  const match = /^(.*?)\s*\(([^()]*)\)$/.exec(text.trim())
  return match ? { text: match[1], aside: match[2] } : { text: text.trim(), aside: null }
}

/** `Wasser (35 °C): 240 g`: a name, the state it goes in as, and how much. */
export function parseIngredient(text, line) {
  const colon = text.indexOf(':')
  const { text: name, aside } = splitAside(colon === -1 ? text : text.slice(0, colon))
  if (name === '') throw new ParseError('An ingredient needs a name', line)
  return { name, state: aside, amount: colon === -1 ? null : parseAmount(text.slice(colon + 1)) }
}

/** A line before the first step, the same in both notations. */
export function parseHeadLine(card, marker, rest, number) {
  if (marker === '#') {
    if (card.title) throw new ParseError('A card has one title', number)
    const { text, aside } = splitAside(rest)
    card.title = text
    card.yields = aside
  } else if (marker === '>') card.notes.push(rest)
  else if (marker === '*') {
    if (rest === '') throw new ParseError('A preparation needs a text', number)
    card.preparations.push(rest)
  } else throw new ParseError('Before the first step, a line starts with #, > or *', number)
}
