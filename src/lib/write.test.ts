import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { show, type Amount } from './amount.ts';
import { read } from './recipe.ts';
import { changeFood, changeServings, scaleText } from './write.ts';

const files = readdirSync('tests/recipes').filter((file) => file.endsWith('.cook'));
const load = (file: string) => readFileSync(`tests/recipes/${file}`, 'utf8');
const foreign = readFileSync('tests/foreign/Bean stew.cook', 'utf8');

const total = (text: string, key: string, factor?: number) =>
	read(text, factor).foods.find((food) => food.key === key)?.total;
const list = (text: string, factor?: number) =>
	read(text, factor).foods.map(({ name, total }) => `${name} ${total ? show(total) : ''}`);
const amount = (low: number, unit: string, high = low): Amount => ({ low, high, unit });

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
	const changed = changeFood(foreign, 'bicarbonate of soda|tsp', amount(1, 'tsp'));
	assert.equal(changed, foreign.replace('soda{1/2%tsp}', 'soda{1%tsp}'));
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

test('a range takes up the difference before any fixed amount has to change', () => {
	// 240 g for the starter, 300 g for the soaker, and 40–60 g for the dough
	const water = (low: number, high = low) => {
		const changed = changeFood(load('Roggenquarkbrot.cook'), 'Wasser|g', amount(low, 'g', high));
		return changed.match(/@Wasser\{[^}]*/g)!.map((mark) => mark.slice(8, -2));
	};
	assert.deepEqual(water(600), ['240', '300', '60']);
	assert.deepEqual(water(590), ['240', '300', '50']);
	assert.deepEqual(water(580, 590), ['240', '300', '40-50']);
	assert.deepEqual(water(1200), ['480', '600', '120']);
	assert.deepEqual(water(290), ['120', '150', '20']);
	assert.deepEqual(water(580, 660), ['240-264', '300-330', '40-66']);
});

test('a narrow range is never turned around by rounding', () => {
	const text = '@Ei{33%g} @Ei{33%g} @Ei{34%g}';
	const changed = read(changeFood(text, 'Ei|g', amount(110, 'g', 111)));
	assert.deepEqual(changed.foods[0].total, amount(110, 'g', 111));
	for (const { amount } of changed.foods[0].uses) assert.ok(amount!.low <= amount!.high);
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
	assert.equal(
		changeFood('@Milch{100%ml} @Milch{200%ml}', 'Milch|ml', amount(0.6, 'l')),
		'@Milch{0.2%l} @Milch{0.4%l}'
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
