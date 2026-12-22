import { formatCard, ParseError, usual } from './card.js'
import { parseAmount } from './amount.js'
import { flatten } from './nested.js'
import { capital, fold, line, onlyWarmth, speaksOf, splitState, tidyHeading, tidyText } from './words.js'

/**
 * A recipe as JSON (`recipe.schema.json`) to .lekka text. The JSON is the card: its steps
 * in the order they are done, each `{ step, time, ingredients, text, from }`.
 *
 * It is written by a model, and nobody is there to be told what it got wrong, so whatever
 * can still be understood is: a time at the end of its heading, an amount split from its
 * unit or written into the text, a step nothing goes into, which is a preparation when
 * nothing came before it. What is refused is what leaves nothing to cook: no title, no
 * step, no ingredient. The text it becomes is parsed like any other.
 */
export function formatJson(json) {
  if (!isObject(json)) throw new ParseError('A recipe is an object', 1)
  const title = unbracketed(json.title)
  if (!title) throw new ParseError('A card needs a title', 1)
  const source = line(json.source)
  const aliases = list(json.aliases).map(line).filter(Boolean)
  const { steps, before } = isObject(json.root) ? { steps: nested(json.root), before: [] } : flat(list(json.steps))
  return formatCard({
    title,
    yields: unbracketed(json.yields) || null,
    notes: [
      ...list(json.notes).map(line).filter(Boolean),
      ...(source ? [`source: ${source}`] : []),
      ...(aliases.length > 0 ? [`aliases: ${aliases.join(', ')}`] : []),
    ],
    preparations: [...list(json.preparations).map(preparation), ...before].filter(Boolean),
    steps,
  })
}

/* ---- the list of steps ---- */

function flat(entries) {
  const steps = []
  const before = []
  // The steps by the place they had in the list, which is the number a model may call them by.
  const numbered = []
  const asked = new Map()
  for (const [index, entry] of entries.entries()) {
    const json = typeof entry === 'string' ? { text: entry } : entry
    if (!isObject(json)) throw new ParseError('A step is an object', 1)
    const ingredients = list(json.ingredients).map(ingredient).filter(Boolean)
    const text = sentencesOf(json.text, ingredients)
    const { title, time } = tidyHeading(json.step ?? json.title ?? opening(text), json.time)
    const called = title || ingredients.map((one) => one.name).join(', ')
    if (!called) continue
    // Nothing has come in yet, and nothing does now: it comes before the first step.
    if (steps.length === 0 && ingredients.length === 0) {
      const words = text.replace(/\n/g, ' ').replace(/\.$/, '')
      before.push([words && speaksOf(words, title) ? words : [title, words].filter(Boolean).join(': '), time].filter(Boolean).join(', '))
      continue
    }
    const step = { title: called, time, ingredients, text, from: null }
    steps.push(step)
    numbered[index + 1] = step
    if (json.from !== undefined && json.from !== null) asked.set(step, list(json.from).map(line).filter(Boolean))
  }
  if (steps.length === 0) throw new ParseError('A recipe needs a step that an ingredient goes into', 1)
  for (const [step, names] of asked) step.from = taken(steps.slice(0, steps.indexOf(step)), step, names, numbered)
  join(steps)
  for (const step of steps) step.from = usual(steps, step)
  return { steps, before }
}

/**
 * The steps a model says a step takes from: by heading, near enough, or by number. None
 * at all starts a strand, which needs something to start with; names that lead nowhere
 * are as good as none said, and it carries on from the one before.
 */
function taken(earlier, step, names, numbered) {
  if (names.length === 0) return step.ingredients.length > 0 ? [] : null
  const found = names.map((name) => {
    const wanted = fold(tidyHeading(name, null).title)
    const by = (match) => earlier.findLast((one) => match(fold(one.title)))
    return by((title) => title === wanted) ?? earlier.find((one) => one === numbered[name]) ?? by((title) => wanted.length > 3 && (title.includes(wanted) || wanted.includes(title)))
  })
  const known = [...new Set(found.filter(Boolean))]
  return known.length > 0 ? known : null
}

/**
 * A strand that was started and never taken up again goes into the first later step that
 * speaks of what it made. Where none does it is left, and the last step takes it.
 */
function join(steps) {
  const takes = (at) => (at === 0 ? [] : (steps[at].from ?? [steps[at - 1]]))
  for (const [at, loose] of steps.slice(0, -1).entries()) {
    if (steps.some((_, one) => takes(one).includes(loose))) continue
    const next = steps.findIndex((step, one) => one > at && step.from?.length !== 0 && speaksOf(`${step.title} ${step.text}`, loose.title))
    if (next !== -1) steps[next].from = [...takes(next), loose]
  }
}

