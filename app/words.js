/**
 * What lekka reads out of a recipe's words, so that nobody has to mark anything in them:
 * a time, however it was written, and where a step's text speaks of an ingredient.
 *
 * Both are guesses about language, and are only used where a wrong one costs little: an
 * amount that is not recognised in a text stays there, and an ingredient that is not
 * found in it is said in front of it.
 */

const NUMBER = String.raw`\d+(?:[.,]\d+)?`
const RANGE = String.raw`${NUMBER}(?:\s*(?:-|–|bis|to)\s*${NUMBER})?`
// Ended by no letter rather than by `\b`, which stands before an umlaut too: `5 Hühner`.
const UNIT = String.raw`(?:minuten?|minutes?|mins?|h|std|stunden?|hours?|hrs?|sekunden?|sek|seconds?|sec|s)(?!\p{L})`

/** Numbers as they are said in a text, with what they measure. A time or a heat is one of its own. */
const MARK = new RegExp(String.raw`${RANGE}(?:\s*(?:°\s*[CF]\b|${UNIT}|(?:cm|mm|kg|g|ml|l)(?!\p{L})))?`, 'giu')

/** Words with their numbers picked out, and a time or a heat said to be one. */
export function marks(text) {
  const parts = []
  let from = 0
  for (const found of text.matchAll(MARK)) {
    if (found.index > from) parts.push({ kind: 'text', text: text.slice(from, found.index) })
    const kind = found[0].includes('°') ? 'heat' : new RegExp(`\\d\\s*${UNIT}$`, 'iu').test(found[0]) ? 'time' : 'number'
    parts.push({ kind, text: found[0] })
    from = found.index + found[0].length
  }
  if (from < text.length) parts.push({ kind: 'text', text: text.slice(from) })
  return parts
}

/* ---- times ---- */

const SHORT = [
  [/(?<=\d\s*)(?:minuten?|minutes?|mins?)(?!\p{L})\.?/giu, 'min'],
  [/(?<=\d\s*)(?:stunden?|std|hours?|hrs?)(?!\p{L})\.?/giu, 'h'],
  [/(?<=\d\s*)(?:sekunden?|sek|seconds?|sec)(?!\p{L})\.?/giu, 's'],
]

/** A time as short as it goes, `20 bis 30 Minuten` as `20-30 min`; what is none stays words. */
export function tidyTime(text) {
  let time = line(text).replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim()
  time = time.replace(new RegExp(String.raw`(${NUMBER})\s*(?:-|–|bis|to)\s*(${NUMBER})`, 'gi'), '$1-$2')
  for (const [long, short] of SHORT) time = time.replace(long, short)
  return time.replace(/(\d)(min|h|s)(?!\p{L})/gu, '$1 $2') || null
}

/** The first time some words hold, `text`, and `from` and `to` in seconds; null where they hold none. */
export function secondsOf(time) {
  const found = new RegExp(String.raw`(${NUMBER})(?:\s*[-–]\s*(${NUMBER}))?\s*(min|h|s)(?!\p{L})(?:\s*(\d+)\s*min\b)?`, 'u').exec(tidyTime(time) ?? '')
  if (!found) return null
  const [, from, to, unit, more] = found
  const extra = unit === 'h' && more ? Number(more) * 60 : 0
  const seconds = (value) => Math.round(Number(value.replace(',', '.')) * { s: 1, min: 60, h: 3600 }[unit]) + extra
  return { text: found[0], from: seconds(from), to: seconds(to ?? from) }
}

const LAST = new RegExp(String.raw`[\s,]*\(?(${RANGE}\s*${UNIT}(?:\s+(?:je|pro|per|each|a)\s+\p{L}+)?)\)?$`, 'iu')

/** A heading and its time, apart: one written at the end of the other is taken out of it. */
export function tidyHeading(title, time) {
  let words = line(title).replace(/^(?:(?:schritt|step)\s*)?\d+\s*[.:)]\s+/i, '')
  let long = tidyTime(time)
  const found = long ? null : LAST.exec(words)
  if (found && found.index > 0) [words, long] = [words.slice(0, found.index), tidyTime(found[1])]
  // Brackets behind a heading are its time, so there are none within it.
  words = words.replace(/\s*[()]\s*/g, ' ').replace(/\s+/g, ' ').replace(/[\s.:,;]+$/, '').trim()
  return { title: capital(words), time: long }
}

