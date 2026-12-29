import assert from 'node:assert/strict';
import fs, {
	chmodSync,
	existsSync,
	mkdirSync,
	mkdtempSync,
	readdirSync,
	readFileSync,
	rmSync,
	statSync,
	symlinkSync,
	writeFileSync
} from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, mock, test } from 'node:test';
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
		cookbook.list().recipes.map(({ name, text }) => [name, text]),
		[['Suppe', 'Kochen.']]
	);
});

test('one unreadable file does not hide the others', () => {
	mkdirSync(join(folder, 'Ordner.cook'));
	symlinkSync('/nowhere.cook', join(folder, 'Weg.cook'));
	symlinkSync('/nowhere.jpg', join(folder, 'Weg.jpg'));
	symlinkSync('Kreis.jpg', join(folder, 'Kreis.jpg'));
	cookbook.save('Suppe', 'Kochen.', null);
	assert.deepEqual(cookbook.pictures(), {});
	const { recipes, unreadable } = cookbook.list();
	assert.deepEqual(
		recipes.map(({ name }) => name),
		['Suppe']
	);
	assert.deepEqual(unreadable.sort(), ['Ordner.cook', 'Weg.cook']);
});

test('an old file from Windows keeps its umlauts', () => {
	writeFileSync(join(folder, 'Klöße.cook'), Buffer.from('Klöße für 4, 200 °C', 'latin1'));
	const { text, version } = cookbook.read('Klöße')!;
	assert.equal(text, 'Klöße für 4, 200 °C');
	cookbook.save('Klöße', `${text}!`, version);
	assert.equal(readFileSync(join(folder, 'Klöße.cook'), 'utf8'), 'Klöße für 4, 200 °C!');
});

test('saving leaves the permissions of a file alone', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	const path = join(folder, 'Suppe.cook');
	chmodSync(path, 0o664);
	cookbook.save('Suppe', 'neu', version);
	assert.equal(statSync(path).mode & 0o777, 0o664);
});

test('a full disk leaves the old recipe, also in a file of somebody else', (context) => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	const path = join(folder, 'Suppe.cook');
	context.mock.method(process as { getuid(): number }, 'getuid', () => statSync(path).uid + 1);
	const write = fs.writeFileSync;
	const full = context.mock.method(fs, 'writeFileSync', (file: string, text: string) => {
		write(file, text.slice(0, 2));
		if (text.length > 3) throw new Error('ENOSPC');
		write(file, text);
	});
	syncBuiltinESMExports();
	assert.throws(() => cookbook.save('Suppe', 'viel zu lang', version), /ENOSPC/);
	full.mock.restore();
	syncBuiltinESMExports();
	assert.equal(readFileSync(path, 'utf8'), 'alt');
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
	const data = new Uint8Array(1);
	for (const change of [
		() => cookbook.picture('../bild.jpg'),
		() => cookbook.savePicture('../bild.jpg', data),
		() => cookbook.removePicture('../bild.jpg')
	]) {
		assert.throws(change, /not a file name/);
	}
	assert.equal(cookbook.picture('geheim.txt'), null);
});

/** Pictures that hold nothing but a word, to tell them apart */
const draw = (pictures: Record<string, string>) => {
	for (const [file, word] of Object.entries(pictures)) cookbook.savePicture(file, Buffer.from(word));
};
const drawn = () =>
	Object.fromEntries(
		Object.keys(cookbook.pictures())
			.sort()
			.map((file) => [file, String(cookbook.picture(file)!.data)])
	);

test('pictures go with their steps', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	draw({ 'Suppe.jpg': 'fertig', 'Suppe.1.jpg': 'eins', 'Suppe.2.jpg': 'zwei', 'Suppe.3.jpg': 'drei' });
	draw({ 'Suppe mit Speck.1.jpg': 'fremd' });

	// The first two change places, the third is gone
	const after = cookbook.save('Suppe', 'neu', version, [2, 1, null]);
	const others = { 'Suppe.jpg': 'fertig', 'Suppe mit Speck.1.jpg': 'fremd' };
	assert.deepEqual(drawn(), { ...others, 'Suppe.1.jpg': 'zwei', 'Suppe.2.jpg': 'eins' });

	const astray = ['../a' as unknown as number];
	assert.throws(() => cookbook.save('Suppe', 'x', after.version, astray), /not a file name/);
	cookbook.remove('Suppe', after.version);
	assert.deepEqual(readdirSync(folder), ['.versions', 'Suppe mit Speck.1.jpg']);
});