/** What a step says, with a stop at its end and none of its own amounts in it. */
function sentencesOf(value, ingredients) {
  const lines = Array.isArray(value) ? value.map(line) : String(value ?? '').split('\n')
  return tidyText(lines.join('\n'), ingredients)
    .split('\n')
    .map((one) => (/[\p{L}\d)%]$/u.test(one) ? `${one}.` : one))
    .join('\n')
}

/** A heading for a step that came without: how its text begins. */
function opening(text) {
  return text.split(/[.,:;!\n]/)[0].split(' ').slice(0, 4).join(' ')
}

/* ---- what goes in ---- */

/** `250 g Mehl` as it is said in one breath, for a model that did not take it apart. */
const SAID = /^((?:\d*\s*[¼½¾⅓⅔]|(?:\d+\s+)?\d+\/\d+|\d+(?:[.,]\d+)?)(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?(?:\s*(?:kg|g|mg|ml|cl|dl|l|el|tl|tbsp|tsp|cups?|tassen?|prisen?|stück|zehen?|bund|dosen?|päckchen|würfel|scheiben?|zweige?|cloves?|pinch(?:es)?|oz|lbs?)\.?(?=\s))?)\s+(\S.*)$/iu

function ingredient(entry) {
  const json = typeof entry === 'string' ? apart(entry) : entry
  if (!isObject(json)) return null
  // What stands behind a name in brackets is its state when it is one; anything else says
  // which it is, and belongs to the name.
  const whole = line(json.name ?? json.ingredient).replace(/:/g, ' ')
  const inside = /\(([^()]*)\)/.exec(whole)?.[1] ?? null
  const warm = inside && onlyWarmth(inside)
  const bare = unbracketed(warm ? whole.replace(`(${inside})`, ' ') : whole)
  if (!bare) return null
  const { name, state } = splitState(bare, unbracketed(json.state ?? json.aside).replace(/:/g, ' ') || (warm ? inside : null))
  // Asked for `"250 g"`, a model will sometimes split it anyway.
  const amount = [json.amount, json.unit].map(line).filter(Boolean).join(' ')
  return { name, state, amount: parseAmount(decimal(amount)) }
}

function apart(text) {
  const found = SAID.exec(line(text))
  return found ? { amount: found[1], name: found[2] } : { name: text }
}

const PARTS = { '¼': 0.25, '½': 0.5, '¾': 0.75, '⅓': 0.33, '⅔': 0.67 }

/** `1 ½ l` and `1/2 l` as `1.5 l` and `0.5 l`, which can be scaled. */
function decimal(amount) {
  return amount
    .replace(/^(\d+)?\s*([¼½¾⅓⅔])/, (_, whole, part) => String(Number(whole ?? 0) + PARTS[part]))
    .replace(/^(?:(\d+)\s+)?(\d+)\/(\d+)/, (_, whole, top, bottom) => String(Math.round((Number(whole ?? 0) + top / bottom) * 100) / 100))
    .replace(/^(\d+(?:[.,]\d+)?)\s*(?:–|bis|to)\s*(?=\d)/, '$1-')
    .replace(/^(\d+(?:[.,]\d+)?(?:-\d+(?:[.,]\d+)?)?)(?=\p{L})/u, '$1 ')
}

function preparation(entry) {
  const text = isObject(entry) ? [line(entry.preparation ?? entry.step ?? entry.text), line(entry.aside)].filter(Boolean).join(', ') : line(entry)
  return capital(text)
}

/* ---- the tree recipes were once written as ---- */

function nested(root) {
  const last = node(root)
  if (last.kind !== 'step') throw new ParseError('A recipe needs a step that an ingredient goes into', 1)
  return flatten(last)
}

/** A step holding its inputs, as `children`; a childless one, or bare words, is something to prepare. */
function node(json) {
  if (typeof json === 'string') return { kind: 'preparation', text: line(json) }
  if (!isObject(json)) throw new ParseError('A step, an ingredient or a preparation is an object', 1)
  if ('ingredient' in json) {
    const made = ingredient(json)
    if (!made) throw new ParseError('An ingredient needs a name', 1)
    return { kind: 'ingredient', ...made }
  }
  if ('preparation' in json) return { kind: 'preparation', text: preparation(json) }
  const verb = unbracketed(json.step)
  if (!verb) throw new ParseError('A step needs a verb', 1)
  const children = list(json.children).map(node)
  if (children.every((child) => child.kind === 'preparation'))
    return { kind: 'preparation', text: [...children.map((child) => child.text), verb].join('. ') }
  return { kind: 'step', verb, aside: line(json.aside) || null, sentence: line(json.sentence), children }
}

/** Words that stand where the text reads brackets as something of their own. */
function unbracketed(value) {
  return line(value).replace(/\s*[()]\s*/g, ' ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim()
}

function list(value) {
  return Array.isArray(value) ? value : value === null || value === undefined || value === '' ? [] : [value]
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
