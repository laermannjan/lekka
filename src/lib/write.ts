import { share, tidy, type Amount } from './amount.ts';
import { read } from './recipe.ts';

/**
 * Changes amounts in the text of a recipe. Everything else stays as somebody wrote it, to the letter.
 *
 * Finding the amounts takes a pattern, because the parser does not say where it found them. What an
 * amount means is still left to the parser. It skips comments and notes, so the pattern does as well.
 */
const FOOD = /--.*|\[-[^]*?-\]|^>.*|@[^@#~{}\n]*\{[^{}\n]*\}/gm;

/** Makes an amount of the whole recipe the one it is written for. */
export function scaleText(text: string, factor: number): string {
	const scaled = rewrite(text, (mark) => {
		const total = read(mark, factor).foods[0]?.total;
		return total && tidy(total);
	});
	return changeServings(scaled, read(text, factor).servings);
}

/**
 * Changes a single food. `wanted` is its total while the recipe is shown at `factor`. If several steps
 * use the food, each keeps its share.
 */
export function changeFood(text: string, key: string, wanted: Amount, factor = 1): string {
	const food = read(text, factor).foods.find((food) => food.key === key);
	const amounts = food?.uses.flatMap(({ amount }) => amount ?? []) ?? [];
	const shares = share(wanted, amounts);

	const changed = rewrite(text, (mark) => {
		if (read(mark).foods[0]?.key !== key) return undefined;
		const own = shares.shift();
		if (!own || isFixed(mark)) return own;
		return { ...own, low: own.low / factor, high: own.high / factor };
	});
	// A wrong amount in a recipe is worse than none
	if (shares.length) throw new Error(`could not find every ${key} in the text`);
	return changed;
}

/** Changes how much the recipe makes, but none of its amounts. */
export function changeServings(text: string, servings: number): string {
	const value = round(servings);
	const line = /^((?:>>\s*)?servings:).*$/m;
	if (line.test(text)) return text.replace(line, `$1 ${value}`);
	const head = /^---\r?\n/;
	return head.test(text)
		? text.replace(head, `$&servings: ${value}\n`)
		: `---\nservings: ${value}\n---\n\n${text}`;
}

function rewrite(text: string, change: (mark: string) => Amount | undefined): string {
	return text.replace(FOOD, (mark) => {
		const amount = mark.startsWith('@') && change(mark);
		if (!amount) return mark;
		return `${mark.slice(0, mark.indexOf('{'))}{${isFixed(mark) ? '=' : ''}${written(amount)}}`;
	});
}

/** "{=1}" stays the same however much one cooks. */
function isFixed(mark: string): boolean {
	return /\{\s*=/.test(mark);
}

function written({ low, high, unit }: Amount): string {
	const [from, to] = [round(low), round(high)];
	return (from === to ? `${from}` : `${from}-${to}`) + (unit && `%${unit}`);
}

function round(value: number): number {
	return Number(value.toFixed(3));
}
