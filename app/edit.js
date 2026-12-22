import { flowOf, formatCard, parseCard, splitAside, usual } from './card.js'
import { parseAmount, formatAmount } from './amount.js'
import { t } from './i18n.js'
import { line, splitState, tidyHeading, tidyText } from './words.js'

/**
 * A card being written: the card itself, its steps in the order they are done. A step
 * carries on from the one before it unless it says otherwise, so one put in, taken out,
 * split or merged leaves the rest where it was, and there is nothing to join by hand.
 *
 * Everything here is a function over that draft. Steps and ingredients are compared by
 * identity, never by an id, because the editor holds one draft and never re-parses it
 * under itself.
 */

/** The card as it was read, opened for editing: a copy, so leaving it changes nothing. */
export function toDraft(card) {
  return structuredClone(card)
}

/** A card with nothing in it yet. */
export function blankDraft() {
  return { title: '', yields: null, notes: [], preparations: [], steps: [] }
}

/** What a step takes from before, worked out: said, or else the one before it. */
export function takenBy(draft, step) {
  return flowOf(draft.steps).get(step) ?? []
}

/**
 * The earlier steps a step may take from, and which of them it most likely means: what it
 * takes now, and the results nothing else has taken yet. `after` is where a step that is
 * not in the draft yet would go.
 */
export function sources(draft, step, after = null) {
  const at = step ? draft.steps.indexOf(step) : after ? draft.steps.indexOf(after) + 1 : 0
  const earlier = draft.steps.slice(0, at)
  const own = step ? takenBy(draft, step) : after ? [after] : []
  const others = draft.steps.filter((one) => one !== step)
  const taken = new Set(others.flatMap((one) => (one === draft.steps.at(-1) ? said(draft, one) : takenBy(draft, one))))
  return { earlier, likely: earlier.filter((one) => own.includes(one) || !taken.has(one)) }
}

/** What a step takes by itself, without what only ends up in it for being the last. */
function said({ steps }, step) {
  const at = steps.indexOf(step)
  return at === 0 ? [] : (step.from ?? [steps[at - 1]])
}

/** The draft after a change to its steps, during which every step says what it takes. */
function rewired(draft, change) {
  const from = new Map(draft.steps.map((step) => [step, said(draft, step)]))
  const steps = change([...draft.steps], from)
  for (const step of steps) step.from = from.get(step).filter((one) => steps.indexOf(one) < steps.indexOf(step) && steps.includes(one))
  // Only what differs from carrying on is kept, once every step stands where it will.
  const kept = steps.map((step) => usual(steps, step))
  steps.forEach((step, at) => (step.from = kept[at]?.length === 0 && step.ingredients.length === 0 ? null : kept[at]))
  return { ...draft, steps }
}

/** Every step that took `old` takes `next` instead. */
function handOn(from, old, next) {
  for (const [step, takes] of from)
    if (takes.includes(old)) from.set(step, [...new Set(takes.flatMap((one) => (one === old ? next : [one])))])
}

/**
 * A new step, said in `fields`, right after `after`: it takes what `after` made, and
 * whatever took that takes the new step instead. With `from` it takes what that says;
 * taking nothing, it starts a strand of its own beside the rest.
 */
export function insertAfter(draft, after, fields) {
  const node = { title: '', time: null, ingredients: [], text: '', from: null }
  write(node, fields)
  const next = rewired(draft, (steps, from) => {
    const takes = fields.from ?? (after ? [after] : [])
    if (after && takes.includes(after)) handOn(from, after, [node])
    from.set(node, takes)
    steps.splice(after ? steps.indexOf(after) + 1 : 0, 0, node)
    return steps
  })
  return { draft: next, node }
}

/** A step written again from its fields; `from`, where given, is what it takes from now on. */
export function setStep(draft, node, fields) {
  write(node, fields)
  return rewired(draft, (steps, from) => {
    if (fields.from) from.set(node, fields.from)
    return steps
  })
}

function write(node, { title = '', time = '', text = '', ingredients = [] }) {
  Object.assign(node, tidyHeading(title, time))
  node.ingredients = ingredients
  node.text = tidyText(text, ingredients)
}

/** Takes a step out, its ingredients with it; what went into it goes into what took it. */
export function deleteStep(draft, node) {
  return rewired(draft, (steps, from) => {
    handOn(from, node, from.get(node))
    from.delete(node)
    return steps.filter((step) => step !== node)
  })
}

/** The step a step can be joined with: the one right before it, when it carries on from that. */
export function mergeable(draft, node) {
  const before = draft.steps[draft.steps.indexOf(node) - 1]
  return before && said(draft, node).includes(before) ? before : null
}

/**
 * Two steps as one, said in `fields`: it takes what either took, and stands for both. The
 * same ingredient in both, in one unit, is one line of their sum.
 */
