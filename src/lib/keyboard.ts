/** Whether the keyboard is on the screen, where it covers the lower half */
export const touch = matchMedia('(pointer: coarse)');

/**
 * Scrolls until a field is in the upper half, and returns what scrolls back. An iPhone does something of the
 * kind itself, but it moves the whole page with all buttons, or only once somebody has typed. It decides
 * that when the field gets the focus, so this has to come first.
 */
export function raise(field: HTMLElement, roll: Element): () => void {
	const before = roll.scrollTop;
	roll.scrollTop += field.getBoundingClientRect().top - innerHeight / 4;
	const raised = roll.scrollTop;
	return () => {
		// Whoever has scrolled since then wants to be there
		if (roll.scrollTop === raised) roll.scrollTop = before;
	};
}
