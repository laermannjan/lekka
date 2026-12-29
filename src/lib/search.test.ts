import assert from 'node:assert/strict';
import { test } from 'node:test';
import { read } from './recipe.ts';
import { search } from './search.ts';

const recipes = [
	'---\ntitle: Käsekuchen\ntags: [dessert]\n---\n@Magerquark{500%g} backen.',
	'---\ntitle: Quarkbrot\ntags: [brot]\n---\n@Mehl{500%g} backen.',
	'---\ntitle: Baguette\ntags: [brot, quark]\n---\n@Mehl{500%g} backen.'
].map((text) => ({ recipe: read(text) }));

const find = (query: string) =>
	search(recipes, query).map(({ item, food }) => item.recipe.title + (food ? ` (${food})` : ''));

test('titles come first, then tags, then foods, and only those are named', () => {
	assert.deepEqual(find('quark'), ['Quarkbrot', 'Baguette', 'Käsekuchen (Magerquark)']);
	assert.deepEqual(find('brot'), ['Quarkbrot', 'Baguette']);
});

test('case, accents and spaces around do not matter', () => {
	assert.deepEqual(find(' KASE '), ['Käsekuchen']);
	assert.deepEqual(find('käse'), ['Käsekuchen']);
	assert.deepEqual(find('linsen'), []);
	assert.equal(find('').length, 3);
});