/* ---- an ingredient's state ---- */

const HEAT = /\s*,?\s*((?:ca\.?\s*|etwa\s*)?\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*°\s*[CF]\b)$/i

/** A name and the state it goes in as: how warm it is, written behind its name, is one. */
export function splitState(name, state = null) {
  const found = HEAT.exec(name)
  if (!found || found.index === 0) return { name, state }
  return { name: name.slice(0, found.index), state: [found[1], state].filter(Boolean).join(', ') }
}

const WARMTH =
  /\d\s*°|^(?:(?:zimmer|raum|hand|lau)?warm\p{L}*|hei(?:ß|ss)\p{L}*|kochend\p{L}*|(?:eis)?kalt\p{L}*|(?:ge)?kühlt?\p{L}*|weich\p{L}*|geschmolzen\p{L}*|flüssig\p{L}*|(?:at )?room temperature|(?:luke)?warm|hot|boiling|(?:ice[- ])?cold|chilled|soft(?:ened)?|melted)$/iu

/** Whether a state only says how warm it is, and so nothing about what to buy. */
export function onlyWarmth(state) {
  return state === null || state === undefined || WARMTH.test(state.trim())
}

/* ---- an ingredient in a text ---- */

/** Lower case, accents gone, `ß` as `ss`: how a hurried search is typed. */
export function fold(text) {
  return text.toLocaleLowerCase('de').normalize('NFD').replace(/\p{M}/gu, '').replace(/ß/g, 'ss')
}

/** A word without its endings, near enough to know it in another case or number. */
function stem(word) {
  let bare = fold(word)
  for (let turn = 0; turn < 2; turn++) bare = bare.replace(/(?<=..)(?:en|em|er|es|e|n|s)$/, '')
  return bare
}

/** The same word, whatever its ending, or the last part of one put together: `Milch`, `Vollmilch`. */
function same(one, other) {
  const [a, b] = [stem(one), stem(other)]
  if (a === b) return true
  const [short, long] = a.length < b.length ? [a, b] : [b, a]
  return (short.length > 3 || short === 'ol') && long.endsWith(short)
}

const WORD = /\p{L}[\p{L}-]*/gu
const wordsOf = (text) => [...text.matchAll(WORD)].map((found) => ({ word: found[0], at: found.index }))

/**
 * The words an ingredient may be known by in a text, the most telling first: the last of
 * what it is called, before any `zum Braten` or `Type 550` - `Zucker` for `brauner Zucker`.
 */
function knownBy(name) {
  const [head] = name.split(/[\d,/]|\s(?:type?|zum|zur|für|mit|aus|in|ohne|oder|for|with|or)\s/iu)
  const words = wordsOf(head.trim() || name).map(({ word }) => word).filter((word) => !SMALL.has(fold(word)))
  return words.reverse()
}
const SMALL = new Set(['von', 'vom', 'der', 'die', 'das', 'of', 'the', 'type', 'typ', 'ca', 'etwa'])

/**
 * An amount as a text may write it: `300 g`, `300g`, `40 bis 60 g`, `½ TL` for `0,5 TL`,
 * `eine Prise` for `1 Prise`.
 */
function written(amount) {
  if (!amount || amount.kind === 'words') return null
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s*')
  const number = (value) => {
    const plain = String(value).replace('.', '[.,]')
    const other = { 0.5: '½', 0.25: '¼', 0.75: '¾', 1: 'ein(?:en?|em|er)?|one|an?' }[value]
    return other ? `(?:${plain}|${other})` : plain
  }
  const many = amount.kind === 'range' ? String.raw`${number(amount.from)}\s*(?:-|–|bis|to)\s*${number(amount.to)}` : number(amount.value)
  // One of a thing is never looked for as a word: `eine` stands before anything.
  if (!amount.unit && amount.value === 1) return String.raw`(?<![\d.,\p{L}])1(?![\p{L}\d.,])`
  return String.raw`(?<![\d.,\p{L}])${many}${amount.unit ? String.raw`\s*${escape(amount.unit)}` : ''}(?![\p{L}\d])`
}

