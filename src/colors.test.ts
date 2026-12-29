import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { COLORS } from './lib/marks.ts';

const css = readFileSync(new URL('colors.css', import.meta.url), 'utf8');

/** What a variable is in light and in dark, for example `--word` in the rule for `[data-color='red']` */
function pair(rule: string, variable: string): [string, string] {
	const body = css.slice(css.indexOf(`${rule} {`)).split('}')[0];
	const found = body.match(new RegExp(`${variable}: light-dark\\((#\\w+), (#\\w+)\\)`));
	assert.ok(found, `${rule} ${variable}`);
	return [found[1], found[2]];
}

function brightness(color: string): number {
	const digits = color.length === 4 ? color.replace(/\w/g, '$&$&') : color;
	const [red, green, blue] = [1, 3, 5].map((start) => {
		const value = parseInt(digits.slice(start, start + 2), 16) / 255;
		return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

/** What WCAG calls contrast. Text needs 4.5. */
function contrast(one: string, other: string): number {
	const [dark, light] = [brightness(one), brightness(other)].sort((a, b) => a - b);
	return (light + 0.05) / (dark + 0.05);
}

test('every colour can be read on its box, on the page and on a grey area', () => {
	const own = COLORS.flatMap(({ colors }) => Object.keys(colors)).filter(
		(color) => color !== 'text' && color !== 'ink'
	);
	const pages = [':root', "[data-background='tokyo-night']"].flatMap((rule) => [
		pair(rule, '--bg'),
		pair(rule, '--field')
	]);
	for (const color of own) {
		const rule = `[data-color='${color}']`;
		const word = pair(rule, '--word');
		for (const behind of [pair(rule, '--box'), ...pages]) {
			for (const mode of [0, 1]) {
				const seen = contrast(word[mode], behind[mode]);
				assert.ok(seen >= 4.5, `${color} on ${behind[mode]}: ${seen.toFixed(2)}`);
			}
		}
	}
});
