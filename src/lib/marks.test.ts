import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renew } from './former.ts';
import { COLORS, isTheme, related, THEMES, type Form, type Style } from './marks.ts';

const style = (form: Form, color = 'basil'): Style => ({ form, color, bold: true, italic: false });

test('amounts and notes follow their food, and only swap colours where there are two', () => {
	const box = style('box');
	assert.equal(related(box, 'same'), box);
	assert.equal(related(box, 'plain'), null);
	assert.deepEqual(related(box, 'swapped'), style('swapped'));
	assert.deepEqual(related(style('swapped'), 'swapped'), box);
	assert.deepEqual(related(style('filled'), 'swapped'), box);
	assert.equal(related(style('plain'), 'swapped'), null);
	assert.equal(related(style('dotted'), 'swapped'), null);
});

test('every theme uses colours one can choose, and looks like no other', () => {
	const colors = COLORS.flatMap((group) => Object.keys(group.colors));
	assert.equal(new Set(colors).size, colors.length);
	for (const { title, marks } of THEMES) {
		for (const kind of ['food', 'tool', 'time', 'heat'] as const) {
			assert.ok(colors.includes(marks[kind].color), `${title}: ${marks[kind].color}`);
		}
		assert.equal(THEMES.filter((other) => isTheme(marks, other.marks)).length, 1, title);
	}
});

test('what somebody chose when there were palettes stays as close as it gets', () => {
	assert.deepEqual(renew({ size: 'large', accent: 'teal' }), { size: 'large', accent: 'teal' });

	const former = {
		size: 'large',
		time: { font: 'italic', color: 'pink', box: false, brief: true },
		amount: { font: 'normal', color: 'soft', box: false, brief: false },
		joined: false,
		place: 'list'
	};
	const renewed = {
		size: 'large',
		time: { form: 'plain', color: 'beetroot', bold: false, italic: true },
		amount: 'plain',
		note: 'plain',
		list: true
	};
	assert.deepEqual(renew(former), renewed);
	assert.deepEqual(renew(renewed), renewed);

	// Another palette changed the standard as well
	const vivid = renew({ palette: 'vivid' });
	assert.deepEqual(vivid.tool, { form: 'box', color: 'blue', bold: false, italic: false });
	assert.deepEqual(vivid.food, { form: 'plain', color: 'text', bold: true, italic: false });
	assert.equal('palette' in vivid, false);
	assert.equal(renew({ palette: 'mono' }).heat?.color, 'text');
});