test('a refused change leaves the pictures alone', () => {
	cookbook.save('Suppe', 'alt', null);
	draw({ 'Suppe.1.jpg': 'eins' });
	assert.throws(() => cookbook.save('Suppe', 'neu', 'other', [null]), Conflict);
	assert.throws(() => cookbook.remove('Suppe', 'other'), Conflict);
	assert.deepEqual(drawn(), { 'Suppe.1.jpg': 'eins' });
});

test('there is one picture for each place, and its stamp changes with it', () => {
	draw({ 'Suppe.png': 'alt' });
	const stamp = cookbook.pictures()['Suppe.png'];
	draw({ 'Suppe.jpg': 'neu' });
	assert.deepEqual(drawn(), { 'Suppe.jpg': 'neu' });
	draw({ 'Suppe.png': 'älter' });
	assert.notEqual(cookbook.pictures()['Suppe.png'], stamp);
	assert.throws(() => draw({ 'Suppe.cook': 'x' }), /not a picture/);
	assert.throws(() => draw({ 'Suppe.png': '' }), /not a picture/);
});

/** Days pass, and every call is a moment later than the one before. */
function calendar() {
	mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-01T12:00') });
	return (days: number) => mock.timers.tick(days * 24 * 60 * 60 * 1000);
}
afterEach(() => mock.timers.reset());

const texts = () => cookbook.versions().map(({ name, text }) => `${name}: ${text}`);

test('whatever is changed or deleted can be brought back, with its pictures', () => {
	const wait = calendar();
	const { version } = cookbook.save('Suppe', 'erste', null);
	assert.deepEqual(cookbook.latest(), {});
	draw({ 'Suppe.1.jpg': 'eins', 'Suppe.2.png': 'zwei' });
	wait(1);
	const second = cookbook.save('Suppe', 'zweite', version, [2, null]);
	assert.deepEqual(drawn(), { 'Suppe.2.jpg': 'eins' });
	wait(1);
	cookbook.remove('Suppe', second.version);
	assert.deepEqual(drawn(), {});
	assert.deepEqual(texts().slice(0, 2), ['Suppe: zweite', 'Suppe: erste']);

	const [deleted, first] = cookbook.versions();
	assert.equal(cookbook.latest().Suppe, deleted.id);
	assert.equal(new Date(deleted.time).getDate(), 3);
	assert.deepEqual(Object.keys(first.pictures).sort(), ['Suppe.1.jpg', 'Suppe.2.png']);
	assert.equal(String(cookbook.picture('Suppe.2.png', first)!.data), 'zwei');

	const back = cookbook.restore('Suppe', first.id, null);
	assert.equal(back.text, 'erste');
	assert.deepEqual(drawn(), { 'Suppe.1.jpg': 'eins', 'Suppe.2.png': 'zwei' });

	// Where one is now is no earlier version, and what was there before can be brought back as well
	assert.ok(!cookbook.versions().some(({ id }) => id === first.id));
	cookbook.restore('Suppe', deleted.id, back.version);
	assert.equal(cookbook.read('Suppe')?.text, 'zweite');
	assert.deepEqual(drawn(), { 'Suppe.2.jpg': 'eins' });
	assert.equal(cookbook.latest().Suppe, cookbook.versions()[0].id);
	assert.equal(texts()[0], 'Suppe: erste');
});

test('going back and forth does not fill the disk', () => {
	const a = cookbook.save('Suppe', 'a', null);
	const b = cookbook.save('Suppe', 'b', a.version);
	for (let i = 0; i < 5; i++) {
		cookbook.restore('Suppe', cookbook.latest().Suppe, b.version);
		cookbook.restore('Suppe', cookbook.latest().Suppe, a.version);
	}
	assert.equal(readdirSync(join(folder, '.versions', 'Suppe')).length, 2);
});

