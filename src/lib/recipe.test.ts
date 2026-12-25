import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { show } from './amount.ts';
import { check } from './check.ts';
import { highlight } from './highlight.ts';
import { factorFor, read, type Recipe } from './recipe.ts';

const file = (name: string) => readFileSync(`tests/recipes/${name}.cook`, 'utf8');

/** The shopping list as one would write it down: { Salz: "13 g" } */
const list = ({ foods }: Recipe) =>
	Object.fromEntries(foods.map(({ name, total }) => [name, total ? show(total).replace('\u00a0', ' ') : '']));

const shown = (text: string, factor?: number) => list(read(text, factor));

test('the shopping list adds up what several steps use', () => {
	assert.deepEqual(shown(file('Roggenquarkbrot')), {
		Roggenvollkornmehl: '300 g',
		Wasser: '580–600 g',
		Anstellgut: '50 g',
		Salz: '12 g',
		Roggenschrot: '300 g',
		Sonnenblumenkerne: '100 g',
		Magerquark: '75 g',
		Honig: '1 TL',
		Haferflocken: ''
	});
});

test('scaling changes every amount, but no time and no temperature', () => {
	const recipe = read(file('Erdkruste'), 2);
	assert.equal(recipe.servings, 2);
	assert.deepEqual(list(recipe), {
		Anstellgut: '100 g',
		Wasser: '1070 g',
		Salz: '26 g',
		Roggenvollkornmehl: '1210 g'
	});
	const words = recipe.steps[0].parts.map((part) => ('text' in part ? part.text : part.shown)).join('');
	assert.match(words, /Zugedeckt bei 20 °C 12\u00a0h gären lassen/);
});

test('half a recipe has half the servings, not a rounded number of them', () => {
	assert.equal(read(file('Erdkruste'), 1.5).servings, 1.5);
});

test('a fixed amount stays as it is', () => {
	assert.deepEqual(shown('@Lorbeerblatt{=1} und @Linsen{200%g}', 3), { Lorbeerblatt: '1', Linsen: '600 g' });
});

test('one food decides how much of everything, even if part of it is fixed', () => {
	const bread = file('Erdkruste');
	const factor = factorFor(bread, 'Roggenvollkornmehl|g', 1000);
	assert.equal(shown(bread, factor!).Roggenvollkornmehl, '1000 g');

	const mixed = '@Wasser{=100%ml} kochen.\n\n@Wasser{200%ml} dazugeben.';
	assert.equal(shown(mixed, factorFor(mixed, 'Wasser|ml', 500)!).Wasser, '500 ml');
	assert.equal(factorFor('@Lorbeerblatt{=1}', 'Lorbeerblatt|', 3), null);
});

test('an amount keeps the unit it was written with, however large it gets', () => {
	const text = '@Mehl{600%g} sieben.\n\n@Mehl{490%g} und @Brühe{1000%ml} dazugeben.';
	assert.deepEqual(shown(text, 1), { Mehl: '1090 g', Brühe: '1000 ml' });
	assert.deepEqual(shown(text, 2), { Mehl: '2180 g', Brühe: '2000 ml' });
});

test('different units of the same food stay apart', () => {
	const { foods } = read('@Butter{50%g} schmelzen.\n\n@Butter{1%EL} dazugeben.');
	assert.deepEqual(
		foods.map(({ total }) => total?.unit),
		['g', 'EL']
	);
});

test('kitchen amounts read like in a cookbook', () => {
	const amounts = '@a{0.25%TL} @b{1.5%EL} @c{0.33} @d{2} @e{0.05%TL} @f{1.25%kg} @g{333.3%g}';
	assert.deepEqual(Object.values(shown(amounts)), ['¼ TL', '1½ EL', '⅓', '2', '< ⅛ TL', '1.3 kg', '333 g']);
});

test('one heading is one step, and notes without a step get no number', () => {
	const recipe = read(
		'> Vorher lesen.\n\n== Kochen ==\n\nErst dies.\n\nDann das.\n\n> Achtung.\n\n== Tipps ==\n\n> Gut einfrieren.'
	);
	assert.deepEqual(recipe.intro, ['Vorher lesen.']);
	assert.deepEqual(
		recipe.steps.map(({ number, title, notes }) => [number, title, notes]),
		[[1, 'Kochen', ['Achtung.']]]
	);
	assert.deepEqual(recipe.extras, [{ title: 'Tipps', notes: ['Gut einfrieren.'] }]);
});

test('without headings, every paragraph is a step', () => {
	assert.equal(read('Zwiebeln schneiden.\n\nAnbraten.').steps.length, 2);
});

test('a sentence can bend a name, the shopping list does not', () => {
	const { steps, foods } = read('Mit @schwarzer Pfeffer|schwarzem Pfeffer{0.25%TL} würzen.');
	assert.equal(steps[0].parts.map((part) => 'shown' in part && part.shown)[1], 'schwarzem Pfeffer');
	assert.equal(foods[0].name, 'schwarzer Pfeffer');
});

test('one unreadable recipe does not spoil the next', () => {
	assert.equal(read('@{2}').readable, false);
	assert.deepEqual(shown('@Mehl{200%g}'), { Mehl: '200 g' });
});

test('the example recipes are fine, and typical mistakes are named', () => {
	for (const name of ['Erdkruste', 'Kartoffelsuppe', 'Roggenquarkbrot', 'Gefüllte Paprika', 'Pfannkuchen']) {
		assert.deepEqual(check(read(file(name))), [], name);
	}
	assert.equal(check(read('')).length, 2);
	assert.match(check(read('---\ntitle: X\n---\n@Mehl{1,5%kg}'))[0], /a point instead of the comma/);
	assert.match(check(read('---\ntitle: X\n---\n~{5%min} braten, ~{10%min} ruhen.'))[0], /several times/);
});

test('temperatures and durations stand out in running text', () => {
	const found = highlight('Bei 20-22 °C, dann 60-70 min. 3 mittlere Zwiebeln, 2 hacken.').filter(
		({ kind }) => kind !== 'text'
	);
	assert.deepEqual(found, [
		{ kind: 'heat', text: '20–22\u00a0°C' },
		{ kind: 'time', text: '60–70\u00a0min' }
	]);
});
