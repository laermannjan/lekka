import { t } from './i18n.js'
import { stepsOf } from './recipe.js'
import { element, icon, menuItem, slide, task, uses } from './ui.js'
import {
  deleteStep, ingredientOf, insertAfter, joined, merge, mergeable, moveIngredient, rowOf,
  setStep, sources, split, storedForm, takenBy, validate,
} from './edit.js'

/**
 * Writing a recipe, new or not: the recipe as it is read, with every part of it in reach.
 *
 * What it is called, how much it makes and what comes before the first step are fields at
 * the top. Each step is drawn as it reads, and a tap on it opens it in a sheet. Beside its
 * heading stand what joins it to the step above and what cuts it in two; `+ Step` under it
 * puts a new one after it. A new recipe is the same page with nothing in it yet.
 *
 * The screen owns its repaint. Everything else in the app rebuilds from the link, which
 * would re-read the recipe from the server and lose the draft, so this is one element that
 * draws itself again and hands back a recipe only when it is saved.
 */
export function renderWriter({ draft, fresh = false, onSave, onClose }) {
  let current = draft
  let dirty = false
  let faults = []
  let undo = null
  const box = element('div', 'writer')

  const change = (next) => {
    current = next
    dirty = true
    if (faults.length) faults = validate(current)
    paint()
  }
  const number = (step) => current.steps.indexOf(step) + 1

  function paint() {
    const steps = stepsOf(current)
    const parts = [
      bar(),
      fields(),
      steps.length ? element('p', 'lead', t('Tap a step to change it.')) : null,
      element('ol', 'method writing', undefined, steps.length ? steps.map((entry, index) => stepItem(current.steps[index], entry)) : [first()]),
      report(),
      undo,
    ]
    // A part there is none of is left out: the page would write "null" for it.
    box.replaceChildren(...parts.filter(Boolean))
  }

  function bar() {
    const cancel = button('plain', t('Cancel'), () => {
      if (dirty && !confirm(t('Leave without saving? The changes are lost.'))) return
      onClose()
    })
    return element('div', 'bar', undefined, [cancel, element('span', 'middle', fresh ? t('New recipe') : t('Edit')), button('save', t('Save'), commit)])
  }

  /* ---- what the recipe is ---- */

  function fields() {
    // Where it came from is a note with a name in front, and so are its other names, which
    // are kept as they were; the rest are notes of its own, one a line.
    const source = current.notes.find((note) => note.startsWith('source:'))?.replace(/^source:\s*/, '') ?? ''
    const aliases = current.notes.filter((note) => note.startsWith('aliases:'))
    const own = current.notes.filter((note) => !note.startsWith('source:') && !note.startsWith('aliases:'))
    const about = { source, own }
    // Typed into without a repaint, so the caret stays where it is.
    const notes = () => {
      current.notes = [...(about.source.trim() ? [`source: ${about.source.trim()}`] : []), ...aliases, ...about.own]
      dirty = true
    }

    const title = input('title', current.title ?? '', t('What is it called?'), (text) => {
      current.title = text
      dirty = true
    })
    if (fresh && !current.title) queueMicrotask(() => title.focus())
    const yields = input('', current.yields ?? '', t('e.g. 4 servings'), (text) => {
      current.yields = text.trim() || null
      dirty = true
    })
    const note = area('note', own.join('\n'), t('e.g. keeps 5 days'), (text) => {
      about.own = text.split('\n').map((line) => line.trim()).filter(Boolean)
      notes()
    })
    const from = input('', source, 'https://', (text) => {
      about.source = text
      notes()
    })

    return element('section', 'fields', undefined, [
      labelled(t('Name'), title),
      element('div', 'pair', undefined, [labelled(t('Yield'), yields), labelled(t('Note'), note)]),
      labelled(
        t('Before'),
        element('div', 'before-list', undefined, [
          ...current.preparations.map(beforeRow),
          add(t('Preparation'), () => {
            current.preparations = [...current.preparations, '']
            dirty = true
            paint()
            ;[...box.querySelectorAll('.before-list input')].at(-1)?.focus()
          }),
        ]),
        t('What has to be known or done before the first step: when to start, the oven, the tin. What happens later is said by the step it happens in.'),
      ),
      labelled(t('Source'), from),
    ])
  }

  function beforeRow(prep, index) {
    const field = input('', prep, t('e.g. start the evening before'), (text) => {
      current.preparations[index] = text.trim()
      dirty = true
    })
    const remove = tool('minus', t('Remove'), () => change({ ...current, preparations: current.preparations.filter((_, at) => at !== index) }))
    return element('div', 'row', undefined, [field, remove])
  }

  /* ---- the steps ---- */

  function stepItem(step, entry) {
    const { n } = entry
    const drawn = task(entry, 1, null, [
      mergeable(current, step) ? tool('join', t('Merge step {n} with step {m}', { n, m: n - 1 }), () => mergeSheet(step, n)) : null,
      tool('cut', t('Split step {n}', { n }), () => splitSheet(step, n)),
    ])
    drawn.onclick = () => stepSheet(step, n)
    const next = add(t('Step'), () => stepSheet(null, n + 1, step), 'add-step')
    next.setAttribute('aria-label', t('Add a step after step {n}', { n }))
    return element('li', '', undefined, [drawn, next])
  }

  function first() {
    return element('li', 'first', undefined, [
      add(t('First step'), () => stepSheet(null, 1), 'add-step'),
      element('p', 'lead', t('What it is called, what goes in, and what to do with it. Each next step carries on where the one before stops.')),
    ])
  }

  /** What a step is called and how long all of it takes, side by side. */
  function headingFields({ title = '', time = '' } = {}) {
    const name = input('heading', title, t('e.g. Mix the dough'))
    const long = input('long', time ?? '', '20-30 min')
    return { name, long, row: element('div', 'pair heading-pair', undefined, [labelled(t('Heading'), name), labelled(t('Time'), long)]) }
  }

  /* ---- a step, opened ---- */

  /**
   * A step's sheet, or a new step's: its heading and time, what goes in, what to do, and
   * what it takes from before. Nothing is written until `Done`; a new step that is never
   * done is never added.
   */
  function stepSheet(step, n, after = null) {
    const isNew = step === null
    const taken = isNew ? (after ? [after] : []) : takenBy(current, step)
    const chosen = new Set(taken)
    const { name: title, long: time, row: headline } = headingFields(isNew ? {} : step)
    const text = area('words', isNew ? '' : step.text, t('What is to be done?'))

    const rows = []
    const list = element('div', 'rows')
    /** One ingredient's two fields, and a menu for what else can be done with it. */
    const makeRow = (node) => {
      const written = node ? rowOf(node) : { amount: '', name: '' }
      const amount = input('amount', written.amount, t('Amount'))
      const name = input('name', written.name, t('Ingredient'))
      const row = {
        amount,
        name,
        write: () => {
          const fields = ingredientOf({ amount: amount.value, name: name.value })
          return node ? Object.assign(node, fields) : fields
        },
      }
      const more = tool('more', t('{name}: move or remove', { name: written.name || t('Ingredient') }), () => {
        const elsewhere = isNew || !node ? [] : current.steps.filter((one) => one !== step)
        const menu = slide(
          element('h2', '', name.value || t('Ingredient')),
          element('div', 'menu', undefined, [
            ...elsewhere.map((other) =>
              menuItem('down', t('Into step {n} · {title}', { n: number(other), title: other.title }), () => {
                menu.close()
                apply()
                change(moveIngredient(current, node, other))
              }),
            ),
            menuItem('trash', t('Remove'), () => {
              menu.close()
              rows.splice(rows.indexOf(row), 1)
              row.element.remove()
            }, 'danger'),
          ]),
        )
      })
      row.element = element('div', 'row ingredient', undefined, [amount, name, more])
      rows.push(row)
      list.append(row.element)
      return row
    }
    for (const node of isNew ? [] : step.ingredients) makeRow(node)

    const { earlier, likely } = sources(current, step, after)
    const from = element('div', 'chips')
    const chipOf = (one) => {
      const chip = element('button', 'chip', undefined, [icon(chosen.has(one) ? 'check' : 'plus', 14), `${number(one)} · ${one.title}`])
      chip.type = 'button'
      chip.setAttribute('aria-pressed', String(chosen.has(one)))
      chip.onclick = () => {
        if (chosen.has(one)) chosen.delete(one)
        else chosen.add(one)
        chip.setAttribute('aria-pressed', String(chosen.has(one)))
        chip.firstChild.replaceWith(icon(chosen.has(one) ? 'check' : 'plus', 14))
      }
      return chip
    }
    // What it most likely takes first; any other earlier step, which gives to two, on asking.
    const others = earlier.length > likely.length ? button('plain others', t('Another step'), () => from.replaceChildren(...earlier.map(chipOf))) : null
    from.append(...[...likely.map(chipOf), others].filter(Boolean))

    const apply = () => {
      const ingredients = rows.filter((row) => row.name.value.trim() || row.amount.value.trim()).map((row) => row.write())
      const fields = { title: title.value, time: time.value, text: text.value, ingredients, from: earlier.filter((one) => chosen.has(one)) }
      sheet.close()
      change(isNew ? insertAfter(current, after, fields).draft : setStep(current, step, fields))
    }

    const sheet = slide(
      head(isNew ? t('New step') : t('Step {n}', { n }), t('Done'), apply, () => sheet.close()),
      element('section', 'part', undefined, [headline, element('p', 'hint', t('What comes out of it, in a few words, and how long all of it takes. The time becomes a timer.'))]),
      part(t('Ingredients'), [list, add(t('Ingredient'), () => makeRow(null).amount.focus())], t('What is added in this step. How warm it goes in stands in brackets: water (35 °C).')),
      part(t('What to do'), [text], t('Without amounts: they are shown with the step, at whatever is being made.')),
      earlier.length
        ? part(t('Carries on from'), [from], t('Usually the step before. Nothing ticked: something of its own starts here, and a later step brings it together with the rest.'))
        : null,
      isNew ? null : button('plain danger', t('Delete step'), () => {
        sheet.close()
        remove(step, n)
      }),
    )
    sheet.classList.add('step-sheet')
    if (isNew) queueMicrotask(() => title.focus())
  }

  /* ---- merging and splitting ---- */

  function mergeSheet(step, n) {
    const before = mergeable(current, step)
    const words = joined(before, step)
    const { name: title, long: time, row: headline } = headingFields(words)
    const text = area('words', words.text)
    const apply = () => {
      sheet.close()
      change(merge(current, step, { title: title.value, time: time.value, text: text.value }))
    }
    const ingredients = [...before.ingredients, ...step.ingredients]
    const sheet = slide(
      head(t('Steps {a} + {b}', { a: n - 1, b: n }), t('Merge'), apply, () => sheet.close()),
      element('section', 'part', undefined, [headline]),
      ingredients.length ? part(t('Ingredients'), [uses(ingredients, 1)], t('The ingredients of both steps. The same one in both is added up.')) : null,
      part(t('What to do'), [text], t('Both texts stand one after the other. Read it over, whether they go together.')),
    )
    sheet.classList.add('step-sheet')
  }

  function splitSheet(step, n) {
    const moving = new Set()
    const kept = headingFields(step)
    const text = area('words', step.text, t('What is to be done?'))
    const made = headingFields()
    const next = area('words', '', t('What is to be done next?'))
    const moved = element('div', 'moved')
    const ticks = step.ingredients.map((node) => {
      const tick = element('button', 'tick', undefined, [icon('check', 14)])
      tick.type = 'button'
      tick.setAttribute('aria-pressed', 'false')
      tick.setAttribute('aria-label', t('Move {name} into the new step', { name: node.name }))
      tick.onclick = () => {
        if (moving.has(node)) moving.delete(node)
        else moving.add(node)
        tick.setAttribute('aria-pressed', String(moving.has(node)))
        moved.replaceChildren(...(moving.size ? [uses([...moving], 1)] : []))
      }
      const { amount, name } = rowOf(node)
      return element('div', 'row ticked', undefined, [tick, element('span', 'amount', amount), element('span', 'name', name)])
    })
    const apply = () => {
      if (!made.name.value.trim()) return made.name.focus()
      sheet.close()
      change(split(current, step, {
        keep: { title: kept.name.value, time: kept.long.value, text: text.value },
        next: { title: made.name.value, time: made.long.value, text: next.value },
        moving: [...moving],
      }).draft)
    }
    const sheet = slide(
      head(t('Split step {n}', { n }), t('Split'), apply, () => sheet.close()),
      part(t('Step {n}', { n }), [kept.row, ...ticks, text], ticks.length ? t('Ticked ingredients move into the new step.') : null),
      part(t('New step after it'), [made.row, moved, next], t('It carries on from what step {n} makes. What came after step {n} comes after it.', { n })),
    )
    sheet.classList.add('step-sheet')
    queueMicrotask(() => made.name.focus())
  }

  /* ---- deleting, and taking it back ---- */

  function remove(step, n) {
    const before = structuredClone(current)
    const back = button('plain', t('Undo'), () => {
      undo = null
      change(before)
    })
    undo = element('div', 'undo glass', undefined, [element('span', '', t('Step {n} deleted', { n })), back])
    change(deleteStep(current, step))
    setTimeout(() => {
      if (undo?.contains(back)) {
        undo = null
        paint()
      }
    }, 8000)
  }

  /* ---- saving ---- */

  /** What is still wrong, each line leading to the step it is about. */
  function report() {
    if (faults.length === 0) return null
    return element('div', 'notice warning faults', undefined, faults.map((fault) => {
      if (!fault.node) return element('p', '', fault.message)
      return button('plain', fault.message, () => stepSheet(fault.node, number(fault.node)))
    }))
  }

  /**
   * The card is only ever stored as text, so saving writes it and reads it back first;
   * what would not survive is refused, and nothing is sent.
   */
  async function commit() {
    current.preparations = current.preparations.filter(Boolean)
    faults = validate(current)
    if (faults.length) return paint()
    if (!dirty && !fresh) return onClose()
    const text = storedForm(current)
    if (text === null) {
      faults = [{ kind: 'unstorable', message: t('This card does not come back the same when stored. Nothing was saved.') }]
      return paint()
    }
    const failed = await onSave(text)
    if (failed) {
      faults = [{ kind: 'unsaved', message: failed }]
      return paint()
    }
    dirty = false
    onClose()
  }

  paint()
  return box
}

