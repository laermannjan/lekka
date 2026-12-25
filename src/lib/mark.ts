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
	'mg|g|kg|ml|cl|l|tsp|tbsp|cups?|pinch|bunch|cloves?|cans?|TL|EL|Prisen?|Bund|Zehen?|Dosen?|' +
	'min|minutes?|Minuten?|h|hours?|Stunden?';
/** "200 g lentils", "40-60 ml water", "3 eggs", "15 min" */
const MEASURED = new RegExp(
	`^(${NUMBER}(?:\\s*[-–]\\s*${NUMBER})?)\\s*(?:(${UNIT})(?!\\p{L}))?\\s*(.*)$`,
	'su'
);
const SIGNS: Record<string, string> = { '½': '1/2', '¼': '1/4', '¾': '3/4', '⅓': '1/3', '⅔': '2/3' };

/** Stands for the cursor in the texts below. Without it, the cursor goes to the end. */
const CURSOR = '\0';

/** Turns the selected words into a step, a food and so on. "200 g lentils" becomes "@lentils{200%g}". */
export function mark(kind: Kind, text: string, from: number, to: number): Edit {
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
	if (kind === 'step' || kind === 'note') {
		// These start a paragraph of their own
		from = before.trimEnd().length;
		gap = from ? '\n\n' : '';
	} else if (!words && /\S$/.test(before)) {
		gap = ' ';
	}

	const cursor = marked.includes(CURSOR) ? marked.indexOf(CURSOR) : marked.length;
	return { from, to, text: gap + marked.replace(CURSOR, ''), cursor: from + gap.length + cursor };
}

/** "1½" as Cooklang writes it: "1 1/2" */
function plain(words: string): string {
	return words.replace(/(\d)?\s*([½¼¾⅓⅔])/g, (_, whole, sign) => (whole ? `${whole} ` : '') + SIGNS[sign]);
}
