import { t } from './language.ts';
import type { Recipe } from './recipe.ts';

interface Problems {
	/** Without this, it is not a recipe yet */
	missing: string[];
	advice: string[];
}

/** What somebody writing a recipe should look at. Both are empty if all is well. */
export function check(recipe: Recipe): Problems {
	const missing: string[] = [];
	const advice: string[] = [];
	if (!recipe.readable) {
		return { missing: [t('This text cannot be read. Is there an @ or # without a name?')], advice };
	}
	if (!recipe.title) missing.push(t('There is no title: “title: …” at the top, between the dashes.'));
	if (!recipe.steps.length) missing.push(t('There is no step yet.'));
	if (recipe.uncounted) advice.push(t('There is no number of servings: “servings: 4” at the top.'));

	for (const { number, title, parts } of recipe.steps) {
		const step = title || t('Step {number}', { number });
		if (parts.filter(({ kind }) => kind === 'timer').length > 1) {
			advice.push(t('“{step}” has several times. Two steps would be better.', { step }));
		}
		for (const part of parts) {
			if (part.kind !== 'food' || !part.unclear) continue;
			advice.push(
				t('“{step}”: the amount of {food} will not be converted. It has to look like {200%g} or {1.5%kg}.', {
					step,
					food: part.name
				})
			);
		}
	}
	return { missing, advice };
}