export function merge(draft, node, fields) {
  const before = mergeable(draft, node)
  if (!before) return draft
  const ingredients = []
  for (const one of [...before.ingredients, ...node.ingredients]) {
    const same = ingredients.find((other) => other.name === one.name && other.state === one.state && summable(other.amount, one.amount))
    if (same) same.amount = { ...same.amount, value: same.amount.value + one.amount.value }
    else ingredients.push({ ...one })
  }
  write(node, { ...fields, ingredients })
  return rewired(draft, (steps, from) => {
    from.set(node, [...new Set(from.get(node).flatMap((one) => (one === before ? from.get(before) : [one])))])
    handOn(from, before, [node])
    from.delete(before)
    return steps.filter((step) => step !== before)
  })
}

function summable(one, other) {
  return one?.kind === 'number' && other?.kind === 'number' && one.unit === other.unit
}

/** What two steps would say as one, to be read over before they are joined. */
export function joined(before, node) {
  return {
    title: node.title,
    time: [before.time, node.time].filter(Boolean).join(' + '),
    text: [before.text, node.text].filter(Boolean).join(' '),
  }
}

/** A step in two: what is moving goes into a new step right after it, which carries on from it. */
export function split(draft, node, { keep, next, moving }) {
  const staying = node.ingredients.filter((one) => !moving.includes(one))
  const once = setStep(draft, node, { ...keep, ingredients: staying })
  return insertAfter(once, node, { ...next, ingredients: moving })
}

/** An ingredient taken from its step into another. */
export function moveIngredient(draft, ingredient, to) {
  for (const step of draft.steps) step.ingredients = step.ingredients.filter((one) => one !== ingredient)
  to.ingredients = [...to.ingredients, ingredient]
  return { ...draft }
}

/** An ingredient from the two fields it is written in: how much, and what - its state in brackets. */
export function ingredientOf({ amount = '', name = '' }) {
  const { text, aside } = splitAside(name.trim())
  return { ...splitState(line(text), line(aside) || null), amount: parseAmount(amount) }
}

/** And back: the two fields an ingredient is written in. */
export function rowOf({ name, state, amount }) {
  return { amount: formatAmount(amount), name: state ? `${name} (${state})` : name }
}

/**
 * What is wrong with the draft, worst first. Empty means it can be saved.
 *
 * The rules are the parser's, checked before the text exists so that they can be said
 * about a step on the screen instead of about a line number.
 */
export function validate(draft) {
  const faults = []
  if ((draft.title ?? '').trim() === '') faults.push({ kind: 'title', message: t('The recipe needs a name') })
  storable(null, faults, ['title', draft.title], ['yield', draft.yields])
  if (draft.steps.length === 0) faults.push({ kind: 'empty', message: t('The recipe has no steps') })

  for (const [at, node] of draft.steps.entries()) {
    const label = node.title || t('Step {n}', { n: at + 1 })
    if (node.title === '') faults.push({ kind: 'heading', node, message: t('Step {n} needs a heading', { n: at + 1 }) })
    storable(node, faults, ['time', node.time])
    if (said(draft, node).length === 0 && node.ingredients.length === 0)
      faults.push({ kind: 'starved', node, message: t('{label} has nothing going into it', { label }) })
    for (const { name, state } of node.ingredients) {
      if (name === '') faults.push({ kind: 'name', node, message: t('An ingredient needs a name') })
      storable(node, faults, ['name', name], ['state', state])
      // An ingredient's line is split at its first colon, which starts its amount.
      if (`${name}${state ?? ''}`.includes(':'))
        faults.push({ kind: 'unstorable', node, message: t('A colon cannot be part of a {what}. Put it in the amount instead', { what: t('name') }) })
    }
  }
  return faults
}

/** A field that the file could not hold: brackets in it would be read as something of their own. */
function storable(node, faults, ...fields) {
  for (const [what, text] of fields)
    if (/[()\n]/.test(text ?? '')) faults.push({ kind: 'unstorable', node, message: t('Brackets cannot be part of a {what}', { what: t(what) }) })
}

/**
 * The card as text, if the text means the same; null when it would not survive. The last
 * thing asked before a card is stored, because storing it is writing text and reading text
 * back.
 */
export function storedForm(draft) {
  try {
    const text = formatCard(draft)
    return sameCard(parseCard(text), draft) ? text : null
  } catch {
    return null
  }
}

/** Whether two cards say the same thing, a step being the same where it stands in the same place. */
export function sameCard(one, other) {
  const plain = ({ title, yields, notes, preparations, steps }) =>
    JSON.stringify([
      title, yields ?? null, notes, preparations,
      steps.map((step) => [
        step.title, step.time ?? null, step.text, usual(steps, step)?.map((from) => steps.indexOf(from)) ?? null,
        step.ingredients.map(({ name, state, amount }) => [name, state ?? null, formatAmount(amount)]),
      ]),
    ])
  return plain(one) === plain(other)
}
