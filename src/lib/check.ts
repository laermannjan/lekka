import { t } from './language.ts';
import type { Recipe } from './recipe.ts';

/** What somebody writing a recipe should look at. Empty if all is well. */
export function check(recipe: Recipe): string[] {
	if (!recipe.readable) return [t('This text cannot be read. Is there an @ or # without a name?')];

	const found: string[] = [];
	if (!recipe.title) found.push(t('There is no title: “title: …” at the top, between the dashes.'));
	if (!recipe.steps.length) found.push(t('There is no step yet.'));

	for (const { number, title, parts } of recipe.steps) {
		const step = title || t('Step {number}', { number });
		if (parts.filter(({ kind }) => kind === 'timer').length > 1) {
			found.push(t('“{step}” has several times. Two steps would be better.', { step }));
		}
		for (const part of parts) {
			// The parser takes "1,5" for a word, so this amount would never be converted
			if (part.kind !== 'food' || !/^\d+,\d/.test(part.state)) continue;
			found.push(
				t('“{step}”: {food} needs a point instead of the comma, or its amount will not be converted.', {
					step,
					food: part.name
				})
			);
		}
	}
	return found;
}
