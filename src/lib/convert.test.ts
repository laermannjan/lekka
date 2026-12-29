import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { show } from './amount.ts';
import { follow, narrow, type Conversion } from './convert.ts';
import { mentions, read } from './recipe.ts';
import { scaleText } from './write.ts';

// 240 g and 300 g of water, then 40–60 g more, however much the dough takes
const bread = readFileSync('tests/recipes/Roggenquarkbrot.cook', 'utf8');
const water = 'Wasser|g';
const written: Conversion = { factor: 1, chosen: {} };

const cook = (text: string, { factor, chosen }: Conversion) => read(narrow(text, chosen), factor);
const list = (text: string, how: Conversion) =>
	Object.fromEntries(
		cook(text, how).foods.map(({ name, total }) => [name, total ? show(total).replace('\u00a0', ' ') : ''])
	);
const last = (how: Conversion) => {
	const amounts = mentions(cook(bread, how).steps, 'food').filter(({ name }) => name === 'Wasser');
	return show(amounts.at(-1)!.amount!).replace('\u00a0', ' ');
};

test('an amount the recipe allows for changes nothing but that food', () => {
	const chosen = follow(bread, written, water, 590)!;
	assert.equal(chosen.factor, 1);
	assert.equal(last(chosen), '50 g');
	assert.deepEqual(list(bread, chosen), { ...list(bread, written), Wasser: '590 g' });

	// Whoever changes their mind still has the whole range
	const more = follow(bread, chosen, water, 600)!;
	assert.equal(more.factor, 1);
	assert.equal(last(more), '60 g');
	assert.equal(
		scaleText(narrow(bread, more.chosen), more.factor),
		bread.replace('@Wasser{40-60%g}', '@Wasser{60%g}')
	);
});

test('outside of a range, everything follows, and the range is one number as well', () => {
	const more = follow(bread, written, water, 700)!;
	assert.deepEqual([list(bread, more).Wasser, list(bread, more).Roggenvollkornmehl], ['700 g', '350 g']);
	assert.equal(last(more), '70 g');
	const less = follow(bread, written, water, 290)!;
	assert.deepEqual([list(bread, less).Wasser, list(bread, less).Roggenvollkornmehl], ['290 g', '150 g']);
	assert.equal(last(less), '20 g');

	// It stays one when another food decides
	const other = follow(bread, more, 'Roggenvollkornmehl|g', 600)!;
	assert.equal(list(bread, other).Wasser, '1200 g');
	const saved = scaleText(narrow(bread, other.chosen), other.factor);
	assert.deepEqual(list(saved, written), list(bread, other));
	assert.match(saved, /@Wasser\{120%g\}\(30 °C\)/);
});

test('some amounts are out of reach, and what is not a range any more does no harm', () => {
	assert.equal(follow('@Wasser{=100%ml} und @Wasser{50-80%ml}', written, 'Wasser|ml', 90), null);
	assert.equal(narrow('@Wasser{50%g}', { [water]: 0.5 }), '@Wasser{50%g}');
	assert.equal(narrow('etwa ~10 min', { [water]: 0.5 }), 'etwa ~10 min');
});
