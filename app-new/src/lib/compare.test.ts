import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compare } from './compare.ts';
import { read } from './recipe.ts';

const now = `---
title: Pancakes
servings: 4
---

== Mix ==

Mix @flour{125%g}, @milk{250%ml} and @salt{}.

== Fry ==

Fry in @butter{1%EL}.
`;
const differences = (change: (text: string) => string) => compare(read(change(now)), read(now));

test('an earlier version says what is different about it', () => {
	assert.deepEqual(
		differences((text) => text),
		[]
	);
	assert.deepEqual(
		differences((text) =>
			text.replace('250', '300').replace('Pancakes', 'Crêpes').replace('servings: 4', 'servings: 1.5')
		),
		['“Crêpes” instead of “Pancakes”', 'for 1½ instead of 4', '300\u00a0ml milk instead of 250\u00a0ml']
	);
	assert.deepEqual(
		differences((text) => text.replace('@milk{250%ml}', '@water{1%l}').replace('@salt{}', '@salt{1%TL}')),
		['with water', 'another amount of salt', 'without milk']
	);
	assert.deepEqual(
		differences((text) => text.replace('Fry in', 'Bake in')),
		['“Fry” in other words']
	);
	assert.deepEqual(
		differences((text) => text.replace('== Fry ==', '== Bake ==')),
		['with step “Bake”', 'without step “Fry”']
	);
});
