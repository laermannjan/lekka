import { Parser } from '@cooklang/cooklang';
import { shorten, tidy, type Amount } from './amount.ts';
import { mentions, read, SERVINGS, withPoints } from './recipe.ts';

// Changes amounts in the text of a recipe. Everything else stays as somebody wrote it, to the letter.

const parser = new Parser();

/** Makes an amount of the whole recipe the one it is written for. */
export function scaleText(text: string, factor: number): string {
	if (factor === 1) return text;
	const scaled = read(text, factor);
	const amounts = mentions(scaled.steps, 'food').map(({ amount }) => amount && tidy(amount));
	return changeServings(changeAmounts(text, amounts), scaled.servings);
}

/** "4", "1.5", "4-6" */
const COUNT = /\d+([.,]\d+)?(\s*[-–]\s*\d+([.,]\d+)?)?/;

/** Changes how much the recipe makes, but none of its amounts. "12 rolls" become "24 rolls". */
export function changeServings(text: string, servings: number): string {
	const value = String(shorten(servings));
	for (const name of SERVINGS) {
		const line = new RegExp(`^((?:>>\\s*)?${name}\\s*:)(.*)$`, 'm');
		if (!line.test(text)) continue;
		return text.replace(
			line,
			(_, start, words) => start + (COUNT.test(words) ? words.replace(COUNT, value) : ` ${value}`)
		);
	}
	const head = /^---\r?\n/;
	if (head.test(text)) return text.replace(head, `$&servings: ${value}\n`);
	// The older way to write a head, which the parser would ignore below a newer one
	if (/^>>/m.test(text)) return `>> servings: ${value}\n${text}`;
	return `---\nservings: ${value}\n---\n\n${text}`;
}

/** Puts new amounts into the text, one for each food in it, undefined for those that stay as they are. */
export function changeAmounts(text: string, amounts: (Amount | undefined)[]): string {
	const bytes = new TextEncoder().encode(text);
	const cut = (from: number, to?: number) => new TextDecoder().decode(bytes.subarray(from, to));
	const places = find(text);
	// A wrong amount in a recipe is worse than none
	if (places.length !== amounts.length) throw new Error('could not find every food in the text');

	let result = '';
	let done = 0;
	places.forEach((place, index) => {
		const amount = amounts[index];
		if (!place || !amount) return;
		result += cut(done, place.start) + (place.fixed ? '=' : '') + written(amount);
		done = place.end;
	});
	return result + cut(done);
}

/** Where the amount of a food stands in the text, counted in bytes */
interface Place {
	start: number;
	end: number;
	/** "{=1}" stays the same however much one cooks. */
	fixed: boolean;
}

/** The places of all foods in the order of the text, null for a food without an amount */
function find(text: string): (Place | null)[] {
	const places: (Place | null)[] = [];
	// JSON.parse visits every part of what the parser understood, in the order of the text
	JSON.parse(parser.parse_ast(withPoints(text), true).value, (part, value) => {
		if (part !== 'Ingredient') return value;
		const { quantity } = value.inner;
		places.push(quantity && { ...quantity.span, fixed: !!quantity.inner.value.scaling_lock });
	});
	return places;
}

function written({ low, high, unit }: Amount): string {
	const [from, to] = [shorten(low), shorten(high)];
	return (from === to ? `${from}` : `${from}-${to}`) + (unit && `%${unit}`);
}
