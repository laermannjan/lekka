import type { Hue, Kind, Style } from './marks.ts';
import type { Settings } from './settings.svelte.ts';

interface FormerStyle {
	font: 'normal' | 'bold' | 'italic';
	color: 'none' | 'soft' | Hue;
	box: boolean;
}

/** What a device has kept from the time when there were palettes. Only what somebody had changed is in it. */
interface Former extends Partial<Record<Kind, FormerStyle>> {
	place?: 'before' | 'behind' | 'brackets' | 'list';
	joined?: boolean;
	palette?: 'calm' | 'vivid' | 'earthy' | 'pastel' | 'mono';
}

const STANDARD: Record<Kind, FormerStyle> = {
	food: { font: 'bold', color: 'none', box: false },
	tool: { font: 'normal', color: 'blue', box: true },
	time: { font: 'normal', color: 'green', box: true },
	heat: { font: 'normal', color: 'red', box: false }
};
const NATURAL: Record<Hue, string> = {
	red: 'terracotta',
	orange: 'terracotta',
	yellow: 'honey',
	green: 'basil',
	teal: 'sage',
	blue: 'denim',
	violet: 'plum',
	pink: 'beetroot'
};

/** Turns such settings into today's, as close as they get. All others stay as they are. */
export function renew(kept: object): Partial<Settings> {
	const { food, tool, time, heat, place, joined, palette = 'calm', ...rest } = kept as Former;
	const changed = Object.entries({ food, tool, time, heat }).filter(([, style]) => style);
	const former = 'palette' in kept || place || joined !== undefined || changed.some(([, s]) => 'font' in s!);
	if (!former) return kept;

	const renewed = ({ font, color, box }: FormerStyle): Style => ({
		form: box ? 'box' : 'plain',
		color:
			color === 'none' || color === 'soft' || palette === 'mono'
				? 'text'
				: palette === 'vivid'
					? color
					: NATURAL[color],
		bold: font === 'bold',
		italic: font === 'italic'
	});
	// Another palette has changed what the standard looks like as well
	const styles = { ...(palette === 'calm' ? {} : STANDARD), ...Object.fromEntries(changed) };
	return {
		...rest,
		...Object.fromEntries(Object.entries(styles).map(([kind, style]) => [kind, renewed(style!)])),
		// These two had a style of their own, and now follow the ingredient
		amount: joined === false ? 'plain' : 'same',
		note: 'plain',
		list: place === 'list'
	};
}