/* ---- the parts the screen is built from ---- */

function input(className, value, placeholder, onInput = null) {
  const node = element('input', className)
  node.type = 'text'
  node.value = value
  node.placeholder = placeholder
  node.autocomplete = 'off'
  if (onInput) node.addEventListener('input', () => onInput(node.value))
  return node
}

/** A field for words that may run to several lines, growing as they do. */
function area(className, value, placeholder = '', onInput = null) {
  const node = element('textarea', className)
  node.value = value
  node.placeholder = placeholder
  node.rows = 1
  const fit = () => {
    node.style.height = 'auto'
    node.style.height = `${node.scrollHeight}px`
  }
  node.addEventListener('input', () => {
    fit()
    onInput?.(node.value)
  })
  requestAnimationFrame(fit)
  return node
}

function labelled(text, field, hint = null) {
  return element('div', 'labelled', undefined, [element('p', 'label', text), field, hint ? element('p', 'hint', hint) : null])
}

function part(title, children, hint = null) {
  return element('section', 'part', undefined, [element('p', 'label', title), ...children, hint ? element('p', 'hint', hint) : null])
}

/** A sheet's head: cancel on the left, what it is in the middle, the one thing to do on the right. */
function head(title, action, run, cancel) {
  return element('div', 'bar sheet-head', undefined, [button('plain', t('Cancel'), cancel), element('span', 'middle', title), button('save', action, run)])
}

function button(className, text, run) {
  const node = element('button', className, text)
  node.type = 'button'
  node.onclick = run
  return node
}

function add(text, run, className = '') {
  const node = element('button', `add ${className}`.trim(), undefined, [icon('plus', 16), text])
  node.type = 'button'
  node.onclick = run
  return node
}

/** A small round button at the end of a step's heading, or beside a field. */
function tool(name, label, run) {
  const node = element('button', 'tool', undefined, [icon(name, 17)])
  node.type = 'button'
  node.setAttribute('aria-label', label)
  node.onclick = (event) => {
    event.stopPropagation()
    run()
  }
  return node
}
