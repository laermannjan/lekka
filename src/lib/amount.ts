import { language } from './language.ts';

/** An amount is always a range. For "285 g" both ends are the same. */
export interface Amount {
	low: number;
	high: number;
	unit: string;
}

/** Shown as a number (285 g). Everything else is shown as a fraction (1½ tbsp). */
const SMALL = /^(mg|g|gramm|grams?|ml|milliliter|cl)$/i;
const LARGE = /^(kg|kilo|kilos|kilogramm|kilograms?|dl|deziliter|l|liter|lit(er|re)s?)$/i;
const metric = (unit: string) => SMALL.test(unit) || LARGE.test(unit);

const FRACTIONS: [number, string][] = [
	[0, ''],
	[1 / 8, '⅛'],
	[1 / 4, '¼'],
	[1 / 3, '⅓'],
	[1 / 2, '½'],
	[2 / 3, '⅔'],
	[3 / 4, '¾'],
	[1, '']
];

/** Both amounts must have the same unit. */
export function add(a: Amount, b: Amount): Amount {
	return { low: a.low + b.low, high: a.high + b.high, unit: a.unit };
}

/** Rounds to what one could measure in a kitchen. */
export function tidy({ low, high, unit }: Amount): Amount {
	return { low: round(low, unit), high: round(high, unit), unit };
}

function round(value: number, unit: string): number {
	let parts = 100;
	if (LARGE.test(unit)) parts = 1000;
	else if (SMALL.test(unit)) parts = value >= 20 ? 1 : value >= 2 ? 2 : 10;
	// Little is not nothing: a quarter of 0.1 g is 0.025 g
	if (value * parts < 10) return Number(value.toPrecision(2));
	return Math.round(value * parts) / parts;
}

export function show(amount: Amount): string {
	const { unit } = amount;
	return showNumbers(tidy(amount), metric(unit) ? showNumber : fraction) + (unit && `\u00a0${unit}`);
}

/** What stands in a field: "285" or "580–600" */
export function showNumbers({ low, high }: Amount, number = showNumber): string {
	const [from, to] = [number(low), number(high)];
	return from === to ? from : `${from}–${to}`;
}

/** How many portions: "1½", but "0.8" if a food decided how much it is */
export function showPortions(count: number): string {
	const quarters = Math.round(count * 4) / 4;
	const exact = quarters > 0 && Math.abs(quarters - count) < TINY;
	return exact ? fraction(quarters) : showNumber(Math.round(count * 100) / 100);
}

export function showNumber(value: number): string {
	const text = String(shorten(value));
	return language === 'de' ? text.replace('.', ',') : text;
}

/** Three digits behind the point are enough, but something never becomes nothing. */
export function shorten(value: number): number {
	return Number(value.toFixed(3)) || Number(value.toPrecision(2));
}

/** Reads what somebody typed, "1,5" as well as "1.5". Null unless it is a number above zero. */
export function readNumber(typed: string): number | null {
	const value = Number(typed.trim().replace(',', '.'));
	return value > 0 && Number.isFinite(value) ? value : null;
}

/** Reads "285" or "580–600". Null unless it makes sense. */
export function readAmount(typed: string, unit: string): Amount | null {
	const [from, to = from, ...more] = typed.split(/[-–]/);
	const high = readNumber(to);
	const low = high && from.trim() === '0' ? 0 : readNumber(from);
	return low !== null && high && low <= high && !more.length ? { low, high, unit } : null;
}

/** Nobody eats 1.75 portions. From 2 on, they go up one by one. */
const PORTIONS = [0.25, 0.5, 1, 1.5, 2];
const TINY = 1e-6;

export function morePortions(count: number): number {
	return PORTIONS.find((next) => next > count + TINY) ?? Math.floor(count + TINY) + 1;
}

/** Null if there is nothing below */
export function lessPortions(count: number): number | null {
	if (count > 2 + TINY) return Math.max(2, Math.ceil(count - TINY) - 1);
	return PORTIONS.findLast((next) => next < count - TINY) ?? null;
}

function fraction(value: number): string {
	if (!value) return '0';
	if (value < 0.1) return '< ⅛';
	const whole = Math.floor(value + 1e-9);
	const rest = value - whole;
	const [part, sign] = FRACTIONS.reduce((best, next) =>
		Math.abs(next[0] - rest) < Math.abs(best[0] - rest) ? next : best
	);
	if (part === 1) return String(whole + 1);
	return (whole || '') + sign || '⅛';
}
