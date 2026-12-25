import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { Conflict, fileName } from '../api.ts';
import { Cookbook } from './cookbook.ts';

let folder: string;
let cookbook: Cookbook;

beforeEach(() => {
	folder = mkdtempSync(join(tmpdir(), 'lekka-'));
	cookbook = new Cookbook(folder);
});
afterEach(() => rmSync(folder, { recursive: true }));

test('a saved recipe is a plain file, and nothing else is left behind', () => {
	cookbook.save('Gefüllte Paprika', 'Text ä', null);
	assert.deepEqual(readdirSync(folder), ['Gefüllte Paprika.cook']);
	assert.equal(readFileSync(join(folder, 'Gefüllte Paprika.cook'), 'utf8'), 'Text ä');
});

test('files that others put into the folder are part of the cookbook', () => {
	writeFileSync(join(folder, 'Suppe.cook'), 'Kochen.');
	writeFileSync(join(folder, 'Notizen.txt'), 'Kein Rezept.');
	assert.deepEqual(
		cookbook.list().map(({ name, text }) => [name, text]),
		[['Suppe', 'Kochen.']]
	);
});

test('nobody overwrites or deletes what somebody else changed in the meantime', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	writeFileSync(join(folder, 'Suppe.cook'), 'von jemand anderem');

	const conflict = (error: unknown) =>
		error instanceof Conflict && error.current?.text === 'von jemand anderem';
	assert.throws(() => cookbook.save('Suppe', 'meins', version), conflict);
	assert.throws(() => cookbook.remove('Suppe', version), conflict);
	assert.equal(cookbook.read('Suppe')?.text, 'von jemand anderem');
});

test('a new recipe does not replace one with the same name', () => {
	cookbook.save('Suppe', 'alt', null);
	assert.throws(() => cookbook.save('Suppe', 'neu', null), Conflict);
});

test('a recipe that was deleted in the meantime does not come back by itself', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	cookbook.remove('Suppe', version);
	assert.throws(
		() => cookbook.save('Suppe', 'neu', version),
		(error) => error instanceof Conflict && !error.current
	);
});

test('any title makes a name that the folder accepts', () => {
	assert.equal(fileName(' Brot/Brötchen:  hell? '), 'Brot Brötchen hell');
	for (const title of ['../../etc/passwd', '.versteckt', 'a\\b', 'zwei\nZeilen']) {
		assert.doesNotThrow(() => cookbook.save(fileName(title), 'x', null), title);
	}
});

test('names cannot lead out of the folder', () => {
	for (const name of ['../fremd', 'a/b', '..', '.versteckt', '', 'a\\b', 'a\0']) {
		assert.throws(() => cookbook.read(name), /not a file name/, name);
		assert.throws(() => cookbook.save(name, 'x', null), /not a file name/, name);
	}
	assert.throws(() => cookbook.picture('../bild.jpg'), /not a file name/);
	assert.equal(cookbook.picture('geheim.txt'), null);
});
