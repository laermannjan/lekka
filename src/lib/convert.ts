import { factorFor, keyOf, mentions, read } from './recipe.ts';
import { changeAmounts } from './write.ts';

/** How somebody cooks a recipe, compared to how it is written */
export interface Conversion {
	factor: number;
	/** The foods whose range became one number, and where in the range that is, from 0 to 1 */
	chosen: Record<string, number>;
}

/** Makes one number of the ranges that somebody has decided on. */
export function narrow(text: string, chosen: Conversion['chosen']): string {
	const amounts = mentions(read(text).steps, 'food').map((food) => {
		const place = chosen[keyOf(food)];
		if (!food.amount || place === undefined) return undefined;
		const { low, high, unit } = food.amount;
		const value = low + place * (high - low);
		return low === high ? undefined : { low: value, high: value, unit };
	});
	return amounts.some(Boolean) ? changeAmounts(text, amounts) : text;
}

/**
 * Somebody has this much of one food, and everything else follows. If the recipe leaves a choice, as in
 * "580–600 g", an amount in between changes nothing else. Null if there is no way to get that much.
 */
export function follow(
	text: string,
	{ factor, chosen }: Conversion,
	key: string,
	wanted: number
): Conversion | null {
	const { low, high } = read(text, factor).foods.find((food) => food.key === key)!.total!;
	if (low < high) {
		const place = Math.min(Math.max((wanted - low) / (high - low), 0), 1);
		chosen = { ...chosen, [key]: place };
		if (low <= wanted && wanted <= high) return { factor, chosen };
	}
	const next = factorFor(narrow(text, chosen), key, wanted);
	return next ? { factor: next, chosen } : null;
}
