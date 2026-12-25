/** Writes the signs of Cooklang, which are a nuisance to type on a phone. */
export type Kind = 'step' | 'food' | 'tool' | 'time' | 'note';

/** What to put in place of the text between `from` and `to`, and where the cursor goes then */
export interface Edit {
	from: number;
	to: number;
	text: string;
	cursor: number;
}

/** "200 g lentils", "40-60 ml water", "3 eggs", "15 min" */
const MEASURED =
	/^(\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?)\s*(?:(mg|g|kg|ml|cl|l|tsp|tbsp|pinch|bunch|cloves?|cans?|TL|EL|Prisen?|Bund|Zehen?|Dosen?|min|h)(?!\p{L}))?\s*(.*)$/u;

/** Stands for the cursor in the texts below. Without it, the cursor goes to the end. */
const CURSOR = '\0';

/** Turns the selected words into a step, a food and so on. "200 g lentils" becomes "@lentils{200%g}". */
export function mark(kind: Kind, text: string, from: number, to: number): Edit {
	const words = text.slice(from, to).trim();
	const [, number, unit, name] = words.match(MEASURED) ?? [, '', '', words];
	const amount = (number ?? '').replaceAll(',', '.').replace(/\s*[-–]\s*/, '-') + (unit ? `%${unit}` : '');

	const marked = {
		step: `== ${words || CURSOR} ==\n\n`,
		food: `@${name || CURSOR}{${amount || (name && CURSOR)}}`,
		tool: `#${words || CURSOR}{}`,
		time: `~{${amount || `${CURSOR}%min`}}`,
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
