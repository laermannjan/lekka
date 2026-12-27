import assert from 'node:assert/strict';
import { test } from 'node:test';
import { follow, numberOf } from './pictures.ts';
import { read } from './recipe.ts';

const places = (before: string, after: string) => follow(read(before).steps, read(after).steps);

test('a picture belongs to a recipe by its name', () => {
	assert.equal(numberOf('Suppe.jpg', 'Suppe'), 0);
	assert.equal(numberOf('Suppe.12.JPEG', 'Suppe'), 12);
	for (const other of ['Suppe.12', 'Suppe.0.jpg', 'Suppe.alt.jpg', 'Suppe mit Speck.jpg', 'Suppen.1.jpg']) {
		assert.equal(numberOf(other, 'Suppe'), null, other);
	}
});

test('a step is found again after a change, however the recipe was changed', () => {
	const before = '== A ==\nKneten.\n\n== B ==\nRuhen.\n\n== C ==\nBacken.\n';
	const cases: Record<string, [string, (number | null)[]]> = {
		'nothing changed': [before, [1, 2, 3]],
		'a new step in front': [`== Neu ==\nWiegen.\n\n${before}`, [2, 3, 4]],
		'a new step in front, and other words': [
			'== Neu ==\nWiegen.\n\n== A ==\nKneten.\n\n== B ==\nLange ruhen.\n\n== C ==\nBacken.\n',
			[2, 3, 4]
		],
		'another order': ['== C ==\nBacken.\n\n== A ==\nKneten.\n\n== B ==\nRuhen.\n', [2, 3, 1]],
		'a step is gone': ['== A ==\nKneten.\n\n== C ==\nBacken.\n', [1, null, 2]],
		'a new heading behind a new step': [
			'== Neu ==\nWiegen.\n\n== A ==\nKneten.\n\n== Pause ==\nRuhen.\n\n== C ==\nBacken.\n',
			[2, 3, 4]
		],
		'other words and another heading in the same place': [
			'== A ==\nKneten.\n\n== Pause ==\nLange warten.\n\n== C ==\nBacken.\n',
			[1, 2, 3]
		],
		'two steps in one': ['== A ==\nKneten.\n\nRuhen.\n\n== C ==\nBacken.\n', [1, null, 2]]
	};
	for (const [name, [after, expected]] of Object.entries(cases)) {
		assert.deepEqual(places(before, after), expected, name);
	}
	// Without headings, the words are all there is
	assert.deepEqual(places('Kneten.\n\nBacken.\n', 'Wiegen.\n\nKneten.\n\nBacken.\n'), [2, 3]);
	assert.deepEqual(places('== A ==\nEins.\n\n== A ==\nZwei.\n', '== A ==\nZwei.\n'), [null, 1]);
});
