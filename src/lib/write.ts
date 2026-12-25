import { Parser } from '@cooklang/cooklang';
import { share, tidy, type Amount } from './amount.ts';
import { keyOf, mentions, read, SERVINGS } from './recipe.ts';

// Changes amounts in the text of a recipe. Everything else stays as somebody wrote it, to the letter.

const parser = new Parser();

/** Makes an amount of the whole recipe the one it is written for. */
export function scaleText(text: string, factor: number): string {
	const scaled = read(text, factor);
	const amounts = mentions(scaled.steps, 'food').map(({ amount }) => amount && tidy(amount));
	return changeServings(rewrite(text, amounts), scaled.servings);
}

/**
 * Changes a single food. `wanted` is its total while the recipe is shown at `factor`. If several steps
 * use the food, each gets its share.
 */
export function changeFood(text: string, key: string, wanted: Amount, factor = 1): string {
	const foods = mentions(read(text, factor).steps, 'food');
	const parts = foods.map((food) => (keyOf(food) === key ? food.amount : undefined));
	const shares = share(
		wanted,
		parts.filter((part) => part !== undefined)
	);
	return rewrite(
		text,
		parts.map((part) => part && shares.shift()),
		factor
	);
}

/** Changes how much the recipe makes, but none of its amounts. */
export function changeServings(text: string, servings: number): string {
	const value = round(servings);
	for (const name of SERVINGS) {
		const line = new RegExp(`^((?:>>\\s*)?${name}\\s*:).*$`, 'm');
		if (line.test(text)) return text.replace(line, `$1 ${value}`);
	}
	const head = /^---\r?\n/;
	if (head.test(text)) return text.replace(head, `$&servings: ${value}\n`);
	// The older way to write a head, which the parser would ignore below a newer one
	if (/^>>/m.test(text)) return `>> servings: ${value}\n${text}`;
	return `---\nservings: ${value}\n---\n\n${text}`;
}

/**
 * Puts new amounts into the text, one for each food in it, undefined for those that stay. They are the
 * amounts at `factor`, which a fixed amount does not follow.
 */
function rewrite(text: string, amounts: (Amount | undefined)[], factor = 1): string {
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
		const own = place.fixed ? 1 : factor;
		result += cut(done, place.start) + (place.fixed ? '=' : '') + written(amount, own);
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
	JSON.parse(parser.parse_ast(text, true).value, (part, value) => {
		if (part !== 'Ingredient') return value;
		const { quantity } = value.inner;
		places.push(quantity && { ...quantity.span, fixed: !!quantity.inner.value.scaling_lock });
	});
	return places;
}

function written({ low, high, unit }: Amount, factor: number): string {
	const [from, to] = [round(low / factor), round(high / factor)];
	return (from === to ? `${from}` : `${from}-${to}`) + (unit && `%${unit}`);
}

function round(value: number): number {
	return Number(value.toFixed(3));
}
