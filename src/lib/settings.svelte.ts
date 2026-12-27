import { Remembered } from './device.svelte.ts';
import type { Text } from './language.ts';

/** What stands out in a recipe. A note is what stands in brackets behind a food or tool. */
export type Kind = 'food' | 'amount' | 'note' | 'tool' | 'time' | 'heat';

/** The colours that colors.css knows */
export type Hue = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'violet' | 'pink';

/** "none" is the colour of the text around it, "soft" is dimmed. */
export type Color = 'none' | 'soft' | Hue;

/** How one kind looks */
export interface Style {
	font: 'normal' | 'bold' | 'italic';
	color: Color;
	box: boolean;
	/** Whether it has its colour in the short version as well */
	brief: boolean;
}

/** How recipes look on this device. */
export interface Settings extends Record<Kind, Style> {
	/** Where the amount of a food stands */
	place: 'before' | 'behind' | 'brackets' | 'list';
	/** Whether an amount looks like its food. If not, it has a style of its own. */
	joined: boolean;
	size: 'small' | 'normal' | 'large';
	open: 'full' | 'brief';
	look: 'auto' | 'light' | 'dark';
	/** What the colours look like, and the one for buttons and ticks. Both are in colors.css. */
	palette: 'calm' | 'vivid' | 'earthy' | 'pastel' | 'mono';
	accent: 'neutral' | Hue;
	/** Whether the text of a finished step is struck through */
	strike: boolean;
}

const STANDARD: Settings = {
	food: { font: 'bold', color: 'none', box: false, brief: true },
	amount: { font: 'normal', color: 'soft', box: false, brief: false },
	note: { font: 'normal', color: 'none', box: false, brief: true },
	tool: { font: 'normal', color: 'blue', box: true, brief: true },
	time: { font: 'normal', color: 'green', box: true, brief: true },
	heat: { font: 'normal', color: 'red', box: false, brief: true },
	place: 'before',
	joined: true,
	size: 'normal',
	open: 'full',
	look: 'auto',
	palette: 'calm',
	accent: 'neutral',
	strike: true
};

/** What there is to choose from, in the order of the settings page */
export const KINDS: Record<Kind, Text> = {
	food: 'Ingredients',
	amount: 'Amounts',
	note: 'Additions',
	tool: 'Tools',
	time: 'Times',
	heat: 'Temperatures'
};
export const FONTS: Record<Style['font'], Text> = { normal: 'Normal', bold: 'Bold', italic: 'Italic' };
export const HUES: Record<Hue, Text> = {
	red: 'Red',
	orange: 'Orange',
	yellow: 'Yellow',
	green: 'Green',
	teal: 'Teal',
	blue: 'Blue',
	violet: 'Violet',
	pink: 'Pink'
};
export const COLORS: Record<Color, Text> = { none: 'Like the text', soft: 'Dimmed', ...HUES };
export const PALETTES: Record<Settings['palette'], Text> = {
	calm: 'Calm',
	vivid: 'Vivid',
	earthy: 'Earthy',
	pastel: 'Pastel',
	mono: 'Grey'
};
export const ACCENTS: Record<Settings['accent'], Text> = { neutral: 'Neutral', ...HUES };
export const OTHERS: { name: 'size' | 'open' | 'look'; title: Text; values: Record<string, Text> }[] = [
	{ name: 'size', title: 'Font size', values: { small: 'Small', normal: 'Normal', large: 'Large' } },
	{ name: 'open', title: 'Open recipes', values: { full: 'Full text', brief: 'In short' } },
	{ name: 'look', title: 'Light or dark', values: { auto: 'Automatic', light: 'Light', dark: 'Dark' } }
];

const chosen = new Remembered<Partial<Settings>>('settings', {});

export const settings = {
	/** What somebody chose here, and the standard for the rest */
	get current(): Settings {
		return { ...STANDARD, ...chosen.current };
	},
	change(choice: Partial<Settings>) {
		chosen.current = { ...chosen.current, ...choice };
	},
	get changed(): boolean {
		return JSON.stringify(settings.current) !== JSON.stringify(STANDARD);
	},
	reset() {
		chosen.current = {};
	}
};
