import type { Text } from './language.ts';

/** What stands out in a recipe */
export type Kind = 'food' | 'tool' | 'time' | 'heat';

/** The hues, which there are for the accent as well */
export type Hue = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'violet' | 'pink';

/**
 * A box is pale with a strong word on it. "swapped" has the same two colours the other way round, and in a
 * filled one, the word looks cut out down to the page.
 */
export type Form = 'plain' | 'dotted' | 'box' | 'swapped' | 'filled';

export interface Style {
	form: Form;
	/** One of COLORS, which colors.css knows */
	color: string;
	bold: boolean;
	italic: boolean;
}

/** How the amount of a food, or what else is said about it, follows the food: "swapped" has its colours swapped. */
export type Relation = 'same' | 'swapped' | 'plain';

/** Everything that stands out, and the page it stands on */
export interface Marks extends Record<Kind, Style> {
	amount: Relation;
	note: Relation;
	background: 'plain' | 'tokyo-night';
}

export const KINDS: Record<Kind, Text> = {
	food: 'Ingredient',
	tool: 'Tool',
	time: 'Time',
	heat: 'Temperature'
};
export const FORMS: Record<Form, Text> = {
	plain: 'Only text',
	dotted: 'Dotted line',
	box: 'Box',
	swapped: 'Swapped box',
	filled: 'Filled box'
};
export const RELATIONS: Record<Relation, Text> = {
	same: 'Like the ingredient',
	swapped: 'Colours swapped',
	plain: 'Only text'
};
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

export const COLORS: { title: Text; colors: Record<string, Text> }[] = [
	{ title: 'Vivid', colors: HUES },
	{
		title: 'Bright',
		colors: {
			coral: 'Coral',
			tangerine: 'Tangerine',
			lemon: 'Lemon',
			lime: 'Lime',
			mint: 'Mint',
			sky: 'Sky',
			lilac: 'Lilac',
			raspberry: 'Raspberry'
		}
	},
	{
		title: 'Natural',
		colors: {
			terracotta: 'Terracotta',
			honey: 'Honey',
			olive: 'Olive',
			basil: 'Basil',
			sage: 'Sage',
			denim: 'Denim',
			plum: 'Plum',
			beetroot: 'Beetroot'
		}
	},
	{
		title: 'Tokyo Night',
		colors: {
			'tokyo-red': 'Red',
			'tokyo-orange': 'Orange',
			'tokyo-yellow': 'Yellow',
			'tokyo-green': 'Green',
			'tokyo-teal': 'Teal',
			'tokyo-cyan': 'Cyan',
			'tokyo-blue': 'Blue',
			'tokyo-violet': 'Violet'
		}
	},
	// These two only follow light and dark
	{ title: 'Without colour', colors: { text: 'Like the text', ink: 'Black and white' } }
];

const OTHER_SIDE: Partial<Record<Form, Form>> = { box: 'swapped', swapped: 'box', filled: 'box' };

/** Only what has a box has two colours to swap. */
export const canSwap = ({ form }: Style): boolean => form in OTHER_SIDE;

/** How something that belongs to a food looks. Null is for plain text, and the food's own style for "same". */
export function related(food: Style, relation: Relation): Style | null {
	if (relation === 'same') return food;
	const form = OTHER_SIDE[food.form];
	return relation === 'swapped' && form ? { ...food, form } : null;
}

const style = (form: Form, color: string, font: 'bold' | 'italic' | '' = ''): Style => ({
	form,
	color,
	bold: font === 'bold',
	italic: font === 'italic'
});
const rest: Pick<Marks, 'amount' | 'note' | 'background'> = {
	amount: 'same',
	note: 'plain',
	background: 'plain'
};

/** Foods lead, times and temperatures catch the eye, and tools keep quiet. The first one is the standard. */
export const THEMES: { title: Text; marks: Marks }[] = [
	{
		title: 'Calm',
		marks: {
			food: style('plain', 'text', 'bold'),
			tool: style('box', 'denim'),
			time: style('box', 'basil'),
			heat: style('plain', 'red'),
			...rest
		}
	},
	{
		title: 'Cookbook',
		marks: {
			food: style('plain', 'ink', 'bold'),
			tool: style('plain', 'text'),
			time: style('plain', 'ink', 'italic'),
			heat: style('plain', 'ink', 'italic'),
			...rest
		}
	},
	{
		title: 'Lines',
		marks: {
			food: style('dotted', 'ink'),
			tool: style('plain', 'text'),
			time: style('dotted', 'green'),
			heat: style('dotted', 'red'),
			...rest,
			amount: 'plain'
		}
	},
	{
		title: 'Ink',
		marks: {
			food: style('plain', 'blue', 'bold'),
			tool: style('dotted', 'blue'),
			time: style('box', 'blue'),
			heat: style('box', 'blue'),
			...rest
		}
	},
	{
		title: 'Label',
		marks: {
			food: style('filled', 'text'),
			tool: style('dotted', 'text'),
			time: style('box', 'text'),
			heat: style('box', 'text'),
			...rest,
			amount: 'swapped'
		}
	},
	{
		title: 'Garden',
		marks: {
			food: style('swapped', 'basil'),
			tool: style('plain', 'olive'),
			time: style('box', 'honey'),
			heat: style('box', 'terracotta'),
			...rest,
			amount: 'swapped'
		}
	},
	{
		title: 'Coast',
		marks: {
			food: style('box', 'denim'),
			tool: style('plain', 'denim'),
			time: style('box', 'sage'),
			heat: style('box', 'terracotta'),
			...rest,
			amount: 'swapped'
		}
	},
	{
		title: 'Berries',
		marks: {
			food: style('swapped', 'plum'),
			tool: style('plain', 'plum'),
			time: style('box', 'lilac'),
			heat: style('box', 'beetroot'),
			...rest,
			amount: 'swapped',
			note: 'swapped'
		}
	},
	{
		title: 'Highlighter',
		marks: {
			food: style('box', 'lemon'),
			tool: style('plain', 'text'),
			time: style('box', 'lime'),
			heat: style('box', 'coral'),
			...rest
		}
	},
	{
		title: 'Tokyo Night',
		marks: {
			food: style('plain', 'tokyo-blue', 'bold'),
			tool: style('plain', 'tokyo-violet', 'italic'),
			time: style('plain', 'tokyo-green'),
			heat: style('plain', 'tokyo-orange'),
			...rest,
			background: 'tokyo-night'
		}
	}
];

/** Whether it looks like a theme, or somebody has changed something about it */
export const isTheme = (marks: Marks, theme: Marks): boolean =>
	(Object.keys(theme) as (keyof Marks)[]).every(
		(part) => JSON.stringify(theme[part]) === JSON.stringify(marks[part])
	);
