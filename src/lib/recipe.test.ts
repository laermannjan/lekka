import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { lessPortions, morePortions, readAmount, show, showPortions } from './amount.ts';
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
	const recipe = read('@Lorbeerblatt{=1} und @Linsen{200%g}, dann @Wasser{=1%l} und @Wasser{2%l}', 3);
	assert.deepEqual(list(recipe), { Lorbeerblatt: '1', Linsen: '600 g', Wasser: '7 l' });
	// Only the bay leaf has nothing one could convert by
	assert.deepEqual(
		recipe.foods.map(({ fixed }) => fixed),
		[true, false, false]
	);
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

test('amounts read like in a cookbook, at any size', () => {
	const cases: [written: string, once: string, twice: string][] = [
		['1/2%TL', '½ TL', '1 TL'],
		['0.25%TL', '¼ TL', '½ TL'],
		['1 1/2%EL', '1½ EL', '3 EL'],
		['1/4-1/2%TL', '¼–½ TL', '½–1 TL'],
		['0.33', '⅓', '⅔'],
		['3', '3', '6'],
		['0.05%TL', '< ⅛ TL', '⅛ TL'],
		['0.25%l', '0.25 l', '0.5 l'],
		['1/8%l', '0.125 l', '0.25 l'],
		['2.2%kg', '2.2 kg', '4.4 kg'],
		['333.3%g', '333 g', '667 g'],
		['7.3%g', '7.5 g', '14.5 g'],
		['40-60%g', '40–60 g', '80–120 g'],
		['0.2%Liter', '0.2 Liter', '0.4 Liter'],
		['0.35%L', '0.35 L', '0.7 L'],
		['1.25%dl', '1.25 dl', '2.5 dl'],
		['0.4%Kilo', '0.4 Kilo', '0.8 Kilo'],
		['12.5%Gramm', '12.5 Gramm', '25 Gramm'],
		['0-1', '0–1', '0–2'],
		['1,5%kg', '1.5 kg', '3 kg'],
		['1,5-2,5 %kg', '1.5–2.5 kg', '3–5 kg'],
		['=1,5%kg', '1.5 kg', '1.5 kg'],
		['1.000%g', '1 g', '2 g'],
		['=1', '1', '1'],
		['etwas', '', '']
	];
	for (const [written, once, twice] of cases) {
		assert.deepEqual([shown(`@x{${written}}`).x, shown(`@x{${written}}`, 2).x], [once, twice], written);
	}
	for (const time of ['1 1/2%h', '1,5%h']) {
		assert.deepEqual(read(`~{${time}}`).steps[0].parts, [{ kind: 'timer', text: '1½\u00a0h' }]);
	}
});

test('a tiny amount never becomes nothing', () => {
	const text = '@Hefe{0.1%g} und @Safran{1/8%TL}';
	assert.deepEqual(shown(text, 1 / 4), { Hefe: '0.025 g', Safran: '< ⅛ TL' });
	assert.deepEqual(shown(text, 1 / 1000), { Hefe: '0.0001 g', Safran: '< ⅛ TL' });
});

test('an amount that Lekka cannot convert says so', () => {
	const states = (factor?: number) => read('@Mehl{20g}(gesiebt) @Salz{etwas}', factor).foods;
	const state = (factor?: number) => states(factor).map(({ uses }) => uses[0].state);
	assert.deepEqual(state(), ['20g, gesiebt', 'etwas']);
	assert.deepEqual(state(2), ['20g, not converted, gesiebt', 'etwas']);
});

test('a recipe by somebody who does not know Lekka', () => {
	const recipe = read(readFileSync('tests/foreign/Bean stew.cook', 'utf8'));
	assert.equal(recipe.servings, 6);
	assert.deepEqual(
		recipe.steps.map(({ title }) => title),
		['Beans', 'Stew']
	);
	assert.deepEqual(
		recipe.foods.map(({ name, total }) =>
			`${name} ${total ? show(total).replace('\u00a0', ' ') : ''}`.trim()
		),
		[
			'dried beans 1.2 kg',
			'water 2.75 l',
			'bicarbonate of soda ½ tsp',
			'vegetable stock 0.125 l',
			'onions 2–3',
			'garlic 1½ cloves',
			'olive oil',
			'flour 1½ tbsp',
			'water 850–1000 ml',
			'salt',
			'bay leaf 1'
		]
	);
});

test('the servings are read from whatever stands there', () => {
	const servings = (line: string) => {
		const { servings, uncounted } = read(`---\n${line}\n---\nA`);
		return uncounted ? null : servings;
	};
	assert.equal(servings('servings: für 4 Personen'), 4);
	assert.equal(servings('servings: 4-6'), 4);
	assert.equal(servings('servings: 1.5'), 1.5);
	assert.equal(servings('serves: 3'), 3);
	assert.equal(servings('servings: ein Blech'), null);
	assert.equal(servings('title: X'), null);
});

