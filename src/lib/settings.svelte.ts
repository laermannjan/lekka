import { Remembered } from './device.svelte.ts';
import type { Text } from './language.ts';

/** How recipes look on this device. */
export const OPTIONS = {
	amounts: {
		title: 'Amounts in the text',
		values: { brackets: 'In brackets', after: 'After the name', list: 'As a list' }
	},
	marks: { title: 'Highlighting', values: { box: 'Boxes', color: 'Colour only', bold: 'Bold only' } },
	size: { title: 'Size of the steps', values: { small: 'Small', normal: 'Normal', large: 'Large' } },
	open: { title: 'Open recipes as', values: { full: 'Full text', brief: 'In short' } },
	look: { title: 'Light or dark', values: { auto: 'Automatic', light: 'Light', dark: 'Dark' } }
} as const satisfies Record<string, { title: Text; values: Record<string, Text> }>;

type Options = typeof OPTIONS;
export type Settings = { [Name in keyof Options]: keyof Options[Name]['values'] };

export const STANDARD: Settings = {
	amounts: 'brackets',
	marks: 'box',
	size: 'normal',
	open: 'full',
	look: 'auto'
};

export const settings = new Remembered<Settings>('settings', STANDARD);
