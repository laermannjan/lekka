import { scaleAmount, showAmount } from './amount.js'
import { capital, marks, onlyWarmth, says, secondsOf, spokenOf } from './words.js'

/**
 * A card read as a cook reads it: its steps in the order they are done, each with its
 * number and, where it takes a time that can be counted down, its `timer`. The time is the
 * step's own; one inside a heading comes from a card that had nowhere else to put it.
 */
export function stepsOf(card) {
  return card.steps.map((step, index) => ({ ...step, n: index + 1, timer: secondsOf(step.time) ?? secondsOf(step.title) }))
}

/**
 * What a step takes, as it is shown. Two ingredients or more are a list, above the text.
 * One alone is no list: it is said in the text, with how much of it, where the text
 * speaks of it - and in front of it where it does not, so an amount is never lost.
 *
 * `paragraphs` are the text's, each a list of parts: words (`text`), a `number`, a `time`,
 * a `heat`, or the one ingredient's `amount`, which follows the factor.
 */
export function readStep({ ingredients, text }) {
  const paragraphs = text ? text.split('\n') : []
  if (ingredients.length !== 1) return { list: ingredients, paragraphs: paragraphs.map(marks) }

  const [one] = ingredients
  const at = paragraphs.findIndex((paragraph) => spokenOf(paragraph, one))
  if (at === -1) {
    const [first, ...rest] = paragraphs
    return { list: [], paragraphs: [[...alone(one), ...(first ? [{ kind: 'text', text: ' ' }, ...marks(first)] : [])], ...rest.map(marks)] }
  }
  return { list: [], paragraphs: paragraphs.map((paragraph, index) => (index === at ? within(paragraph, one) : marks(paragraph))) }
}

/** The one ingredient, said before a text that does not speak of it. */
function alone({ name, state, amount }) {
  const words = [amount ? name : capital(name), state].filter(Boolean).join(', ')
  const much = amount ? [{ kind: 'amount', amount }, { kind: 'text', text: '\u00a0' }] : []
  return [...much, ...marks(`${words}.`)]
}

/**
 * The one ingredient where the text speaks of it. Its amount goes right before it where
 * that reads - `Mit 300 g kochendem Wasser` - and in brackets after it where it does not:
 * `Die Butter (30 g)`. A state the text does not say is put behind it.
 */
function within(text, one) {
  const { from, to, leads, small } = spokenOf(text, one)
  const { amount } = one
  const state = one.state && !says(text, one.state) ? one.state : null
  const [before, said, after] = [text.slice(0, from), text.slice(from, to), text.slice(to)]
  const words = amount?.kind === 'words'
  // `Salz nach Geschmack zugeben` says how much on its own.
  const much = amount && !(words && text.toLowerCase().includes(amount.text.toLowerCase())) ? { kind: 'amount', amount } : null

  if (much && leads && !words) {
    const lower = small ? said.charAt(0).toLocaleLowerCase() + said.slice(1) : said
    return [...marks(before), much, { kind: 'text', text: '\u00a0' }, ...marks(`${lower}${state ? ` (${state})` : ''}${after}`)]
  }
  if (!much && !state) return marks(text)
  const inside = [much ? [much] : [], state ? marks(state) : []].filter((parts) => parts.length)
  return [
    ...marks(`${before}${said} (`),
    ...inside.flatMap((parts, index) => (index ? [{ kind: 'text', text: ', ' }, ...parts] : parts)),
    ...marks(`)${after}`),
  ]
}

/** An amount at a factor, as it is shown. */
export function much(amount, factor) {
  return showAmount(scaleAmount(amount, factor))
}

/** `10 Portionen` is ten of something, which is what a stepper counts. Words are nothing. */
export function servings(yields) {
  const match = /^(\d+(?:[.,]\d+)?)\s*(.*)$/.exec(yields ?? '')
  if (!match) return null
  return { count: Number(match[1].replace(',', '.')), unit: match[2] }
}

/**
 * What a recipe says about itself in its notes. Where it came from and what else it is
 * called are notes with a name in front, written by whoever converted it; the rest are
 * the recipe's own.
 */
export function aboutOf(card) {
  const about = { source: null, aliases: [], notes: [] }
  for (const note of card.notes) {
    const named = /^(source|aliases):\s*(.*)$/.exec(note)
    if (named?.[1] === 'source') about.source = named[2]
    else if (named?.[1] === 'aliases')
      about.aliases.push(...named[2].split(',').map((alias) => alias.trim()).filter(Boolean))
    else about.notes.push(note)
  }
  return about
}

/** `tasty.co` for `https://tasty.co/recipe/…`, or the text itself when it is no address. */
export function sourceName(source) {
  try {
    return new URL(source).hostname.replace(/^www\./, '')
  } catch {
    return source
  }
}

/**
 * Every ingredient once, in the order it is first needed: the uses of one thing added up,
 * one thing being what has one name, however warm it goes in. `key` is that thing's own. A state that says more than
 * that, `Type 550` in a card that put it there, may be another thing to buy, and keeps a
 * line of its own. Amounts in one unit make one total, a range where any of them is one;
 * in different units, or in words, they stand side by side. `state` is shown where every
 * use shares it.
 */
export function gather(card) {
  const lines = []
  for (const step of card.steps)
    for (const node of step.ingredients) {
      const key = `${node.name}\u0000${onlyWarmth(node.state) ? '' : node.state}`
      let found = lines.find((one) => one.key.toLowerCase() === key.toLowerCase())
      if (!found) lines.push((found = { key, name: node.name, state: node.state ?? null, amounts: [] }))
      if (found.state !== (node.state ?? null)) found.state = null
      if (node.amount) add(found.amounts, node.amount)
    }
  return lines
}

function add(amounts, amount) {
  if (amount.kind === 'words') {
    if (!amounts.some((one) => one.kind === 'words' && one.text === amount.text)) amounts.push(amount)
    return
  }
  const at = amounts.findIndex((one) => one.kind !== 'words' && one.unit === amount.unit)
  if (at === -1) return void amounts.push(amount)
  const low = (one) => (one.kind === 'range' ? one.from : one.value)
  const high = (one) => (one.kind === 'range' ? one.to : one.value)
  const [from, to] = [low(amounts[at]) + low(amount), high(amounts[at]) + high(amount)]
  amounts[at] = from === to ? { kind: 'number', value: from, unit: amount.unit } : { kind: 'range', from, to, unit: amount.unit }
}
