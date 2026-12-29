import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { show, type Amount } from './amount.ts';
import { mentions, read } from './recipe.ts';
import { changeAmounts, changeServings, scaleText } from './write.ts';

const files = readdirSync('tests/recipes').filter((file) => file.endsWith('.cook'));
const load = (file: string) => readFileSync(`tests/recipes/${file}`, 'utf8');
const foreign = readFileSync('tests/foreign/Bean stew.cook', 'utf8');

const list = (text: string, factor?: number) =>
	read(text, factor).foods.map(({ name, total }) => `${name} ${total ? show(total) : ''}`);
const amount = (low: number, unit: string, high = low): Amount => ({ low, high, unit });
/** Changes only the amount that comes as number `at` among all foods in the text */
const changeOne = (text: string, at: number, wanted: Amount) =>
	changeAmounts(
		text,
		mentions(read(text).steps, 'food').map((_, index) => (index === at ? wanted : undefined))
	);

/** The text with every amount and the servings blanked out */
const rest = (text: string) =>
	text.replace(/(@[^@#~{}]*)\{[^}]*\}/g, '$1{}').replace(/^(>> serves|servings):.*/m, '');

test('a recipe saved at twice its size reads like the original shown at twice its size', () => {
	assert.equal(files.length, 5);
	for (const text of [...files.map(load), foreign]) {
		const { title } = read(text);
		const doubled = scaleText(text, 2);
		assert.deepEqual(list(doubled), list(text, 2), title);
		assert.equal(read(doubled).servings, read(text).servings * 2, title);
		assert.equal(rest(doubled), rest(text), title);
	}
});

test('foods in notes and comments stay untouched, and long lines are no obstacle', () => {
	assert.equal(scaleText(foreign, 2).match(/@beans\{9%kg\}|@flour\{1%tbsp\}|@salt\{99%g\}/g)?.length, 3);
	const at = mentions(read(foreign).steps, 'food').findIndex(({ name }) => name === 'bicarbonate of soda');
	const changed = changeOne(foreign, at, amount(1, 'tsp'));
	assert.equal(changed, foreign.replace('soda{1/2%tsp}', 'soda{1%tsp}'));
});

test('changing one amount changes nothing else, not even the same food in another step', () => {
	const text = load('Roggenquarkbrot.cook');
	const foods = mentions(read(text).steps, 'food');
	foods.forEach(({ name, amount: before }, index) => {
		if (!before) return;
		const wanted = amount(before.low + 1, before.unit, before.high + 2);
		const after = mentions(read(changeOne(text, index, wanted)).steps, 'food');
		assert.deepEqual(after[index].amount, wanted, name);
		assert.deepEqual(after.toSpliced(index, 1), foods.toSpliced(index, 1), name);
	});
});

test('ranges, fractions and fixed amounts', () => {
	const cases: [before: string, wanted: Amount, after: string][] = [
		['@Wasser{50%g}', amount(40, 'g', 60), '@Wasser{40-60%g}'],
		['@Wasser{40-60%g}(warm)', amount(50, 'g'), '@Wasser{50%g}(warm)'],
		['@Lorbeer{=1}', amount(2, ''), '@Lorbeer{=2}'],
		['@Pfeffer|Pfeffers{1/4%TL}', amount(1.5, 'TL'), '@Pfeffer|Pfeffers{1.5%TL}']
	];
	for (const [before, wanted, after] of cases) assert.equal(changeOne(before, 0, wanted), after);
});

test('what the parser does not count stays untouched', () => {
	const text = '-- @Mehl{1%g}\n@Mehl{200%g} [- @Mehl{2%g} -] und @Salz{etwas}.\n\n> Sonst @Mehl{3%g}.\n';
	const expected = text.replace('200', '300');
	assert.equal(changeOne(text, 0, amount(300, 'g')), expected);
	assert.equal(changeServings(scaleText(text, 1.5), 1), `---\nservings: 1\n---\n\n${expected}`);
});

test('a comma counts as a point, and only a changed amount gets one', () => {
	const text = '@Mehl{1,5%kg}, @Öl{0,5%l} und @Wasser{1,2%l}.';
	assert.equal(scaleText(text, 2), '---\nservings: 2\n---\n\n@Mehl{3%kg}, @Öl{1%l} und @Wasser{2.4%l}.');
	assert.equal(changeOne(text, 1, amount(0.75, 'l')), text.replace('0,5', '0.75'));
	assert.equal(scaleText(text, 1), text);
});

test('a tiny amount is not saved as nothing', () => {
	assert.match(scaleText('@Hefe{0.1%g}', 1 / 4), /@Hefe\{0\.025%g\}/);
	assert.match(scaleText('@Hefe{0.1%g}', 1 / 1000), /@Hefe\{0\.0001%g\}/);
});

test('what somebody wrote beside the servings stays', () => {
	const change = (line: string) => changeServings(`---\n${line}\n---\nA`, 24).split('\n')[1];
	assert.equal(change('yield: 12 Brötchen à 80 g'), 'yield: 24 Brötchen à 80 g');
	assert.equal(change('servings: für 4-6 Personen'), 'servings: für 24 Personen');
	assert.equal(change('servings: 1,5'), 'servings: 24');
	assert.equal(change('servings: ein Blech'), 'servings: 24');
	assert.equal(change('servings:'), 'servings: 24');
});

test('the servings are changed where they stand, or added', () => {
	const servings = (text: string) => read(changeServings(text, 2)).servings;
	const texts = [
		'---\ntitle: X\nservings: 4 Personen\n---\nA',
		'---\ntitle: X\nservings : 4\n---\nA',
		'---\ntitle: X\nserves: 4\n---\nA',
		'---\ntitle: X\nyield: 12 rolls\nservings: 4\n---\nA',
		'---\ntitle: X\n---\nA',
		'>> title: X\n>> servings: 4\n\nA',
		'>> title: X\n\nA',
		'A'
	];
	for (const text of texts) {
		assert.equal(servings(text), 2, text);
		assert.equal(read(changeServings(text, 2)).title, read(text).title);
	}
});