test('asking for the same thing twice does it once', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	const saved = cookbook.save('Suppe', 'neu', version);
	assert.deepEqual(cookbook.save('Suppe', 'neu', version), saved);
	cookbook.remove('Suppe', saved.version);
	cookbook.remove('Suppe', saved.version);
	const { Suppe } = cookbook.latest();
	const back = cookbook.restore('Suppe', Suppe, null);
	assert.deepEqual(cookbook.restore('Suppe', Suppe, null), back);
	assert.equal(back.text, 'neu');
});

test('going back does not run over what somebody else has just written', () => {
	const { version } = cookbook.save('Suppe', 'alt', null);
	const mine = cookbook.save('Suppe', 'meins', version);
	writeFileSync(join(folder, 'Suppe.cook'), 'von jemand anderem');
	assert.throws(() => cookbook.restore('Suppe', cookbook.latest().Suppe, mine.version), Conflict);

	// Whoever decides to overwrite it finds it among the versions
	const { version: theirs } = cookbook.read('Suppe')!;
	cookbook.save('Suppe', 'doch meins', theirs);
	assert.equal(texts()[0], 'Suppe: von jemand anderem');
});

test('versions go after their time', () => {
	const wait = calendar();
	cookbook = new Cookbook(folder, 7);
	const { version } = cookbook.save('Suppe', 'erste', null);
	const second = cookbook.save('Suppe', 'zweite', version);
	wait(5);
	cookbook.save('Suppe', 'dritte', second.version);
	assert.deepEqual(texts(), ['Suppe: zweite', 'Suppe: erste']);
	wait(3);
	assert.deepEqual(texts(), ['Suppe: zweite']);
	wait(5);
	assert.deepEqual(texts(), []);
	assert.deepEqual(readdirSync(join(folder, '.versions')), []);
	assert.equal(cookbook.read('Suppe')?.text, 'dritte');
});

test('a version is the same to the byte, and foreign files among them do no harm', () => {
	const windows = Buffer.from('Klöße für 4\r\n', 'latin1');
	writeFileSync(join(folder, 'Klöße.cook'), windows);
	chmodSync(join(folder, 'Klöße.cook'), 0o664);
	cookbook.remove('Klöße', cookbook.read('Klöße')!.version);
	writeFileSync(join(folder, '.versions', '.DS_Store'), 'x');
	mkdirSync(join(folder, '.versions', 'Fremd', 'Ordner'), { recursive: true });
	mkdirSync(join(folder, 'Klöße.cook'));
	assert.equal(cookbook.versions().length, 1);
	rmSync(join(folder, 'Klöße.cook'), { recursive: true });

	const { id, text } = cookbook.versions()[0];
	assert.equal(text, 'Klöße für 4\r\n');
	cookbook.restore('Klöße', id, null);
	assert.deepEqual(readFileSync(join(folder, 'Klöße.cook')), windows);
	assert.equal(statSync(join(folder, 'Klöße.cook')).mode & 0o777, 0o664);
	assert.ok(existsSync(join(folder, '.versions', 'Fremd', 'Ordner')));

	assert.throws(() => cookbook.restore('../fremd', id, null), /not a file name/);
	assert.throws(() => cookbook.restore('Klöße', '../..', null), /no version/);
	assert.throws(() => cookbook.picture('x.jpg', { name: '..', id }), /not a file name/);
});

test('a recipe with a number at the end keeps its own picture', () => {
	const { version } = cookbook.save('Brot v2', 'alt', null);
	cookbook.save('Brot v2.1', 'anderes', null);
	draw({ 'Brot v2.1.jpg': 'fertiges v2.1', 'Brot v2.2.jpg': 'Schritt 2 von v2' });
	const after = cookbook.save('Brot v2', 'neu', version, [2, 3]);
	assert.deepEqual(drawn(), { 'Brot v2.1.jpg': 'fertiges v2.1', 'Brot v2.3.jpg': 'Schritt 2 von v2' });
	cookbook.remove('Brot v2', after.version);
	assert.deepEqual(drawn(), { 'Brot v2.1.jpg': 'fertiges v2.1' });
});
