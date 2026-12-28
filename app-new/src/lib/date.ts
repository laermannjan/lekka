import { t } from './language.ts';

const DAY = 24 * 60 * 60 * 1000;

const words = new Intl.RelativeTimeFormat(navigator.language, { numeric: 'auto' });
const date = new Intl.DateTimeFormat(navigator.language, { day: 'numeric', month: 'long' });
const clock = new Intl.DateTimeFormat(navigator.language, { timeStyle: 'short' });
const days = new Intl.NumberFormat(navigator.language, { style: 'unit', unit: 'day', unitDisplay: 'long' });

const midnight = (time: number) => new Date(time).setHours(0, 0, 0, 0);

/** How many midnights ago something was */
export const daysSince = (time: number) => Math.round((midnight(Date.now()) - midnight(time)) / DAY);

/** "27 days" */
export const showDays = (count: number) => days.format(count);

/** "yesterday", "on 25 December" */
export function showDay(time: number): string {
	const ago = daysSince(time);
	return ago < 2 ? words.format(-ago, 'day') : t('on {date}', { date: date.format(time) });
}

/** "yesterday, 09:12", "25 December, 09:12" */
export function showMoment(time: number): string {
	const ago = daysSince(time);
	return `${ago < 2 ? words.format(-ago, 'day') : date.format(time)}, ${clock.format(time)}`;
}
