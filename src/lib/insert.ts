/** Writes the signs of Cooklang, which are a nuisance to type on a phone. */
export type Kind = 'step' | 'food' | 'tool' | 'time' | 'note';

/** What to put in place of the text between `from` and `to`, and where the cursor goes then */
export interface Edit {
	from: number;
	to: number;
	text: string;
	cursor: number;
}

/** "3", "1.5", "1/2", "1 1/2" */
const NUMBER = String.raw`(?:\d+ )?\d+(?:[.,]\d+|/\d+)?`;
const UNIT =
	'mg|g|gramm|grams?|kg|kilos?|kilogramm|ml|milliliter|cl|dl|l|liters?|litres?|' +
	'tsp|tbsp|cups?|pinch|bunch|cloves?|cans?|slices?|' +
	'TL|EL|Prisen?|Messerspitzen?|Bund|Zehen?|Dosen?|Päckchen|Packung|Packungen|Becher|Tassen?|Scheiben?|Stück|' +
	'min|minutes?|Minuten?|h|hours?|Stunden?';
/** "200 g lentils", "40-60 ml water", "3 eggs", "15 min" */
const MEASURED = new RegExp(
	`^(${NUMBER}(?:\\s*[-–]\\s*${NUMBER})?)\\s*(?:(${UNIT})(?!\\p{L}))?\\s*(.*)$`,
	'isu'
);
const SIGNS: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };

/** Stands for the cursor in the texts below. Without it, the cursor goes to the end. */
const CURSOR = '\0';

/** Turns the selected words into a step, a food and so on. "200 g lentils" becomes "@lentils{200%g}". */
export function insert(kind: Kind, text: string, from: number, to: number): Edit {
	const words = text.slice(from, to).trim();
	const [, number, unit, name] = plain(words).match(MEASURED) ?? [, '', '', words];
	const amount = (number ?? '').replaceAll(',', '.').replace(/\s*[-–]\s*/, '-') + (unit ? `%${unit}` : '');

	const marked = {
		step: `== ${words || CURSOR} ==\n\n`,
		food: `@${name || CURSOR}{${amount || (name && CURSOR)}}`,
		tool: `#${words || CURSOR}{}`,
		time: `~{${amount || words || `${CURSOR}%min`}}${amount && name && ` ${name}`}`,
		note: `> ${words}`
	}[kind];

	const before = text.slice(0, from);
	let gap = '';
	let rest = '';
	if (kind === 'step' || kind === 'note') {
		// These start a paragraph of their own
		from = before.trimEnd().length;
		gap = from ? '\n\n' : '';
		// Without an empty line behind it, a note would go on to the end of the paragraph
		const after = text.slice(to);
		if (kind === 'note' && after.trim() && !/^[^\S\n]*\n[^\S\n]*\n/.test(after)) {
			to += after.length - after.trimStart().length;
			rest = '\n\n';
		}
	} else if (!words && /\S$/.test(before)) {
		gap = ' ';
	}

	const cursor = marked.includes(CURSOR) ? marked.indexOf(CURSOR) : marked.length;
	return { from, to, text: gap + marked.replace(CURSOR, '') + rest, cursor: from + gap.length + cursor };
}

/** "1½" as Cooklang writes it: "1 1/2" */
function plain(words: string): string {
	return words.replace(/(\d)?\s*([½¼¾⅓⅔])/g, (_, whole, sign) => (whole ? `${whole} ` : '') + SIGNS[sign]);
}
