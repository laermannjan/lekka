import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { show, type Amount } from './amount.ts';
import { read } from './recipe.ts';
import { changeFood, changeServings, scaleText } from './write.ts';

const files = readdirSync('tests/recipes').filter((file) => file.endsWith('.cook'));
const load = (file: string) => readFileSync(`tests/recipes/${file}`, 'utf8');

const total = (text: string, key: string, factor?: number) =>
	read(text, factor).foods.find((food) => food.key === key)?.total;
const list = (text: string, factor?: number) =>
	read(text, factor).foods.map(({ name, total }) => `${name} ${total ? show(total) : ''}`);
const amount = (low: number, unit: string, high = low): Amount => ({ low, high, unit });

/** The text with every amount and the servings blanked out */
const rest = (text: string) => text.replace(/(@[^@#~{}\n]*)\{[^}]*\}/g, '$1{}').replace(/^servings:.*/m, '');

test('a recipe saved at twice its size reads like the original shown at twice its size', () => {
	assert.equal(files.length, 5);
	for (const file of files) {
		const text = load(file);
		const doubled = scaleText(text, 2);
		assert.deepEqual(list(doubled), list(text, 2), file);
		assert.equal(read(doubled).servings, read(text).servings * 2, file);
		assert.equal(rest(doubled), rest(text), file);
	}
});

test('changing one food changes nothing else, and its steps add up to exactly the new amount', () => {
	const text = load('Erdkruste.cook');
	const changed = changeFood(text, 'Roggenvollkornmehl|g', amount(1000, 'g'));
	assert.deepEqual(total(changed, 'Roggenvollkornmehl|g'), amount(1000, 'g'));
	assert.match(changed, /@Roggenvollkornmehl\{413%g\}[^]*@Roggenvollkornmehl\{587%g\}/);
	assert.equal(rest(changed), rest(text));
	assert.deepEqual(
		list(changed).filter((food) => !food.startsWith('Roggen')),
		list(text).filter((food) => !food.startsWith('Roggen'))
	);
});

test('an amount changed while the recipe is shown larger is what one then sees', () => {
	const changed = changeFood('@Mehl{200%g} und @Salz{5%g}', 'Mehl|g', amount(1000, 'g'), 3);
	assert.deepEqual(list(changed, 3), ['Mehl 1000\u00a0g', 'Salz 15\u00a0g']);
});

test('ranges, other units and fixed amounts', () => {
	assert.equal(changeFood('@Wasser{50%g}', 'Wasser|g', amount(40, 'g', 60)), '@Wasser{40-60%g}');
	assert.equal(
		changeFood('@Knoblauch{1}(weich)', 'Knoblauch|', amount(3, 'Zehen')),
		'@Knoblauch{3%Zehen}(weich)'
	);
	assert.equal(changeFood('@Lorbeer{=1}', 'Lorbeer|', amount(2, ''), 4), '@Lorbeer{=2}');
	assert.equal(
		changeFood('@Pfeffer|Pfeffers{1/4%TL}', 'Pfeffer|TL', amount(1.5, 'TL')),
		'@Pfeffer|Pfeffers{1.5%TL}'
	);
});

test('what the parser does not count stays untouched', () => {
	const text = '-- @Mehl{1%g}\n@Mehl{200%g} [- @Mehl{2%g} -] und @Salz{etwas}.\n\n> Sonst @Mehl{3%g}.\n';
	const expected = text.replace('200', '300');
	assert.equal(changeFood(text, 'Mehl|g', amount(300, 'g')), expected);
	assert.equal(changeServings(scaleText(text, 1.5), 1), `---\nservings: 1\n---\n\n${expected}`);
});

test('the servings are changed where they stand, or added', () => {
	const servings = (text: string) => read(changeServings(text, 2)).servings;
	for (const text of ['---\ntitle: X\nservings: 4 Personen\n---\nA', '---\ntitle: X\n---\nA', 'A']) {
		assert.equal(servings(text), 2, text);
		assert.equal(read(changeServings(text, 2)).title, read(text).title);
	}
});
