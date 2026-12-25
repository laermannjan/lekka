import { language } from './language.ts';

/** An amount is always a range. For "285 g" both ends are the same. */
export interface Amount {
	low: number;
	high: number;
	unit: string;
}

/** Shown as a number (285 g). Everything else is shown as a fraction (1½ tbsp). */
const METRIC = ['mg', 'g', 'kg', 'ml', 'cl', 'l'];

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

/** Units that can be turned into each other, in grams and in millilitres */
const SIZES: Record<string, number>[] = [
	{ mg: 0.001, g: 1, kg: 1000 },
	{ ml: 1, cl: 10, l: 1000, tsp: 5, tbsp: 15, TL: 5, EL: 15 }
];

/** Both amounts must have the same unit. */
export function add(a: Amount, b: Amount): Amount {
	return { low: a.low + b.low, high: a.high + b.high, unit: a.unit };
}

/** The same amount in another unit, null if there is no telling, as with grams and spoons. */
export function convert({ low, high, unit: from }: Amount, to: string): Amount | null {
	const sizes = SIZES.find((sizes) => from in sizes && to in sizes);
	const factor = from === to ? 1 : sizes && sizes[from] / sizes[to];
	return factor ? { low: low * factor, high: high * factor, unit: to } : null;
}

/** Rounds to what one could measure in a kitchen. */
export function tidy({ low, high, unit }: Amount): Amount {
	return { low: round(low, unit), high: round(high, unit), unit };
}

function round(value: number, unit: string): number {
	let parts = 100;
	if (unit === 'kg' || unit === 'l') parts = 1000;
	else if (METRIC.includes(unit)) parts = value >= 20 ? 1 : value >= 2 ? 2 : 10;
	return Math.round(value * parts) / parts;
}

/**
 * Shares an amount out between steps that have used `parts` of it so far. The shares add up to exactly
 * that amount.
 *
 * As long as a range such as "40–60 g" can take up the difference, it does, and every other step keeps
 * its amount. Beyond that, all of them grow or shrink alike.
 */
export function share(amount: Amount, parts: Amount[]): Amount[] {
	const { unit } = parts[0];
	const wanted = convert(amount, unit) ?? amount;
	const whole = parts.reduce(add);
	const exact = (sum: number) =>
		parts.map(({ low, high }) => {
			if (sum < whole.low) return (sum * low) / whole.low;
			if (sum > whole.high) return sum * (high / whole.high || 0);
			return low + (high - low) * ((sum - whole.low) / (whole.high - whole.low) || 0);
		});

	const from = exact(wanted.low);
	const lows = settle(
		parts.map(({ low }) => low),
		from,
		wanted.low,
		unit
	);
	// Rounding both ends on their own could turn a narrow range around
	const more = settle(
		parts.map(() => 0),
		exact(wanted.high).map((high, index) => high - from[index]),
		wanted.high - wanted.low,
		unit
	);
	return parts.map((_, index) => {
		const own = { low: lows[index], high: lows[index] + more[index], unit };
		return convert(own, amount.unit) ?? { ...own, unit: amount.unit };
	});
}

/** Rounds what changes. What is then missing from `sum` goes to where the most changes. */
function settle(before: number[], after: number[], sum: number, unit: string): number[] {
	const changes = after.map((value, index) => Math.abs(value - before[index]));
	const rounded = after.map((value, index) => (changes[index] ? round(value, unit) : value));
	rounded[changes.indexOf(Math.max(...changes))] += sum - rounded.reduce((a, b) => a + b);
	return rounded;
}

export function show(amount: Amount): string {
	const { low, high, unit } = tidy(amount);
	const number = METRIC.includes(unit) ? showNumber : fraction;
	const [from, to] = [number(low), number(high)];
	return (from === to ? from : `${from}–${to}`) + (unit && `\u00a0${unit}`);
}

/** "2 servings", "½ loaf" */
export function showPortions(count: number, [one, many]: [string, string]): string {
	return `${fraction(count)} ${count > 1 ? many : one}`;
}

export function showNumber(value: number): string {
	const text = String(Math.round(value * 1000) / 1000);
	return language === 'de' ? text.replace('.', ',') : text;
}

/** Reads what somebody typed, "1,5" as well as "1.5". Null unless it is a number above zero. */
export function readNumber(typed: string): number | null {
	const value = Number(typed.trim().replace(',', '.'));
	return value > 0 && Number.isFinite(value) ? value : null;
}

/** Reads an amount from one field, or a range from two. Null unless it makes sense. */
export function readAmount([from, to = from]: string[], unit: string): Amount | null {
	const [low, high] = [readNumber(from), readNumber(to)];
	return low && high && low <= high ? { low, high, unit } : null;
}

/** How far − and + go from a value, depending on how one would measure it */
export function stepAt(value: number, unit: string): number {
	if (['g', 'ml'].includes(unit)) return value >= 200 ? 10 : value >= 50 ? 5 : 1;
	return unit ? 0.25 : 0.5;
}

/** The next multiple of `step` above or below, never less than one step. */
export function nudge(value: number, step: number, direction: 1 | -1): number {
	const steps = value / step;
	const next = direction > 0 ? Math.floor(steps + 1e-6) + 1 : Math.ceil(steps - 1e-6) - 1;
	return Math.max(1, next) * step;
}

function fraction(value: number): string {
	if (value < 0.1) return '< ⅛';
	const whole = Math.floor(value + 1e-9);
	const rest = value - whole;
	const [part, sign] = FRACTIONS.reduce((best, next) =>
		Math.abs(next[0] - rest) < Math.abs(best[0] - rest) ? next : best
	);
	if (part === 1) return String(whole + 1);
	return (whole || '') + sign || '⅛';
}