/**
 * A step's text without the amounts of its own ingredients, which are shown beside it or
 * put into it as it is drawn, and would stand still in it when the recipe is scaled. An
 * amount is one of them where it is theirs to the digit and their name comes right after;
 * any other, `Stücke von 80 g` or `100 g davon`, is part of what is said.
 */
export function tidyText(text, ingredients) {
  return String(text ?? '')
    .split('\n')
    .map((one) => {
      // A mark that starts a line would make it one of the card's own.
      let said = unbraced(line(one)).replace(/^(?:[#>*<•–-]+\s+)+/, '')
      for (const { name, amount } of ingredients) {
        const pattern = written(amount)
        if (!pattern) continue
        said = said.replace(new RegExp(String.raw`${pattern}\s+`, 'giu'), (found, ...rest) => {
          const at = rest.at(-2)
          const next = wordsOf(said.slice(at + found.length)).slice(0, 3).map(({ word }) => word)
          return next.some((word) => knownBy(name).some((known) => same(word, known))) ? '' : found
        })
      }
      return capital(said.trim())
    })
    .filter(Boolean)
    .join('\n')
}

const LEADS = new Set(['mit', 'in', 'auf', 'aus', 'zu', 'und', 'oder', 'von', 'uber', 'unter', 'fur', 'ohne', 'plus', 'dann', 'with', 'into', 'and', 'or', 'of', 'over', 'on', 'then'])

/**
 * Where a text speaks of its one ingredient: from its first word, an adjective of its own
 * included, to the end of its name. `leads` is whether an amount can stand right before
 * it - `Mit | kochendem Wasser` - which after an article it cannot. Null when it is not
 * spoken of.
 */
export function spokenOf(text, { name, state }) {
  const words = wordsOf(text)
  for (const known of knownBy(name)) {
    const last = words.findIndex(({ word }) => same(word, known))
    if (last === -1) continue
    const own = [...wordsOf(name), ...wordsOf(state ?? '')].map(({ word }) => word)
    let first = last
    while (first > 0 && /^\s+$/.test(text.slice(words[first - 1].at + words[first - 1].word.length, words[first].at)) && own.some((word) => same(word, words[first - 1].word))) first--
    const from = words[first].at
    const before = text.slice(0, from).trimEnd()
    const mine = own.find((word) => same(word, words[first].word))
    return {
      from,
      to: words[last].at + words[last].word.length,
      leads: before === '' || /[.!?:;,]$/.test(before) || LEADS.has(fold(words[first - 1]?.word ?? '')),
      // `Kochendes Wasser` opens its sentence in capitals, and no longer does after `300 g`.
      small: Boolean(mine) && mine.charAt(0) !== mine.charAt(0).toLocaleUpperCase(),
    }
  }
  return null
}

/** Whether a text says a state already, in whatever ending: `mit kochendem Wasser`. */
export function says(text, state) {
  if (fold(text).includes(fold(state))) return true
  const words = wordsOf(text).map(({ word }) => word)
  const wanted = wordsOf(state).map(({ word }) => word)
  return !/\d/.test(state) && wanted.length > 0 && wanted.every((one) => words.some((word) => same(word, one)))
}

/** Whether a later text speaks of what a step made: `Den Sauerteig` of `Sauerteig ansetzen`. */
export function speaksOf(text, title) {
  const words = wordsOf(text).map(({ word }) => word)
  return wordsOf(title).some(({ word }) => word.length > 3 && words.some((one) => same(one, word)))
}

/* ---- sentences ---- */

/** Words from an older card or a hurried model as sentences: each capitalised, each with its stop. */
export function sentences(parts) {
  return parts
    .map((part) => line(part))
    .filter(Boolean)
    .map((part) => capital(/[.!?…]$/.test(part) ? part : `${part}.`))
    .join(' ')
}

/** Braces were how a sentence once named its ingredients. */
export function unbraced(text) {
  return (text ?? '').replace(/\{([^{}]*)\}/g, '$1')
}

/** One line of text, whatever arrived: a line break inside a value would start a new one. */
export function line(value) {
  return value === null || value === undefined ? '' : String(value).replace(/\s+/g, ' ').trim()
}

export function capital(text) {
  return text.charAt(0).toLocaleUpperCase() + text.slice(1)
}
