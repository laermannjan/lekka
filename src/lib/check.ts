import { t } from './language.ts';
import type { Recipe } from './recipe.ts';

/** What somebody writing a recipe should look at. Empty if all is well. */
export function check(recipe: Recipe): string[] {
	if (!recipe.readable) return [t('This text cannot be read. Is there an @ or # without a name?')];

	const found: string[] = [];
	if (!recipe.title) found.push(t('There is no title: “title: …” at the top, between the dashes.'));
	if (recipe.uncounted) found.push(t('There is no number of servings: “servings: 4” at the top.'));
	if (!recipe.steps.length) found.push(t('There is no step yet.'));

	for (const { number, title, parts } of recipe.steps) {
		const step = title || t('Step {number}', { number });
		if (parts.filter(({ kind }) => kind === 'timer').length > 1) {
			found.push(t('“{step}” has several times. Two steps would be better.', { step }));
		}
		for (const part of parts) {
			if (part.kind !== 'food' || !part.unclear) continue;
			found.push(
				t('“{step}”: the amount of {food} will not be converted. It has to look like {200%g} or {1.5%kg}.', {
					step,
					food: part.name
				})
			);
		}
	}
	return found;
}
