import assert from 'node:assert/strict';
import { test } from 'node:test';
import { insert, type Kind } from './insert.ts';

/** Marks what stands between the brackets, and shows the cursor as |. */
function press(kind: Kind, text: string): string {
	const from = text.indexOf('[');
	const plain = text.replace(/[[\]]/g, '');
	const edit = insert(kind, plain, from, text.indexOf(']') - 1);
	const result = plain.slice(0, edit.from) + edit.text + plain.slice(edit.to);
	return `${result.slice(0, edit.cursor)}|${result.slice(edit.cursor)}`;
}

test('selected words become what the button says', () => {
	assert.equal(press('food', 'Add [200 g lentils].'), 'Add @lentils{200%g}|.');
	assert.equal(press('food', '[40 - 60 ml Wasser]'), '@Wasser{40-60%ml}|');
	assert.equal(press('food', '[1,5 TL Salz]'), '@Salz{1.5%TL}|');
	assert.equal(press('food', '[1/2 TL Salz]'), '@Salz{1/2%TL}|');
	assert.equal(press('food', '[1½ EL Öl]'), '@Öl{1 1/2%EL}|');
	assert.equal(press('food', '[3 große Eier]'), '@große Eier{3}|');
	assert.equal(press('time', 'cook [15 min].'), 'cook ~{15%min}|.');
	assert.equal(press('time', '[30 Minuten] ruhen'), '~{30%Minuten}| ruhen');
	assert.equal(press('time', '[1-2 Stunden ruhen]'), '~{1-2%Stunden} ruhen|');
	assert.equal(press('time', '[über Nacht] ruhen'), '~{über Nacht}| ruhen');
	assert.equal(press('tool', 'in a [large pan]'), 'in a #large pan{}|');
	assert.equal(press('step', 'Cook.\n\n[Serve]'), 'Cook.\n\n== Serve ==\n\n|');
	assert.equal(press('note', 'Cook. [Freezes well.]'), 'Cook.\n\n> Freezes well.|');
	assert.equal(press('food', '[1 Liter Milch]'), '@Milch{1%Liter}|');
	assert.equal(press('food', '[2 Päckchen Vanillezucker]'), '@Vanillezucker{2%Päckchen}|');
	assert.equal(press('food', '[1 KG Mehl]'), '@Mehl{1%KG}|');
	assert.equal(press('food', '[4 Gurken]'), '@Gurken{4}|');
	assert.equal(press('time', '[1,5 h]'), '~{1.5%h}|');
});

test('a note takes only what was selected', () => {
	const rest = '> Not long.|\n\nAdd @eggs{3}.';
	assert.equal(press('note', 'Mix. [Not long.] Add @eggs{3}.'), `Mix.\n\n${rest}`);
	assert.equal(press('note', '[Not long.]\nAdd @eggs{3}.'), rest);
	assert.equal(press('note', '[Not long.]\n\nAdd @eggs{3}.'), rest);
	assert.equal(press('note', '[Not long.]\n'), '> Not long.|\n');
});

test('with nothing selected, the cursor waits where something is missing', () => {
	assert.equal(press('food', 'Add[]'), 'Add @|{}');
	assert.equal(press('food', 'Add [lentils]'), 'Add @lentils{|}');
	assert.equal(press('tool', '[]'), '#|{}');
	assert.equal(press('time', 'for []'), 'for ~{|%min}');
	assert.equal(press('step', 'Cook.\n[]'), 'Cook.\n\n== | ==\n\n');
});
