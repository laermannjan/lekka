import { show, showPortions } from './amount.ts';
import type { Version } from './api.ts';
import type { Entry } from './entry.ts';
import { t } from './language.ts';
import { picturesOf } from './pictures.ts';
import { read, type Recipe, type Step } from './recipe.ts';

/** In what an earlier version is different from the recipe as it is now, to tell one from another */
export function compareTo(entry: Entry, { name, text, pictures }: Version): string {
	const found = compare(read(text), entry.recipe);
	const same = JSON.stringify(picturesOf(name, pictures)) === JSON.stringify(entry.pictures);
	if (!same) found.push(t('other pictures'));
	return found.join(', ') || t('a small change to the text');
}

export function compare(earlier: Recipe, now: Recipe): string[] {
	const found: string[] = [];
	if (earlier.title !== now.title) {
		found.push(t('“{old}” instead of “{now}”', { old: earlier.title, now: now.title }));
	}
	if (earlier.servings !== now.servings) {
		found.push(
			t('for {old} instead of {now}', {
				old: showPortions(earlier.servings),
				now: showPortions(now.servings)
			})
		);
	}

	const [before, after] = [amounts(earlier), amounts(now)];
	for (const [food, old] of before) {
		const amount = after.get(food);
		if (amount === undefined) found.push(t('with {food}', { food }));
		else if (!old || !amount) old !== amount && found.push(t('another amount of {food}', { food }));
		else if (old !== amount) found.push(t('{old} {food} instead of {now}', { old, food, now: amount }));
	}
	for (const food of after.keys()) {
		if (!before.has(food)) found.push(t('without {food}', { food }));
	}

	const nameOf = ({ title, number }: Step) => title || t('Step {number}', { number });
	for (const step of earlier.steps) {
		const same = now.steps.find(({ key }) => key === step.key);
		if (!same) found.push(t('with step “{step}”', { step: nameOf(step) }));
		else if (words(step) !== words(same)) found.push(t('“{step}” in other words', { step: nameOf(step) }));
	}
	for (const step of now.steps) {
		if (!earlier.steps.some(({ key }) => key === step.key)) {
			found.push(t('without step “{step}”', { step: nameOf(step) }));
		}
	}
	return found;
}

/** Everything one needs of each food, "50 g + 2 EL" if it comes in several units */
function amounts({ foods }: Recipe): Map<string, string> {
	const found = new Map<string, string>();
	for (const { name, total } of foods) {
		found.set(name, [found.get(name), total && show(total)].filter(Boolean).join(' + '));
	}
	return found;
}

/** What a step says, apart from the foods and their amounts */
const words = ({ parts, notes }: Step) =>
	[
		...parts.map((part) => {
			if (!('shown' in part)) return part.text;
			return part.kind === 'food' ? part.state : part.shown + part.state;
		}),
		...notes
	].join('|');
