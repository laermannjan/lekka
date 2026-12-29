import { t, type Text } from './language.ts';
import type { Broken, Recipe } from './recipe.ts';

interface Problems {
	/** Without this, it is not a recipe yet */
	missing: string[];
	advice: string[];
}

/** What somebody writing a recipe should look at. Both are empty if all is well. */
export function check(recipe: Recipe): Problems {
	const missing: string[] = [];
	const advice: string[] = [];
	if (recipe.broken) return { missing: [explain(recipe.broken)], advice };
	if (!recipe.title) missing.push(t('There is no title: “title: …” at the top, between the dashes.'));
	if (!recipe.steps.length) missing.push(t('There is no step yet.'));
	if (recipe.uncounted) advice.push(t('Without “servings: 4” at the top, the recipe is for one.'));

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

/** What the parser complains about, and what helps */
const HELP: [RegExp, Text][] = [
	[/mapping values/, 'There is one colon too many.'],
	[/YAML/, 'Between the dashes at the top, each line has to look like “title: Potato soup”.'],
	[/timer/, 'After ~ there has to be a time, such as ~{10%min}. For “about”, write “approx.”'],
	[/name|empty alias/, 'There has to be a name after @ and #, such as @salt{} or #pot{}.'],
	[/quantity|zero/, 'The amount between { and } is no number.'],
	[/./, 'Is there an @, # or ~ that does not belong there?']
];

/** Says why a text cannot be read. */
export function explain({ words, cause }: Broken): string {
	if (!words) return t('This text cannot be read.');
	const [, help] = HELP.find(([known]) => known.test(cause))!;
	return `${t('“{words}” cannot be read.', { words })} ${t(help)}`;
}
