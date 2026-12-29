import { Remembered } from './device.svelte.ts';
import { renew } from './former.ts';
import type { Text } from './language.ts';
import { HUES, THEMES, type Hue, type Marks } from './marks.ts';

/** How recipes look on this device. */
export interface Settings extends Marks {
	/** Whether the amounts of a step stand in a list above its text */
	list: boolean;
	/** Whether the text of a finished step is struck through */
	strike: boolean;
	size: 'small' | 'normal' | 'large';
	open: 'full' | 'brief';
	look: 'auto' | 'light' | 'dark';
	/** The colour for buttons and ticks, which is in colors.css as well */
	accent: 'neutral' | Hue;
}

const STANDARD: Settings = {
	...THEMES[0].marks,
	list: false,
	strike: true,
	size: 'normal',
	open: 'full',
	look: 'auto',
	accent: 'neutral'
};

/** What there is to choose from, besides the marks */
export const SIZES: Record<Settings['size'], Text> = { small: 'Small', normal: 'Normal', large: 'Large' };
export const ACCENTS: Record<Settings['accent'], Text> = { neutral: 'Neutral', ...HUES };
export const OTHERS: { name: 'open' | 'look'; title: Text; values: Record<string, Text> }[] = [
	{ name: 'open', title: 'Open recipes', values: { full: 'Full text', brief: 'In short' } },
	{ name: 'look', title: 'Light or dark', values: { auto: 'Automatic', light: 'Light', dark: 'Dark' } }
];

const chosen = new Remembered<Partial<Settings>>('settings', {});
chosen.current = renew(chosen.current);

/** What it was before each change, until Lekka is closed */
let before = $state.raw<Partial<Settings>[]>([]);

export const settings = {
	/** What somebody chose here, and the standard for the rest */
	get current(): Settings {
		return { ...STANDARD, ...chosen.current };
	},
	change(choice: Partial<Settings>) {
		before = [...before, chosen.current];
		chosen.current = { ...chosen.current, ...choice };
	},
	get changed(): boolean {
		return before.length > 0;
	},
	undo() {
		chosen.current = before.at(-1) ?? chosen.current;
		before = before.slice(0, -1);
	}
};