test('a tick stays with its step, even if another one is added before it', () => {
	const key = (text: string, number: number) => read(text).steps[number - 1].key;
	const before = '== Backen ==\n\nA\n\n== Ruhen ==\n\nB\n\n== Backen ==\n\nC';
	const after = `== Vorheizen ==\n\nNeu\n\n${before}`;
	for (const number of [1, 2, 3]) assert.equal(key(after, number + 1), key(before, number));
	assert.notEqual(key(before, 1), key(before, 3));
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

test('a text with a mistake says where it is, and what helps', () => {
	const start = '---\ntitle: ~5 Minuten Nudeln\n---\n\n== Kochen ==\n\n';
	const hint = (text: string) => check(read(start + text)).missing.join();
	const line = '@Nudeln{500%g} ca. 1.5 h einweichen. Dann etwa ~10 min kochen. Abgießen.';
	assert.match(hint(line), /^“Dann etwa ~10 min kochen\.” cannot be read\. After ~ .* a time/);
	assert.equal(hint(line.replaceAll(' ', '\r\n')).split('”')[0], '“~10');
	assert.match(hint('In den #{} geben.'), /a name after @ and #/);
	assert.match(hint('@{2} und @Salz{}'), /a name after @ and #/);
	for (const amount of ['1/0%g', '%g', '=']) assert.match(hint(`@Mehl{${amount}}`), /is no number/, amount);
	assert.match(hint('@a|b|c{}'), /does not belong there/);
	assert.equal(hint('Bei ~ 180 °C ~{10%min} an @ und # vorbei.'), '');
});

test('a mistake in the head says so, instead of losing the title and the servings', () => {
	const hint = (head: string) => check(read(`---\n${head}\n---\n\n@Mehl{1%kg} sieben.`)).missing.join();
	assert.equal(
		hint('servings: 4\ntitle: Nudeln: schnell'),
		'“title: Nudeln: schnell” cannot be read. There is one colon too many.'
	);
	assert.match(hint('title: Nudeln\r\nsource: Kochbuch: Seite 3\r'), /^“source: Kochbuch: Seite 3” .* colon/);
	assert.match(hint('title: Nudeln\ntags: [schnell'), /each line has to look like/);
	assert.match(hint('title: Nudeln\ntitle: Pasta'), /each line has to look like/);
	assert.equal(hint('title: 10:30 Uhr\nsource: https://example.com/a'), '');
	assert.equal(hint('title: "Nudeln: schnell"'), '');
});

test('any number of unreadable texts does not spoil the next', () => {
	for (let i = 0; i < 1000; i++) assert.ok(read(`Etwa ~${i} min kochen.`).broken);
	assert.deepEqual(shown('@Mehl{200%g}'), { Mehl: '200 g' });
});

test('the example recipes are fine, and typical mistakes are named', () => {
	for (const name of ['Erdkruste', 'Kartoffelsuppe', 'Roggenquarkbrot', 'Gefüllte Paprika', 'Pfannkuchen']) {
		assert.deepEqual(check(read(file(name))), { missing: [], advice: [] }, name);
	}
	const problems = (text: string) => check(read(`---\ntitle: X\nservings: 1\n---\n${text}`)).advice;
	assert.equal(check(read('')).missing.length, 2);
	assert.match(problems('~{5%min} braten, ~{10%min} ruhen.')[0], /several times/);
	for (const amount of ['1,5kg', '200g', '½%TL']) {
		assert.match(problems(`@Mehl{${amount}}`)[0], /Mehl will not be converted/, amount);
	}
	assert.deepEqual(problems('@Salz{etwas} in @Wasser{}(50 °C) lösen.'), []);
});

test('temperatures and durations stand out in running text', () => {
	const found = highlight(
		'Bei 20-22 °C, dann 60-70 min, 1,5 h oder 1.5-2.5 h. 3 mittlere Zwiebeln, 2 hacken.'
	).filter(({ kind }) => kind !== 'text');
	assert.deepEqual(found, [
		{ kind: 'heat', text: '20–22\u00a0°C' },
		{ kind: 'time', text: '60–70\u00a0min' },
		{ kind: 'time', text: '1,5\u00a0h' },
		{ kind: 'time', text: '1.5–2.5\u00a0h' }
	]);
});

test('portions go up and down in steps that somebody would eat', () => {
	const up = [0.25];
	while (up.length < 8) up.push(morePortions(up.at(-1)!));
	assert.deepEqual(up.map(showPortions), ['¼', '½', '1', '1½', '2', '3', '4', '5']);
	assert.deepEqual(up.slice(1).map(lessPortions), up.slice(0, -1));
	assert.equal(lessPortions(0.25), null);

	// 240 g of flour instead of 300 g make 0.8 of a loaf, and the next tap leads back to a whole one
	assert.deepEqual([0.8, 2.6, 0.8 * 3].map(showPortions), ['0.8', '2.6', '2.4']);
	assert.deepEqual([morePortions(0.8), lessPortions(0.8)], [1, 0.5]);
	assert.deepEqual([morePortions(2.6), lessPortions(2.6)], [3, 2]);
	assert.equal(morePortions(3 - 1e-9), 4);
});

test('a field takes a number or a range, with a point or a comma', () => {
	const read = (typed: string) => {
		const amount = readAmount(typed, 'g');
		return amount && [amount.low, amount.high];
	};
	assert.deepEqual(read('1,5'), [1.5, 1.5]);
	assert.deepEqual(read(' 1.5 – 2,5 '), [1.5, 2.5]);
	assert.deepEqual(read('580-600'), [580, 600]);
	assert.deepEqual(read('0–1'), [0, 1]);
	for (const typed of ['', '0', '0–0', '700–600', '1–2–3', '-5', '5-', 'viel'])
		assert.equal(read(typed), null, typed);
});
