export interface Words {
	kind: 'text' | 'heat' | 'time';
	text: string;
}

const NUMBER = String.raw`\d+(?:[.,]\d+)?(?:–\d+(?:[.,]\d+)?)?`;
const MARKED = new RegExp(`(${NUMBER}[ \u00a0](?:°C|h|min)(?!\\p{L}))`, 'u');

/** Finds temperatures and durations in running text. */
export function highlight(text: string): Words[] {
	const pieces = text.replace(/(\d)-(\d)/g, '$1–$2').split(MARKED);
	// With one group in the pattern, every second piece is a match
	return pieces.map((piece, index): Words => {
		if (index % 2 === 0) return { kind: 'text', text: piece };
		return { kind: piece.endsWith('°C') ? 'heat' : 'time', text: piece.replace(' ', '\u00a0') };
	});
}
